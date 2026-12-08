"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { W, H } from "@/lib/rocas/constants";
import {
  createRocasEngine,
  type RocasEngine,
  type RocasStats,
} from "@/lib/rocas/engine";

export type RocasHandle = { restart(): void; end(): void };

type Props = {
  ref: React.Ref<RocasHandle>;
  paused: boolean;
  onStats(stats: RocasStats): void;
  onGameOver(finalScore: number): void;
  onTogglePause(): void; // teclas P / Escape
  onAutoPause(): void; // visibilitychange → hidden
};

function isTextInput(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
}

export function RocasCanvas({
  ref,
  paused,
  onStats,
  onGameOver,
  onTogglePause,
  onAutoPause,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RocasEngine | null>(null);

  // Callbacks más recientes: el motor se crea una sola vez y siempre llama a la última versión.
  const callbacksRef = useRef({
    onStats,
    onGameOver,
    onTogglePause,
    onAutoPause,
  });
  useEffect(() => {
    callbacksRef.current = { onStats, onGameOver, onTogglePause, onAutoPause };
  });

  // Montaje / destrucción del motor
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createRocasEngine(canvas, {
      onStats: (s) => callbacksRef.current.onStats(s),
      onGameOver: (score) => callbacksRef.current.onGameOver(score),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, []);

  // Sincroniza la pausa de React con el motor
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (paused) engine.pause();
    else engine.resume();
  }, [paused]);

  // Atajos de pausa (P / Escape) y pausa automática al ocultar la pestaña
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTextInput(e.target)) return;
      if (e.code === "KeyP" || e.code === "Escape") {
        e.preventDefault();
        callbacksRef.current.onTogglePause();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden")
        callbacksRef.current.onAutoPause();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      restart: () => engineRef.current?.restart(),
      end: () => engineRef.current?.end(),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      className="rocas-canvas"
      aria-label="ROCAS: área de juego"
    />
  );
}
