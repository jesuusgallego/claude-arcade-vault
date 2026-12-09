"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import GameShell from "@/components/games/GameShell";
import { TOUCH_LAYOUTS } from "@/lib/touch-controls";

const AsteroidsGame = dynamic(
  () => import("@/components/games/AsteroidsGame"),
  { ssr: false },
);

export default function AsteroidsPlay() {
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);

  const handleScoreChange = useCallback((s: number) => setScore(s), []);
  const handleLivesChange = useCallback((l: number) => setLives(l), []);
  const handleLevelChange = useCallback((l: number) => setLevel(l), []);

  const handleRestart = useCallback(() => {
    setScore(0);
    setLives(3);
    setLevel(1);
  }, []);

  return (
    <GameShell
      gameId="asteroids"
      title="ASTEROIDS"
      legend="← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA"
      score={score}
      stats={[
        {
          label: "Vidas",
          value: "♥ ".repeat(Math.max(0, lives)).trim() || "—",
          className: "lives",
        },
        {
          label: "Nivel",
          value: String(level).padStart(2, "0"),
          className: "level",
        },
      ]}
      onRestart={handleRestart}
      touchControls={TOUCH_LAYOUTS.asteroids}
    >
      {({ paused, over, onGameOver, skin }) => (
        <AsteroidsGame
          paused={paused || over}
          skin={skin}
          onScoreChange={handleScoreChange}
          onLivesChange={handleLivesChange}
          onLevelChange={handleLevelChange}
          onGameOver={(finalScore) => {
            setScore(finalScore);
            onGameOver(finalScore);
          }}
        />
      )}
    </GameShell>
  );
}
