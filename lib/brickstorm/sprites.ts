// Sprites pre-renderizados de BRICKSTORM: cada glow se calcula una vez en un
// canvas oculto y en cada frame solo se copia con drawImage. Los bloques van
// completos (no se mueven); paleta, pelota y destellos solo guardan el halo y
// su forma se sigue dibujando en vectorial encima, sin shadowBlur.

import {
  BALL_SIZE,
  BRICKS_Y,
  BRICK_H,
  BRICK_W,
  PADDLE_H,
  PADDLE_W,
  ROWS,
  W,
} from "./constants";
import type { Skin } from "./constants";
import {
  type Brick,
  ballShape,
  drawBrick,
  drawBricks,
  paddleShape,
} from "./entities";
import type { BlockColor } from "./levels";

export type Sprite = {
  canvas: HTMLCanvasElement;
  /** Margen alrededor de la forma para que el glow no se recorte, en px. */
  pad: number;
};

export type SpriteCache = {
  brick(color: BlockColor): Sprite;
  /** Capa con los bloques vivos; solo se rehace cuando cambian. */
  wall(bricks: Brick[]): HTMLCanvasElement;
  /** Halos; `null` si la skin no tiene glow en ese elemento. */
  paddleGlow(): Sprite | null;
  ballGlow(): Sprite | null;
  flashGlow(color: BlockColor, w: number, h: number): Sprite | null;
};

/** Desplazamiento con el que la forma queda fuera del canvas y solo cae su sombra. */
const OFFSCREEN = 4096;

/** Caché de una skin; al cambiar de skin se descarta entera. */
export function createSpriteCache(skin: Skin): SpriteCache {
  const sprites = new Map<string, Sprite>();

  /** Devuelve el sprite de `key`; lo genera la primera vez que se pide. */
  function sprite(
    key: string,
    w: number,
    h: number,
    blur: number,
    draw: (ctx: CanvasRenderingContext2D, pad: number) => void,
  ): Sprite {
    let cached = sprites.get(key);
    if (!cached) {
      // La sombra de canvas se desvanece a ~1,5 veces su shadowBlur.
      const pad = Math.ceil(blur * 1.5 + skin.lineWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w) + pad * 2;
      canvas.height = Math.ceil(h) + pad * 2;
      draw(canvas.getContext("2d")!, pad);
      cached = { canvas, pad };
      sprites.set(key, cached);
    }
    return cached;
  }

  /** Solo la sombra de la forma, con la esquina de la forma en (pad, pad). */
  function halo(
    key: string,
    w: number,
    h: number,
    blur: number,
    color: string,
    shape: (ctx: CanvasRenderingContext2D, x: number, y: number) => void,
  ): Sprite | null {
    if (blur <= 0) return null;
    return sprite(key, w, h, blur, (ctx, pad) => {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
      // El desplazamiento de la sombra va en px del canvas.
      ctx.shadowOffsetX = OFFSCREEN;
      ctx.fillStyle = color;
      shape(ctx, pad - OFFSCREEN, pad);
    });
  }

  function brick(color: BlockColor): Sprite {
    return sprite(
      `brick:${color}`,
      BRICK_W,
      BRICK_H,
      skin.brickGlow,
      (ctx, pad) => drawBrick(ctx, skin, color, pad, pad),
    );
  }

  const wallLayer = document.createElement("canvas");
  wallLayer.width = W;
  // Hasta la última fila de bloques más el alcance de su glow.
  wallLayer.height =
    BRICKS_Y +
    ROWS * BRICK_H +
    Math.ceil(skin.brickGlow * 1.5 + skin.lineWidth);
  const wallCtx = wallLayer.getContext("2d")!;
  let drawnBricks: Brick[] | null = null;
  let drawnAlive = 0;

  const cache: SpriteCache = {
    brick,
    wall(bricks) {
      // Los bloques solo mueren; un nivel nuevo trae otra lista.
      let alive = 0;
      for (const b of bricks) if (b.alive) alive++;
      if (bricks !== drawnBricks || alive !== drawnAlive) {
        drawnBricks = bricks;
        drawnAlive = alive;
        wallCtx.clearRect(0, 0, wallLayer.width, wallLayer.height);
        drawBricks(wallCtx, bricks, cache);
      }
      return wallLayer;
    },
    paddleGlow() {
      return halo(
        "paddle",
        PADDLE_W,
        PADDLE_H,
        skin.paddleGlow,
        skin.paddle,
        (ctx, x, y) => paddleShape(ctx, skin, x, y, PADDLE_W, PADDLE_H),
      );
    },
    ballGlow() {
      return halo(
        "ball",
        BALL_SIZE,
        BALL_SIZE,
        skin.ballGlow,
        skin.ball,
        (ctx, x, y) => ballShape(ctx, skin, x, y, BALL_SIZE),
      );
    },
    flashGlow(color, w, h) {
      // El destello crece: un halo por cada tamaño redondeado a px.
      const width = Math.round(w);
      const height = Math.round(h);
      return halo(
        `flash:${color}:${width}x${height}`,
        width,
        height,
        skin.flashGlow,
        skin.bricks[color],
        (ctx, x, y) => ctx.fillRect(x, y, width, height),
      );
    },
  };
  return cache;
}
