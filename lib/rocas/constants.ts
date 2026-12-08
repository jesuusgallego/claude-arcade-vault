// Área lógica del juego (el canvas se escala por CSS)
export const W = 800;
export const H = 600;

// Tablas por tamaño de asteroide (índice 1 = pequeño, 2 = mediano, 3 = grande)
export const RADII = [0, 16, 30, 50];
export const SPEEDS = [0, 85, 55, 32];
export const POINTS = [0, 100, 50, 20];

// Power-up de triple disparo
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5;
export const POWERUP_TTL = 12;
export const TRIPLE_SPREAD = 0.18;

// Paleta neón del Vault
export const PALETTE = {
  bg: "#000",
  ship: "#00f5ff", // --cyan
  thrust: "#ff006e", // --magenta
  asteroid: "#ff006e", // --magenta
  bullet: "#f5ff00", // --yellow
  powerUp: "#00ff88", // --green
  particle: "#00f5ff",
} as const;
