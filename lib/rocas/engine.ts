import {
  H,
  PALETTE,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  W,
} from "./constants";
import {
  Asteroid,
  Bullet,
  Particle,
  PowerUp,
  Ship,
  dist,
  rand,
  type KeyState,
} from "./entities";

// ── API pública ───────────────────────────────────────────────────────────────

export type RocasStats = {
  score: number;
  lives: number; // 0..3
  level: number; // empieza en 1
  tripleShot: number; // segundos restantes de 3x, redondeado a 0.1; 0 = inactivo
};

export type RocasCallbacks = {
  /** Solo se llama cuando cambia algún valor de RocasStats, no en cada frame. */
  onStats(stats: RocasStats): void;
  /** Una vez por partida: al perder la última vida o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type RocasEngine = {
  pause(): void; // detiene update; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt
  restart(): void; // partida nueva: score 0, 3 vidas, nivel 1
  end(): void; // fuerza game over y llama onGameOver
  destroy(): void; // cancela requestAnimationFrame y quita listeners de teclado
};

type RocasStatus = "playing" | "dead" | "gameover";

/** Teclas que usa el juego: se les hace preventDefault para que no desplacen la página. */
const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space"]);

function isTextInput(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
}

export function createRocasEngine(
  canvas: HTMLCanvasElement,
  callbacks: RocasCallbacks,
): RocasEngine {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("ROCAS: el canvas no tiene contexto 2D");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  canvas.width = W;
  canvas.height = H;

  // ── Estado ──────────────────────────────────────────────────────────────────

  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let status: RocasStatus = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;

  let paused = false;
  let destroyed = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: RocasStats | null = null;
  let gameOverNotified = false;

  // ── Input ───────────────────────────────────────────────────────────────────

  const keys: KeyState = {};
  const justPressed: KeyState = {};

  function pressed(code: string) {
    const val = justPressed[code];
    justPressed[code] = false;
    return !!val;
  }

  function clearInput() {
    for (const k of Object.keys(keys)) keys[k] = false;
    for (const k of Object.keys(justPressed)) justPressed[k] = false;
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isTextInput(e.target)) return;
    if (status === "gameover") return;
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    if (paused) return;
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  }

  function onKeyUp(e: KeyboardEvent) {
    if (!GAME_KEYS.has(e.code)) return;
    keys[e.code] = false;
  }

  // ── Lógica ──────────────────────────────────────────────────────────────────

  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = 3;
    level = 1;
    status = "playing";
    deadTimer = 0;
    gameOverNotified = false;
    spawnAsteroids(4);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function gameOver() {
    status = "gameover";
    clearInput();
    if (gameOverNotified) return;
    gameOverNotified = true;
    emitStats();
    callbacks.onGameOver(score);
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      gameOver();
    } else {
      status = "dead";
      deadTimer = 2;
    }
  }

  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  function update(dt: number) {
    if (status === "gameover") {
      updateParticles(dt);
      return;
    }

    if (status === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        status = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar
    if (pressed("Space")) bullets.push(...ship.tryShoot());

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    updateParticles(dt);
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    // Nave vs power-up
    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }
    powerUps = powerUps.filter((p) => !p.dead);

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (status === "playing" && asteroids.length === 0) nextLevel();
  }

  // ── Stats ───────────────────────────────────────────────────────────────────

  function emitStats() {
    const stats: RocasStats = {
      score,
      lives: Math.max(0, lives),
      level,
      tripleShot: Math.round(ship.tripleShot * 10) / 10,
    };
    if (
      lastStats &&
      lastStats.score === stats.score &&
      lastStats.lives === stats.lives &&
      lastStats.level === stats.level &&
      lastStats.tripleShot === stats.tripleShot
    ) {
      return;
    }
    lastStats = stats;
    callbacks.onStats(stats);
  }

  // ── Draw (sin HUD ni overlay: la UI React se encarga) ───────────────────────

  function draw() {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx));
    asteroids.forEach((a) => a.draw(ctx));
    powerUps.forEach((p) => p.draw(ctx));
    bullets.forEach((b) => b.draw(ctx));
    ship.draw(ctx);
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────

  function loop(ts: number) {
    rafId = null;
    if (destroyed || paused) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    emitStats();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (destroyed || paused || rafId !== null) return;
    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  // ── Arranque ────────────────────────────────────────────────────────────────

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearInput);

  initGame();
  emitStats();
  draw();
  start();

  return {
    pause() {
      if (destroyed || paused) return;
      paused = true;
      stop();
      clearInput();
    },
    resume() {
      if (destroyed || !paused) return;
      paused = false;
      start();
    },
    restart() {
      if (destroyed) return;
      clearInput();
      initGame();
      emitStats();
      draw();
      start();
    },
    end() {
      if (destroyed) return;
      gameOver();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stop();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInput);
    },
  };
}
