import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente con la secret key: **se salta la RLS**.
 *
 * Su único uso permitido es traducir un usuario a su correo al iniciar sesión.
 * El correo obtenido nunca se devuelve al navegador.
 */
export function createAdminClient(): SupabaseClient<Database> {
  const { url } = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("[supabase] Falta SUPABASE_SECRET_KEY");
  }

  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
