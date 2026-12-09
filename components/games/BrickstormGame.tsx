"use client";

import { useEffect, useRef } from "react";
import { H, W } from "@/lib/brickstorm/constants";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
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
  skin?: SkinId;
}

export default function BrickstormGame({
  paused,
  over,
  onStats,
  onGameOver,
  skin = DEFAULT_SKIN,
}: BrickstormGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BrickstormEngine | null>(null);
  const skinRef = useRef<SkinId>(skin);
  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);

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
    const engine = createBrickstormEngine(
      canvasRef.current!,
      {
        onStats: (stats) => cbStats.current(stats),
        onGameOver: (finalScore) => cbOver.current(finalScore),
      },
      skinRef.current,
    );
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

  // setSkin: se aplica en caliente, sin reiniciar la partida
  useEffect(() => {
    engineRef.current?.setSkin(skin);
  }, [skin]);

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
