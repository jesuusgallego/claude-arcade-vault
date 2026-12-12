import {
  CELL,
  COLS,
  DIVE_HIDDEN,
  DIVE_VISIBLE,
  DIVE_WARNING,
  FROG_HITBOX,
  GOAL_COLS,
  GOAL_ROW,
  GOAL_WIDTH,
  H,
  LANES,
  LANE_MARGIN,
  LANE_PERIOD,
  MEDIAN_ROW,
  RIVER_ROWS,
  ROAD_ROWS,
  SPEED_INC,
  SPEED_MAX_FACTOR,
  START_ROW,
  TIME_BASE,
  TIME_DEC,
  TIME_MIN,
  W,
  type LaneDef,
  type Paint,
  type Skin,
} from "./constants";
import type { Sprite, SpriteCache } from "./sprites";

export type Dir = "up" | "down" | "left" | "right";
export type Frog = { x: number; row: number }; // x en celdas, puede ser fraccionaria en el canal
export type Jump = { from: Frog; to: Frog; elapsed: number }; // elapsed en s

export type DiveState = "visible" | "warning" | "hidden";

export type LaneEntity = {
  x: number; // borde izquierdo en celdas, puede quedar fuera del tablero
  dive: DiveState; // siempre "visible" salvo en las plataformas sumergibles
};

export const DIR_VEC: Record<Dir, { x: number; row: number }> = {
  up: { x: 0, row: -1 },
  down: { x: 0, row: 1 },
  left: { x: -1, row: 0 },
  right: { x: 1, row: 0 },
};

// ---------------------------------------------------------------- niveles

/** Factor de velocidad de los carriles: min(2, 1 + 0,15 × (nivel − 1)). */
export function speedFactor(level: number): number {
  return Math.min(SPEED_MAX_FACTOR, 1 + SPEED_INC * (level - 1));
}

/** Segundos por intento en el nivel `level`: max(8, 15 − (nivel − 1)). */
export function timeLimit(level: number): number {
  return Math.max(TIME_MIN, TIME_BASE - TIME_DEC * (level - 1));
}

// ---------------------------------------------------------------- carriles

const DIVE_CYCLE = DIVE_VISIBLE + DIVE_HIDDEN;
const DIVE_LANE_SHIFT = 0.7; // s, para que los dos carriles no vayan a la par

/** Estado del grupo `index` de un carril sumergible; cada grupo lleva su desfase. */
export function diveState(
  lane: LaneDef,
  index: number,
  time: number,
): DiveState {
  if (lane.kind !== "diver") return "visible";
  const shift =
    (index * DIVE_CYCLE) / lane.offsets.length + lane.row * DIVE_LANE_SHIFT;
  const t = (time + shift) % DIVE_CYCLE;
  if (t >= DIVE_VISIBLE) return "hidden";
  return t >= DIVE_VISIBLE - DIVE_WARNING ? "warning" : "visible";
}

/**
 * Entidades de un carril. `distance` son los segundos de recorrido ya
 * multiplicados por el factor de nivel (así subir de nivel no las teletransporta)
 * y `time`, el reloj real del ciclo de inmersión.
 */
export function laneEntities(
  lane: LaneDef,
  distance: number,
  time: number,
): LaneEntity[] {
  const travelled = lane.dir * lane.speed * distance;
  return lane.offsets.map((offset, i) => {
    const raw = (offset + travelled) % LANE_PERIOD;
    return {
      x: (raw < 0 ? raw + LANE_PERIOD : raw) - LANE_MARGIN,
      dive: diveState(lane, i, time),
    };
  });
}

export function laneAt(row: number): LaneDef | undefined {
  return LANES.find((lane) => lane.row === row);
}

// ---------------------------------------------------------------- colisiones

/**
 * ¿La caja de la rana (70 % de la celda) solapa algún vehículo? `frog.row`
 * puede ser fraccionaria durante un salto.
 */
export function hitsVehicle(
  frog: Frog,
  distance: number,
  time: number,
): boolean {
  const inset = (1 - FROG_HITBOX) / 2;
  const left = frog.x + inset;
  const right = frog.x + 1 - inset;

  return LANES.some((lane) => {
    if (lane.kind !== "car" && lane.kind !== "truck") return false;
    // Solape vertical entre la caja de la rana y la fila entera del carril.
    if (Math.abs(frog.row - lane.row) >= (1 + FROG_HITBOX) / 2) return false;
    return laneEntities(lane, distance, time).some(
      (e) => left < e.x + lane.width && right > e.x,
    );
  });
}

