import type { SkinId } from "@/lib/skins";

/** Apariencia del juego. Solo afecta al dibujado, nunca a las mecánicas. */
export interface Skin {
  background: string;
  ship: string;
  /** Llama del propulsor. */
  thrust: string;
  bullet: string;
  asteroid: string;
  particle: string;
  hud: string;
  hudFont: string;
  /** `shadowBlur` aplicado a las formas (0 = sin glow). */
  glow: number;
  /** Grosor de línea de nave y asteroides. */
  lineWidth: number;
  /** Grosor de línea de los iconos de vida. */
  lifeLineWidth: number;
  /** Grosor de línea de las partículas. */
  particleLineWidth: number;
  /** Radio de las balas. */
  bulletSize: number;
  /** Trazos angulosos y posiciones ajustadas a rejilla de 4 px. */
  pixelated: boolean;
}

export const SKINS: Record<SkinId, Skin> = {
  classic: {
    background: "#000",
    ship: "#fff",
    thrust: "rgba(255, 130, 0, 0.85)",
    bullet: "#fff",
    asteroid: "#fff",
    particle: "#fff",
    hud: "#fff",
    hudFont: "15px monospace",
    glow: 0,
    lineWidth: 1.5,
    lifeLineWidth: 1.2,
    particleLineWidth: 1,
    bulletSize: 2,
    pixelated: false,
  },
  neon: {
    background: "#05060f",
    ship: "#00f5ff",
    thrust: "#f5ff00",
    bullet: "#00ff88",
    asteroid: "#ff006e",
    particle: "#f5ff00",
    hud: "#00f5ff",
    hudFont: "15px monospace",
    glow: 16,
    lineWidth: 2,
    lifeLineWidth: 1.6,
    particleLineWidth: 1.5,
    bulletSize: 2.5,
    pixelated: false,
  },
  retro: {
    background: "#120a00",
    ship: "#ffd060",
    thrust: "#ff6a00",
    bullet: "#ffd060",
    asteroid: "#c87800",
    particle: "#ff6a00",
    hud: "#ffb000",
    hudFont: "bold 16px monospace",
    glow: 0,
    lineWidth: 3,
    lifeLineWidth: 2.5,
    particleLineWidth: 3,
    bulletSize: 3,
    pixelated: true,
  },
};
