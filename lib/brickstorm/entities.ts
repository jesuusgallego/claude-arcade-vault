import {
  BALL_SPEED,
  BRICKS_X,
  BRICKS_Y,
  BRICK_H,
  BRICK_W,
  FLASH_DURATION,
  FLASH_GROW,
  MAX_BOUNCE_ANGLE,
  PADDLE_CATCH_TOLERANCE,
  SPEED_STEP,
  type Skin,
} from "./constants";
import { LEVELS, type BlockColor } from "./levels";
import type { SpriteCache } from "./sprites";

export type Rect = { x: number; y: number; w: number; h: number };
export type Paddle = Rect;
export type Ball = {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
};
export type Brick = Rect & { color: BlockColor; alive: boolean };
export type Flash = Rect & { color: BlockColor; elapsed: number }; // elapsed en s

const DEG = Math.PI / 180;

/** Bloques del nivel `level` (1, 2, …): patrón LEVELS[(level − 1) % 5]. */
export function buildBricks(level: number): Brick[] {
  const def = LEVELS[(level - 1) % LEVELS.length];
  return def.blocks.map((b) => ({
    x: BRICKS_X + b.col * BRICK_W,
    y: BRICKS_Y + b.row * BRICK_H,
    w: BRICK_W,
    h: BRICK_H,
    color: b.color,
    alive: true,
  }));
}

/** Módulo de la velocidad de la pelota en el nivel `level`. */
export function levelSpeed(level: number): number {
  return BALL_SPEED * SPEED_STEP ** (level - 1);
}

/** AABB entre la pelota y un rectángulo, como el original. */
export function collideAABB(ball: Ball, r: Rect): boolean {
  return (
    ball.x < r.x + r.w &&
    ball.x + ball.size > r.x &&
    ball.y < r.y + r.h &&
    ball.y + ball.size > r.y
  );
}

/** Pone la velocidad con módulo `speed` y ángulo `deg` desde la vertical (hacia arriba). */
export function launchAt(ball: Ball, speed: number, deg: number): void {
  ball.vx = speed * Math.sin(deg * DEG);
  ball.vy = -speed * Math.cos(deg * DEG);
}

/**
 * Rebote en la paleta. Solo con vy > 0 y dentro de la tolerancia del original.
 * El ángulo de salida depende del punto de impacto (±MAX_BOUNCE_ANGLE) y se
 * conserva el módulo de la velocidad. Devuelve true si ha rebotado.
 */
export function paddleBounce(ball: Ball, paddle: Paddle): boolean {
  if (
    ball.vy <= 0 ||
    ball.x + ball.size <= paddle.x ||
    ball.x >= paddle.x + paddle.w ||
    ball.y + ball.size < paddle.y ||
    ball.y + ball.size > paddle.y + paddle.h + PADDLE_CATCH_TOLERANCE
  ) {
    return false;
  }
  const ballCenter = ball.x + ball.size / 2;
  const paddleCenter = paddle.x + paddle.w / 2;
  const offset = Math.max(
    -1,
    Math.min(1, (ballCenter - paddleCenter) / (paddle.w / 2)),
  );
  ball.y = paddle.y - ball.size;
  launchAt(ball, Math.hypot(ball.vx, ball.vy), offset * MAX_BOUNCE_ANGLE);
  return true;
}

// ─── Dibujo ─────────────────────────────────────────────────────────────

/** Forma de la paleta, sin glow; la usan el dibujo y su halo. */
export function paddleShape(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (skin.pixelated) {
    ctx.fillRect(Math.round(x), y, w, h);
  } else {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  }
}

/** Forma de la pelota, sin glow; la usan el dibujo y su halo. */
export function ballShape(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  size: number,
): void {
  const r = size / 2;
  if (skin.pixelated) {
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  } else {
    ctx.beginPath();
    ctx.arc(x + r, y + r, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Un bloque completo con su glow; solo se usa para generar su sprite. */
export function drawBrick(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  color: BlockColor,
  x: number,
  y: number,
): void {
  const hex = skin.bricks[color];
  ctx.lineWidth = skin.lineWidth;
  if (skin.pixelated) ctx.lineJoin = "miter";
  ctx.shadowColor = hex;
  ctx.shadowBlur = skin.brickGlow;
  ctx.fillStyle = hex;
  ctx.globalAlpha = skin.brickFillAlpha;
  ctx.fillRect(x + 2, y + 2, BRICK_W - 4, BRICK_H - 4);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = hex;
  ctx.strokeRect(x + 2.5, y + 2.5, BRICK_W - 5, BRICK_H - 5);
}

export function drawPaddle(
  ctx: CanvasRenderingContext2D,
  p: Paddle,
  skin: Skin,
  sprites: SpriteCache,
): void {
  const glow = sprites.paddleGlow();
  if (glow) ctx.drawImage(glow.canvas, p.x - glow.pad, p.y - glow.pad);
  ctx.save();
  ctx.fillStyle = skin.paddle;
  paddleShape(ctx, skin, p.x, p.y, p.w, p.h);
  ctx.restore();
}

export function drawBall(
  ctx: CanvasRenderingContext2D,
  b: Ball,
  skin: Skin,
  sprites: SpriteCache,
): void {
  const glow = sprites.ballGlow();
  if (glow) ctx.drawImage(glow.canvas, b.x - glow.pad, b.y - glow.pad);
  ctx.save();
  ctx.fillStyle = skin.ball;
  ballShape(ctx, skin, b.x, b.y, b.size);
  ctx.restore();
}

/**
 * Bloques vivos agrupados por color, en el mismo orden de capas que si cada
 * grupo se pintara de una vez.
 */
export function drawBricks(
  ctx: CanvasRenderingContext2D,
  bricks: Brick[],
  sprites: SpriteCache,
): void {
  const groups = new Map<BlockColor, Brick[]>();
  for (const b of bricks) {
    if (!b.alive) continue;
    const list = groups.get(b.color);
    if (list) list.push(b);
    else groups.set(b.color, [b]);
  }

  for (const [color, list] of groups) {
    const { canvas, pad } = sprites.brick(color);
    for (const b of list) ctx.drawImage(canvas, b.x - pad, b.y - pad);
  }
}

/** Destellos: crecen un FLASH_GROW y se desvanecen de 1 a 0 en FLASH_DURATION. */
export function drawFlashes(
  ctx: CanvasRenderingContext2D,
  flashes: Flash[],
  skin: Skin,
  sprites: SpriteCache,
): void {
  ctx.save();
  for (const f of flashes) {
    const t = Math.min(1, f.elapsed / FLASH_DURATION);
    const scale = 1 + FLASH_GROW * t;
    const w = f.w * scale;
    const h = f.h * scale;
    const x = f.x + (f.w - w) / 2;
    const y = f.y + (f.h - h) / 2;
    ctx.globalAlpha = 1 - t;
    const glow = sprites.flashGlow(f.color, w, h);
    if (glow) ctx.drawImage(glow.canvas, x - glow.pad, y - glow.pad);
    ctx.fillStyle = skin.bricks[f.color];
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}
