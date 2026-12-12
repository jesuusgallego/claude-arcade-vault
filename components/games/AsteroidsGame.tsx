"use client";

import { useEffect, useRef } from "react";
import { SKINS, type Skin } from "@/lib/asteroids/constants";
import { createGlowCache, type GlowCache } from "@/lib/asteroids/sprites";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";

interface AsteroidsGameProps {
  paused: boolean;
  skin?: SkinId;
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}

export default function AsteroidsGame({
  paused,
  skin = DEFAULT_SKIN,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: AsteroidsGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Refs so the game loop always reads the latest prop values without re-running the effect
  const pausedRef = useRef(paused);
  const skinRef = useRef<SkinId>(skin);
  const cbScore = useRef(onScoreChange);
  const cbLives = useRef(onLivesChange);
  const cbLevel = useRef(onLevelChange);
  const cbOver = useRef(onGameOver);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  // setSkin: se aplica en caliente, sin reiniciar la partida
  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);
  useEffect(() => {
    cbScore.current = onScoreChange;
  }, [onScoreChange]);
  useEffect(() => {
    cbLives.current = onLivesChange;
  }, [onLivesChange]);
  useEffect(() => {
    cbLevel.current = onLevelChange;
  }, [onLevelChange]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const W = 800;
    const H = 600;

    // ── Input ────────────────────────────────────────────────────────────────
    const keys: Record<string, boolean> = {};
    const justPressed: Record<string, boolean> = {};

    function onKeyDown(e: KeyboardEvent) {
      justPressed[e.code] = !keys[e.code];
      keys[e.code] = true;
      if (
        ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
          e.code,
        )
      )
        e.preventDefault();
    }
    function onKeyUp(e: KeyboardEvent) {
      keys[e.code] = false;
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    function pressed(code: string) {
      const val = justPressed[code];
      justPressed[code] = false;
      return val;
    }

    // ── Utils ────────────────────────────────────────────────────────────────
    const wrap = (v: number, max: number) => ((v % max) + max) % max;
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y);
    const rand = (min: number, max: number) =>
      min + Math.random() * (max - min);
    const randInt = (min: number, max: number) =>
      Math.floor(rand(min, max + 1));

    // ── Skin helpers ─────────────────────────────────────────────────────────
    const snap = (skin: Skin, v: number) =>
      skin.pixelated ? Math.round(v / 4) * 4 : v;
    const setLine = (c: CanvasRenderingContext2D, skin: Skin) => {
      c.lineJoin = skin.pixelated ? "miter" : "round";
      c.lineCap = skin.pixelated ? "square" : "butt";
    };

    // ── Sprites ──────────────────────────────────────────────────────────────
    let activeSkin: Skin | null = null;
    let glow: GlowCache | null = null; // null si la skin no tiene glow

    /** Copia en el origen el halo de una forma; se llama antes de trazarla. */
    function halo(
      key: string | object,
      extent: number,
      color: string,
      draw: (c: CanvasRenderingContext2D) => void,
    ) {
      if (!glow) return;
      const { canvas, half } = glow.get(key, extent, color, draw);
      ctx.drawImage(canvas, -half, -half);
    }

    // ── Bullet ───────────────────────────────────────────────────────────────
    class Bullet {
      x: number;
      y: number;
      vx: number;
      vy: number;
      ttl: number;
      radius: number;
      dead: boolean;
      constructor(x: number, y: number, angle: number) {
        this.x = x;
        this.y = y;
        const SPEED = 520;
        this.vx = Math.cos(angle) * SPEED;
        this.vy = Math.sin(angle) * SPEED;
        this.ttl = 1.1;
        this.radius = 2;
        this.dead = false;
      }
      update(dt: number) {
        this.x = wrap(this.x + this.vx * dt, W);
        this.y = wrap(this.y + this.vy * dt, H);
        this.ttl -= dt;
        if (this.ttl <= 0) this.dead = true;
      }
      draw(skin: Skin) {
        const shape = (c: CanvasRenderingContext2D) => {
          c.fillStyle = skin.bullet;
          if (skin.pixelated) {
            const s = skin.bulletSize * 2;
            c.fillRect(-s / 2, -s / 2, s, s);
          } else {
            c.beginPath();
            c.arc(0, 0, skin.bulletSize, 0, Math.PI * 2);
            c.fill();
          }
        };
        ctx.save();
        ctx.translate(snap(skin, this.x), snap(skin, this.y));
        halo("bullet", skin.bulletSize, skin.bullet, shape);
        shape(ctx);
        ctx.restore();
      }
    }

    // ── Asteroid ─────────────────────────────────────────────────────────────
    const RADII = [0, 16, 30, 50];
    const SPEEDS = [0, 85, 55, 32];
    const POINTS = [0, 100, 50, 20];

    class Asteroid {
      x: number;
      y: number;
      size: number;
      radius: number;
      dead: boolean;
      vx: number;
      vy: number;
      rotSpeed: number;
      rot: number;
      verts: [number, number][];
      constructor(x: number, y: number, size = 3) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.radius = RADII[size];
        this.dead = false;
        const angle = rand(0, Math.PI * 2);
        const speed = SPEEDS[size] + rand(-15, 15);
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.rotSpeed = rand(-1.2, 1.2);
        this.rot = rand(0, Math.PI * 2);
        const n = randInt(8, 13);
        this.verts = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const r = this.radius * rand(0.6, 1.0);
          this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
      }
      update(dt: number) {
        this.x = wrap(this.x + this.vx * dt, W);
        this.y = wrap(this.y + this.vy * dt, H);
        this.rot += this.rotSpeed * dt;
      }
      split(): Asteroid[] {
        if (this.size <= 1) return [];
        return [
          new Asteroid(this.x, this.y, this.size - 1),
          new Asteroid(this.x, this.y, this.size - 1),
        ];
      }
      draw(skin: Skin) {
        const shape = (c: CanvasRenderingContext2D) => {
          c.strokeStyle = skin.asteroid;
          c.lineWidth = skin.lineWidth;
          setLine(c, skin);
          c.beginPath();
          c.moveTo(snap(skin, this.verts[0][0]), snap(skin, this.verts[0][1]));
          for (let i = 1; i < this.verts.length; i++)
            c.lineTo(
              snap(skin, this.verts[i][0]),
              snap(skin, this.verts[i][1]),
            );
          c.closePath();
          c.stroke();
        };
        ctx.save();
        ctx.translate(snap(skin, this.x), snap(skin, this.y));
        ctx.rotate(this.rot);
        halo(this, this.radius, skin.asteroid, shape);
        shape(ctx);
        ctx.restore();
      }
    }

    // ── Ship ─────────────────────────────────────────────────────────────────
    class Ship {
      x!: number;
      y!: number;
      angle!: number;
      vx!: number;
      vy!: number;
      radius!: number;
      thrusting!: boolean;
      invincible!: number;
      shootCooldown!: number;
      dead!: boolean;
      constructor() {
        this.reset();
      }
      reset() {
        this.x = W / 2;
        this.y = H / 2;
        this.angle = -Math.PI / 2;
        this.vx = 0;
        this.vy = 0;
        this.radius = 12;
        this.thrusting = false;
        this.invincible = 3;
        this.shootCooldown = 0;
        this.dead = false;
      }
      update(dt: number) {
        if (this.dead) return;
        if (this.invincible > 0) this.invincible -= dt;
        if (this.shootCooldown > 0) this.shootCooldown -= dt;
        const ROT = 3.5,
          THRUST = 260,
          DRAG = 0.987;
        if (keys["ArrowLeft"]) this.angle -= ROT * dt;
        if (keys["ArrowRight"]) this.angle += ROT * dt;
        this.thrusting = !!keys["ArrowUp"];
        if (this.thrusting) {
          this.vx += Math.cos(this.angle) * THRUST * dt;
          this.vy += Math.sin(this.angle) * THRUST * dt;
        }
        this.vx *= DRAG;
        this.vy *= DRAG;
        this.x = wrap(this.x + this.vx * dt, W);
        this.y = wrap(this.y + this.vy * dt, H);
      }
      tryShoot(): Bullet[] {
        if (this.shootCooldown > 0 || this.dead) return [];
        this.shootCooldown = 0.2;
        const NOSE = 21;
        const ox = this.x + Math.cos(this.angle) * NOSE;
        const oy = this.y + Math.sin(this.angle) * NOSE;
        return [new Bullet(ox, oy, this.angle)];
      }
      draw(skin: Skin) {
        if (this.dead) return;
        if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
          return;
        const setStroke = (c: CanvasRenderingContext2D, color: string) => {
          c.strokeStyle = color;
          c.lineWidth = skin.lineWidth;
          setLine(c, skin);
        };
        const hull = (c: CanvasRenderingContext2D) => {
          setStroke(c, skin.ship);
          c.beginPath();
          c.moveTo(20, 0);
          c.lineTo(-12, -9);
          c.lineTo(-7, 0);
          c.lineTo(-12, 9);
          c.closePath();
          c.stroke();
        };
        const flame = (length: number) => (c: CanvasRenderingContext2D) => {
          setStroke(c, skin.thrust);
          c.beginPath();
          c.moveTo(-8, -4);
          c.lineTo(-8 - length, 0);
          c.lineTo(-8, 4);
          c.stroke();
        };
        ctx.save();
        ctx.translate(snap(skin, this.x), snap(skin, this.y));
        ctx.rotate(this.angle);
        halo("ship", 20, skin.ship, hull);
        hull(ctx);
        if (this.thrusting && Math.random() > 0.35) {
          const length = rand(6, 14);
          // El halo de la llama va en pasos de 1 px; el trazo, a su largo real.
          const step = Math.round(length);
          halo(`flame:${step}`, 8 + step, skin.thrust, flame(step));
          flame(length)(ctx);
        }
        ctx.restore();
      }
    }

    // ── Particle ─────────────────────────────────────────────────────────────
    class Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      ttl: number;
      dead: boolean;
      constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
        const angle = rand(0, Math.PI * 2);
        const speed = rand(30, 130);
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = rand(0.4, 1.1);
        this.ttl = this.life;
        this.dead = false;
      }
      update(dt: number) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.ttl -= dt;
        if (this.ttl <= 0) this.dead = true;
      }
      draw(skin: Skin) {
        const alpha = this.ttl / this.life;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.strokeStyle = skin.particle;
        ctx.lineWidth = skin.particleLineWidth;
        setLine(ctx, skin);
        if (glow) {
          // Largo de la estela en pasos de 0,5 px: un halo por paso.
          const length = Math.round(Math.hypot(this.vx, this.vy) * 0.1) / 2;
          ctx.save();
          ctx.translate(this.x, this.y);
          ctx.rotate(Math.atan2(this.vy, this.vx));
          halo(`particle:${length}`, length, skin.particle, (c) => {
            c.strokeStyle = skin.particle;
            c.lineWidth = skin.particleLineWidth;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(-length, 0);
            c.stroke();
          });
          ctx.restore();
        }
        ctx.beginPath();
        ctx.moveTo(snap(skin, this.x), snap(skin, this.y));
        ctx.lineTo(
          snap(skin, this.x - this.vx * 0.05),
          snap(skin, this.y - this.vy * 0.05),
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // ── Game state ───────────────────────────────────────────────────────────
    let ship: Ship,
      bullets: Bullet[],
      asteroids: Asteroid[],
      particles: Particle[];
    let score: number, lives: number, level: number;
    let state: "playing" | "dead" | "gameover";
    let deadTimer: number;
    let gameOverFired = false;

    // Previous values to avoid spamming callbacks
    let prevScore = -1,
      prevLives = -1,
      prevLevel = -1;

    function spawnAsteroids(count: number) {
      const SAFE_DIST = 130;
      for (let i = 0; i < count; i++) {
        let x: number, y: number;
        do {
          x = rand(0, W);
          y = rand(0, H);
        } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
        asteroids.push(new Asteroid(x, y, 3));
      }
    }

    function initGame() {
      ship = new Ship();
      bullets = [];
      asteroids = [];
      particles = [];
      score = 0;
      lives = 3;
      level = 1;
      state = "playing";
      gameOverFired = false;
      prevScore = -1;
      prevLives = -1;
      prevLevel = -1;
      spawnAsteroids(4);
    }

    function nextLevel() {
      level++;
      bullets = [];
      particles = [];
      ship.reset();
      spawnAsteroids(3 + level);
    }

    function explode(x: number, y: number, count = 8) {
      for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
    }

    function killShip() {
      explode(ship.x, ship.y, 14);
      ship.dead = true;
      lives--;
      if (lives <= 0) {
        state = "gameover";
      } else {
        state = "dead";
        deadTimer = 2;
      }
    }

    // ── Update ───────────────────────────────────────────────────────────────
    function update(dt: number) {
      if (state === "gameover") {
        particles.forEach((p) => p.update(dt));
        particles = particles.filter((p) => !p.dead);
        return;
      }

      if (state === "dead") {
        deadTimer -= dt;
        particles.forEach((p) => p.update(dt));
        particles = particles.filter((p) => !p.dead);
        asteroids.forEach((a) => a.update(dt));
        if (deadTimer <= 0) {
          state = "playing";
          ship.reset();
        }
        return;
      }

      if (pressed("Space")) bullets.push(...ship.tryShoot());

      ship.update(dt);
      bullets.forEach((b) => b.update(dt));
      asteroids.forEach((a) => a.update(dt));
      particles.forEach((p) => p.update(dt));

      bullets = bullets.filter((b) => !b.dead);
      particles = particles.filter((p) => !p.dead);

      const newAsteroids: Asteroid[] = [];
      for (const b of bullets) {
        for (const a of asteroids) {
          if (!a.dead && !b.dead && dist(b, a) < a.radius) {
            b.dead = true;
            a.dead = true;
            score += POINTS[a.size];
            explode(a.x, a.y, a.size * 5);
            newAsteroids.push(...a.split());
          }
        }
      }
      asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
      bullets = bullets.filter((b) => !b.dead);

      if (ship.invincible <= 0) {
        for (const a of asteroids) {
          if (dist(ship, a) < ship.radius + a.radius * 0.82) {
            killShip();
            break;
          }
        }
      }

      if (asteroids.length === 0) nextLevel();
    }

    // ── Draw ─────────────────────────────────────────────────────────────────
    function drawLifeIcon(
      c: CanvasRenderingContext2D,
      skin: Skin,
      x: number,
      y: number,
    ) {
      c.save();
      c.translate(x, y);
      c.rotate(-Math.PI / 2);
      c.strokeStyle = skin.ship;
      c.lineWidth = skin.lifeLineWidth;
      setLine(c, skin);
      setHudGlow(c, skin, skin.ship);
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(-6, -5);
      c.lineTo(-3, 0);
      c.lineTo(-6, 5);
      c.closePath();
      c.stroke();
      c.restore();
    }

    function drawHUD(c: CanvasRenderingContext2D, skin: Skin) {
      c.save();
      c.fillStyle = skin.hud;
      c.font = skin.hudFont;
      setHudGlow(c, skin, skin.hud);
      c.textAlign = "left";
      c.fillText(`SCORE  ${score}`, 14, 26);
      c.textAlign = "center";
      c.fillText(`NIVEL ${level}`, W / 2, 26);
      c.restore();
      for (let i = 0; i < lives; i++)
        drawLifeIcon(c, skin, W - 16 - i * 22, 18);
    }

    // El halo del HUD se guarda en una capa que solo se rehace al cambiar.
    const HUD_HEIGHT = 64;
    const HUD_OFFSCREEN = 4096;
    const hudLayer = document.createElement("canvas");
    hudLayer.width = W;
    hudLayer.height = HUD_HEIGHT;
    const hudCtx = hudLayer.getContext("2d")!;
    let hudState = "";

    /** Solo la capa del HUD lleva sombra: en ella queda el halo, sin la forma. */
    function setHudGlow(
      c: CanvasRenderingContext2D,
      skin: Skin,
      color: string,
    ) {
      if (c !== hudCtx) return;
      c.shadowBlur = skin.glow;
      c.shadowColor = color;
      c.shadowOffsetX = HUD_OFFSCREEN;
    }

    function copyHUDGlow(skin: Skin) {
      const next = `${score}|${level}|${lives}`;
      if (next !== hudState) {
        hudState = next;
        hudCtx.clearRect(0, 0, W, HUD_HEIGHT);
        hudCtx.save();
        hudCtx.translate(-HUD_OFFSCREEN, 0);
        drawHUD(hudCtx, skin);
        hudCtx.restore();
      }
      ctx.drawImage(hudLayer, 0, 0);
    }

    function draw() {
      const skin = SKINS[skinRef.current];
      if (skin !== activeSkin) {
        activeSkin = skin;
        glow = skin.glow ? createGlowCache(skin.glow, skin.lineWidth) : null;
        hudState = "";
      }
      ctx.fillStyle = skin.background;
      ctx.fillRect(0, 0, W, H);
      particles.forEach((p) => p.draw(skin));
      asteroids.forEach((a) => a.draw(skin));
      bullets.forEach((b) => b.draw(skin));
      ship.draw(skin);
      if (glow) copyHUDGlow(skin);
      drawHUD(ctx, skin);
      // GAME OVER overlay removed — React modal handles it
    }

    // ── Loop ─────────────────────────────────────────────────────────────────
    let rafId: number;
    let lastTime: number | null = null;

    function loop(ts: number) {
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;

      if (!pausedRef.current) update(dt);
      draw();

      // Notify React of state changes
      if (score !== prevScore) {
        cbScore.current(score);
        prevScore = score;
      }
      if (lives !== prevLives) {
        cbLives.current(lives);
        prevLives = lives;
      }
      if (level !== prevLevel) {
        cbLevel.current(level);
        prevLevel = level;
      }
      if (state === "gameover" && !gameOverFired) {
        gameOverFired = true;
        cbOver.current(score);
      }

      rafId = requestAnimationFrame(loop);
    }

    initGame();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={600}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "contain",
      }}
    />
  );
}
