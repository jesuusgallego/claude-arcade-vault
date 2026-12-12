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

export function isValidEmail(email: string): boolean {
  return email.length <= EMAIL_MAX && EMAIL_PATTERN.test(email);
}

export function isValidPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN;
}
