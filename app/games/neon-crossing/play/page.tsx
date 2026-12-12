"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import GameShell from "@/components/games/GameShell";
import { START_LIVES, TIME_BASE } from "@/lib/neon-crossing/constants";
import type { NeonCrossingStats } from "@/lib/neon-crossing/engine";
import { TOUCH_LAYOUTS } from "@/lib/touch-controls";

const NeonCrossingGame = dynamic(
  () => import("@/components/games/NeonCrossingGame"),
  { ssr: false },
);

const INITIAL_STATS: NeonCrossingStats = {
  score: 0,
  lives: START_LIVES,
  level: 1,
  time: TIME_BASE,
};

export default function NeonCrossingPlay() {
  const [stats, setStats] = useState<NeonCrossingStats>(INITIAL_STATS);

  const handleStats = useCallback((s: NeonCrossingStats) => setStats(s), []);
  const handleRestart = useCallback(() => setStats(INITIAL_STATS), []);

  return (
    <GameShell
      gameId="neon-crossing"
      title="NEON CROSSING"
      legend="← ↑ → ↓ / WASD SALTAR · P PAUSA"
      score={stats.score}
      stats={[
        { label: "Vidas", value: String(stats.lives), className: "lives" },
        {
          label: "Nivel",
          value: String(stats.level).padStart(2, "0"),
          className: "level",
        },
        { label: "Tiempo", value: String(stats.time) },
      ]}
      onRestart={handleRestart}
      touchControls={TOUCH_LAYOUTS["neon-crossing"]}
    >
      {({ paused, over, onGameOver, skin }) => (
        <NeonCrossingGame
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
