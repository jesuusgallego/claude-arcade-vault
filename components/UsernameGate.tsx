"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useUser } from "@/app/context/UserContext";

/**
 * Con sesión y sin usuario elegido, toda la web lleva a `/auth`. Se hace en el
 * cliente: sin perfil la RLS ya impide guardar puntuaciones.
 */
export default function UsernameGate() {
  const pathname = usePathname();
  const router = useRouter();
  const { needsUsername } = useUser();

  useEffect(() => {
    if (needsUsername && pathname !== "/auth") router.replace("/auth");
  }, [needsUsername, pathname, router]);

  return null;
}
