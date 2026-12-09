export const SKIN_IDS = ["classic", "neon", "retro"] as const;

export type SkinId = (typeof SKIN_IDS)[number];

export const SKIN_LABELS: Record<SkinId, string> = {
  classic: "Clásico",
  neon: "Neón",
  retro: "Retro",
};

export const DEFAULT_SKIN: SkinId = "classic";

/** Clave de `localStorage` con la skin elegida por el jugador. */
export const SKIN_STORAGE_KEY = "av_skin";

export function isSkinId(value: unknown): value is SkinId {
  return (SKIN_IDS as readonly unknown[]).includes(value);
}
