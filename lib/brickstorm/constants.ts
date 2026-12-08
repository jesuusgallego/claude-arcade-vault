// Constantes de BRICKSTORM (SPEC 08). Coordenadas lógicas 800×600.

export const W = 800;
export const H = 600;
export const MAX_DT = 0.05; // s

export const PADDLE_W = 81; // valor real de game.js (el CLAUDE.md de la referencia dice 162)
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
export const PADDLE_SPEED = 400; // px/s
export const PADDLE_CATCH_TOLERANCE = 8; // px bajo la paleta que aún rebotan

export const BALL_SIZE = 16;
export const BALL_SPEED = 360; // px/s, ≈ |(200, −300)| del original
export const SPEED_STEP = 1.1; // multiplicador por nivel
export const SERVE_ANGLE = 30; // grados desde la vertical, hacia la derecha
export const MAX_BOUNCE_ANGLE = 60; // grados desde la vertical
export const MAX_STEP = 8; // px máximos por subpaso de la pelota

export const COLS = 10;
export const ROWS = 6;
export const BRICK_W = 64;
export const BRICK_H = 24;
export const BRICKS_X = 80; // (W − COLS × BRICK_W) / 2
export const BRICKS_Y = 80;

export const BRICK_POINTS = 10;
export const LEVEL_BONUS = 100; // × nivel completado
export const START_LIVES = 3;
export const FLASH_DURATION = 0.15; // s
export const FLASH_GROW = 0.2; // +20 % de tamaño al final

export const PALETTE = {
  bg: "#000",
  frame: "rgba(0, 245, 255, 0.25)", // borde del área de juego
  paddle: "#00f5ff", // --cyan
  ball: "#f5ff00", // --yellow
  bricks: {
    red: "#ff006e", // --magenta
    yellow: "#f5ff00", // --yellow
    cyan: "#00f5ff", // --cyan
    magenta: "#aa00ff", // violeta (no repite el rojo → --magenta)
    hotpink: "#ff4fd8",
    green: "#00ff88", // --green
    gray: "#c8d0e0", // gris metálico
  },
} as const;
