"use client";

import Link from "next/link";
import { useUser } from "@/app/context/UserContext";

type Props = {
  saving?: boolean;
  onSave(): void;
};

/**
 * Parte del modal FIN DEL JUEGO antes de guardar: con sesión, el nombre y el
 * botón; como invitado, el aviso para iniciar sesión.
 */
export default function ScoreSave({ saving = false, onSave }: Props) {
  const { user, loading } = useUser();

  if (loading) {
    return (
      <p className="guest-notice" role="status">
        Comprobando tu sesión…
      </p>
    );
  }

  if (!user) {
    return (
      <div className="guest-notice">
        <p>Juegas como invitado, así que esta puntuación no se guarda.</p>
        <Link href="/auth" className="btn yellow">
          INICIAR SESIÓN
        </Link>
      </div>
    );
  }

  return (
    <div className="input-row">
      <div className="player-tag">{user}</div>
      <button className="btn yellow" onClick={onSave} disabled={saving}>
        {saving ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
      </button>
    </div>
  );
}
