import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Vuelta del acceso con Google o GitHub. Canjea el código por una sesión y
 * manda a elegir usuario a quien todavía no tiene perfil. Si se cancela en el
 * proveedor llega sin `code`.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let destination = "/auth?error=oauth";

  if (code) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        console.error("[auth/callback]", error.status, error.code);
      } else {
        const { data: profile } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", data.user.id)
          .maybeSingle();
        // Ante la duda, `/auth`: allí se vuelve a consultar el perfil.
        destination = profile ? "/" : "/auth";
      }
    } catch (err) {
      console.error("[auth/callback]", err);
    }
  }

  // `redirect` lanza una excepción: se llama fuera del `try`.
  redirect(destination);
}
