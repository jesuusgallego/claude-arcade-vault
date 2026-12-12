// Capas estáticas y sprites pre-renderizados de SNAKE: cada glow se calcula una
// vez en un canvas oculto y en cada frame solo se copia con drawImage. La
// serpiente y los destellos solo guardan el halo (cambian de opacidad) y su
// forma se sigue dibujando en vectorial encima, sin shadowBlur.

import { CELL, H, W, type Skin } from "./constants";
import {
  type Cell,
  type FruitKind,
  drawFruit,
  drawGrid,
  drawObstacles,
  segmentPath,
} from "./entities";

export type Sprite = {
  canvas: HTMLCanvasElement;
  /** Margen alrededor de la celda (o del centro) para no recortar el glow, px. */
  pad: number;
};

export type SpriteCache = {
  /** Fondo, rejilla y borde. */
  board: HTMLCanvasElement; // W × H
  /** Capa de obstáculos; solo se rehace cuando cambia la lista. */
  obstacles(list: readonly Cell[]): HTMLCanvasElement;
  fruit(kind: FruitKind): Sprite;
  /** Halo de un segmento; `null` si no lleva glow. */
  segmentGlow(color: string, blur: number): Sprite | null;
  /** Halo del anillo de un destello; `pad` es la distancia a su centro. */
  flashGlow(color: string, radius: number): Sprite | null;
};

/** Desplazamiento con el que la forma queda fuera del canvas y solo cae su sombra. */
const OFFSCREEN = 4096;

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
  drawGrid(boardCtx, skin);

  const [obstacleLayer, obstacleCtx] = createLayer(W, H);
  let drawnObstacles: readonly Cell[] | null = null;

  const sprites = new Map<string, Sprite>();

  /** Devuelve el sprite de `key`; lo genera la primera vez que se pide. */
  function sprite(
    key: string,
    size: number,
    pad: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ): Sprite {
    let cached = sprites.get(key);
    if (!cached) {
      const [canvas, ctx] = createLayer(size + pad * 2, size + pad * 2);
      draw(ctx);
      cached = { canvas, pad };
      sprites.set(key, cached);
    }
    return cached;
  }

  /** La sombra de canvas se desvanece a ~1,5 veces su shadowBlur. */
  const reach = (blur: number, line = 0) => Math.ceil(blur * 1.5 + line);

  /** Deja el contexto listo para que de la forma solo caiga su sombra. */
  function shadowOnly(
    ctx: CanvasRenderingContext2D,
    color: string,
    blur: number,
    x: number,
    y: number,
  ) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    // El desplazamiento de la sombra va en px del canvas, ajeno a la transformación.
    ctx.shadowOffsetX = OFFSCREEN;
    ctx.translate(x - OFFSCREEN, y);
  }

  return {
    board,
    obstacles(list) {
      // El motor crea una lista nueva cada vez que añade obstáculos.
      if (list !== drawnObstacles) {
        drawnObstacles = list;
        obstacleCtx.clearRect(0, 0, W, H);
        drawObstacles(obstacleCtx, list, skin);
      }
      return obstacleLayer;
    },
    fruit(kind) {
      // Las hojas y tallos sobresalen un poco de la celda.
      const pad = reach(skin.glowFruit, 4);
      return sprite(`fruit:${kind}`, CELL, pad, (ctx) => {
        ctx.translate(pad, pad);
        drawFruit(ctx, { x: 0, y: 0, kind }, skin);
      });
    },
    segmentGlow(color, blur) {
      if (blur <= 0) return null;
      const pad = reach(blur);
      return sprite(`segment:${color}:${blur}`, CELL, pad, (ctx) => {
        shadowOnly(ctx, color, blur, pad, pad);
        ctx.fillStyle = color;
        segmentPath(ctx, { x: 0, y: 0 }, skin);
        ctx.fill();
      });
    },
    flashGlow(color, radius) {
      if (skin.glowFlash <= 0) return null;
      // El anillo crece: un halo cada 2 px de radio.
      const r = Math.round(radius / 2) * 2;
      const pad = r + reach(skin.glowFlash, skin.flashLine);
      return sprite(`flash:${color}:${r}`, 0, pad, (ctx) => {
        shadowOnly(ctx, color, skin.glowFlash, pad, pad);
        ctx.strokeStyle = color;
        ctx.lineWidth = skin.flashLine;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      });
    },
  };
}
