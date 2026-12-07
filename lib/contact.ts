// Tipos y validación del formulario de contacto.
// Compartido entre cliente y servidor: no importar nada de servidor aquí.

export type ContactInput = { name: string; email: string; msg: string };
export type ContactField = keyof ContactInput;

/** Longitud máxima de cada campo, tras `trim()`. */
export const CONTACT_LIMITS = { name: 80, email: 254, msg: 2000 } as const;

/** Estado devuelto por la Server Action `sendContactMessage`. */
export type ContactState =
  | { status: "idle" }
  /** `name` ya recortado. */
  | { status: "success"; name: string }
  /** Campos que no pasan la validación. */
  | { status: "invalid"; fields: ContactField[] }
  /** Fallo de Resend o de configuración. */
  | { status: "error" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Devuelve los campos inválidos; `[]` si el formulario es válido. */
export function validateContact(input: ContactInput): ContactField[] {
  const name = input.name.trim();
  const email = input.email.trim();
  const msg = input.msg.trim();
  const invalid: ContactField[] = [];

  if (!name || name.length > CONTACT_LIMITS.name) invalid.push("name");
  if (!email || email.length > CONTACT_LIMITS.email || !EMAIL_RE.test(email)) invalid.push("email");
  if (!msg || msg.length > CONTACT_LIMITS.msg) invalid.push("msg");

  return invalid;
}
