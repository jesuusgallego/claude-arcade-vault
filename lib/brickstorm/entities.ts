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

export function drawPaddle(
  ctx: CanvasRenderingContext2D,
  p: Paddle,
  skin: Skin,
): void {
  ctx.save();
  ctx.shadowColor = skin.paddle;
  ctx.shadowBlur = skin.paddleGlow;
  ctx.fillStyle = skin.paddle;
  if (skin.pixelated) {
    ctx.fillRect(Math.round(p.x), p.y, p.w, p.h);
  } else {
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, p.h / 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBall(
  ctx: CanvasRenderingContext2D,
  b: Ball,
  skin: Skin,
): void {
  const r = b.size / 2;
  ctx.save();
  ctx.shadowColor = skin.ball;
  ctx.shadowBlur = skin.ballGlow;
  ctx.fillStyle = skin.ball;
  if (skin.pixelated) {
    ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
  } else {
    ctx.beginPath();
    ctx.arc(b.x + r, b.y + r, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Bloques vivos agrupados por color: un solo cambio de shadowColor por grupo. */
export function drawBricks(
  ctx: CanvasRenderingContext2D,
  bricks: Brick[],
  skin: Skin,
): void {
  const groups = new Map<BlockColor, Brick[]>();
  for (const b of bricks) {
    if (!b.alive) continue;
    const list = groups.get(b.color);
    if (list) list.push(b);
    else groups.set(b.color, [b]);
  }

  ctx.save();
  ctx.lineWidth = skin.lineWidth;
  if (skin.pixelated) ctx.lineJoin = "miter";
  for (const [color, list] of groups) {
    const hex = skin.bricks[color];
    ctx.shadowColor = hex;
    ctx.shadowBlur = skin.brickGlow;
    ctx.fillStyle = hex;
    ctx.globalAlpha = skin.brickFillAlpha;
    for (const b of list) ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = hex;
    for (const b of list)
      ctx.strokeRect(b.x + 2.5, b.y + 2.5, b.w - 5, b.h - 5);
  }
  ctx.restore();
}

/** Destellos: crecen un FLASH_GROW y se desvanecen de 1 a 0 en FLASH_DURATION. */
export function drawFlashes(
  ctx: CanvasRenderingContext2D,
  flashes: Flash[],
  skin: Skin,
): void {
  ctx.save();
  ctx.shadowBlur = skin.flashGlow;
  for (const f of flashes) {
    const t = Math.min(1, f.elapsed / FLASH_DURATION);
    const scale = 1 + FLASH_GROW * t;
    const w = f.w * scale;
    const h = f.h * scale;
    const hex = skin.bricks[f.color];
    ctx.globalAlpha = 1 - t;
    ctx.shadowColor = hex;
    ctx.fillStyle = hex;
    ctx.fillRect(f.x + (f.w - w) / 2, f.y + (f.h - h) / 2, w, h);
  }
  ctx.restore();
}
