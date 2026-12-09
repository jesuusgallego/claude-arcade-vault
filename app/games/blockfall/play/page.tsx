"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import GameShell from "@/components/games/GameShell";
import type { BlockfallStats } from "@/lib/blockfall/engine";
import { TOUCH_LAYOUTS } from "@/lib/touch-controls";

const BlockfallGame = dynamic(
  () => import("@/components/games/BlockfallGame"),
  { ssr: false },
);

const INITIAL_STATS: BlockfallStats = { score: 0, lines: 0, level: 1 };

export default function BlockfallPlay() {
  const [stats, setStats] = useState<BlockfallStats>(INITIAL_STATS);

  const handleStats = useCallback((s: BlockfallStats) => setStats(s), []);
  const handleRestart = useCallback(() => setStats(INITIAL_STATS), []);

  return (
    <GameShell
      gameId="blockfall"
      title="BLOCKFALL"
      legend="← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO SOLTAR · P PAUSA"
      score={stats.score}
      stats={[
        { label: "Líneas", value: stats.lines.toLocaleString("es-ES") },
        {
          label: "Nivel",
          value: String(stats.level).padStart(2, "0"),
          className: "level",
        },
      ]}
      onRestart={handleRestart}
      touchControls={TOUCH_LAYOUTS.blockfall}
    >
      {({ paused, over, onGameOver, skin }) => (
        <BlockfallGame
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
