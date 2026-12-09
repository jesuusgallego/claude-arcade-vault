"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@/app/context/UserContext";
import { saveScoreAction } from "@/app/games/actions";
import {
  DEFAULT_SKIN,
  SKIN_IDS,
  SKIN_LABELS,
  SKIN_STORAGE_KEY,
  isSkinId,
  type SkinId,
} from "@/lib/skins";
import type { TouchLayout } from "@/lib/touch-controls";
import TouchControls from "./TouchControls";

export type HudStat = { label: string; value: string; className?: string };

export type GameApi = {
  /** Pausa manual, por tecla o automática. */
  paused: boolean;
  /** Modal abierto: el juego deja de responder. */
  over: boolean;
  onGameOver(finalScore: number): void;
  /** Skin elegida por el jugador; los juegos sin skins la ignoran. */
  skin: SkinId;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type Props = {
  gameId: string;
  /** Texto de `.crt-bottom`. */
  title: string;
  /** Leyenda de controles bajo el CRT. */
  legend: string;
  /** Último valor de puntuación recibido del juego. */
  score: number;
  /** Stats extra del HUD (vidas, nivel, líneas…). */
  stats: HudStat[];
  /** La página resetea sus stats. */
  onRestart(): void;
  /** Botones táctiles bajo el CRT (solo punteros gruesos). Opcional. */
  touchControls?: TouchLayout;
  children(api: GameApi): React.ReactNode;
};

/**
 * Marco común de los reproductores: HUD, botones, CRT con overlay de pausa
 * y modal FIN DEL JUEGO con el guardado de la puntuación.
 */
export default function GameShell({
  gameId,
  title,
  legend,
  score,
  stats,
  onRestart,
  touchControls,
  children,
}: Props) {
  const { user } = useUser();

  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [name, setName] = useState(user ?? "INVITADO");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [gameKey, setGameKey] = useState(0);
  const [skin, setSkinState] = useState<SkinId>(DEFAULT_SKIN);

  // La preferencia se lee solo en el cliente tras montar (evita errores de hidratación).
  useEffect(() => {
    const stored = localStorage.getItem(SKIN_STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isSkinId(stored)) setSkinState(stored);
  }, []);

  function chooseSkin(id: SkinId) {
    setSkinState(id);
    localStorage.setItem(SKIN_STORAGE_KEY, id);
  }
  // Bloqueo síncrono: un doble clic llega antes de que se pinte `disabled`.
  const savingRef = useRef(false);

  const openModal = useCallback(
    (final: number) => {
      setFinalScore(final);
      setName(localStorage.getItem("av_player_name") || user || "INVITADO");
      setOver(true);
    },
    [user],
  );

  // P / Escape alternan la pausa, salvo con el modal abierto o escribiendo.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== "KeyP" && e.code !== "Escape") return;
      if (over || e.repeat) return;
      const target = e.target;
      if (target instanceof Element && target.closest("input, textarea"))
        return;
      e.preventDefault();
      setPaused((p) => !p);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [over]);

  // Al ocultar la pestaña, pausa (si no hay modal abierto).
  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === "hidden" && !over) setPaused(true);
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [over]);

  function restart() {
    onRestart();
    setPaused(false);
    setOver(false);
    setSaveState("idle");
    setName(user ?? "INVITADO");
    setGameKey((k) => k + 1);
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed || savingRef.current) return;
    savingRef.current = true;
    setSaveState("saving");
    localStorage.setItem("av_player_name", trimmed);
    try {
      const result = await saveScoreAction({
        gameId,
        name: trimmed,
        score: finalScore,
      });
      setSaveState(result.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  }

  return (
    <div
      className="av-player fade-in"
      onContextMenu={
        touchControls
          ? (e) => {
              // Evita el menú contextual al mantener pulsado, salvo en el input.
              if (
                e.target instanceof Element &&
                e.target.closest("input, textarea")
              )
                return;
              e.preventDefault();
            }
          : undefined
      }
    >
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          {stats.map((s) => (
            <div
              key={s.label}
              className={s.className ? `hud-stat ${s.className}` : "hud-stat"}
            >
              <div className="l">{s.label}</div>
              <div className="v">{s.value}</div>
            </div>
          ))}
        </div>
        <div className="hud-actions">
          <div
            role="group"
            aria-label="Apariencia del juego"
            style={{ display: "flex", gap: 4, alignItems: "center" }}
          >
            {SKIN_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={skin === id ? "btn" : "btn ghost"}
                aria-pressed={skin === id}
                style={{ padding: "6px 10px", fontSize: 11 }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  chooseSkin(id);
                }}
              >
                {SKIN_LABELS[id].toUpperCase()}
              </button>
            ))}
          </div>
          <button
            className="btn yellow"
            onClick={(e) => {
              e.currentTarget.blur();
              setPaused((p) => !p);
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            className="btn magenta"
            onClick={(e) => {
              e.currentTarget.blur();
              openModal(score);
            }}
          >
            FIN
          </button>
          <Link href={`/games/${gameId}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          <Fragment key={gameKey}>
            {children({ paused, over, onGameOver: openModal, skin })}
          </Fragment>
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA P O REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {touchControls && (
        <TouchControls layout={touchControls} disabled={paused || over} />
      )}

      <p className="crt-legend">{legend}</p>

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{finalScore.toLocaleString("es-ES")}</div>
            {saveState !== "saved" ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                    maxLength={10}
                    disabled={saveState === "saving"}
                  />
                  <button
                    className="btn yellow"
                    onClick={save}
                    disabled={saveState === "saving" || !name.trim()}
                  >
                    {saveState === "saving"
                      ? "GUARDANDO…"
                      : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveState === "error" && (
                  <div className="save-error" role="alert">
                    ▸ NO SE PUDO GUARDAR
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
