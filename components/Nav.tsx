"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUser } from "@/app/context/UserContext";

export default function Nav() {
  const [open, setOpen] = useState(false);
  // Ruta en la que se abrió el menú de usuario: al navegar queda cerrado solo.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { user, loading, needsUsername, signOut } = useUser();

  const isLibrary = pathname.startsWith("/games");
  const isHall = pathname === "/hall-of-fame";
  const isAbout = pathname === "/about";
  const menuOpen = menuPath === pathname;

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(e: PointerEvent) {
      if (!userRef.current?.contains(e.target as Node)) setMenuPath(null);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuPath(null);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function close() {
    setOpen(false);
  }

  function handleSignOut() {
    setMenuPath(null);
    close();
    void signOut();
  }

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark" />
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>

        <div className="links">
          <Link href="/games" className={isLibrary ? "active" : ""}>
            Biblioteca
          </Link>
          <Link href="/hall-of-fame" className={isHall ? "active" : ""}>
            Salón de la Fama
          </Link>
          <Link href="/about" className={isAbout ? "active" : ""}>
            Sobre Nosotros
          </Link>
        </div>

        <div className="spacer" />

        <div className="coin-counter">
          <span className="coin" />
          <span>CRÉDITOS · 03</span>
        </div>

        {loading ? (
          <span
            className="btn ghost auth-btn auth-btn-loading"
            role="status"
            aria-label="Cargando sesión"
          >
            ···
          </span>
        ) : needsUsername ? (
          <button
            type="button"
            className="btn ghost auth-btn"
            onClick={handleSignOut}
          >
            Cerrar sesión
          </button>
        ) : user ? (
          <div className="av-user" ref={userRef}>
            <button
              type="button"
              className="btn ghost auth-btn"
              aria-expanded={menuOpen}
              onClick={() => setMenuPath(menuOpen ? null : pathname)}
            >
              {user} ▾
            </button>
            {menuOpen && (
              <div className="av-user-menu">
                <Link href="/auth" onClick={() => setMenuPath(null)}>
                  Mi cuenta
                </Link>
                <button type="button" onClick={handleSignOut}>
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link href="/auth" className="btn auth-btn">
            Iniciar Sesión
          </Link>
        )}

        <button
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
        >
          ≡
        </button>
      </nav>

      <div
        className={`av-mobile-backdrop${open ? " open" : ""}`}
        onClick={close}
      />
      <aside className={`av-mobile-panel${open ? " open" : ""}`}>
        <div
          className="pixel neon-cyan"
          style={{ fontSize: 11, marginBottom: 16 }}
        >
          MENÚ
        </div>
        <Link
          href="/games"
          className={isLibrary ? "active" : ""}
          onClick={close}
        >
          Biblioteca
        </Link>
        <Link
          href="/hall-of-fame"
          className={isHall ? "active" : ""}
          onClick={close}
        >
          Salón de la Fama
        </Link>
        <Link href="/about" className={isAbout ? "active" : ""} onClick={close}>
          Sobre Nosotros
        </Link>
        <Link
          href="/auth"
          className={pathname === "/auth" ? "active" : ""}
          onClick={close}
        >
          {user || needsUsername ? "Cuenta" : "Iniciar Sesión"}
        </Link>
        {(user || needsUsername) && (
          <button
            type="button"
            className="av-mobile-signout"
            onClick={handleSignOut}
          >
            Cerrar sesión
          </button>
        )}
        <div style={{ flex: 1 }} />
        <div
          className="pixel"
          style={{
            fontSize: 9,
            color: "var(--ink-faint)",
            letterSpacing: "0.16em",
          }}
        >
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}