/** Tronco o plataforma no hundida bajo el centro de la rana, si lo hay. */
export function findSupport(
  frog: Frog,
  distance: number,
  time: number,
): LaneDef | null {
  const lane = laneAt(frog.row);
  if (!lane || (lane.kind !== "log" && lane.kind !== "diver")) return null;
  const center = frog.x + 0.5;
  const supported = laneEntities(lane, distance, time).some(
    (e) => e.dive !== "hidden" && center >= e.x && center <= e.x + lane.width,
  );
  return supported ? lane : null;
}

/** El centro de la rana ha salido del tablero por un lateral. */
export function isOutOfBoard(x: number): boolean {
  const center = x + 0.5;
  return center < 0 || center > COLS;
}

// ---------------------------------------------------------------- metas

/** Índice (0–4) de la meta que ocupa la columna `col`, o −1 si es muro. */
export function goalIndexAt(col: number): number {
  return GOAL_COLS.findIndex((g) => col >= g && col < g + GOAL_WIDTH);
}

// ---------------------------------------------------------------- dibujo

/** Traza un rectángulo redondeado (recto en las skins pixeladas) y lo pinta. */
function paintBox(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  paint: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, skin.pixelated ? 0 : radius);
  ctx.fillStyle = paint.fill;
  ctx.fill();
  ctx.strokeStyle = paint.edge;
  ctx.stroke();
}

/** Traza un polígono cerrado y lo pinta. */
function paintPolygon(
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  points: readonly (readonly [number, number])[],
): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = paint.fill;
  ctx.fill();
  ctx.strokeStyle = paint.edge;
  ctx.stroke();
}

function setGlow(
  ctx: CanvasRenderingContext2D,
  color: string,
  blur: number,
): void {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

/** Fondo estático: canal, mediana, carretera y salida, sin los reflejos. */
export function drawBoard(ctx: CanvasRenderingContext2D, skin: Skin): void {
  ctx.save();

  // Canal (incluye la fila de metas; el muro se pinta encima).
  ctx.fillStyle = skin.water;
  ctx.fillRect(0, 0, W, MEDIAN_ROW * CELL);

  // Carretera y sus líneas discontinuas.
  ctx.fillStyle = skin.road;
  ctx.fillRect(0, ROAD_ROWS[0] * CELL, W, ROAD_ROWS.length * CELL);
  ctx.strokeStyle = skin.laneLine;
  ctx.lineWidth = skin.line;
  ctx.setLineDash([25, 25]);
  ctx.beginPath();
  for (const row of ROAD_ROWS.slice(1)) {
    ctx.moveTo(0, row * CELL);
    ctx.lineTo(W, row * CELL);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Mediana y salida.
  ctx.fillStyle = skin.safe;
  ctx.fillRect(0, MEDIAN_ROW * CELL, W, CELL);
  ctx.fillRect(0, START_ROW * CELL, W, H - START_ROW * CELL);
  ctx.fillStyle = skin.safeEdge;
  ctx.fillRect(0, MEDIAN_ROW * CELL, W, skin.line);
  ctx.fillRect(0, (MEDIAN_ROW + 1) * CELL - skin.line, W, skin.line);
  ctx.fillRect(0, START_ROW * CELL, W, skin.line);

  ctx.restore();
}

/** Reflejos del canal, lo único del fondo que se mueve; `time` los desplaza. */
export function drawReflections(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  time: number,
): void {
  ctx.save();
  ctx.fillStyle = skin.waterLine;
  for (const row of RIVER_ROWS) {
    for (let i = 0; i < 5; i++) {
      const x = (i * 173 + row * 97 + time * 12) % W;
      const y = row * CELL + 8 + ((i * 29 + row * 11) % 34);
      ctx.fillRect(Math.round(x), y, 22, skin.line);
    }
  }
  ctx.restore();
}

/** Muro de la fila superior, huecos de meta y ranas que ya los ocupan. */
export function drawGoals(
  ctx: CanvasRenderingContext2D,
  goals: readonly boolean[],
  skin: Skin,
  frog: Sprite, // con las patas recogidas
): void {
  ctx.save();
  const y = GOAL_ROW * CELL;

  for (let col = 0; col < COLS; col++) {
    if (goalIndexAt(col) === -1) drawWall(ctx, skin, col * CELL, y);
  }

  GOAL_COLS.forEach((col, i) => {
    drawDock(ctx, skin, col * CELL, y, !goals[i]);
    if (goals[i]) {
      stampFrog(ctx, col + (GOAL_WIDTH - 1) / 2, GOAL_ROW, "down", frog);
    }
  });

  ctx.restore();
}

/** Barrera letal: bloque macizo con franjas de peligro y sin glow. */
function drawWall(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, CELL, CELL);
  ctx.clip();
  ctx.fillStyle = skin.wall.fill;
  ctx.fillRect(x, y, CELL, CELL);

  ctx.strokeStyle = skin.wall.edge;
  ctx.lineWidth = skin.wallStripe;
  ctx.beginPath();
  for (let d = 0; d <= CELL * 2; d += 20) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - CELL, y + CELL);
  }
  ctx.stroke();
  ctx.fillStyle = skin.wall.edge;
  ctx.fillRect(x, y + CELL - skin.line, CELL, skin.line);
  ctx.restore();
}

