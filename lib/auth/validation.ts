/**
 * Reglas de usuario, correo y contraseña, compartidas por el formulario de
 * `/auth` y las Server Actions. La tabla `profiles` repite las del usuario.
 */

export const USERNAME_MAX = 10;
export const PASSWORD_MIN = 6; // igual que en Supabase

const EMAIL_MAX = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESERVED_USERNAME = "INVITADO";

export function normalizeUsername(value: string): string {
  return value.trim().toUpperCase();
}

/** Espera un usuario ya normalizado con `normalizeUsername`. */
export function isValidUsername(username: string): boolean {
  // `[...username]` cuenta caracteres como `char_length` en Postgres.
  const length = [...username].length;

  return (
    length >= 1 &&
    length <= USERNAME_MAX &&
    !username.includes("@") && // '@' distingue un correo de un usuario
    username !== RESERVED_USERNAME
  );
}

/** Usuario propuesto a partir de `user_metadata`, o "" si no sale uno válido. */
export function suggestUsername(metadata: Record<string, unknown>): string {
  const text = (value: unknown) =>
    typeof value === "string" ? value.trim() : "";

  // GitHub trae `user_name`; Google solo el nombre real. El correo no se usa.
  const fullName = text(metadata.full_name) || text(metadata.name);
  const source = text(metadata.user_name) || fullName.split(/\s+/)[0];

  const clean = source
    .normalize("NFD")
    // Quita tildes y diéresis, pero la Ñ es una letra y se conserva.
    .replace(/([nN]̃)|\p{Mn}/gu, (_, enie?: string) => enie ?? "")
    .normalize("NFC")
    .replace(/[\s@]/g, "")
    .toUpperCase();
  const username = [...clean].slice(0, USERNAME_MAX).join("");

  return isValidUsername(username) ? username : "";
}

export function isValidEmail(email: string): boolean {
  return email.length <= EMAIL_MAX && EMAIL_PATTERN.test(email);
}

export function isValidPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN;
}
