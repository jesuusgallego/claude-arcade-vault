"use server";

import { isLeakedPassword } from "@/lib/auth/leaked-password";
import {
  isValidEmail,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
} from "@/lib/auth/validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAuthClient } from "@/lib/supabase/auth-server";
import { createClient } from "@/lib/supabase/server";

export type AuthResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "invalid" // datos que no pasan la validación
        | "username_taken"
        | "email_taken"
        | "leaked_password" // aparece en HaveIBeenPwned
        | "bad_credentials"
        | "unconfirmed"
        | "rate_limited"
        | "unavailable";
    };

type AuthFailure = Extract<AuthResult, { ok: false }>["error"];

function fail(error: AuthFailure): AuthResult {
  return { ok: false, error };
}

/** Traduce los errores de Supabase Auth. Solo registra el código, sin datos. */
function fromAuthError(
  action: string,
  error: { code?: string; status?: number },
): AuthResult {
  if (error.status === 429) return fail("rate_limited");

  switch (error.code) {
    case "invalid_credentials":
      return fail("bad_credentials");
    case "email_not_confirmed":
      return fail("unconfirmed");
    case "email_address_invalid":
    case "validation_failed":
    case "weak_password":
      return fail("invalid");
    default:
      console.error(`[${action}]`, error.status, error.code);
      return fail("unavailable");
  }
}

async function isUsernameTaken(username: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data !== null;
}

/**
 * Correo de la cuenta identificada por `identifier` (con '@' es un correo; sin
 * '@', un usuario), o `null` si el usuario no existe.
 *
 * El resultado nunca se devuelve al navegador.
 */
async function resolveEmail(identifier: string): Promise<string | null> {
  if (identifier.includes("@")) return identifier;

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id")
    .eq("username", normalizeUsername(identifier))
    .maybeSingle();

  if (profileError) throw new Error(profileError.message);
  if (!profile) return null;

  const { data, error } = await admin.auth.admin.getUserById(profile.id);
  if (error) throw new Error(error.message);
  return data.user.email ?? null;
}

export async function signUpAction(input: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  // Una Server Action admite cualquier cuerpo: `input` puede no llegar.
  const username =
    typeof input?.username === "string"
      ? normalizeUsername(input.username)
      : "";
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";

  if (
    !isValidUsername(username) ||
    !isValidEmail(email) ||
    !isValidPassword(password)
  ) {
    return fail("invalid");
  }

  try {
    if (await isUsernameTaken(username)) return fail("username_taken");
    if (await isLeakedPassword(password)) return fail("leaked_password");

    const supabase = await createAuthClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });

    if (error) {
      // El fallo del trigger llega genérico: puede que otro registro haya
      // ocupado el usuario entre la comprobación y el alta.
      if (await isUsernameTaken(username)) return fail("username_taken");
      return fromAuthError("signUpAction", error);
    }

    // Con un correo ya confirmado, Supabase no da error ni envía nada:
    // devuelve un usuario ficticio sin identidades.
    if (data.user?.identities?.length === 0) return fail("email_taken");
  } catch (err) {
    console.error("[signUpAction]", err);
    return fail("unavailable");
  }

  return { ok: true };
}

/** Crea el perfil de una sesión que aún no tiene usuario (Google o GitHub). */
export async function createProfileAction(input: {
  username: string;
}): Promise<AuthResult> {
  const username =
    typeof input?.username === "string"
      ? normalizeUsername(input.username)
      : "";

  if (!isValidUsername(username)) return fail("invalid");

  try {
    const supabase = await createClient();
    // El `id` sale de la sesión, nunca del navegador; la RLS lo vuelve a exigir.
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) return fromAuthError("createProfileAction", authError);

    const { error } = await supabase
      .from("profiles")
      .insert({ id: auth.user.id, username });

    if (error) {
      // La cuenta ya tiene perfil (otra pestaña): no hay nada que hacer.
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", auth.user.id)
        .maybeSingle();
      if (profile) return { ok: true };

      if (error.code === "23505") return fail("username_taken"); // unique
      if (error.code === "23514") return fail("invalid"); // check

      console.error("[createProfileAction]", error.code);
      return fail("unavailable");
    }
  } catch (err) {
    console.error("[createProfileAction]", err);
    return fail("unavailable");
  }

  return { ok: true };
}

export async function signInAction(input: {
  identifier: string;
  password: string;
}): Promise<AuthResult> {
  const identifier =
    typeof input?.identifier === "string" ? input.identifier.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";

  if (!identifier || !password) return fail("invalid");

  try {
    const email = await resolveEmail(identifier);
    if (!email) return fail("bad_credentials");

    const supabase = await createAuthClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) return fromAuthError("signInAction", error);
  } catch (err) {
    console.error("[signInAction]", err);
    return fail("unavailable");
  }

  return { ok: true };
}

export async function resendConfirmationAction(input: {
  identifier: string;
}): Promise<AuthResult> {
  const identifier =
    typeof input?.identifier === "string" ? input.identifier.trim() : "";

  if (!identifier) return fail("invalid");

  try {
    const email = await resolveEmail(identifier);
    // Un usuario inexistente responde igual que uno real.
    if (!email) return { ok: true };

    const supabase = await createAuthClient();
    const { error } = await supabase.auth.resend({ type: "signup", email });

    if (error) return fromAuthError("resendConfirmationAction", error);
  } catch (err) {
    console.error("[resendConfirmationAction]", err);
    return fail("unavailable");
  }

  return { ok: true };
}
