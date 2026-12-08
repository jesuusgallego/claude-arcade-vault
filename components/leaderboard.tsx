import type { ScoreRow } from "@/lib/scores";

const TOP_CLASS = [" top1", " top2", " top3"];

/** rows: [] = sin puntuaciones; null = Supabase no disponible. */
export function Leaderboard({ rows }: { rows: ScoreRow[] | null }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {rows === null ? (
        <div className="lb-state is-error" role="status">
          RANKING NO DISPONIBLE
        </div>
      ) : rows.length === 0 ? (
        <div className="lb-state" role="status">
          SIN PUNTUACIONES TODAVÍA
        </div>
      ) : (
        rows.map((r, i) => (
          <div key={r.name} className={"lb-row" + (TOP_CLASS[i] ?? "")}>
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">
              {r.name}
              <div className="text-[10px] tracking-[0.1em] text-ink-faint">
                {r.date}
              </div>
            </div>
            <div className="sc">{r.score.toLocaleString("es-ES")}</div>
          </div>
        ))
      )}
    </div>
  );
}
