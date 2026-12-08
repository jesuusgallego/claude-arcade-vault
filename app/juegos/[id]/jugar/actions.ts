"use server";

import { updateTag } from "next/cache";

import { GAMES } from "@/lib/games";
import { createClient } from "@/lib/supabase/server";

export type SaveScoreResult =
  { ok: true } | { ok: false; error: "invalid" | "unavailable" };

const MAX_SCORE = 10_000_000;

/**
 * Guarda una puntuación en Supabase e invalida los rankings cacheados.
 * La tabla repite estas reglas con CHECK y FK: doble barrera.
 */
export async function saveScoreAction(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult> {
  const name =
    typeof input.name === "string" ? input.name.trim().toUpperCase() : "";
  const { score, gameId } = input;

  const validName = name.length >= 1 && name.length <= 10;
  const validScore =
    Number.isInteger(score) && score >= 0 && score <= MAX_SCORE;
  const validGame = GAMES.some((g) => g.id === gameId);

  if (!validName || !validScore || !validGame) {
    return { ok: false, error: "invalid" };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: name, score });

    if (error) {
      console.error("[saveScoreAction]", error.message);
      return { ok: false, error: "unavailable" };
    }
  } catch (err) {
    console.error("[saveScoreAction]", err);
    return { ok: false, error: "unavailable" };
  }

  updateTag("scores");
  return { ok: true };
}
