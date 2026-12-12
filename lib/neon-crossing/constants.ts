import type { SkinId } from "@/lib/skins";

// SPEC 12 — constantes del motor de NEON CROSSING.

export const COLS = 16;
export const ROWS = 12;
export const CELL = 50; // px
export const W = COLS * CELL; // 800
export const H = ROWS * CELL; // 600
export const MAX_DT = 0.05; // s

export const GOAL_ROW = 0;
export const RIVER_ROWS = [1, 2, 3, 4] as const;
export const MEDIAN_ROW = 5;
export const ROAD_ROWS = [6, 7, 8, 9, 10] as const;
export const START_ROW = 11;

export const START = { x: 7, row: START_ROW } as const;
export const START_LIVES = 3;
export const JUMP_DURATION = 0.12; // s
export const DEATH_DURATION = 0.8; // s
export const FROG_HITBOX = 0.7; // × CELL, para chocar con vehículos

export const TIME_BASE = 15; // s en el nivel 1
export const TIME_DEC = 1; // s menos por nivel
export const TIME_MIN = 8; // s

export const ROW_POINTS = 10;
export const GOAL_POINTS = 50;
export const TIME_POINTS = 10; // × segundo restante
export const ROUND_POINTS = 200;

export const SPEED_INC = 0.15; // por nivel
export const SPEED_MAX_FACTOR = 2;

export const GOAL_COLS = [1, 4, 7, 10, 13] as const; // columna izquierda de cada meta
export const GOAL_WIDTH = 2; // celdas
export const LANE_PERIOD = 20; // celdas
export const LANE_MARGIN = 4; // celdas; el bucle empieza fuera de pantalla

export const DIVE_VISIBLE = 3; // s
export const DIVE_HIDDEN = 1.5; // s
export const DIVE_WARNING = 0.6; // s de parpadeo, dentro de los visibles

export type EntityKind = "car" | "truck" | "log" | "diver";

export type LaneDef = {
  row: number;
  dir: 1 | -1;
  speed: number; // celdas/s en el nivel 1
  kind: EntityKind;
  width: number; // celdas
  offsets: readonly number[]; // posición inicial dentro de LANE_PERIOD
};

export const LANES: readonly LaneDef[] = [
  {
    row: 1,
    dir: -1,
    speed: 1.4,
    kind: "diver",
    width: 2,
    offsets: [0, 5, 10, 15],
  },
  { row: 2, dir: 1, speed: 2.2, kind: "log", width: 4, offsets: [0, 7, 13] },
  {
    row: 3,
    dir: -1,
    speed: 1.6,
    kind: "log",
    width: 3,
    offsets: [0, 5, 10, 15],
  },
  {
    row: 4,
    dir: 1,
    speed: 1.2,
    kind: "diver",
    width: 3,
    offsets: [0, 5, 10, 15],
  },
  { row: 6, dir: -1, speed: 3.0, kind: "car", width: 1, offsets: [0, 10] },
  { row: 7, dir: 1, speed: 1.8, kind: "truck", width: 3, offsets: [4, 14] },
  { row: 8, dir: -1, speed: 2.5, kind: "car", width: 1, offsets: [2, 8, 15] },
  { row: 9, dir: 1, speed: 2.0, kind: "truck", width: 2, offsets: [0, 10] },
  { row: 10, dir: -1, speed: 1.5, kind: "car", width: 1, offsets: [0, 7, 14] },
];

export type Paint = { fill: string; edge: string };

