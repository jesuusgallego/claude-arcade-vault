/**
 * Comprueba la conexión con Supabase usando las variables públicas.
 * Uso: npm run supabase:check  (lee .env y .env.local si existen)
 *
 * Nunca imprime la publishable key.
 */

async function main(): Promise<number> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    console.error("✗ Faltan variables de Supabase");
    return 1;
  }

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
    });

    if (response.ok) {
      console.log(`✓ Supabase conectado (${url})`);
      return 0;
    }

    console.error(`✗ Supabase no responde: ${response.status}`);
    return 1;
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`✗ Supabase no responde: ${name}`);
    return 1;
  }
}

main().then((code) => process.exit(code));
