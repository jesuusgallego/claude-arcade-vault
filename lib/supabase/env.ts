/**
 * Lee las variables públicas de Supabase.
 *
 * Se leen al llamar a la función, nunca al importar el módulo: así el build no
 * falla si faltan. Cada variable se escribe literal (`process.env.NEXT_PUBLIC_X`)
 * para que Next la incruste en el bundle del navegador; un acceso dinámico
 * (`process.env[name]`) no se incrustaría.
 */
export function getSupabaseEnv(): { url: string; publishableKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "[supabase] Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
  }

  return { url, publishableKey };
}
