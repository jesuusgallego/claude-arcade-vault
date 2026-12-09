"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  KEY_BY_CODE,
  REPEAT_DELAY,
  REPEAT_INTERVAL,
  type TouchButton,
  type TouchLayout,
} from "@/lib/touch-controls";

type Props = {
  layout: TouchLayout;
  /** Mientras es true los botones no responden y se sueltan las teclas. */
  disabled?: boolean;
};

type Held = {
  button: TouchButton;
  delay?: ReturnType<typeof setTimeout>;
  interval?: ReturnType<typeof setInterval>;
};

function emit(type: "keydown" | "keyup", button: TouchButton, repeat = false) {
  window.dispatchEvent(
    new KeyboardEvent(type, {
      code: button.code,
      key: KEY_BY_CODE[button.code] ?? button.code,
      bubbles: true,
      repeat,
    }),
  );
}

export default function TouchControls({ layout, disabled = false }: Props) {
  // Botones pulsados ahora mismo, con sus temporizadores de autorrepetición.
  const held = useRef<Map<string, Held>>(new Map());

  const release = useCallback((id: string) => {
    const entry = held.current.get(id);
    if (!entry) return;
    clearTimeout(entry.delay);
    clearInterval(entry.interval);
    held.current.delete(id);
    emit("keyup", entry.button);
  }, []);

  const releaseAll = useCallback(() => {
    for (const id of [...held.current.keys()]) release(id);
  }, [release]);

  const press = useCallback((button: TouchButton) => {
    if (held.current.has(button.id)) return;
    const entry: Held = { button };
    held.current.set(button.id, entry);
    emit("keydown", button);
    if (button.repeat) {
      entry.delay = setTimeout(() => {
        emit("keydown", button, true);
        entry.interval = setInterval(
          () => emit("keydown", button, true),
          REPEAT_INTERVAL,
        );
      }, REPEAT_DELAY);
    }
  }, []);

  // Suelta todo al deshabilitar (pausa / modal) y al desmontar.
  useEffect(() => {
    if (disabled) releaseAll();
  }, [disabled, releaseAll]);

  useEffect(() => releaseAll, [releaseAll]);

  const renderButton = (button: TouchButton) => {
    const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      press(button);
    };
    const onUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      release(button.id);
    };
    return (
      <button
        key={button.id}
        type="button"
        className={`touch-btn touch-btn-${button.tone ?? "cyan"} touch-btn-${button.id}`}
        aria-label={button.ariaLabel}
        disabled={disabled}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onLostPointerCapture={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {button.label}
      </button>
    );
  };

  return (
    <div
      className="touch-controls"
      role="group"
      aria-label="Controles táctiles"
    >
      <div className={`touch-move touch-move-${layout.moveShape}`}>
        {layout.move.map(renderButton)}
      </div>
      {layout.actions.length > 0 && (
        <div className="touch-actions">{layout.actions.map(renderButton)}</div>
      )}
    </div>
  );
}
