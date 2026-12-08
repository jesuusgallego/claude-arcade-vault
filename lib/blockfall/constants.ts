// ── Pozo ────────────────────────────────────────────────────────────────────
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;

// ── Canvas lógico (4:3, escalado por CSS dentro de .crt-screen) ─────────────
export const W = 800;
export const H = 600;
export const BOARD_X = 250; // (W − COLS × BLOCK) / 2
export const BOARD_Y = 0;
export const NEXT_X = 600; // recuadro SIGUIENTE: 4 × 4 celdas
export const NEXT_Y = 60;
export const NEXT_CELLS = 4;

// ── Piezas ──────────────────────────────────────────────────────────────────
// PIECES[1..8]: matrices del original. El valor de cada celda es el tipo.
export const PIECES: readonly (readonly (readonly number[])[])[] = [
  [], // 0 = vacía
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // tuerca
];
export const PIECE_TYPES = 8;

// ── Puntuación y tiempos ────────────────────────────────────────────────────
export const LINE_SCORES = [0, 100, 300, 500, 800];
export const KICKS = [0, -1, 1, -2, 2];
export const SOFT_DROP_POINTS = 1; // por fila
export const HARD_DROP_POINTS = 2; // por fila
export const LINES_PER_LEVEL = 10;
export const BASE_DROP = 1.0; // s
export const DROP_STEP = 0.09; // s menos por nivel
export const MIN_DROP = 0.1; // s
export const MAX_DT = 0.05; // s
export const GHOST_ALPHA = 0.2;

// ── Paleta neón ─────────────────────────────────────────────────────────────
export const PALETTE = {
  bg: "#000",
  grid: "rgba(0, 245, 255, 0.06)",
  frame: "#00f5ff", // --cyan, borde del pozo y del recuadro SIGUIENTE
  label: "#00f5ff",
  highlight: "rgba(255, 255, 255, 0.12)",
  pieces: [
    "", // 0 = vacía
    "#00f5ff", // 1 I — --cyan
    "#f5ff00", // 2 O — --yellow
    "#aa00ff", // 3 T — violeta (.cover-tetro)
    "#00ff88", // 4 S — --green
    "#ff006e", // 5 Z — --magenta
    "#3d7bff", // 6 J — azul neón
    "#ff7700", // 7 L — naranja (.cover-tetro)
    "#c8d0e0", // 8 tuerca — gris metálico
  ],
} as const;
