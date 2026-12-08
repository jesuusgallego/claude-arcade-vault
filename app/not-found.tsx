import Link from "next/link";

export default function NotFound() {
  return (
    <div className="fade-in flex flex-col items-center px-4 py-24 text-center">
      <h1 className="pixel neon-magenta flicker text-[clamp(20px,5vw,40px)]">
        GAME OVER · 404
      </h1>
      <p className="mt-5 max-w-md text-ink-dim">
        Este juego no está en el vault. Revisa el enlace o elige otro desde la
        biblioteca.
      </p>
      <Link href="/games" className="btn lg mt-8">
        VOLVER A LA BIBLIOTECA
      </Link>
    </div>
  );
}
