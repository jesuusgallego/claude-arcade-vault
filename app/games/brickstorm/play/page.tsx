"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import GameShell from "@/components/games/GameShell";
import type { BrickstormStats } from "@/lib/brickstorm/engine";
import { TOUCH_LAYOUTS } from "@/lib/touch-controls";

const BrickstormGame = dynamic(
  () => import("@/components/games/BrickstormGame"),
  { ssr: false },
);

const INITIAL_STATS: BrickstormStats = { score: 0, lives: 3, level: 1 };

export default function BrickstormPlay() {
  const [stats, setStats] = useState<BrickstormStats>(INITIAL_STATS);

  const handleStats = useCallback((s: BrickstormStats) => setStats(s), []);
  const handleRestart = useCallback(() => setStats(INITIAL_STATS), []);

  return (
    <GameShell
      gameId="brickstorm"
      title="BRICKSTORM"
      legend="← → / RATÓN MOVER · ESPACIO SACAR · P PAUSA"
      score={stats.score}
      stats={[
        {
          label: "Vidas",
          value: "♥ ".repeat(Math.max(0, stats.lives)).trim() || "—",
          className: "lives",
        },
        {
          label: "Nivel",
          value: String(stats.level).padStart(2, "0"),
          className: "level",
        },
      ]}
      onRestart={handleRestart}
      touchControls={TOUCH_LAYOUTS.brickstorm}
    >
      {({ paused, over, onGameOver, skin }) => (
        <BrickstormGame
          paused={paused}
          over={over}
          skin={skin}
          onStats={handleStats}
          onGameOver={(finalScore) => {
            setStats((s) => ({ ...s, score: finalScore }));
            onGameOver(finalScore);
          }}
        />
      )}
    </GameShell>
  );
}