export type Skin = {
  water: string;
  waterLine: string; // reflejos del canal
  road: string;
  laneLine: string; // discontinuas de la carretera
  safe: string; // mediana y salida
  safeEdge: string;
  wall: Paint; // barrera letal entre metas (fondo y franjas)
  wallStripe: number; // lineWidth de las franjas de peligro del muro
  goal: Paint; // meta (fondo y marco)
  frog: Paint;
  eyes: string;
  death: string; // marca al perder una vida
  cars: readonly [Paint, Paint]; // se alternan por carril
  truck: Paint;
  headlight: string;
  log: Paint;
  diver: Paint;
  glowFrog: number; // shadowBlur
  glowVehicle: number;
  glowSupport: number;
  glowGoal: number;
  line: number; // lineWidth de los contornos
  pixelated: boolean; // formas cuadradas, sin curvas
};

export const SKINS: Record<SkinId, Skin> = {
  classic: {
    water: "#001a3a",
    waterLine: "rgba(0, 245, 255, 0.22)",
    road: "#05050f",
    laneLine: "rgba(255, 255, 255, 0.14)",
    safe: "#1a0f2e",
    safeEdge: "rgba(0, 255, 136, 0.5)",
    wall: { fill: "#24061a", edge: "rgba(255, 0, 110, 0.4)" },
    wallStripe: 6,
    goal: { fill: "#063d2a", edge: "#00ff88" },
    frog: { fill: "#06291c", edge: "#00ff88" },
    eyes: "#00f5ff",
    death: "#ff006e",
    cars: [
      { fill: "#2a0016", edge: "#ff006e" },
      { fill: "#2a2a00", edge: "#f5ff00" },
    ],
    truck: { fill: "#22222e", edge: "#b8c4d8" },
    headlight: "#f5ff00",
    log: { fill: "#3a3000", edge: "rgba(245, 255, 0, 0.7)" },
    diver: { fill: "#00333c", edge: "#00f5ff" },
    glowFrog: 14,
    glowVehicle: 8,
    glowSupport: 6,
    glowGoal: 10,
    line: 2,
    pixelated: false,
  },
  neon: {
    water: "#050030",
    waterLine: "rgba(0, 245, 255, 0.45)",
    road: "#05020f",
    laneLine: "rgba(255, 79, 216, 0.4)",
    safe: "#20063a",
    safeEdge: "#00ff88",
    wall: { fill: "#32041f", edge: "rgba(255, 0, 110, 0.65)" },
    wallStripe: 6,
    goal: { fill: "#005c40", edge: "#00ff88" },
    frog: { fill: "#00522f", edge: "#b8ffe0" },
    eyes: "#00f5ff",
    death: "#ff006e",
    cars: [
      { fill: "#57002a", edge: "#ff006e" },
      { fill: "#4a4a00", edge: "#f5ff00" },
    ],
    truck: { fill: "#2a2f5a", edge: "#ff4fd8" },
    headlight: "#ffffff",
    log: { fill: "#5a4800", edge: "#f5ff00" },
    diver: { fill: "#005866", edge: "#00f5ff" },
    glowFrog: 30,
    glowVehicle: 20,
    glowSupport: 16,
    glowGoal: 22,
    line: 2.5,
    pixelated: false,
  },
  retro: {
    water: "#0000a8",
    waterLine: "#5555ff",
    road: "#101010",
    laneLine: "#aaaaaa",
    safe: "#550055",
    safeEdge: "#aa00aa",
    wall: { fill: "#550000", edge: "#aa0000" },
    wallStripe: 8,
    goal: { fill: "#000000", edge: "#55ff55" },
    frog: { fill: "#55ff55", edge: "#ffffff" },
    eyes: "#ff5555",
    death: "#ff5555",
    cars: [
      { fill: "#ff5555", edge: "#aa0000" },
      { fill: "#ffff55", edge: "#aa5500" },
    ],
    truck: { fill: "#aaaaaa", edge: "#ffffff" },
    headlight: "#ffff55",
    log: { fill: "#aa5500", edge: "#ffaa55" },
    diver: { fill: "#00aaaa", edge: "#55ffff" },
    glowFrog: 0,
    glowVehicle: 0,
    glowSupport: 0,
    glowGoal: 0,
    line: 4,
    pixelated: true,
  },
};
