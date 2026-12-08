"use client";

import { useEffect, useRef } from "react";
import { H, W } from "@/lib/brickstorm/constants";
import {
  type BrickstormEngine,
  type BrickstormStats,
  createBrickstormEngine,
} from "@/lib/brickstorm/engine";

interface BrickstormGameProps {
  paused: boolean;
  over: boolean;
  onStats: (stats: BrickstormStats) => void;
  onGameOver: (finalScore: number) => void;
}

export default function BrickstormGame({
  paused,
  over,
  onStats,
  onGameOver,
}: BrickstormGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BrickstormEngine | null>(null);

  // Refs para que el motor siempre llame a los callbacks más recientes
  // sin tener que recrearse.
  const cbStats = useRef(onStats);
  const cbOver = useRef(onGameOver);
  useEffect(() => {
    cbStats.current = onStats;
  }, [onStats]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const engine = createBrickstormEngine(canvasRef.current!, {
      onStats: (stats) => cbStats.current(stats),
      onGameOver: (finalScore) => cbOver.current(finalScore),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (paused) engine.pause();
    else engine.resume();
  }, [paused]);

  useEffect(() => {
    if (over) engineRef.current?.end();
  }, [over]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "contain",
      }}
    />
  );
}
