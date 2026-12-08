import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { GAMES } from "@/lib/games";
import type { ScoreRow } from "@/lib/scores";
import type { Database } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

export type GameStats = { best: number; plays: number };

type LeaderboardView = Database["public"]["Views"]["leaderboard"]["Row"];

/*
 * Patrón de caché: cada función exportada llama a una función interna con
 * "use cache" que LANZA si Supabase devuelve error. La exportada captura y
 * devuelve null. Así un fallo transitorio nunca queda guardado en la caché.
 * Todas comparten el tag "scores", que invalida saveScoreAction con updateTag.
 */

const dateFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** "DD/MM/AAAA" en zona Europe/Madrid. */
function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

function toScoreRows(rows: LeaderboardView[]): ScoreRow[] {
  return rows.flatMap((r) =>
    r.rank === null ||
    r.player_name === null ||
    r.score === null ||
    r.created_at === null
      ? []
      : [
          {
            rank: r.rank,
            name: r.player_name,
            score: r.score,
            date: formatDate(r.created_at),
          },
        ],
  );
}

// ─── Funciones cacheadas (lanzan en caso de error) ─────────────────────────

async function fetchAllLeaderboards(
  limit: number,
): Promise<Record<string, ScoreRow[]>> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("game_id, player_name, score, created_at, rank")
    .lte("rank", limit)
    .order("game_id")
    .order("rank");

  if (error) throw new Error(`[leaderboard] ${error.message}`);

  const boards: Record<string, ScoreRow[]> = Object.fromEntries(
    GAMES.map((g) => [g.id, []]),
  );
  for (const row of data) {
    if (row.game_id !== null && row.game_id in boards) {
      boards[row.game_id].push(...toScoreRows([row]));
    }
  }
  return boards;
}

async function fetchGameLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("game_id, player_name, score, created_at, rank")
    .eq("game_id", gameId)
    .lte("rank", limit)
    .order("rank");

  if (error) throw new Error(`[leaderboard] ${error.message}`);
  return toScoreRows(data);
}

async function fetchGameStats(gameId: string): Promise<GameStats> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("game_stats")
    .select("best, plays")
    .eq("game_id", gameId)
    .maybeSingle();

  if (error) throw new Error(`[leaderboard] ${error.message}`);
  return { best: data?.best ?? 0, plays: data?.plays ?? 0 };
}

// ─── API pública (null = Supabase no disponible) ───────────────────────────

/** Top `limit` por juego para los 8 juegos. null = Supabase no disponible. */
export async function getAllLeaderboards(
  limit = 12,
): Promise<Record<string, ScoreRow[]> | null> {
  try {
    return await fetchAllLeaderboards(limit);
  } catch (err) {
    console.error(err);
    return null;
  }
}

/** Top `limit` de un juego. null = Supabase no disponible. */
export async function getGameLeaderboard(
  gameId: string,
  limit = 10,
): Promise<ScoreRow[] | null> {
  try {
    return await fetchGameLeaderboard(gameId, limit);
  } catch (err) {
    console.error(err);
    return null;
  }
}

/** Sin partidas → { best: 0, plays: 0 }. null = Supabase no disponible. */
export async function getGameStats(gameId: string): Promise<GameStats | null> {
  try {
    return await fetchGameStats(gameId);
  } catch (err) {
    console.error(err);
    return null;
  }
}
