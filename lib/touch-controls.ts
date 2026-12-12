export type PadDirection = "up" | "left" | "right" | "down";
export type PadAction = "a" | "b";

export type TouchButton = {
  id: string; // estable, p. ej. "fire"
  label: string; // leyenda visible bajo A/B, p. ej. "DISPARO"; en el D-pad solo se usa como tooltip
  ariaLabel: string; // lectura para accesibilidad, en español
  code: string; // KeyboardEvent.code que se emite, p. ej. "Space"
  repeat?: boolean; // autorrepetición mientras se mantiene (solo blockfall)
};

export type TouchLayout = {
  /** Cruz direccional. Una dirección ausente se pinta atenuada e inerte. */
  dpad: Partial<Record<PadDirection, TouchButton>>;
  /** Botón A (magenta, el más a la derecha). Ausente → atenuado e inerte. */
  a?: TouchButton;
  /** Botón B (cian, a la izquierda de A). Ausente → atenuado e inerte. */
  b?: TouchButton;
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
  label: "Izquierda",
  ariaLabel: "Izquierda",
  code: "ArrowLeft",
};
const right: TouchButton = {
  id: "right",
  label: "Derecha",
  ariaLabel: "Derecha",
  code: "ArrowRight",
};
const down: TouchButton = {
  id: "down",
  label: "Abajo",
  ariaLabel: "Abajo",
  code: "ArrowDown",
};

export const TOUCH_LAYOUTS: Record<
  "asteroids" | "blockfall" | "brickstorm" | "snake" | "neon-crossing",
  TouchLayout
> = {
  "neon-crossing": {
    dpad: {
      up: { id: "up", label: "Arriba", ariaLabel: "Arriba", code: "ArrowUp" },
      left,
      right,
      down: { ...down, ariaLabel: "Abajo" },
    },
  },
  asteroids: {
    dpad: {
      up: {
        id: "thrust",
        label: "EMPUJE",
        ariaLabel: "Empuje",
        code: "ArrowUp",
      },
      left: { ...left, ariaLabel: "Girar a la izquierda" },
      right: { ...right, ariaLabel: "Girar a la derecha" },
    },
    a: {
      id: "fire",
      label: "DISPARO",
      ariaLabel: "Disparar",
      code: "Space",
    },
  },
  blockfall: {
    dpad: {
      up: {
        id: "rotate",
        label: "ROTAR",
        ariaLabel: "Rotar pieza",
        code: "ArrowUp",
      },
      left: { ...left, ariaLabel: "Mover a la izquierda", repeat: true },
      right: { ...right, ariaLabel: "Mover a la derecha", repeat: true },
      down: { ...down, ariaLabel: "Bajar", repeat: true },
    },
    a: {
      id: "drop",
      label: "CAÍDA",
      ariaLabel: "Caída directa",
      code: "Space",
    },
  },
  brickstorm: {
    dpad: {
      left: { ...left, ariaLabel: "Mover la pala a la izquierda" },
      right: { ...right, ariaLabel: "Mover la pala a la derecha" },
    },
    a: {
      id: "serve",
      label: "SERVIR",
      ariaLabel: "Servir la pelota",
      code: "Space",
    },
  },
  snake: {
    dpad: {
      up: { id: "up", label: "Arriba", ariaLabel: "Arriba", code: "ArrowUp" },
      left,
      right,
      down: { ...down, ariaLabel: "Abajo" },
    },
  },
};
