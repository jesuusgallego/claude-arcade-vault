// Capas estáticas y sprites pre-renderizados de BLOCKFALL: el glow de los marcos
// y de la pieza activa se calcula una vez en canvas ocultos y en cada frame solo
// se copia con drawImage.

import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  H,
  NEXT_CELLS,
  NEXT_X,
  NEXT_Y,
  ROWS,
  W,
  type Skin,
} from "./constants";
import { type Piece, drawBlock, drawFrame, drawGrid } from "./entities";

export type Layer = { canvas: HTMLCanvasElement; x: number; y: number };

export type SpriteCache = {
  /** Fondo, rejilla y borde del pozo. */
  board: HTMLCanvasElement; // W × H
  /** Borde de SIGUIENTE, sobre transparente; va encima de la pieza. */
  nextPanel: Layer;
  /** Pieza activa con su glow; `x` e `y` son el margen respecto a su matriz. */
  piece(piece: Piece): Layer;
};

const NEXT_SIZE = NEXT_CELLS * BLOCK; // 120 px

function createLayer(
  width: number,
  height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")!];
}

/** Caché de una skin; al cambiar de skin se descarta entera. */
export function createSpriteCache(skin: Skin): SpriteCache {
  const [board, boardCtx] = createLayer(W, H);
  boardCtx.fillStyle = skin.bg;
  boardCtx.fillRect(0, 0, W, H);
  drawGrid(boardCtx, skin);
  drawFrame(boardCtx, skin, BOARD_X, BOARD_Y, COLS * BLOCK, ROWS * BLOCK);

  // La sombra de canvas se desvanece a ~1,5 veces su shadowBlur.
  const panelPad = Math.ceil(skin.glow * 1.5 + skin.lineWidth);
  const panelSize = NEXT_SIZE + panelPad * 2;
  const panelX = NEXT_X - panelPad;
  const panelY = NEXT_Y - panelPad;
  const [panel, panelCtx] = createLayer(panelSize, panelSize);
  panelCtx.translate(-panelX, -panelY);
  drawFrame(panelCtx, skin, NEXT_X, NEXT_Y, NEXT_SIZE, NEXT_SIZE);

  const pieces = new Map<string, Layer>();
  const piecePad = Math.ceil(skin.pieceGlow * 1.5);

  return {
    board,
    nextPanel: { canvas: panel, x: panelX, y: panelY },
    piece({ type, shape }) {
      const key = `${type}:${shape.join(";")}`;
      let cached = pieces.get(key);
      if (!cached) {
        const [canvas, ctx] = createLayer(
          shape[0].length * BLOCK + piecePad * 2,
          shape.length * BLOCK + piecePad * 2,
        );
        for (let r = 0; r < shape.length; r++)
          for (let c = 0; c < shape[r].length; c++) {
            if (!shape[r][c]) continue;
            if (skin.pieceGlow > 0) {
              ctx.shadowColor = skin.pieces[type];
              ctx.shadowBlur = skin.pieceGlow;
            }
            drawBlock(
              ctx,
              skin,
              piecePad + c * BLOCK,
              piecePad + r * BLOCK,
              shape[r][c],
              BLOCK,
            );
          }
        cached = { canvas, x: piecePad, y: piecePad };
        pieces.set(key, cached);
      }
      return cached;
    },
  };
}
