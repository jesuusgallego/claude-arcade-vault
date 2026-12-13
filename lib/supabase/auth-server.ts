import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente **solo para Supabase Auth**, con la IP del jugador en
 * `Sb-Forwarded-For` para que el límite de peticiones se cuente por jugador y no
 * por la IP del servidor. Supabase solo acepta ese header con la secret key.
 *
 * Úsalo únicamente para `signUp`, `signInWithPassword` y `resend`. **Nunca** para
 * consultar tablas: con la secret key y sin sesión se salta la RLS.
 */
export async function createAuthClient(): Promise<SupabaseClient<Database>> {
  const { url } = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("[supabase] Falta SUPABASE_SECRET_KEY");
  }

  const cookieStore = await cookies();
  // El primer valor es el del jugador; los siguientes, los de cada proxy.
  const forwardedFor = (await headers()).get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0].trim();

  return createServerClient<Database>(url, secretKey, {
    global: { headers: ip ? { "Sb-Forwarded-For": ip } : {} },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}
