import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import {
  CELL,
  COLS,
  FRUITS_PER_LEVEL,
  FRUIT_POINTS,
  MAX_DT,
  MAX_OBSTACLES,
  MAX_QUEUED_TURNS,
  OBSTACLES_PER_LEVEL,
  FLASH_DURATION,
  ROWS,
  SKINS,
  type Skin,
  START_HEAD,
  START_LENGTH,
  WIN_BONUS,
} from "./constants";
import {
  type Cell,
  type Dir,
  type Flash,
  type Fruit,
  DIR_VEC,
  FRUIT_KINDS,
  drawFlashes,
  drawFruit,
  drawSnake,
  freeCells,
  isOpposite,
  pickRandom,
  placeObstacles,
  stepInterval,
} from "./entities";
import { createSpriteCache } from "./sprites";

export type SnakeStats = {
  score: number;
  length: number; // empieza en 3
  level: number; // empieza en 1, sin máximo
};

export type SnakeCallbacks = {
  /** Solo cuando cambia score, length o level; nunca en cada frame. */
  onStats(stats: SnakeStats): void;
  /** Una vez por partida: al chocar, al ganar o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type SnakeEngine = {
  pause(): void; // detiene update e input; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // nivel 1, score 0, longitud 3, sin obstáculos, fase ready
  setSkin(id: SkinId): void; // cambia la apariencia sin reiniciar
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

type Phase = "ready" | "playing" | "gameover";

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("input, textarea");
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
  initialSkin: SkinId = DEFAULT_SKIN,
): SnakeEngine {
  const ctx = canvas.getContext("2d")!;

  // ── Estado ────────────────────────────────────────────────────────────────
  let snake: Cell[] = []; // índice 0 = cabeza
  let dir: Dir = "right";
  let turnQueue: Dir[] = [];
  let fruit: Fruit | null = null;
  let obstacles: Cell[] = [];
  let flashes: Flash[] = [];
  let score = 0;
  let level = 1;
  let fruitsEaten = 0;
  let stepAcc = 0;
  let phase: Phase = "ready";
  let paused = false;
  let crashed = false;
  let lastTime: number | null = null;
  let rafId = 0;
  let gameOverFired = false;
  let lastEmitted: SnakeStats | null = null;
  let skin: Skin = SKINS[initialSkin];
  let sprites = createSpriteCache(skin);

  function emitStats() {
    const length = snake.length;
    if (
      lastEmitted &&
      lastEmitted.score === score &&
      lastEmitted.length === length &&
      lastEmitted.level === level
    )
      return;
    lastEmitted = { score, length, level };
    callbacks.onStats({ ...lastEmitted });
  }

  function gameOver() {
    phase = "gameover";
    turnQueue = [];
    if (gameOverFired) return;
    gameOverFired = true;
    callbacks.onGameOver(score);
  }

  // ── Reglas ────────────────────────────────────────────────────────────────
  /** Coloca la fruta en una celda libre. Devuelve false si no queda ninguna. */
  function spawnFruit(): boolean {
    const cell = pickRandom(freeCells(snake, obstacles));
    if (!cell) {
      fruit = null;
      return false;
    }
    fruit = { ...cell, kind: pickRandom(FRUIT_KINDS)! };
    return true;
  }

  /** Orden: crecer (ya hecho) → puntuar → subir de nivel → obstáculos → fruta nueva. */
  function eat(eaten: Fruit) {
    flashes.push({
      x: eaten.x * CELL + CELL / 2,
      y: eaten.y * CELL + CELL / 2,
      kind: eaten.kind,
      elapsed: 0,
    });
    score += FRUIT_POINTS * level;
    fruitsEaten++;

    if (fruitsEaten % FRUITS_PER_LEVEL === 0) {
      level++;
      const count = Math.min(
        OBSTACLES_PER_LEVEL,
        MAX_OBSTACLES - obstacles.length,
      );
      if (count > 0) {
        obstacles = obstacles.concat(
          placeObstacles(count, snake, dir, null, obstacles),
        );
      }
    }

    if (!spawnFruit()) {
      score += WIN_BONUS;
      gameOver();
    }
  }

  /** Un paso de una celda. Devuelve false si la partida termina. */
  function step(): boolean {
    const next = turnQueue.shift();
    if (next) dir = next;

    const head = snake[0];
    const v = DIR_VEC[dir];
    const newHead = { x: head.x + v.x, y: head.y + v.y };
    const grows = fruit !== null && sameCell(newHead, fruit);

    // La cola se mueve en este paso salvo que la serpiente crezca.
    const body = grows ? snake : snake.slice(0, -1);
    const hit =
      newHead.x < 0 ||
      newHead.x >= COLS ||
      newHead.y < 0 ||
      newHead.y >= ROWS ||
      obstacles.some((o) => sameCell(o, newHead)) ||
      body.some((s) => sameCell(s, newHead));

    if (hit) {
      // No avanza; la cabeza se dibuja en magenta en el último frame.
      crashed = true;
      gameOver();
      return false;
    }

    snake.unshift(newHead);
    if (grows) {
      eat(fruit!);
      return phase === "playing";
    }
    snake.pop();
    return true;
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    const d = KEY_DIRS[e.code];
    if (!d) return;
    if (isTypingTarget(e.target)) return;
    // Con la partida acabada, el modal necesita el teclado para sus botones.
    if (phase === "gameover") return;
    e.preventDefault();
    if (paused) return;

    if (phase === "ready") {
      // La primera tecla que no sea un giro de 180° arranca la partida.
      if (isOpposite(d, dir)) return;
      dir = d;
      turnQueue = [];
      stepAcc = 0;
      phase = "playing";
      return;
    }

    if (turnQueue.length >= MAX_QUEUED_TURNS) return;
    const last = turnQueue.length > 0 ? turnQueue[turnQueue.length - 1] : dir;
    if (d === last || isOpposite(d, last)) return;
    turnQueue.push(d);
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (phase === "playing") {
      stepAcc += dt;
      while (phase === "playing") {
        const interval = stepInterval(level);
        if (stepAcc < interval) break;
        stepAcc -= interval;
        if (!step()) break;
      }
    }

    // Destellos: avanzan con dt real, también entre pasos.
    for (const f of flashes) f.elapsed += dt;
    flashes = flashes.filter((f) => f.elapsed < FLASH_DURATION);

    emitStats();
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function draw() {
    ctx.drawImage(sprites.board, 0, 0);
    if (obstacles.length > 0) ctx.drawImage(sprites.obstacles(obstacles), 0, 0);
    // Sin glow no hay nada que ahorrar, y el sprite alteraría los bordes de
    // medio píxel de la fruta pixelada.
    if (fruit && skin.glowFruit > 0) {
      const { canvas: image, pad } = sprites.fruit(fruit.kind);
      ctx.drawImage(image, fruit.x * CELL - pad, fruit.y * CELL - pad);
    } else if (fruit) drawFruit(ctx, fruit, skin);
    drawFlashes(ctx, flashes, skin, sprites);
    drawSnake(ctx, snake, crashed, skin, sprites);
  }

  // ── Bucle ─────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    // En pausa o tras el game over el último frame queda dibujado (el choque
    // se dibuja en el mismo frame en que ocurre, con la cabeza en magenta).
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
    snake = Array.from({ length: START_LENGTH }, (_, i) => ({
      x: START_HEAD.x - i,
      y: START_HEAD.y,
    }));
    dir = "right";
    turnQueue = [];
    obstacles = [];
    flashes = [];
    score = 0;
    level = 1;
    fruitsEaten = 0;
    stepAcc = 0;
    phase = "ready";
    paused = false;
    crashed = false;
    lastTime = null;
    gameOverFired = false;
    lastEmitted = null;
    spawnFruit();
    emitStats();
    draw();
  }

  window.addEventListener("keydown", onKeyDown);
  reset();
  rafId = requestAnimationFrame(loop);

  return {
    pause() {
      paused = true;
      turnQueue = [];
    },
    resume() {
      if (!paused) return;
      lastTime = null;
      paused = false;
    },
    restart() {
      reset();
    },
    setSkin(id) {
      skin = SKINS[id];
      sprites = createSpriteCache(skin);
      draw(); // repinta también en pausa o tras el game over
    },
    end() {
      gameOver();
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
