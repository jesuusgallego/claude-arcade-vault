"use client";

import type { Provider } from "@supabase/supabase-js";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import {
  createProfileAction,
  resendConfirmationAction,
  signInAction,
  signUpAction,
  type AuthResult,
} from "@/app/auth/actions";
import { useUser } from "@/app/context/UserContext";
import {
  isValidEmail,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
  PASSWORD_MIN,
  USERNAME_MAX,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

type Tab = "in" | "up";
type AuthError = Extract<AuthResult, { ok: false }>["error"];

const MESSAGES: Record<AuthError, string> = {
  invalid: "Revisa los datos e inténtalo de nuevo.",
  username_taken: "USUARIO NO DISPONIBLE",
  email_taken:
    "Ese correo ya está en uso. Inicia sesión o entra con Google o GitHub.",
  leaked_password:
    "Esa contraseña aparece en filtraciones conocidas. Elige otra.",
  bad_credentials: "Usuario, correo o contraseña incorrectos.",
  unconfirmed: "Tu cuenta está sin confirmar. Abre el enlace que te enviamos.",
  rate_limited: "Demasiados intentos. Espera un momento y vuelve a probar.",
  unavailable: "El servicio no está disponible. Inténtalo más tarde.",
};

const LINK_ERROR =
  "El enlace de confirmación ha caducado o ya se usó. Si tu cuenta sigue sin confirmar, inicia sesión para pedir otro.";

const OAUTH_ERROR =
  "No se completó el acceso: se canceló o el proveedor devolvió un error. Vuelve a intentarlo.";

const USERNAME_RULES = `El usuario debe tener de 1 a ${USERNAME_MAX} caracteres, sin @, y no puede ser INVITADO.`;

/** Primer problema de los datos de registro, o `null` si son válidos. */
function signUpProblem(username: string, email: string, password: string) {
  if (!isValidUsername(normalizeUsername(username))) return USERNAME_RULES;
  if (!isValidEmail(email.trim())) return "Escribe un correo válido.";
  if (!isValidPassword(password)) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
  }
  return null;
}

const PROVIDERS: { id: Provider; label: string }[] = [
  { id: "google", label: "GOOGLE" },
  { id: "github", label: "GITHUB" },
];

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div className="auth-sub mono">ACCESO AL SISTEMA · v2.6</div>
        </div>
        {children}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <p className="auth-loading" role="status">
      CARGANDO
      <span className="auth-cursor" aria-hidden="true" />
    </p>
  );
}

/** Reenvía el correo de confirmación y cuenta cómo ha ido. */
function ResendButton({ identifier }: { identifier: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(null);

  async function resend() {
    setPending(true);
    setResult(null);
    try {
      setResult(await resendConfirmationAction({ identifier }));
    } catch {
      setResult({ ok: false, error: "unavailable" });
    }
    setPending(false);
  }

  return (
    <div className="auth-resend">
      <button
        className="btn yellow"
        type="button"
        onClick={resend}
        disabled={pending}
      >
        {pending ? "ENVIANDO…" : "REENVIAR CORREO"}
      </button>
      <p role="status">
        {result &&
          (result.ok
            ? "Correo enviado. Revisa también la carpeta de spam."
            : MESSAGES[result.error])}
      </p>
    </div>
  );
}

function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  return (
    <div className="auth-panel slide-in">
      <h3 className="auth-title yellow" role="status">
        REVISA TU CORREO
      </h3>
      <p>Te enviamos un enlace de confirmación a</p>
      <p className="auth-email">{email}</p>
      <p>Ábrelo para activar tu cuenta y empezar a guardar puntuaciones.</p>
      <p className="auth-waiting">
        ESPERANDO CONFIRMACIÓN
        <span className="auth-cursor" aria-hidden="true" />
      </p>
      <ResendButton identifier={email} />
      <button className="btn ghost" type="button" onClick={onBack}>
        VOLVER A INICIAR SESIÓN
      </button>
    </div>
  );
}

