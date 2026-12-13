"use server";

import { updateTag } from "next/cache";

import { getGame } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export type SaveScoreResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "unauthenticated" | "unavailable" };

const MAX_SCORE = 10_000_000;

/**
 * Guarda la puntuación del usuario con sesión e invalida los rankings cacheados.
 * El nombre y `user_id` salen de la sesión, nunca del navegador. La tabla repite
 * estas reglas con CHECK, FK y RLS: doble barrera.
 */
export async function saveScoreAction(input: {
  gameId: string;
  score: number;
}): Promise<SaveScoreResult> {
  // Una Server Action admite cualquier cuerpo: `input` puede no llegar.
  const score = input?.score;
  const gameId = input?.gameId;
  const validScore =
    Number.isInteger(score) && score >= 0 && score <= MAX_SCORE;

  if (!validScore || !(await getGame(gameId))) {
    return { ok: false, error: "invalid" };
  }

  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const userId = auth?.claims.sub;
    if (!userId) return { ok: false, error: "unauthenticated" };

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) throw new Error(profileError.message);
    if (!profile) return { ok: false, error: "unauthenticated" };

    const { error } = await supabase.from("scores").insert({
      game_id: gameId,
      player_name: profile.username,
      score,
      user_id: userId,
    });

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
