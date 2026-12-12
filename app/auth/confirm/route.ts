import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Destino del enlace del correo de confirmación. Canjea el `token_hash` por una
 * sesión, así que funciona aunque el correo se abra en otro dispositivo.
 */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  let confirmed = false;

  if (tokenHash && (type === "email" || type === "signup")) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      confirmed = !error;
    } catch (err) {
      console.error("[auth/confirm]", err);
    }
  }

  // `redirect` lanza una excepción: se llama fuera del `try`.
  redirect(confirmed ? "/auth" : "/auth?error=link");
}
