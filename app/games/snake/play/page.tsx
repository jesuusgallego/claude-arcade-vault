"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import GameShell from "@/components/games/GameShell";
import type { SnakeStats } from "@/lib/snake/engine";
import { TOUCH_LAYOUTS } from "@/lib/touch-controls";

const SnakeGame = dynamic(() => import("@/components/games/SnakeGame"), {
  ssr: false,
});

const INITIAL_STATS: SnakeStats = { score: 0, length: 3, level: 1 };

export default function SnakePlay() {
  const [stats, setStats] = useState<SnakeStats>(INITIAL_STATS);

  const handleStats = useCallback((s: SnakeStats) => setStats(s), []);
  const handleRestart = useCallback(() => setStats(INITIAL_STATS), []);

  return (
    <GameShell
      gameId="snake"
      title="SNAKE"
      legend="← ↑ → ↓ / WASD MOVER · P PAUSA"
      score={stats.score}
      stats={[
        {
          label: "Longitud",
          value: String(stats.length),
          className: "length",
        },
        {
          label: "Nivel",
          value: String(stats.level).padStart(2, "0"),
          className: "level",
        },
      ]}
      onRestart={handleRestart}
      touchControls={TOUCH_LAYOUTS.snake}
    >
      {({ paused, over, onGameOver, skin }) => (
        <SnakeGame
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
