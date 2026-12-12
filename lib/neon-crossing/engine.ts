import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import {
  COLS,
  DEATH_DURATION,
  GOAL_POINTS,
  GOAL_ROW,
  JUMP_DURATION,
  MAX_DT,
  RIVER_ROWS,
  ROUND_POINTS,
  ROWS,
  ROW_POINTS,
  SKINS,
  START,
  START_LIVES,
  TIME_POINTS,
  type Skin,
} from "./constants";
import {
  DIR_VEC,
  type Dir,
  type Frog,
  type Jump,
  FROG_EXTEND_STEPS,
  drawDeath,
  drawLanes,
  drawReflections,
  findSupport,
  goalIndexAt,
  hitsVehicle,
  isOutOfBoard,
  laneAt,
  speedFactor,
  stampFrog,
  timeLimit,
} from "./entities";
import { createSpriteCache } from "./sprites";

export type NeonCrossingStats = {
  score: number;
  lives: number; // empieza en 3
  level: number; // empieza en 1, sin máximo
  time: number; // segundos restantes, redondeados hacia arriba
};

export type NeonCrossingCallbacks = {
  /** Solo cuando cambia algún valor; nunca en cada frame. */
  onStats(stats: NeonCrossingStats): void;
  /** Una vez por partida: al perder o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type NeonCrossingEngine = {
  pause(): void; // detiene update e input; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // partida nueva en fase ready
  setSkin(id: SkinId): void; // cambia la apariencia sin reiniciar
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

type Phase = "ready" | "playing" | "dying" | "gameover";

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

function isRiverRow(row: number): boolean {
  return (RIVER_ROWS as readonly number[]).includes(row);
}

export function createNeonCrossingEngine(
  canvas: HTMLCanvasElement,
  callbacks: NeonCrossingCallbacks,
  initialSkin: SkinId = DEFAULT_SKIN,
): NeonCrossingEngine {
  const ctx = canvas.getContext("2d")!;

  // ── Estado ────────────────────────────────────────────────────────────────
  let frog: Frog = { ...START };
  let facing: Dir = "up";
  let jump: Jump | null = null;
  let queuedDir: Dir | null = null;
  let goals: boolean[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let timeLeft = 0;
  let bestRow: number = START.row; // fila más alta alcanzada en la ronda
  let clock = 0; // s reales: ciclo de inmersión y reflejos
  let distance = 0; // s × factor de nivel: recorrido de los carriles
  let phase: Phase = "ready";
  let paused = false;
  let dyingElapsed = 0;
  let lastTime: number | null = null;
  let rafId = 0;
  let gameOverFired = false;
  let lastEmitted: NeonCrossingStats | null = null;
  let skin: Skin = SKINS[initialSkin];
  let sprites = createSpriteCache(skin);

  function emitStats() {
    const time = Math.max(0, Math.ceil(timeLeft));
    if (
      lastEmitted &&
      lastEmitted.score === score &&
      lastEmitted.lives === lives &&
      lastEmitted.level === level &&
      lastEmitted.time === time
    )
      return;
    lastEmitted = { score, lives, level, time };
    callbacks.onStats({ ...lastEmitted });
  }

  function gameOver() {
    phase = "gameover";
    queuedDir = null;
    if (gameOverFired) return;
    gameOverFired = true;
    callbacks.onGameOver(score);
  }

  // ── Reglas ────────────────────────────────────────────────────────────────
  /** Devuelve la rana a la salida con el tiempo del intento completo. */
  function respawn() {
    frog = { ...START };
    facing = "up";
    jump = null;
    queuedDir = null;
    timeLeft = timeLimit(level);
  }

  function die() {
    phase = "dying";
    lives--;
    jump = null;
    queuedDir = null;
    dyingElapsed = 0;
  }

  function startJump(dir: Dir) {
    const v = DIR_VEC[dir];
    const row = frog.row + v.row;
    const x = frog.x + v.x;
    const col = Math.round(x);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;

    facing = dir;
    phase = "playing";
    // Fuera del canal la rana vuelve a alinearse con las columnas.
    jump = {
      from: { ...frog },
      to: { x: isRiverRow(row) ? x : col, row },
      elapsed: 0,
    };
  }

  /** Puntúa las filas que se alcanzan por primera vez en la ronda. */
  function scoreRow(row: number) {
    if (row >= bestRow) return;
    score += ROW_POINTS * (bestRow - row);
    bestRow = row;
  }

  function reachGoal() {
    const goal = goalIndexAt(frog.x);
    if (goal === -1 || goals[goal]) {
      die();
      return;
    }
    scoreRow(frog.row);
    goals[goal] = true;
    score += GOAL_POINTS + TIME_POINTS * Math.floor(Math.max(0, timeLeft));
    if (goals.every(Boolean)) {
      score += ROUND_POINTS;
      level++;
      goals = goals.map(() => false);
      bestRow = START.row;
    }
    respawn();
  }

  function land(to: Frog) {
    frog = { ...to };
    jump = null;

    if (frog.row === GOAL_ROW) {
      reachGoal();
      return;
    }
    if (isRiverRow(frog.row) && !findSupport(frog, distance, clock)) {
      die();
      return;
    }
    scoreRow(frog.row);

    const next = queuedDir;
    queuedDir = null;
    if (next) startJump(next);
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    const dir = KEY_DIRS[e.code];
    if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(e.target)) return;
    // Con la partida acabada, el modal necesita el teclado para sus botones.
    if (phase === "gameover") return;
    // También con repeat, para que la página no se desplace.
    e.preventDefault();
    if (paused || e.repeat || phase === "dying") return;

    if (jump) queuedDir = dir;
    else startJump(dir);
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function updateFrog(dt: number, travelled: number) {
    if (jump) {
      jump.elapsed += dt;
      const t = Math.min(1, jump.elapsed / JUMP_DURATION);
      const { from, to } = jump;
      frog = {
        x: from.x + (to.x - from.x) * t,
        row: from.row + (to.row - from.row) * t,
      };
      if (hitsVehicle(frog, distance, clock)) die();
      else if (t >= 1) land(to);
      return;
    }

    if (isRiverRow(frog.row)) {
      // El apoyo arrastra a la rana lo mismo que se ha movido él.
      const lane = laneAt(frog.row)!;
      frog.x += lane.dir * lane.speed * travelled;
      if (isOutOfBoard(frog.x) || !findSupport(frog, distance, clock)) die();
    } else if (hitsVehicle(frog, distance, clock)) {
      die();
    }
  }

  function update(dt: number) {
    const travelled = dt * speedFactor(level);
    clock += dt;
    distance += travelled;

    if (phase === "dying") {
      dyingElapsed += dt;
      if (dyingElapsed >= DEATH_DURATION) {
        if (lives <= 0) {
          gameOver();
        } else {
          respawn();
          phase = "playing";
        }
      }
    } else if (phase === "playing") {
      timeLeft -= dt;
      updateFrog(dt, travelled);
      // updateFrog puede haber cambiado la fase o reiniciado el tiempo.
      if ((phase as Phase) === "playing" && timeLeft <= 0) die();
    }

    emitStats();
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function draw() {
    ctx.drawImage(sprites.board, 0, 0);
    drawReflections(ctx, skin, clock);
    ctx.drawImage(sprites.goals(goals), 0, 0);
    drawLanes(ctx, distance, clock, sprites);

    if (phase === "dying" || (phase === "gameover" && lives <= 0)) {
      const t = Math.min(1, dyingElapsed / DEATH_DURATION);
      drawDeath(ctx, frog.x, frog.row, t, skin);
      return;
    }
    const extend = jump
      ? Math.sin(Math.PI * Math.min(1, jump.elapsed / JUMP_DURATION))
      : 0;
    const sprite = sprites.frog(Math.round(extend * FROG_EXTEND_STEPS));
    stampFrog(ctx, frog.x, frog.row, facing, sprite);
  }

  // ── Bucle ─────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    // En pausa o tras el game over el último frame queda dibujado.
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
    level = 1;
    respawn();
    goals = [false, false, false, false, false];
    score = 0;
    lives = START_LIVES;
    bestRow = START.row;
    clock = 0;
    distance = 0;
    phase = "ready";
    paused = false;
    dyingElapsed = 0;
    lastTime = null;
    gameOverFired = false;
    lastEmitted = null;
    emitStats();
    draw();
  }

  window.addEventListener("keydown", onKeyDown);
  reset();
  rafId = requestAnimationFrame(loop);

  return {
    pause() {
      paused = true;
      queuedDir = null;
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
