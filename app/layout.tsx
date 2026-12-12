import type { Metadata } from "next";
import { JetBrains_Mono, Press_Start_2P } from "next/font/google";
import { Suspense } from "react";
import Nav from "@/components/Nav";
import UsernameGate from "@/components/UsernameGate";
import { UserProvider } from "./context/UserContext";
import "./globals.css";

const pressStart = Press_Start_2P({
  variable: "--font-press-start",
  weight: "400",
  subsets: ["latin"],
  // Sin fallback ajustado: los glifos que no tiene la fuente (♥, ◆…) se
  // dibujarían con un Arial escalado mucho mayor que en el diseño.
  adjustFontFallback: false,
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Arcade Vault",
  description: "Juega juegos arcade online y compite por la mayor puntuación.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`h-full ${pressStart.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-full flex flex-col">
        <UserProvider>
          <div className="av-bg" aria-hidden="true">
            <div className="av-floor" />
          </div>
          <div className="av-noise" aria-hidden="true" />
          {/* usePathname se suspende en rutas con params desconocidos (cacheComponents). */}
          <Suspense fallback={null}>
            <Nav />
            <UsernameGate />
          </Suspense>
          <main className="av-main" style={{ position: "relative", zIndex: 2 }}>
            {children}
          </main>
          <footer
            style={{
              borderTop: "1px solid var(--line)",
              padding: "20px 32px",
              textAlign: "center",
              color: "var(--ink-faint)",
              fontFamily: "var(--mono)",
              fontSize: 11,
              letterSpacing: "0.16em",
            }}
          >
            © 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0
          </footer>
        </UserProvider>
      </body>
    </html>
  );
}
