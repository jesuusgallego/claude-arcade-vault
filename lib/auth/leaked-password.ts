import "server-only";

import { createHash } from "node:crypto";

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 3000;

/**
 * `true` si la contraseña aparece en HaveIBeenPwned. Si no responde, `false`:
 * una caída externa no debe bloquear los registros.
 *
 * Solo salen del servidor los 5 primeros caracteres del SHA-1. Los logs no
 * incluyen la contraseña ni el hash.
 */
export async function isLeakedPassword(password: string): Promise<boolean> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  try {
    const response = await fetch(`${RANGE_URL}${prefix}`, {
      headers: { "Add-Padding": "true" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn("[isLeakedPassword] sin respuesta útil:", response.status);
      return false;
    }

    // Cada línea es `RESTO_DEL_HASH:CONTADOR`; las de relleno traen 0.
    const body = await response.text();
    return body.split("\n").some((line) => {
      const [candidate, count] = line.trim().split(":");
      return candidate === suffix && Number(count) > 0;
    });
  } catch (err) {
    // Solo el nombre: el mensaje del error podría incluir la URL con el prefijo.
    const reason = err instanceof Error ? err.name : "desconocido";
    console.warn("[isLeakedPassword] sin respuesta:", reason);
    return false;
  }
}
