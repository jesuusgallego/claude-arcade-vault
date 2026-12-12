import {
  BALL_SIZE,
  BRICK_POINTS,
  FLASH_DURATION,
  H,
  LEVEL_BONUS,
  MAX_DT,
  MAX_STEP,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W,
  PADDLE_Y,
  SERVE_ANGLE,
  SKINS,
  START_LIVES,
  W,
} from "./constants";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import {
  type Ball,
  type Brick,
  type Flash,
  type Paddle,
  buildBricks,
  collideAABB,
  drawBall,
  drawFlashes,
  drawPaddle,
  launchAt,
  levelSpeed,
  paddleBounce,
} from "./entities";
import { createSpriteCache } from "./sprites";

export type BrickstormStats = {
  score: number;
  lives: number; // 3 → 0
  level: number; // empieza en 1, sin máximo
};

export type BrickstormCallbacks = {
  /** Solo cuando cambia score, lives o level; nunca en cada frame. */
  onStats(stats: BrickstormStats): void;
  /** Una vez por partida: al perder la última vida o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type BrickstormEngine = {
  pause(): void; // detiene update, input y ratón; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // nivel 1, score 0, 3 vidas, fase serving
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  setSkin(id: SkinId): void; // cambia la apariencia en caliente, sin reiniciar
  destroy(): void; // cancela rAF y quita listeners
};

type Phase = "serving" | "playing" | "gameover";

const LEFT_KEYS = new Set(["ArrowLeft", "KeyA"]);
const RIGHT_KEYS = new Set(["ArrowRight", "KeyD"]);
const GAME_KEYS = new Set([...LEFT_KEYS, ...RIGHT_KEYS, "Space"]);

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("input, textarea");
}

export function createBrickstormEngine(
  canvas: HTMLCanvasElement,
  callbacks: BrickstormCallbacks,
  initialSkin: SkinId = DEFAULT_SKIN,
): BrickstormEngine {
  const ctx = canvas.getContext("2d")!;
  let skin = SKINS[initialSkin];
  let sprites = createSpriteCache(skin);

  // ── Estado ────────────────────────────────────────────────────────────────
  const paddle: Paddle = {
    x: (W - PADDLE_W) / 2,
    y: PADDLE_Y,
    w: PADDLE_W,
    h: PADDLE_H,
  };
  const ball: Ball = { x: 0, y: 0, size: BALL_SIZE, vx: 0, vy: 0 };
  let bricks: Brick[] = [];
  let flashes: Flash[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let phase: Phase = "serving";
  let paused = false;
  const keys = { left: false, right: false };
  let lastTime: number | null = null;
  let rafId = 0;
  let gameOverFired = false;
  let lastEmitted: BrickstormStats | null = null;

  function emitStats() {
    if (
      lastEmitted &&
      lastEmitted.score === score &&
      lastEmitted.lives === lives &&
      lastEmitted.level === level
    )
      return;
    lastEmitted = { score, lives, level };
    callbacks.onStats({ ...lastEmitted });
  }

  function gameOver() {
    phase = "gameover";
    keys.left = keys.right = false;
    if (gameOverFired) return;
    gameOverFired = true;
    callbacks.onGameOver(score);
  }

  // ── Reglas ────────────────────────────────────────────────────────────────
  function clampPaddle() {
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));
  }

  /** En fase de saque la pelota va pegada al centro de la paleta. */
  function stickBall() {
    ball.x = paddle.x + (paddle.w - ball.size) / 2;
    ball.y = paddle.y - ball.size;
    ball.vx = 0;
    ball.vy = 0;
  }

  function toServing() {
    phase = "serving";
    stickBall();
  }

  function serve() {
    if (phase !== "serving") return;
    phase = "playing";
    launchAt(ball, levelSpeed(level), SERVE_ANGLE);
  }

  function breakBrick(brick: Brick) {
    brick.alive = false;
    flashes.push({
      x: brick.x,
      y: brick.y,
      w: brick.w,
      h: brick.h,
      color: brick.color,
      elapsed: 0,
    });
    score += BRICK_POINTS;
  }

  function nextLevel() {
    score += LEVEL_BONUS * level;
    level++;
    bricks = buildBricks(level);
    toServing();
  }

  function loseBall() {
    lives--;
    if (lives <= 0) {
      lives = 0;
      gameOver();
    } else {
      toServing();
    }
  }

  /** Un subpaso de la pelota (≤ MAX_STEP px). Devuelve false si cambia la fase. */
  function stepBall(dt: number): boolean {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Paredes izquierda, derecha y techo.
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.size >= W) {
      ball.x = W - ball.size;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    paddleBounce(ball, paddle);

    // Como mucho, un bloque por paso.
    for (const brick of bricks) {
      if (!brick.alive || !collideAABB(ball, brick)) continue;
      breakBrick(brick);
      ball.vy = -ball.vy;
      if (bricks.every((b) => !b.alive)) {
        nextLevel();
        return false;
      }
      break;
    }

    // Pelota perdida: su borde superior pasa del fondo.
    if (ball.y > H) {
      loseBall();
      return false;
    }
    return true;
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (!GAME_KEYS.has(e.code)) return;
    if (isTypingTarget(e.target)) return;
    // Con la partida acabada, el modal necesita Espacio para sus botones.
    if (phase === "gameover") return;
    e.preventDefault();
    if (paused) return;

    if (LEFT_KEYS.has(e.code)) keys.left = true;
    else if (RIGHT_KEYS.has(e.code)) keys.right = true;
    else if (e.code === "Space") serve();
  }

  function onKeyUp(e: KeyboardEvent) {
    if (LEFT_KEYS.has(e.code)) keys.left = false;
    else if (RIGHT_KEYS.has(e.code)) keys.right = false;
  }

  function onMouseMove(e: MouseEvent) {
    if (paused || phase === "gameover") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const mouseX = (e.clientX - rect.left) * (W / rect.width);
    paddle.x = mouseX - paddle.w / 2;
    clampPaddle();
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dt: number) {
    // Paleta.
    if (keys.left) paddle.x -= PADDLE_SPEED * dt;
    if (keys.right) paddle.x += PADDLE_SPEED * dt;
    clampPaddle();

    // Pelota.
    if (phase === "serving") {
      stickBall();
    } else if (phase === "playing") {
      const dist = Math.max(Math.abs(ball.vx), Math.abs(ball.vy)) * dt;
      const steps = Math.max(1, Math.ceil(dist / MAX_STEP));
      const sub = dt / steps;
      for (let i = 0; i < steps; i++) if (!stepBall(sub)) break;
    }

    // Destellos.
    for (const f of flashes) f.elapsed += dt;
    flashes = flashes.filter((f) => f.elapsed < FLASH_DURATION);

    emitStats();
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function draw() {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = skin.frame;
    ctx.lineWidth = skin.frameWidth;
    const half = skin.frameWidth / 2;
    ctx.strokeRect(half, half, W - skin.frameWidth, H - skin.frameWidth);
    ctx.restore();

    ctx.drawImage(sprites.wall(bricks), 0, 0);
    drawFlashes(ctx, flashes, skin, sprites);
    drawPaddle(ctx, paddle, skin, sprites);
    drawBall(ctx, ball, skin, sprites);
  }

  // ── Bucle ─────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    if (paused || phase === "gameover") {
      lastTime = null;
      return;
    }
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    update(dt);
    draw();
  }

  function reset() {
    score = 0;
    lives = START_LIVES;
    level = 1;
    bricks = buildBricks(level);
    flashes = [];
    paddle.x = (W - PADDLE_W) / 2;
    keys.left = keys.right = false;
    paused = false;
    lastTime = null;
    gameOverFired = false;
    lastEmitted = null;
    toServing();
    emitStats();
    draw();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("mousemove", onMouseMove);
  reset();
  rafId = requestAnimationFrame(loop);

  return {
    pause() {
      paused = true;
      keys.left = keys.right = false;
    },
    resume() {
      if (!paused) return;
      lastTime = null;
      paused = false;
    },
    restart() {
      reset();
    },
    end() {
      gameOver();
    },
    setSkin(id) {
      skin = SKINS[id];
      sprites = createSpriteCache(skin);
      draw(); // repinta aunque esté en pausa; no toca el estado de la partida
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
    },
  };
}
