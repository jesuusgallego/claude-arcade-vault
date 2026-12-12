// Halos pre-renderizados de ASTEROIDS: el glow de cada forma se calcula una vez
// en un canvas oculto y en cada frame solo se copia con drawImage. El trazo
// nítido se sigue dibujando en vectorial encima, sin shadowBlur.

export type GlowSprite = {
  canvas: HTMLCanvasElement;
  /** Distancia del centro de la forma al borde del sprite, en px. */
  half: number;
};

export type GlowCache = {
  /**
   * Devuelve el halo de `key`; lo genera la primera vez que se pide. `extent` es
   * el radio de la forma y `draw` la pinta centrada en (0, 0).
   */
  get(
    key: string | object,
    extent: number,
    color: string,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ): GlowSprite;
};

/** Desplazamiento con el que la forma queda fuera del canvas y solo cae su sombra. */
const OFFSCREEN = 4096;

/** Caché de una skin con glow; al cambiar de skin se descarta entera. */
export function createGlowCache(blur: number, lineWidth: number): GlowCache {
  const named = new Map<string, GlowSprite>();
  // Las formas propias de una instancia (rocas) mueren con ella.
  const owned = new WeakMap<object, GlowSprite>();

  function render(
    extent: number,
    color: string,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ): GlowSprite {
    // La sombra de canvas se desvanece a ~1,5 veces su shadowBlur.
    const half = Math.ceil(extent + blur * 1.5 + lineWidth);
    const canvas = document.createElement("canvas");
    canvas.width = half * 2;
    canvas.height = half * 2;
    const ctx = canvas.getContext("2d")!;
    ctx.shadowBlur = blur;
    ctx.shadowColor = color;
    // El desplazamiento de la sombra va en px del canvas, ajeno a la transformación.
    ctx.shadowOffsetX = OFFSCREEN;
    ctx.translate(half - OFFSCREEN, half);
    draw(ctx);
    return { canvas, half };
  }

  return {
    get(key, extent, color, draw) {
      let sprite =
        typeof key === "string" ? named.get(key) : owned.get(key as object);
      if (!sprite) {
        sprite = render(extent, color, draw);
        if (typeof key === "string") named.set(key, sprite);
        else owned.set(key, sprite);
      }
      return sprite;
    },
  };
}
