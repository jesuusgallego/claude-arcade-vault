import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";
import type { GameRow, ScoreRow } from "@/lib/supabase/types";

/*
 * Lecturas públicas de Supabase para Server Components.
 *
 * Cada función exportada llama a una interna con "use cache" que LANZA si
 * Supabase devuelve error; la exportada captura y devuelve un valor vacío.
 * Así un fallo transitorio nunca queda guardado en la caché.
 * Los scores comparten el tag "scores", que invalida saveScoreAction.
 */

async function fetchGames(): Promise<GameRow[]> {
  "use cache";
  cacheTag("games");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("games")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) throw new Error(`[games] ${error.message}`);
  return data as GameRow[];
}

async function fetchTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("scores")
    .select("*")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`[scores] ${error.message}`);
  return data;
}

async function fetchRecentScores(limit: number): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("scores")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`[scores] ${error.message}`);
  return data;
}

async function fetchBestScores(limit: number): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("scores")
    .select("*")
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(`[scores] ${error.message}`);
  return data;
}

/** Todos los juegos, por orden de alta. [] si Supabase no está disponible. */
export async function getGames(): Promise<GameRow[]> {
  try {
    return await fetchGames();
  } catch (err) {
    console.error(err);
    return [];
  }
}

/** Un juego por id, o null si no existe. */
export async function getGame(id: string): Promise<GameRow | null> {
  const games = await getGames();
  return games.find((g) => g.id === id) ?? null;
}

/** Top `limit` scores de un juego. [] si Supabase no está disponible. */
export async function getTopScores(
  gameId: string,
  limit = 10,
): Promise<ScoreRow[]> {
  try {
    return await fetchTopScores(gameId, limit);
  } catch (err) {
    console.error(err);
    return [];
  }
}

/** Las últimas puntuaciones guardadas, de cualquier juego. [] si hay error. */
export async function getRecentScores(limit = 5): Promise<ScoreRow[]> {
  try {
    return await fetchRecentScores(limit);
  } catch (err) {
    console.error(err);
    return [];
  }
}

/** Las puntuaciones más altas, de cualquier juego. [] si hay error. */
export async function getBestScores(limit = 5): Promise<ScoreRow[]> {
  try {
    return await fetchBestScores(limit);
  } catch (err) {
    console.error(err);
    return [];
  }
}
