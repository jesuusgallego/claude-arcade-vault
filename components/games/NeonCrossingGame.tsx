"use client";

import { useEffect, useRef } from "react";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { H, W } from "@/lib/neon-crossing/constants";
import {
  type NeonCrossingEngine,
  type NeonCrossingStats,
  createNeonCrossingEngine,
} from "@/lib/neon-crossing/engine";

interface NeonCrossingGameProps {
  paused: boolean;
  over: boolean;
  skin?: SkinId;
  onStats: (stats: NeonCrossingStats) => void;
  onGameOver: (finalScore: number) => void;
}

export default function NeonCrossingGame({
  paused,
  over,
  skin = DEFAULT_SKIN,
  onStats,
  onGameOver,
}: NeonCrossingGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NeonCrossingEngine | null>(null);

  // Refs para que el motor siempre llame a los callbacks más recientes
  // sin tener que recrearse.
  const skinRef = useRef(skin);
  const cbStats = useRef(onStats);
  const cbOver = useRef(onGameOver);
  useEffect(() => {
    cbStats.current = onStats;
  }, [onStats]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const engine = createNeonCrossingEngine(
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

  useEffect(() => {
    skinRef.current = skin;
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
