import {
  CELL,
  COLS,
  FLASH_DURATION,
  FLASH_R_FROM,
  FLASH_R_TO,
  H,
  ROWS,
  SAFE_AHEAD,
  SAFE_RADIUS,
  STEP_BASE,
  STEP_DEC,
  STEP_MIN,
  W,
  type Skin,
} from "./constants";
import type { Sprite, SpriteCache } from "./sprites";

export type Dir = "up" | "down" | "left" | "right";
export type Cell = { x: number; y: number }; // columna 0–31, fila 0–23
export type FruitKind = "apple" | "lemon" | "berry" | "cherry";
export type Fruit = Cell & { kind: FruitKind };
export type Flash = { x: number; y: number; kind: FruitKind; elapsed: number }; // centro en px, elapsed en s

export const FRUIT_KINDS: readonly FruitKind[] = [
  "apple",
  "lemon",
  "berry",
  "cherry",
];

export const DIR_VEC: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

/** Segundos por paso en el nivel `level`: max(0,06, 0,14 − 0,01 × (nivel − 1)). */
export function stepInterval(level: number): number {
  return Math.max(STEP_MIN, STEP_BASE - STEP_DEC * (level - 1));
}

export function isOpposite(a: Dir, b: Dir): boolean {
  return OPPOSITE[a] === b;
}

const key = (c: Cell) => c.y * COLS + c.x;

/** Celdas de la rejilla que no ocupa ninguna de las listas `taken`. */
export function freeCells(...taken: readonly (readonly Cell[])[]): Cell[] {
  const used = new Set<number>();
  for (const list of taken) for (const c of list) used.add(key(c));
  const out: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!used.has(y * COLS + x)) out.push({ x, y });
    }
  }
  return out;
}

/** Elige al azar una celda de la lista (o null si está vacía). */
export function pickRandom<T>(list: readonly T[]): T | null {
  if (list.length === 0) return null;
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Devuelve hasta `count` obstáculos nuevos en celdas libres, fuera de la
 * serpiente, la fruta y los obstáculos existentes, y fuera de la zona segura:
 * Manhattan ≤ SAFE_RADIUS de la cabeza o las SAFE_AHEAD celdas delante de ella.
 */
export function placeObstacles(
  count: number,
  snake: readonly Cell[],
  dir: Dir,
  fruit: Cell | null,
  obstacles: readonly Cell[],
): Cell[] {
  const head = snake[0];
  const v = DIR_VEC[dir];
  const ahead = new Set<number>();
  for (let i = 1; i <= SAFE_AHEAD; i++) {
    ahead.add(key({ x: head.x + v.x * i, y: head.y + v.y * i }));
  }
  const valid = freeCells(snake, obstacles, fruit ? [fruit] : []).filter(
    (c) =>
      Math.abs(c.x - head.x) + Math.abs(c.y - head.y) > SAFE_RADIUS &&
      !ahead.has(key(c)),
  );
  const added: Cell[] = [];
  while (added.length < count && valid.length > 0) {
    const i = Math.floor(Math.random() * valid.length);
    added.push(valid[i]);
    valid.splice(i, 1);
  }
  return added;
}

// ---------------------------------------------------------------- dibujo

export function drawGrid(ctx: CanvasRenderingContext2D, skin: Skin): void {
  ctx.fillStyle = skin.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = skin.grid;
  ctx.lineWidth = skin.gridLine;
  ctx.beginPath();
  for (let x = 1; x < COLS; x++) {
    ctx.moveTo(x * CELL + 0.5, 0);
    ctx.lineTo(x * CELL + 0.5, H);
  }
  for (let y = 1; y < ROWS; y++) {
    ctx.moveTo(0, y * CELL + 0.5);
    ctx.lineTo(W, y * CELL + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = skin.frame;
  ctx.lineWidth = skin.frameLine;
  ctx.strokeRect(
    skin.frameLine / 2,
    skin.frameLine / 2,
    W - skin.frameLine,
    H - skin.frameLine,
  );
}

const SEG_MARGIN = 2;
const SEG_RADIUS = 5;

export function segmentPath(
  ctx: CanvasRenderingContext2D,
  c: Cell,
  skin: Skin,
): void {
  ctx.beginPath();
  ctx.roundRect(
    c.x * CELL + SEG_MARGIN,
    c.y * CELL + SEG_MARGIN,
    CELL - SEG_MARGIN * 2,
    CELL - SEG_MARGIN * 2,
    skin.pixelated ? 0 : SEG_RADIUS,
  );
}

/**
 * Cuerpo con glow suave y opacidad 1 → 0,35 hacia la cola; cabeza con glow
 * fuerte. El halo de cada segmento se copia antes de rellenarlo.
 */
export function drawSnake(
  ctx: CanvasRenderingContext2D,
  snake: readonly Cell[],
  crashed: boolean,
  skin: Skin,
  sprites: SpriteCache,
): void {
  const halo = (glow: Sprite | null, c: Cell) => {
    if (glow)
      ctx.drawImage(glow.canvas, c.x * CELL - glow.pad, c.y * CELL - glow.pad);
  };
  ctx.save();

  // Cuerpo: el mismo halo para todos los segmentos.
  ctx.fillStyle = skin.body;
  const bodyGlow = sprites.segmentGlow(skin.body, skin.glowBody);
  const n = snake.length;
  for (let i = n - 1; i >= 1; i--) {
    const t = n > 2 ? (i - 1) / (n - 2) : 0; // 0 junto a la cabeza, 1 en la cola
    ctx.globalAlpha = 1 - skin.tailFade * t;
    halo(bodyGlow, snake[i]);
    segmentPath(ctx, snake[i], skin);
    ctx.fill();
  }

  // Cabeza.
  const head = snake[0];
  const color = crashed ? skin.crash : skin.head;
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  halo(sprites.segmentGlow(color, skin.glowHead), head);
  segmentPath(ctx, head, skin);
  ctx.fill();

  ctx.restore();
}

const PIXEL_SPRITES: Record<FruitKind, readonly string[]> = {
  apple: [".....g.", "..rrrg.", ".rrrrr.", ".rrrrr.", ".rrrrr.", "..rrr.."],
  lemon: ["..lll..", ".lllll.", "lllllll", ".lllll.", "..lll.."],
  berry: [".b...b.", "bbb.bbb", ".b...b.", "...b...", "..bbb..", "...b..."],
  cherry: ["...cc..", "..c..c.", ".c....c", "ccc..ccc", "ccc..ccc", ".c....c"],
};

/** Sprite de bloques planos (7 columnas de 3 px a escala 1) para la skin pixelada. */
function drawPixelFruit(
  ctx: CanvasRenderingContext2D,
  kind: FruitKind,
  cx: number,
  cy: number,
  u: number,
  color: string,
  leaf: string,
): void {
  const rows = PIXEL_SPRITES[kind];
  const px = 3 * u;
  const x0 = cx - 3.5 * px;
  const y0 = cy - (rows.length * px) / 2;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === ".") continue;
      ctx.fillStyle = ch === "g" ? leaf : color;
      ctx.fillRect(x0 + i * px, y0 + j * px, px, px);
    }
  });
}

