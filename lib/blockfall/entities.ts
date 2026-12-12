import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  PIECES,
  PIECE_TYPES,
  ROWS,
  type Skin,
} from "./constants";

/** ROWS × COLS; 0 = vacía, 1–8 = tipo de pieza. */
export type Board = number[][];
export type Shape = number[][];
export type Piece = { type: number; shape: Shape; x: number; y: number };

export function createBoard(): Board {
  return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
}

/** Pieza aleatoria (aleatorio puro, 8 tipos equiprobables) centrada arriba. */
export function randomPiece(): Piece {
  const type = Math.floor(Math.random() * PIECE_TYPES) + 1;
  const shape = PIECES[type].map((row) => [...row]);
  return {
    type,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}

/** ¿La forma colocada en (ox, oy) se sale del pozo o pisa un bloque? */
export function collide(
  board: Board,
  shape: Shape,
  ox: number,
  oy: number,
): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

/** Rotación horaria: transposición + inversión. */
export function rotateCW(shape: Shape): Shape {
  const rows = shape.length;
  const cols = shape[0].length;
  const result: Shape = Array.from({ length: cols }, () =>
    new Array<number>(rows).fill(0),
  );
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

/** Devuelve un tablero nuevo con la pieza fundida. */
export function merge(board: Board, piece: Piece): Board {
  const next = board.map((row) => [...row]);
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++) {
      const y = piece.y + r;
      if (piece.shape[r][c] && y >= 0) next[y][piece.x + c] = piece.shape[r][c];
    }
  return next;
}

/** Quita las filas completas; las de arriba bajan. */
export function clearLines(board: Board): { board: Board; cleared: number } {
  const kept = board.filter((row) => row.some((v) => v === 0));
  const cleared = ROWS - kept.length;
  const empty = Array.from({ length: cleared }, () =>
    new Array<number>(COLS).fill(0),
  );
  return { board: [...empty, ...kept.map((row) => [...row])], cleared };
}

/** Fila en la que aterrizaría la pieza (posición de la fantasma). */
export function ghostY(board: Board, piece: Piece): number {
  let gy = piece.y;
  while (!collide(board, piece.shape, piece.x, gy + 1)) gy++;
  return gy;
}

/**
 * Dibuja un bloque en (px, py) en píxeles del canvas lógico, con el brillo
 * superior (y el borde oscuro en skins pixeladas) que define la skin.
 * El glow (`shadowBlur`) lo decide quien llama.
 */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  px: number,
  py: number,
  type: number,
  size: number,
  alpha = 1,
): void {
  if (!type) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = skin.pieces[type];
  ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
  ctx.shadowBlur = 0;
  if (skin.edgeWidth > 0) {
    ctx.strokeStyle = skin.edge;
    ctx.lineWidth = skin.edgeWidth;
    ctx.strokeRect(
      px + 1 + skin.edgeWidth / 2,
      py + 1 + skin.edgeWidth / 2,
      size - 2 - skin.edgeWidth,
      size - 2 - skin.edgeWidth,
    );
  }
  if (skin.highlightHeight > 0) {
    ctx.fillStyle = skin.highlight;
    ctx.fillRect(px + 1, py + 1, size - 2, skin.highlightHeight);
  }
  ctx.globalAlpha = 1;
}

/** Borde de un recuadro (pozo o SIGUIENTE) con el glow de la skin. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  ctx.strokeStyle = skin.frame;
  ctx.lineWidth = skin.lineWidth;
  ctx.shadowColor = skin.frame;
  ctx.shadowBlur = skin.glow;
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
  ctx.restore();
}

/** Rejilla interior del pozo. */
export function drawGrid(ctx: CanvasRenderingContext2D, skin: Skin): void {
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
