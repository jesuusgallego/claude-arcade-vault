import {
  BASE_DROP,
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  DROP_STEP,
  GHOST_ALPHA,
  H,
  HARD_DROP_POINTS,
  KICKS,
  LINE_SCORES,
  LINES_PER_LEVEL,
  MAX_DT,
  MIN_DROP,
  NEXT_CELLS,
  NEXT_X,
  NEXT_Y,
  ROWS,
  SKINS,
  SOFT_DROP_POINTS,
  W,
} from "./constants";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import {
  type Board,
  type Piece,
  clearLines,
  collide,
  createBoard,
  drawBlock,
  ghostY,
  merge,
  randomPiece,
  rotateCW,
} from "./entities";

export type BlockfallStats = {
  score: number;
  lines: number; // líneas limpiadas en la partida, empieza en 0
  level: number; // floor(lines / 10) + 1, empieza en 1
};

export type BlockfallCallbacks = {
  /** Solo cuando cambia score, lines o level; nunca en cada frame. */
  onStats(stats: BlockfallStats): void;
  /** Una vez por partida: al aparecer una pieza bloqueada o al llamar a end(). */
  onGameOver(finalScore: number): void;
};

export type BlockfallEngine = {
  pause(): void; // detiene caída e input; el último frame queda dibujado
  resume(): void; // reanuda sin salto de dt (reinicia lastTime)
  restart(): void; // tablero vacío, score 0, lines 0, level 1
  setSkin(id: SkinId): void; // cambia la apariencia en caliente, sin reiniciar
  end(): void; // fuerza game over y llama a onGameOver (idempotente)
  destroy(): void; // cancela rAF y quita listeners
};

type BlockfallStatus = "playing" | "paused" | "gameover";

const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyX",
  "Space",
]);

const NEXT_SIZE = NEXT_CELLS * BLOCK; // 120 px

function dropIntervalFor(level: number): number {
  return Math.max(MIN_DROP, BASE_DROP - (level - 1) * DROP_STEP);
}

