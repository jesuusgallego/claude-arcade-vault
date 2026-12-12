"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { suggestUsername } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

interface UserContextValue {
  user: string | null; // username del perfil
  loading: boolean; // true hasta conocer la sesión
  needsUsername: boolean; // hay sesión y la consulta confirmó que no hay perfil
  suggestedUsername: string;
  signOut: () => Promise<void>;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  loading: true,
  needsUsername: false,
  suggestedUsername: "",
  signOut: async () => {},
});

/** Cierra la sesión solo en este navegador; `onAuthStateChange` avisa a la UI. */
async function signOut() {
  const { error } = await createClient().auth.signOut({ scope: "local" });
  if (error) console.error("[signOut]", error.message);
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  // `undefined`: aún no se sabe si hay sesión.
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [profile, setProfile] = useState<{
    id: string;
    username: string | null;
    missing: boolean; // `false` si la consulta falló: no se sabe
  } | null>(null);
  const [suggestedUsername, setSuggestedUsername] = useState("");

  useEffect(() => {
    try {
      const { data } = createClient().auth.onAuthStateChange((_, session) => {
        setUserId(session?.user.id ?? null);
        setSuggestedUsername(
          session ? suggestUsername(session.user.user_metadata) : "",
        );
      });
      return () => data.subscription.unsubscribe();
    } catch (err) {
      // Sin configuración de Supabase la web sigue funcionando como invitado.
      console.error("[UserProvider]", err);
      queueMicrotask(() => setUserId(null));
    }
  }, []);

  // Fuera del callback de Auth: llamar a Supabase dentro de él lo bloquea.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    createClient()
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error("[UserProvider]", error.message);
        if (!cancelled) {
          setProfile({
            id: userId,
            username: data?.username ?? null,
            missing: !error && !data,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const ready = profile !== null && profile.id === userId;
  const user = ready ? profile.username : null;
  const loading = userId === undefined || (userId !== null && !ready);
  const needsUsername = ready && profile.missing;

  return (
    <UserContext.Provider
      value={{ user, loading, needsUsername, suggestedUsername, signOut }}
    >
      {children}
    </UserContext.Provider>
  );
}

const subscribeNothing = () => () => {};

export function useUser() {
  const value = useContext(UserContext);
  // Un árbol dentro de `<Suspense>` puede hidratarse cuando la sesión ya se
  // conoce: hasta hidratar se responde «cargando», como hizo el servidor.
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  return hydrated
    ? value
    : { ...value, user: null, loading: true, needsUsername: false };
}
