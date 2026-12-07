"use client";

import { useSyncExternalStore } from "react";

export type User = { name: string };
export type SavedScore = { game: string; score: number; name: string; at: number };

const USER_KEY = "av_user";
const SCORES_KEY = "av_scores";
/** Evento propio: `storage` solo se dispara en otras pestañas. */
const CHANGE_EVENT = "av-session-change";

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // localStorage no disponible: la UI sigue funcionando sin persistir.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function parseUser(raw: string | null): User | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === "object" && typeof (value as User).name === "string") {
      return { name: (value as User).name };
    }
  } catch {}
  return null;
}

function readScores(): SavedScore[] {
  const raw = readRaw(SCORES_KEY);
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as SavedScore[]) : [];
  } catch {
    return [];
  }
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === USER_KEY || e.key === SCORES_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

// useSyncExternalStore exige snapshots estables: se cachea el objeto por su string crudo.
let cachedRaw: string | null = null;
let cachedUser: User | null = null;

function getUserSnapshot(): User | null {
  const raw = readRaw(USER_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedUser = parseUser(raw);
  }
  return cachedUser;
}

function getServerUserSnapshot(): User | null {
  return null;
}

export function useUser(): User | null {
  return useSyncExternalStore(subscribe, getUserSnapshot, getServerUserSnapshot);
}

export function signIn(user: User): void {
  writeRaw(USER_KEY, JSON.stringify(user));
}

export function signOut(): void {
  writeRaw(USER_KEY, null);
}

export function saveScore(entry: Omit<SavedScore, "at">): void {
  const all = readScores();
  all.push({ ...entry, at: Date.now() });
  writeRaw(SCORES_KEY, JSON.stringify(all));
}

export function getBestScore(game: string, name: string): SavedScore | null {
  let best: SavedScore | null = null;
  for (const s of readScores()) {
    if (s.game === game && s.name === name && (!best || s.score > best.score)) best = s;
  }
  return best;
}