function Account({ user, onSignOut }: { user: string; onSignOut: () => void }) {
  return (
    <div className="auth-panel">
      <p className="auth-title green">SESIÓN INICIADA</p>
      <p className="auth-player">{user}</p>
      <p>Tus puntuaciones se guardan con este nombre.</p>
      <Link href="/games" className="btn lg">
        IR A LA BIBLIOTECA
      </Link>
      <button className="btn ghost" type="button" onClick={onSignOut}>
        CERRAR SESIÓN
      </button>
    </div>
  );
}

/**
 * Acceso con Google o GitHub. Entrar y crear cuenta son el mismo flujo: el
 * navegador sale hacia el proveedor y vuelve por `/auth/callback`.
 */
function SocialButtons({
  disabled,
  leaving,
  onLeaving,
  onFail,
}: {
  disabled: boolean;
  leaving: Provider | null; // proveedor al que se está saliendo
  onLeaving: (provider: Provider | null) => void;
  onFail: () => void;
}) {
  // Al volver con el botón «atrás», el navegador restaura la página tal como
  // estaba al salir: se desbloquean los botones.
  useEffect(() => {
    function restore(e: PageTransitionEvent) {
      if (e.persisted) {
        onLeaving(null);
      }
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [onLeaving]);

  async function connect(provider: Provider) {
    onLeaving(provider);
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (!error) return;
      console.error("[signInWithOAuth]", error.message);
    } catch (err) {
      console.error("[signInWithOAuth]", err);
    }
    onLeaving(null);
    onFail();
  }

  return (
    <>
      <div className="auth-divider">O CONTINÚA CON</div>
      <div className="auth-social">
        {PROVIDERS.map(({ id, label }) => (
          <button
            key={id}
            className="btn"
            type="button"
            disabled={disabled}
            onClick={() => connect(id)}
          >
            {leaving === id ? "ABRIENDO…" : label}
          </button>
        ))}
      </div>
    </>
  );
}

/**
 * Primer acceso con Google o GitHub: la sesión existe pero falta el usuario.
 * El campo imita la entrada de iniciales de un récord, una casilla por letra.
 */
function ChooseUsername({
  suggested,
  onSignOut,
}: {
  suggested: string;
  onSignOut: () => void;
}) {
  const [username, setUsername] = useState(suggested);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Igual que en `AuthForms`: la página se oculta, no se desmonta.
  useLayoutEffect(() => {
    return () => {
      setPending(false);
      setError(null);
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    if (!isValidUsername(normalizeUsername(username))) {
      setError(USERNAME_RULES);
      return;
    }

    setPending(true);
    setError(null);

    let result: AuthResult;
    try {
      result = await createProfileAction({ username });
    } catch {
      result = { ok: false, error: "unavailable" };
    }

    if (result.ok) {
      // Recarga completa: así `UserContext` vuelve a leer el perfil.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
      return;
    }

    setError(MESSAGES[result.error]);
    setPending(false);
  }

  return (
    <div className="auth-panel slide-in">
      <h3 className="auth-title yellow">ELIGE TU USUARIO</h3>
      <p id="auth-name-help">
        Es el nombre público que verán en los rankings. No podrás cambiarlo
        después.
      </p>

      <form onSubmit={submit} noValidate>
        <div className="field auth-name-field">
          <label htmlFor="auth-name">Usuario</label>
          <input
            id="auth-name"
            name="username"
            className="auth-name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={USERNAME_MAX}
            aria-describedby="auth-name-help"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <button className="btn lg auth-submit" type="submit" disabled={pending}>
          {pending ? "GUARDANDO…" : "CONFIRMAR USUARIO"}
        </button>
      </form>

      <button
        className="btn ghost"
        type="button"
        onClick={onSignOut}
        disabled={pending}
      >
        CERRAR SESIÓN
      </button>
    </div>
  );
}

function AuthForms() {
  const [tab, setTab] = useState<Tab>("in");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{
    message: string;
    unconfirmed?: string; // identificador al que reenviar el correo
  } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<Provider | null>(null);
  const busy = pending || leaving !== null;

  // Next oculta la página al navegar en vez de desmontarla (`<Activity>`): se
  // limpia para que no vuelvan la contraseña ni los avisos.
  useLayoutEffect(() => {
    return () => {
      setPassword("");
      setPending(false);
      setError(null);
      setSentTo(null);
      setLeaving(null);
    };
  }, []);

  function changeTab(next: Tab) {
    setTab(next);
    setError(null);
    setPassword("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    const problem =
      tab === "up"
        ? signUpProblem(username, email, password)
        : !username.trim() || !password
          ? "Escribe tu usuario o correo y tu contraseña."
          : null;
    if (problem) {
      setError({ message: problem });
      return;
    }

    setPending(true);
    setError(null);

    let result: AuthResult;
    try {
      result =
        tab === "up"
          ? await signUpAction({ username, email, password })
          : await signInAction({ identifier: username, password });
    } catch {
      result = { ok: false, error: "unavailable" };
    }

    if (!result.ok) {
      setError({
        message: MESSAGES[result.error],
        unconfirmed: result.error === "unconfirmed" ? username : undefined,
      });
    } else if (tab === "up") {
      setSentTo(email.trim());
      setPassword("");
    } else {
      // Recarga completa a propósito: así el navegador lee las cookies de la
      // sesión que ha escrito la Server Action.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
      return;
    }
    setPending(false);
  }

  if (sentTo) {
    return (
      <CheckEmail
        email={sentTo}
        onBack={() => {
          setSentTo(null);
          changeTab("in");
        }}
      />
    );
  }

  return (
    <>
      <div className="auth-tabs">
        <button
          type="button"
          className={tab === "in" ? "on" : ""}
          aria-pressed={tab === "in"}
          disabled={busy}
          onClick={() => changeTab("in")}
        >
          INICIAR SESIÓN
        </button>
        <button
          type="button"
          className={tab === "up" ? "on" : ""}
          aria-pressed={tab === "up"}
          disabled={busy}
          onClick={() => changeTab("up")}
        >
          CREAR CUENTA
        </button>
      </div>

      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="auth-user">
            {tab === "in" ? "Usuario o correo" : "Usuario"}
          </label>
          <input
            id="auth-user"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={tab === "in" ? "PX_KAI o tu correo" : "PX_KAI"}
            maxLength={tab === "up" ? USERNAME_MAX : undefined}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
          {tab === "up" && (
            <small>
              Hasta {USERNAME_MAX} caracteres. Es el nombre que verán en los
              rankings.
            </small>
          )}
        </div>
        {tab === "up" && (
          <div className="field slide-in">
            <label htmlFor="auth-email">Correo electrónico</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@vault.gg"
              autoComplete="email"
            />
          </div>
        )}
        <div className="field">
          <label htmlFor="auth-pass">Contraseña</label>
          <input
            id="auth-pass"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete={tab === "in" ? "current-password" : "new-password"}
          />
          {tab === "up" && <small>Mínimo {PASSWORD_MIN} caracteres.</small>}
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error.message}
          </div>
        )}
        {error?.unconfirmed && <ResendButton identifier={error.unconfirmed} />}

        <button className="btn lg auth-submit" type="submit" disabled={busy}>
          {pending
            ? "CONECTANDO…"
            : tab === "in"
              ? "ENTRAR AL VAULT"
              : "CREAR CUENTA"}
        </button>
      </form>

      <SocialButtons
        disabled={busy}
        leaving={leaving}
        onLeaving={setLeaving}
        onFail={() => setError({ message: MESSAGES.unavailable })}
      />

      <Link href="/" className="btn ghost auth-guest">
        JUGAR COMO INVITADO
      </Link>

      <div className="auth-terms">
        AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
      </div>
    </>
  );
}

function AuthContent() {
  const { user, loading, needsUsername, suggestedUsername, signOut } =
    useUser();
  const errorParam = useSearchParams().get("error");
  const redirectError =
    errorParam === "link"
      ? LINK_ERROR
      : errorParam === "oauth"
        ? OAUTH_ERROR
        : null;

  return (
    <AuthShell>
      {redirectError && (
        <div className="auth-error" role="alert">
          {redirectError}
        </div>
      )}
      {loading ? (
        <Loading />
      ) : needsUsername ? (
        <ChooseUsername suggested={suggestedUsername} onSignOut={signOut} />
      ) : user ? (
        <Account user={user} onSignOut={signOut} />
      ) : (
        <AuthForms />
      )}
    </AuthShell>
  );
}

export default function Auth() {
  return (
    <Suspense
      fallback={
        <AuthShell>
          <Loading />
        </AuthShell>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
