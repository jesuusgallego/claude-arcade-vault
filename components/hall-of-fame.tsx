"use client";

import Link from "next/link";
import { useState } from "react";
import { GAMES } from "@/lib/games";
import type { ScoreRow } from "@/lib/scores";
import { getBestScore, useUser } from "@/lib/session";

const TOP_CLASS = [" top1", " top2", " top3"];
const fmt = (n: number) => n.toLocaleString("es-ES");

function formatDate(ms: number): string {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function PodiumSlot({
  row,
  medal,
}: {
  row: ScoreRow;
  medal: "gold" | "silver" | "bronze";
}) {
  const gold = medal === "gold";
  return (
    <div className={"podium-slot " + medal}>
      {gold && (
        <div className="pixel text-[9px] tracking-[0.18em] text-gold">
          CAMPEÓN
        </div>
      )}
      <div className={"rank-num" + (gold ? " mt-1 text-[36px]" : "")}>
        {String(row.rank).padStart(2, "0")}
      </div>
      <div className="name">{row.name}</div>
      <div className={"score" + (gold ? " text-[20px]" : "")}>
        {fmt(row.score)}
      </div>
      <div className="date">{row.date}</div>
    </div>
  );
}

const MEDALS = [
  { index: 1, medal: "silver" },
  { index: 0, medal: "gold" },
  { index: 2, medal: "bronze" },
] as const;

/**
 * boards: top 12 de cada juego, leído en el servidor en una sola consulta.
 * null = Supabase no disponible. Cambiar de pestaña no hace peticiones.
 */
export function HallOfFame({
  boards,
}: {
  boards: Record<string, ScoreRow[]> | null;
}) {
  const user = useUser();
  const [tab, setTab] = useState(GAMES[0].id);
  const rows = boards?.[tab] ?? [];
  const game = GAMES.find((g) => g.id === tab) ?? GAMES[0];
  // Solo se lee con usuario, que únicamente existe en cliente tras hidratar.
  const best = user ? getBestScore(tab, user.name) : null;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs" role="group" aria-label="Elegir juego">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (tab === g.id ? " active" : "")}
            aria-pressed={tab === g.id}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      {rows.length > 0 && (
        <div className="podium">
          {MEDALS.map(({ index, medal }) =>
            rows[index] ? (
              <PodiumSlot key={medal} row={rows[index]} medal={medal} />
            ) : null,
          )}
        </div>
      )}

      <div className="hall-table" key={tab}>
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {boards === null ? (
          <div className="lb-state is-error" role="status">
            RANKING NO DISPONIBLE
          </div>
        ) : rows.length === 0 ? (
          <div className="lb-state" role="status">
            SIN PUNTUACIONES TODAVÍA
          </div>
        ) : null}
        {rows.map((r, i) => (
          <div
            key={r.name}
            className={"tr" + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{fmt(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              className="tr you"
              style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow">#--</div>
              <div className="pl text-yellow">{user.name}</div>
              {best ? (
                <>
                  <div className="sc text-yellow [text-shadow:0_0_6px_rgba(245,255,0,0.5)]">
                    {fmt(best.score)}
                  </div>
                  <div className="dt">{formatDate(best.at)}</div>
                </>
              ) : (
                <>
                  <div className="pixel text-[10px] text-ink-dim">
                    SIN PUNTUACIÓN TODAVÍA
                  </div>
                  <div className="dt">—</div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
