"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

const KEY = "av_user";
const EVENT = "av_user_change";

interface UserContextValue {
  user: string | null;
  login: (name: string) => void;
  signOut: () => void;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  login: () => {},
  signOut: () => {},
});

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

// En el servidor y en la hidratación no hay sesión: evita mismatches.
const getSnapshot = () => localStorage.getItem(KEY);
const getServerSnapshot = () => null;

function login(name: string) {
  localStorage.setItem(KEY, name.trim() || "JUGADOR");
  window.dispatchEvent(new Event(EVENT));
}

function signOut() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <UserContext.Provider value={{ user, login, signOut }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