export function createBlockfallEngine(
  canvas: HTMLCanvasElement,
  callbacks: BlockfallCallbacks,
  initialSkin: SkinId = DEFAULT_SKIN,
): BlockfallEngine {
  const ctx = canvas.getContext("2d")!;

  // ── Estado ────────────────────────────────────────────────────────────────
  let board: Board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropAccum = 0;
  let dropInterval = dropIntervalFor(1);
  let lastTime: number | null = null;
  let rafId = 0;
  let status: BlockfallStatus = "playing";
  let gameOverFired = false;
  let lastEmitted: BlockfallStats | null = null;
  let skin = SKINS[initialSkin];

  function emitStats() {
    if (
      lastEmitted &&
      lastEmitted.score === score &&
      lastEmitted.lines === lines &&
      lastEmitted.level === level
    )
      return;
    lastEmitted = { score, lines, level };
    callbacks.onStats({ ...lastEmitted });
  }

  function gameOver() {
    status = "gameover";
    if (gameOverFired) return;
    gameOverFired = true;
    callbacks.onGameOver(score);
  }

  // ── Reglas ────────────────────────────────────────────────────────────────
  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(board, current.shape, current.x, current.y)) gameOver();
  }

  function lockPiece() {
    board = merge(board, current);
    const result = clearLines(board);
    board = result.board;
    if (result.cleared) {
      lines += result.cleared;
      score += (LINE_SCORES[result.cleared] ?? 0) * level;
      level = Math.floor(lines / LINES_PER_LEVEL) + 1;
      dropInterval = dropIntervalFor(level);
    }
    spawn();
  }

  function move(dx: number) {
    if (!collide(board, current.shape, current.x + dx, current.y))
      current.x += dx;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (!collide(board, rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function softDrop() {
    if (!collide(board, current.shape, current.x, current.y + 1)) {
      current.y++;
      score += SOFT_DROP_POINTS;
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    const gy = ghostY(board, current);
    score += (gy - current.y) * HARD_DROP_POINTS;
    current.y = gy;
    lockPiece();
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (!GAME_KEYS.has(e.code)) return;
    const target = e.target;
    if (target instanceof Element && target.closest("input, textarea")) return;
    // Con la partida acabada, el modal necesita Espacio para sus botones.
    if (status === "gameover") return;
    e.preventDefault();
    if (status !== "playing") return;

    switch (e.code) {
      case "ArrowLeft":
        move(-1);
        break;
      case "ArrowRight":
        move(1);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        hardDrop();
        break;
    }
    emitStats();
    draw();
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dt: number) {
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(board, current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
      emitStats();
    }
  }

  // ── Draw ──────────────────────────────────────────────────────────────────
  function drawFrame(x: number, y: number, w: number, h: number) {
    ctx.save();
    ctx.strokeStyle = skin.frame;
    ctx.lineWidth = skin.lineWidth;
    ctx.shadowColor = skin.frame;
    ctx.shadowBlur = skin.glow;
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    ctx.restore();
  }

  function drawGrid() {
    ctx.strokeStyle = skin.grid;
    ctx.lineWidth = skin.gridLineWidth;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      const x = BOARD_X + c * BLOCK + 0.5;
      ctx.moveTo(x, BOARD_Y);
      ctx.lineTo(x, BOARD_Y + ROWS * BLOCK);
    }
    for (let r = 1; r < ROWS; r++) {
      const y = BOARD_Y + r * BLOCK + 0.5;
      ctx.moveTo(BOARD_X, y);
      ctx.lineTo(BOARD_X + COLS * BLOCK, y);
    }
    ctx.stroke();
  }

  function drawPiece(piece: Piece, y: number, alpha: number, glow: boolean) {
    const color = skin.pieces[piece.type];
    for (let r = 0; r < piece.shape.length; r++)
      for (let c = 0; c < piece.shape[r].length; c++) {
        const type = piece.shape[r][c];
        if (!type || y + r < 0) continue;
        if (glow && skin.pieceGlow > 0) {
          ctx.shadowColor = color;
          ctx.shadowBlur = skin.pieceGlow;
        }
        drawBlock(
          ctx,
          skin,
          BOARD_X + (piece.x + c) * BLOCK,
          BOARD_Y + (y + r) * BLOCK,
          type,
          BLOCK,
          alpha,
        );
      }
    ctx.shadowBlur = 0;
  }

  function drawNext() {
    drawFrame(NEXT_X, NEXT_Y, NEXT_SIZE, NEXT_SIZE);

    ctx.fillStyle = skin.label;
    ctx.font = skin.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("SIGUIENTE", NEXT_X + NEXT_SIZE / 2, NEXT_Y - 12);

    const shape = next.shape;
    const offX = Math.floor((NEXT_CELLS - shape[0].length) / 2);
    const offY = Math.floor((NEXT_CELLS - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        drawBlock(
          ctx,
          skin,
          NEXT_X + (offX + c) * BLOCK,
          NEXT_Y + (offY + r) * BLOCK,
          shape[r][c],
          BLOCK,
        );
  }

  function draw() {
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = skin.bg;
    ctx.fillRect(0, 0, W, H);

    drawGrid();
    drawFrame(BOARD_X, BOARD_Y, COLS * BLOCK, ROWS * BLOCK);

    // Bloques fijados: sin glow.
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        drawBlock(
          ctx,
          skin,
          BOARD_X + c * BLOCK,
          BOARD_Y + r * BLOCK,
          board[r][c],
          BLOCK,
        );

    if (status !== "gameover") {
      drawPiece(current, ghostY(board, current), GHOST_ALPHA, false);
      drawPiece(current, current.y, 1, true);
    }

    drawNext();
  }

  // ── Bucle ─────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    if (status !== "playing") {
      lastTime = null;
      return;
    }
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    update(dt);
    draw();
  }

  function reset() {
    board = createBoard();
    next = randomPiece();
    current = randomPiece();
    score = 0;
    lines = 0;
    level = 1;
    dropAccum = 0;
    dropInterval = dropIntervalFor(1);
    lastTime = null;
    status = "playing";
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
      if (status === "playing") status = "paused";
    },
    resume() {
      if (status !== "paused") return;
      lastTime = null;
      status = "playing";
    },
    restart() {
      reset();
    },
    setSkin(id) {
      skin = SKINS[id];
      draw();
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
