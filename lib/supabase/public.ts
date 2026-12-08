import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente de solo lectura para datos públicos, sin cookies ni sesión.
 *
 * Es el único cliente apto para funciones con `"use cache"`: no lee `cookies()`
 * y su resultado no depende de quién haga la petición.
 */
export function createPublicClient(): SupabaseClient<Database> {
  const { url, publishableKey } = getSupabaseEnv();

  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
