"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveScoreAction } from "@/app/juegos/[id]/jugar/actions";
import { RocasCanvas, type RocasHandle } from "@/components/games/rocas-canvas";
import type { Game } from "@/lib/games";
import { POWERUP_DURATION } from "@/lib/rocas/constants";
import type { RocasStats } from "@/lib/rocas/engine";
import { saveScore, useUser } from "@/lib/session";

type SaveState = "idle" | "saving" | "saved" | "error";

const TICK_MS = 220;
const INITIAL = { score: 0, level: 1 };
const ROCAS_INITIAL: RocasStats = {
  score: 0,
  lives: 3,
  level: 1,
  tripleShot: 0,
};

export function GamePlayer({ game }: { game: Game }) {
  const user = useUser();
  // ROCAS es un juego real (motor en canvas); el resto del catálogo sigue simulado.
  const isRocas = game.id === "rocas";
  const rocasRef = useRef<RocasHandle>(null);
  const [rocasStats, setRocasStats] = useState<RocasStats>(ROCAS_INITIAL);
  // Puntuación y nivel juntos: el nivel sube en el mismo tick que la puntuación.
  const [progress, setProgress] = useState(INITIAL);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  // Guarda contra dos clics antes de que React pinte el botón deshabilitado.
  const savingRef = useRef(false);
  // null = usar el nombre por defecto (usuario o INVITADO); el usuario llega tras hidratar.
  const [nameOverride, setNameOverride] = useState<string | null>(null);
  const name = nameOverride ?? user?.name ?? "INVITADO";
  // El HUD lee del motor en ROCAS y de la simulación en el resto.
  const { score, level } = isRocas ? rocasStats : progress;
  const lives = isRocas ? rocasStats.lives : 3; // Simulación: no se pierden vidas.

  useEffect(() => {
    if (isRocas || over || paused) return;
    const t = setInterval(() => {
      setProgress((p) => {
        const next = p.score + Math.floor(10 + Math.random() * 90);
        return {
          score: next,
          level: next % 2500 < 100 ? p.level + 1 : p.level,
        };
      });
    }, TICK_MS);
    return () => clearInterval(t);
  }, [isRocas, over, paused]);

  const restart = () => {
    if (isRocas) rocasRef.current?.restart();
    setProgress(INITIAL);
    setPaused(false);
    setOver(false);
    setSaveState("idle");
  };

  const onRocasGameOver = (finalScore: number) => {
    setRocasStats((s) => ({ ...s, score: finalScore }));
    setOver(true);
  };

  // P / Escape: no hacen nada con el modal de fin abierto.
  const togglePause = () => {
    if (!over) setPaused((p) => !p);
  };

  const autoPause = () => {
    if (!over) setPaused(true);
  };

  const onEnd = () => {
    // En ROCAS el motor llama a onGameOver, que abre el modal.
    if (isRocas) rocasRef.current?.end();
    else setOver(true);
  };

  const trimmedName = name.trim();

  // Supabase primero; av_scores solo si el servidor confirma el guardado.
  const onSave = async () => {
    if (savingRef.current || !trimmedName) return;
    savingRef.current = true;
    setSaveState("saving");
    try {
      const result = await saveScoreAction({
        gameId: game.id,
        name: trimmedName,
        score,
      });
      if (result.ok) {
        saveScore({ game: game.id, score, name: trimmedName });
        setSaveState("saved");
      } else {
        setSaveState("error");
      }
    } catch {
      // La propia llamada a la Server Action falló (red caída, servidor parado).
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  };

  const fmt = (n: number) => n.toLocaleString("es-ES");

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v" aria-live="off">
              {fmt(score)}
            </div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
          {isRocas && rocasStats.tripleShot > 0 && (
            <div className="hud-stat triple">
              <div className="l">Disparo</div>
              <div className="v">
                3x{" "}
                <span className="t">{rocasStats.tripleShot.toFixed(1)}s</span>
              </div>
              <div
                className="charge"
                aria-hidden="true"
                style={
                  {
                    "--charge": rocasStats.tripleShot / POWERUP_DURATION,
                  } as React.CSSProperties
                }
              />
            </div>
          )}
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={(e) => {
              setPaused((p) => !p);
              e.currentTarget.blur(); // que Espacio no vuelva a activar el botón
            }}
            disabled={over}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            onClick={(e) => {
              onEnd();
              e.currentTarget.blur();
            }}
            disabled={over}
          >
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {isRocas ? (
            <RocasCanvas
              ref={rocasRef}
              paused={paused}
              onStats={setRocasStats}
              onGameOver={onRocasGameOver}
              onTogglePause={togglePause}
              onAutoPause={autoPause}
            />
          ) : (
            <div className="game-arena" aria-hidden="true">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  {isRocas
                    ? "PULSA P O REANUDAR PARA CONTINUAR"
                    : "PULSA REANUDAR PARA CONTINUAR"}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {isRocas && (
        <ul className="controls-legend" aria-label="Controles">
          <li>
            <kbd>←</kbd> <kbd>→</kbd> ROTAR
          </li>
          <li>
            <kbd>↑</kbd> PROPULSAR
          </li>
          <li>
            <kbd>ESPACIO</kbd> DISPARAR
          </li>
          <li>
            <kbd>P</kbd> PAUSA
          </li>
        </ul>
      )}

      {over && (
        <div className="modal-bd">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
          >
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{fmt(score)}</div>
            {saveState !== "saved" ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setNameOverride(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                    aria-label="Tus iniciales"
                    disabled={saveState === "saving"}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="btn yellow"
                    onClick={onSave}
                    disabled={saveState === "saving" || !trimmedName}
                    aria-busy={saveState === "saving"}
                  >
                    {saveState === "saving"
                      ? "GUARDANDO…"
                      : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveState === "error" && (
                  <div className="save-error" role="alert">
                    NO SE PUDO GUARDAR
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved" role="status">
                ▸ PUNTUACIÓN GUARDADA_
              </div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/biblioteca" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
