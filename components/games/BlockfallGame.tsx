"use client";

import { useEffect, useRef } from "react";
import { H, W } from "@/lib/blockfall/constants";
import {
  type BlockfallEngine,
  type BlockfallStats,
  createBlockfallEngine,
} from "@/lib/blockfall/engine";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";

interface BlockfallGameProps {
  paused: boolean;
  over: boolean;
  skin?: SkinId;
  onStats: (stats: BlockfallStats) => void;
  onGameOver: (finalScore: number) => void;
}

export default function BlockfallGame({
  paused,
  over,
  skin = DEFAULT_SKIN,
  onStats,
  onGameOver,
}: BlockfallGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BlockfallEngine | null>(null);
  const skinRef = useRef(skin);

  // Refs para que el motor siempre llame a los callbacks más recientes
  // sin tener que recrearse.
  const cbStats = useRef(onStats);
  const cbOver = useRef(onGameOver);
  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);
  useEffect(() => {
    cbStats.current = onStats;
  }, [onStats]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const engine = createBlockfallEngine(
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
