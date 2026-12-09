"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  KEY_BY_CODE,
  REPEAT_DELAY,
  REPEAT_INTERVAL,
  type PadAction,
  type PadDirection,
  type TouchButton,
  type TouchLayout,
} from "@/lib/touch-controls";

type Props = {
  layout: TouchLayout;
  /** Mientras es true los botones no responden y se sueltan las teclas. */
  disabled?: boolean;
};

const ARROWS: Record<PadDirection, string> = {
  up: "M12 4 L20 16 L4 16 Z",
  right: "M8 4 L20 12 L8 20 Z",
  down: "M4 8 L20 8 L12 20 Z",
  left: "M16 4 L16 20 L4 12 Z",
};

const DIRECTIONS: PadDirection[] = ["up", "right", "down", "left"];
const ACTIONS: PadAction[] = ["b", "a"];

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
  // Códigos de tecla pulsados (táctil o físico) para iluminar el mando.
  const [lit, setLit] = useState<ReadonlySet<string>>(new Set());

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

  // Iluminación: los botones táctiles también despachan sus teclas sobre
  // `window`, así que un único listener cubre el dedo y el teclado físico.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      setLit((prev) => (prev.has(e.code) ? prev : new Set(prev).add(e.code)));
    };
    const onKeyUp = (e: KeyboardEvent) => {
      setLit((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  /** Props de un control: con eventos si hay botón, inerte si no. */
  const controlProps = (button: TouchButton | undefined, base: string) => {
    if (!button) {
      return {
        className: base,
        disabled: true,
        tabIndex: -1,
        "aria-hidden": true,
      } as const;
    }
    const onUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      release(button.id);
    };
    return {
      className: lit.has(button.code) ? `${base} on` : base,
      title: button.label,
      "aria-label": button.ariaLabel,
      disabled,
      onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
        if (disabled) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        press(button);
      },
      onPointerUp: onUp,
      onPointerCancel: onUp,
      onLostPointerCapture: onUp,
      onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
    };
  };

  return (
    <div className="gp" role="group" aria-label="Controles táctiles">
      <div className="gp-body">
        <div className="gp-col gp-col-left">
          <div className="gp-dpad">
            {DIRECTIONS.map((dir) => (
              <button
                key={dir}
                type="button"
                {...controlProps(layout.dpad[dir], `dp dp-${dir}`)}
              >
                <svg
                  className="dp-arrow"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d={ARROWS[dir]} fill="currentColor" />
                </svg>
              </button>
            ))}
            <div className="dp-hub" aria-hidden="true">
              <span className="dp-hub-gem" />
            </div>
          </div>
        </div>
        <div className="gp-col gp-col-right">
          <div className="gp-actions">
            {ACTIONS.map((act) => {
              const button = layout[act];
              return (
                <div key={act} className="gp-action">
                  <button type="button" {...controlProps(button, `ab ${act}`)}>
                    <span className="ab-ring" aria-hidden="true" />
                    <span className="ab-letter" aria-hidden="true">
                      {act.toUpperCase()}
                    </span>
                  </button>
                  <span className="gp-hint" aria-hidden="true">
                    {button?.label ?? " "}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
