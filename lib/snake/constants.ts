import type { SkinId } from "@/lib/skins";

// SPEC 09 — constantes del motor de SNAKE.

export const COLS = 32;
export const ROWS = 24;
export const CELL = 25; // px
export const W = COLS * CELL; // 800
export const H = ROWS * CELL; // 600
export const MAX_DT = 0.05; // s

export const START_LENGTH = 3;
export const START_HEAD = { x: 14, y: 12 } as const;
export const MAX_QUEUED_TURNS = 2;

export const STEP_BASE = 0.14; // s por paso en el nivel 1
export const STEP_DEC = 0.01; // s menos por nivel
export const STEP_MIN = 0.06; // s

export const FRUIT_POINTS = 10; // × nivel
export const FRUITS_PER_LEVEL = 5;
export const WIN_BONUS = 1000;

export const OBSTACLES_PER_LEVEL = 3; // desde el nivel 2
export const MAX_OBSTACLES = 30;
export const SAFE_RADIUS = 3; // Manhattan alrededor de la cabeza
export const SAFE_AHEAD = 6; // celdas en línea recta delante de la cabeza

export const FLASH_DURATION = 0.2; // s
export const FLASH_R_FROM = 0.5; // × CELL
export const FLASH_R_TO = 1.5; // × CELL

export type Skin = {
  bg: string;
  grid: string; // líneas de la rejilla
  frame: string; // borde del área de juego
  head: string;
  body: string; // opacidad 1 → (1 − tailFade) hacia la cola
  crash: string; // cabeza tras chocar
  obstacle: string;
  obstacleEdge: string;
  fruits: { apple: string; lemon: string; berry: string; cherry: string };
  glowBody: number; // shadowBlur
  glowHead: number;
  glowFruit: number;
  glowObstacle: number;
  glowFlash: number;
  gridLine: number; // lineWidth
  frameLine: number;
  obstacleLine: number;
  flashLine: number;
  stemLine: number;
  tailFade: number; // 0 = cuerpo plano
  pixelated: boolean; // formas cuadradas, sin curvas
};

export const SKINS: Record<SkinId, Skin> = {
  classic: {
    bg: "#000",
    grid: "rgba(0, 245, 255, 0.06)",
    frame: "rgba(0, 245, 255, 0.25)",
    head: "#00ff88",
    body: "#00ff88",
    crash: "#ff006e",
    obstacle: "#c8d0e0",
    obstacleEdge: "rgba(0, 245, 255, 0.5)",
    fruits: {
      apple: "#ff006e",
      lemon: "#f5ff00",
      berry: "#00f5ff",
      cherry: "#ff4fd8",
    },
    glowBody: 6,
    glowHead: 18,
    glowFruit: 16,
    glowObstacle: 6,
    glowFlash: 18,
    gridLine: 1,
    frameLine: 2,
    obstacleLine: 1.5,
    flashLine: 3,
    stemLine: 1.5,
    tailFade: 0.65,
    pixelated: false,
  },
  neon: {
    bg: "#05020f",
    grid: "rgba(0, 245, 255, 0.12)",
    frame: "rgba(0, 245, 255, 0.8)",
    head: "#b8ffe0",
    body: "#00ff88",
    crash: "#ff006e",
    obstacle: "#2a2f5a",
    obstacleEdge: "#00f5ff",
    fruits: {
      apple: "#ff006e",
      lemon: "#f5ff00",
      berry: "#00f5ff",
      cherry: "#ff4fd8",
    },
    glowBody: 14,
    glowHead: 34,
    glowFruit: 30,
    glowObstacle: 16,
    glowFlash: 32,
    gridLine: 1,
    frameLine: 2,
    obstacleLine: 2,
    flashLine: 3,
    stemLine: 2,
    tailFade: 0.5,
    pixelated: false,
  },
  retro: {
    bg: "#050a05",
    grid: "rgba(51, 176, 51, 0.18)",
    frame: "#33b033",
    head: "#9dff7a",
    body: "#33b033",
    crash: "#ff5555",
    obstacle: "#8a8a6a",
    obstacleEdge: "#d0d0a0",
    fruits: {
      apple: "#ff5555",
      lemon: "#ffff55",
      berry: "#55ffff",
      cherry: "#ff55ff",
    },
    glowBody: 0,
    glowHead: 0,
    glowFruit: 0,
    glowObstacle: 0,
    glowFlash: 0,
    gridLine: 1,
    frameLine: 4,
    obstacleLine: 2,
    flashLine: 4,
    stemLine: 3,
    tailFade: 0,
    pixelated: true,
  },
};
