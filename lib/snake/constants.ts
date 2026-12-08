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

export const PALETTE = {
  bg: "#000",
  grid: "rgba(0, 245, 255, 0.06)", // líneas de la rejilla
  frame: "rgba(0, 245, 255, 0.25)", // borde del área de juego
  head: "#00ff88", // --green
  body: "#00ff88", // --green, opacidad 1 → 0,35 hacia la cola
  crash: "#ff006e", // --magenta, cabeza tras chocar
  obstacle: "#c8d0e0", // gris metálico
  obstacleEdge: "rgba(0, 245, 255, 0.5)", // borde cyan suave
  fruits: {
    apple: "#ff006e", // --magenta
    lemon: "#f5ff00", // --yellow
    berry: "#00f5ff", // --cyan
    cherry: "#ff4fd8", // rosa neón
  },
} as const;