/**
 * Meta: plataforma de dos celdas abierta por abajo, por donde entra la rana.
 * Libre, lleva una flecha que invita a saltar dentro.
 */
function drawDock(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  free: boolean,
): void {
  const width = GOAL_WIDTH * CELL;
  const inset = skin.line;

  ctx.fillStyle = skin.goal.fill;
  ctx.fillRect(x, y, width, CELL);

  ctx.strokeStyle = skin.goal.edge;
  ctx.lineWidth = skin.line * 2;
  setGlow(ctx, skin.goal.edge, skin.glowGoal);
  ctx.beginPath();
  ctx.moveTo(x + inset, y + CELL);
  ctx.lineTo(x + inset, y + inset);
  ctx.lineTo(x + width - inset, y + inset);
  ctx.lineTo(x + width - inset, y + CELL);
  ctx.stroke();

  if (free) {
    const cx = x + width / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 13, y + 31);
    ctx.lineTo(cx, y + 17);
    ctx.lineTo(cx + 13, y + 31);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

export function drawLog(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  width: number,
): void {
  setGlow(ctx, skin.log.edge, skin.glowSupport);
  for (let i = 0; i < width; i++) {
    const left = x + i * CELL;
    paintBox(ctx, skin, skin.log, left + 2, y + 9, CELL - 4, CELL - 18, 7);
    ctx.fillStyle = skin.log.edge;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(left + 12, y + 17, CELL - 24, skin.line);
    ctx.fillRect(left + 12, y + CELL - 19, CELL - 24, skin.line);
    ctx.globalAlpha = 1;
  }
}

/** Aspecto de una plataforma: entera, apagada al parpadear o hundida. */
export type DiverLook = "solid" | "dim" | "hidden";

const DIVER_ALPHA: Record<DiverLook, number> = {
  solid: 1,
  dim: 0.35,
  hidden: 0.15,
};

function diverLook(state: DiveState, time: number): DiverLook {
  if (state === "hidden") return "hidden";
  const blinkOff = state === "warning" && Math.floor(time * 10) % 2 === 0;
  return blinkOff ? "dim" : "solid";
}

export function drawDiver(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  width: number,
  look: DiverLook,
): void {
  const hidden = look === "hidden";
  // Hundida solo queda una sombra, sin relleno ni glow.
  ctx.globalAlpha = DIVER_ALPHA[look];
  setGlow(ctx, skin.diver.edge, hidden ? 0 : skin.glowSupport);
  const paint = hidden
    ? { fill: "transparent", edge: skin.diver.edge }
    : skin.diver;

  for (let i = 0; i < width; i++) {
    const left = x + i * CELL;
    if (skin.pixelated) {
      paintBox(ctx, skin, paint, left + 5, y + 7, CELL - 10, CELL - 14, 0);
    } else {
      paintPolygon(ctx, paint, [
        [left + 14, y + 7],
        [left + 36, y + 7],
        [left + 47, y + 25],
        [left + 36, y + 43],
        [left + 14, y + 43],
        [left + 3, y + 25],
      ]);
    }
  }
  ctx.globalAlpha = 1;
}

/** Vehículo dibujado mirando a la derecha; se voltea si circula a la izquierda. */
export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  lane: LaneDef,
  x: number,
  y: number,
): void {
  const length = lane.width * CELL;
  const isCar = lane.kind === "car";
  // Las filas de coches son 6, 8 y 10: alternan magenta, amarillo, magenta.
  const paint = isCar ? skin.cars[(lane.row / 2 + 1) % 2] : skin.truck;

  ctx.save();
  ctx.translate(x + length / 2, y + CELL / 2);
  ctx.scale(lane.dir, 1);
  ctx.translate(-length / 2, -CELL / 2);
  setGlow(ctx, paint.edge, skin.glowVehicle);

  if (isCar) {
    if (skin.pixelated) {
      paintBox(ctx, skin, paint, 3, 11, length - 6, CELL - 22, 0);
    } else {
      paintPolygon(ctx, paint, [
        [3, 10],
        [30, 10],
        [47, 20],
        [47, 30],
        [30, 40],
        [3, 40],
      ]);
    }
    ctx.fillStyle = paint.edge;
    ctx.fillRect(18, 17, 8, CELL - 34);
  } else {
    const cab = 30;
    paintBox(ctx, skin, paint, 3, 8, length - cab - 8, CELL - 16, 3);
    paintBox(ctx, skin, paint, length - cab - 1, 10, cab - 2, CELL - 20, 8);
  }

  ctx.shadowBlur = 0;
  ctx.fillStyle = skin.headlight;
  ctx.fillRect(length - 9, 15, 5, 6);
  ctx.fillRect(length - 9, CELL - 21, 5, 6);
  ctx.restore();
}

