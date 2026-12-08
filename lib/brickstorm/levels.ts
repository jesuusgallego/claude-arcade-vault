// Port literal de references/started-games/04-arkanoid/levels.js.
// La velocidad por nivel no vive aquí: sale de SPEED_STEP (constants.ts).

import { COLS, ROWS } from "./constants";

export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

export type LevelDef = {
  blocks: { col: number; row: number; color: BlockColor }[];
};

type Block = LevelDef["blocks"][number];

function grid(pick: (col: number, row: number) => BlockColor | null): Block[] {
  const blocks: Block[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const color = pick(col, row);
      if (color) blocks.push({ col, row, color });
    }
  }
  return blocks;
}

const rowColors1: BlockColor[] = [
  "red",
  "yellow",
  "cyan",
  "magenta",
  "hotpink",
  "green",
];
const rowColors2: BlockColor[] = [
  "gray",
  "cyan",
  "hotpink",
  "yellow",
  "magenta",
  "green",
];
const rowColors4: BlockColor[] = [
  "cyan",
  "magenta",
  "green",
  "yellow",
  "hotpink",
  "red",
];

// 1. Parrilla completa.
const l1 = grid((_col, row) => rowColors1[row]);

// 2. Pirámide.
const pyStart = [4, 3, 2, 1, 0, 0];
const pyEnd = [5, 6, 7, 8, 9, 9];
const l2 = grid((col, row) =>
  col >= pyStart[row] && col <= pyEnd[row] ? rowColors2[row] : null,
);

// 3. Ajedrez.
const l3 = grid((col, row) =>
  (col + row) % 2 === 0 ? (row < 3 ? "yellow" : "magenta") : null,
);

// 4. Filas con huecos.
const gaps4 = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];
const l4 = grid((col, row) =>
  gaps4[row].includes(col) ? null : rowColors4[row],
);

// 5. Marco con cruz.
const l5 = grid((col, row) => {
  const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
  const isCross = col === 4 || row === 2;
  if (!isFrame && !isCross) return null;
  return isCross && !isFrame ? "hotpink" : "cyan";
});

export const LEVELS: readonly LevelDef[] = [
  { blocks: l1 },
  { blocks: l2 },
  { blocks: l3 },
  { blocks: l4 },
  { blocks: l5 },
];
