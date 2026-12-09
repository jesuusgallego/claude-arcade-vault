export type TouchTone = "cyan" | "magenta" | "yellow" | "green";

export type TouchButton = {
  id: string; // estable, p. ej. "fire"
  label: string; // símbolo o texto visible, p. ej. "◀", "DISPARO"
  ariaLabel: string; // lectura para accesibilidad, en español
  code: string; // KeyboardEvent.code que se emite, p. ej. "Space"
  repeat?: boolean; // autorrepetición mientras se mantiene (solo blockfall)
  tone?: TouchTone; // por defecto "cyan"
};

export type TouchLayout = {
  /** Cluster izquierdo (movimiento). */
  move: TouchButton[];
  /** "row": botones en fila. "cross": cruz direccional de 4 (snake). */
  moveShape: "row" | "cross";
  /** Cluster derecho (acciones). Puede estar vacío. */
  actions: TouchButton[];
};

export const REPEAT_DELAY = 170; // ms hasta la primera repetición
export const REPEAT_INTERVAL = 70; // ms entre repeticiones

/** Valor de `KeyboardEvent.key` para cada `code` que emiten los botones. */
export const KEY_BY_CODE: Record<string, string> = {
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  Space: " ",
};

const left: TouchButton = {
  id: "left",
  label: "◀",
  ariaLabel: "Izquierda",
  code: "ArrowLeft",
};
const right: TouchButton = {
  id: "right",
  label: "▶",
  ariaLabel: "Derecha",
  code: "ArrowRight",
};

export const TOUCH_LAYOUTS: Record<
  "asteroids" | "blockfall" | "brickstorm" | "snake",
  TouchLayout
> = {
  asteroids: {
    moveShape: "row",
    move: [
      { ...left, ariaLabel: "Girar a la izquierda" },
      { ...right, ariaLabel: "Girar a la derecha" },
    ],
    actions: [
      {
        id: "thrust",
        label: "EMPUJE",
        ariaLabel: "Empuje",
        code: "ArrowUp",
        tone: "yellow",
      },
      {
        id: "fire",
        label: "DISPARO",
        ariaLabel: "Disparar",
        code: "Space",
        tone: "magenta",
      },
    ],
  },
  blockfall: {
    moveShape: "row",
    move: [
      { ...left, ariaLabel: "Mover a la izquierda", repeat: true },
      { ...right, ariaLabel: "Mover a la derecha", repeat: true },
      {
        id: "down",
        label: "▼",
        ariaLabel: "Bajar",
        code: "ArrowDown",
        repeat: true,
      },
    ],
    actions: [
      {
        id: "rotate",
        label: "ROTAR",
        ariaLabel: "Rotar pieza",
        code: "ArrowUp",
        tone: "yellow",
      },
      {
        id: "drop",
        label: "CAÍDA",
        ariaLabel: "Caída directa",
        code: "Space",
        tone: "magenta",
      },
    ],
  },
  brickstorm: {
    moveShape: "row",
    move: [
      { ...left, ariaLabel: "Mover la pala a la izquierda" },
      { ...right, ariaLabel: "Mover la pala a la derecha" },
    ],
    actions: [
      {
        id: "serve",
        label: "SERVIR",
        ariaLabel: "Servir la pelota",
        code: "Space",
        tone: "magenta",
      },
    ],
  },
  snake: {
    moveShape: "cross",
    move: [
      { id: "up", label: "▲", ariaLabel: "Arriba", code: "ArrowUp" },
      { ...left },
      { ...right },
      { id: "down", label: "▼", ariaLabel: "Abajo", code: "ArrowDown" },
    ],
    actions: [],
  },
};