export function drawLanes(
  ctx: CanvasRenderingContext2D,
  distance: number,
  time: number,
  sprites: SpriteCache,
): void {
  for (const lane of LANES) {
    const y = lane.row * CELL;
    for (const e of laneEntities(lane, distance, time)) {
      const x = e.x * CELL;
      if (x >= W || x + lane.width * CELL <= 0) continue;
      const { canvas, pad } =
        lane.kind === "log"
          ? sprites.log(lane.width)
          : lane.kind === "diver"
            ? sprites.diver(lane.width, diverLook(e.dive, time))
            : sprites.vehicle(lane);
      ctx.drawImage(canvas, x - pad, y - pad);
    }
  }
}

const FACING_ANGLE: Record<Dir, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

/** Pasos en los que se cuantiza el estiramiento de las patas en su sprite. */
export const FROG_EXTEND_STEPS = 8;

/** Copia el sprite de la rana, que mira arriba, girado hacia `facing`. */
export function stampFrog(
  ctx: CanvasRenderingContext2D,
  x: number,
  row: number,
  facing: Dir,
  { canvas }: Sprite,
): void {
  ctx.save();
  ctx.translate((x + 0.5) * CELL, (row + 0.5) * CELL);
  ctx.rotate(FACING_ANGLE[facing]);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  ctx.restore();
}

/**
 * Rana robot: cuerpo anguloso, dos ópticas y cuatro patas articuladas.
 * `x` y `row` en celdas; `extend` (0–1) estira las patas durante el salto.
 */
export function drawFrog(
  ctx: CanvasRenderingContext2D,
  x: number,
  row: number,
  facing: Dir,
  extend: number,
  skin: Skin,
): void {
  ctx.save();
  ctx.translate((x + 0.5) * CELL, (row + 0.5) * CELL);
  ctx.rotate(FACING_ANGLE[facing]);
  ctx.lineJoin = skin.pixelated ? "miter" : "round";
  ctx.lineCap = skin.pixelated ? "square" : "round";
  setGlow(ctx, skin.frog.edge, skin.glowFrog);

  // Patas: cadera → rodilla → pie, a ambos lados.
  ctx.strokeStyle = skin.frog.edge;
  ctx.lineWidth = skin.line * 2;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * 9, 8);
    ctx.lineTo(side * (19 - 3 * extend), 9 + 5 * extend);
    ctx.lineTo(side * (15 - 2 * extend), 18 + 6 * extend);
    ctx.moveTo(side * 9, -5);
    ctx.lineTo(side * 17, -7 - 3 * extend);
    ctx.lineTo(side * 16, -16 - 4 * extend);
  }
  ctx.stroke();

  ctx.lineWidth = skin.line;
  if (skin.pixelated) {
    paintBox(ctx, skin, skin.frog, -11, -12, 22, 28, 0);
  } else {
    paintPolygon(ctx, skin.frog, [
      [-7, -13],
      [7, -13],
      [13, -3],
      [11, 11],
      [4, 17],
      [-4, 17],
      [-11, 11],
      [-13, -3],
    ]);
  }

  ctx.shadowBlur = 0;
  for (const side of [-1, 1]) {
    paintBox(ctx, skin, skin.frog, side * 8 - 6, -18, 12, 12, 6);
    ctx.fillStyle = skin.eyes;
    ctx.fillRect(side * 8 - 2.5, -15.5, 5, 5);
  }
  ctx.restore();
}

/** Marca de vida perdida: anillo que se abre y un aspa; `t` va de 0 a 1. */
export function drawDeath(
  ctx: CanvasRenderingContext2D,
  x: number,
  row: number,
  t: number,
  skin: Skin,
): void {
  const cx = Math.min(Math.max((x + 0.5) * CELL, 20), W - 20);
  const cy = (row + 0.5) * CELL;
  const radius = 14 + 14 * t;

  ctx.save();
  ctx.strokeStyle = skin.death;
  ctx.lineWidth = skin.line * 2;
  setGlow(ctx, skin.death, skin.glowFrog);

  ctx.beginPath();
  if (skin.pixelated) {
    ctx.rect(cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  }
  ctx.moveTo(cx - 12, cy - 12);
  ctx.lineTo(cx + 12, cy + 12);
  ctx.moveTo(cx + 12, cy - 12);
  ctx.lineTo(cx - 12, cy + 12);
  ctx.stroke();
  ctx.restore();
}