export function drawFruit(
  ctx: CanvasRenderingContext2D,
  fruit: Fruit,
  skin: Skin,
): void {
  const color = skin.fruits[fruit.kind];
  const cx = fruit.x * CELL + CELL / 2;
  const cy = fruit.y * CELL + CELL / 2;
  const u = CELL / 25; // escala relativa a una celda de 25 px

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = skin.glowFruit;
  ctx.lineCap = "round";

  if (skin.pixelated) {
    drawPixelFruit(ctx, fruit.kind, cx, cy, u, color, skin.head);
    ctx.restore();
    return;
  }

  switch (fruit.kind) {
    case "apple": {
      ctx.beginPath();
      ctx.arc(cx, cy + 1.5 * u, 8 * u, 0, Math.PI * 2);
      ctx.fill();
      // Hoja.
      ctx.fillStyle = skin.head;
      ctx.shadowColor = skin.head;
      ctx.beginPath();
      ctx.ellipse(
        cx + 3 * u,
        cy - 8 * u,
        4 * u,
        2 * u,
        -Math.PI / 6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      break;
    }
    case "lemon": {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10 * u, 7 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "berry": {
      const r = 5 * u;
      const pts: [number, number][] = [
        [cx - 5 * u, cy - 3.5 * u],
        [cx + 5 * u, cy - 3.5 * u],
        [cx, cy + 4.5 * u],
      ];
      for (const [x, y] of pts) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "cherry": {
      // Tallos.
      ctx.lineWidth = skin.stemLine * u;
      ctx.beginPath();
      ctx.moveTo(cx - 5 * u, cy + 3 * u);
      ctx.quadraticCurveTo(cx - 3 * u, cy - 6 * u, cx + 2 * u, cy - 10 * u);
      ctx.moveTo(cx + 5 * u, cy + 4 * u);
      ctx.quadraticCurveTo(cx + 4 * u, cy - 5 * u, cx + 2 * u, cy - 10 * u);
      ctx.stroke();
      // Frutos.
      ctx.beginPath();
      ctx.arc(cx - 5 * u, cy + 5 * u, 5 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 5 * u, cy + 6 * u, 5 * u, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function drawObstacles(
  ctx: CanvasRenderingContext2D,
  obstacles: readonly Cell[],
  skin: Skin,
): void {
  if (obstacles.length === 0) return;
  ctx.save();
  ctx.fillStyle = skin.obstacle;
  ctx.strokeStyle = skin.obstacleEdge;
  ctx.lineWidth = skin.obstacleLine;
  ctx.shadowColor = skin.obstacleEdge;
  ctx.shadowBlur = skin.glowObstacle;
  for (const c of obstacles) {
    ctx.beginPath();
    ctx.roundRect(
      c.x * CELL + SEG_MARGIN,
      c.y * CELL + SEG_MARGIN,
      CELL - SEG_MARGIN * 2,
      CELL - SEG_MARGIN * 2,
      skin.pixelated ? 0 : 2,
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Anillo que crece de 0,5 a 1,5 celdas de radio y se desvanece en FLASH_DURATION. */
export function drawFlashes(
  ctx: CanvasRenderingContext2D,
  flashes: readonly Flash[],
  skin: Skin,
  sprites: SpriteCache,
): void {
  if (flashes.length === 0) return;
  ctx.save();
  ctx.lineWidth = skin.flashLine;
  for (const f of flashes) {
    const t = Math.min(1, f.elapsed / FLASH_DURATION);
    const r = (FLASH_R_FROM + (FLASH_R_TO - FLASH_R_FROM) * t) * CELL;
    ctx.globalAlpha = 1 - t;
    const color = skin.fruits[f.kind];
    const glow = sprites.flashGlow(color, r);
    if (glow) ctx.drawImage(glow.canvas, f.x - glow.pad, f.y - glow.pad);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
