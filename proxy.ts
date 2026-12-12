import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "@/lib/supabase/env";

/**
 * Refresca la sesión de Supabase y reescribe sus cookies. No protege rutas: cada
 * Server Function comprueba la sesión por su cuenta.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  try {
    const { url, publishableKey } = getSupabaseEnv();
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Evitan que una caché sirva la sesión de un usuario a otro.
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        },
      },
    });

    // No pongas código entre crear el cliente y `getClaims()`: es la llamada
    // que refresca el token cuando ha caducado.
    await supabase.auth.getClaims();
  } catch (err) {
    // Un fallo de Supabase no debe tumbar la web: se sigue sin refrescar.
    console.error("[proxy]", err);
  }

  return response;
}

export const config = {
  // Todo menos los estáticos.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
