// SPEC 13 — capas y sprites pre-renderizados de NEON CROSSING: se dibujan una
// vez, con su glow, en canvas ocultos y en cada frame solo se copian con drawImage.

import { CELL, H, W, type LaneDef, type Skin } from "./constants";
import {
  type DiverLook,
  FROG_EXTEND_STEPS,
  drawBoard,
  drawDiver,
  drawFrog,
  drawGoals,
  drawLog,
  drawVehicle,
} from "./entities";

export type Sprite = {
  canvas: HTMLCanvasElement;
  /** Margen alrededor de la forma para que el glow no se recorte, en px. */
  pad: number;
};

export type SpriteCache = {
  /** Fondo sin reflejos: agua, carretera, discontinuas, mediana y salida. */
  board: HTMLCanvasElement; // W × H
  /** Muro, metas y ranas que las ocupan, sobre transparente. */
  goals(goals: readonly boolean[]): HTMLCanvasElement; // se regenera solo si cambia
  log(width: number): Sprite;
  diver(width: number, look: DiverLook): Sprite;
  vehicle(lane: LaneDef): Sprite; // por tipo, ancho, color y sentido
  frog(extendStep: number): Sprite; // mirando arriba, 0..FROG_EXTEND_STEPS
};

/** La fila de metas más la de debajo, donde cae el resto de su glow. */
const GOALS_HEIGHT = CELL * 2;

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
  drawBoard(boardCtx, skin);

  let goalsLayer: HTMLCanvasElement | null = null;
  let drawnGoals: readonly boolean[] = [];

  const sprites = new Map<string, Sprite>();

  /** Devuelve el sprite de `key`; lo genera la primera vez que se pide. */
  function sprite(
    key: string,
    cells: number,
    blur: number,
    draw: (ctx: CanvasRenderingContext2D, x: number, y: number) => void,
    margin = skin.line,
  ): Sprite {
    let cached = sprites.get(key);
    if (!cached) {
      // La sombra de canvas se desvanece a ~1,5 veces su shadowBlur.
      const pad = Math.ceil(blur * 1.5 + margin);
      const [canvas, ctx] = createLayer(cells * CELL + pad * 2, CELL + pad * 2);
      ctx.lineWidth = skin.line;
      draw(ctx, pad, pad);
      cached = { canvas, pad };
      sprites.set(key, cached);
    }
    return cached;
  }

  function frog(extendStep: number): Sprite {
    // Cuadrado y centrado en la celda, para girarlo sobre su centro. El doble
    // de línea cubre el grosor de las patas.
    return sprite(
      `frog:${extendStep}`,
      1,
      skin.glowFrog,
      (ctx, x, y) =>
        drawFrog(
          ctx,
          x / CELL,
          y / CELL,
          "up",
          extendStep / FROG_EXTEND_STEPS,
          skin,
        ),
      skin.line * 2,
    );
  }

  return {
    board,
    frog,
    goals(goals) {
      if (goalsLayer && goals.every((taken, i) => taken === drawnGoals[i])) {
        return goalsLayer;
      }
      const [canvas, ctx] = createLayer(W, GOALS_HEIGHT);
      drawGoals(ctx, goals, skin, frog(0));
      goalsLayer = canvas;
      drawnGoals = [...goals];
      return canvas;
    },
    log(width) {
      return sprite(`log:${width}`, width, skin.glowSupport, (ctx, x, y) =>
        drawLog(ctx, skin, x, y, width),
      );
    },
    diver(width, look) {
      return sprite(
        `diver:${width}:${look}`,
        width,
        skin.glowSupport,
        (ctx, x, y) => drawDiver(ctx, skin, x, y, width, look),
      );
    },
    vehicle(lane) {
      // El color de los coches depende de la fila (ver drawVehicle).
      const key = `${lane.kind}:${lane.width}:${lane.row % 4}:${lane.dir}`;
      return sprite(key, lane.width, skin.glowVehicle, (ctx, x, y) =>
        drawVehicle(ctx, skin, lane, x, y),
      );
    },
  };
}
