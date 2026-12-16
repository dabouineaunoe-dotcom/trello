import type { CanvasScene } from './engine';
import { prng } from '../prng';

const TAU = Math.PI * 2;
const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
/** Échelle des tailles : 1 sur un tableau, ≈ 0,3 dans une vignette. */
const sizeScale = (w: number, h: number): number => clamp(Math.min(w, h) / 640, 0.3, 1.25);
/** Nombre d'éléments proportionnel à la surface, borné (coût constant sur grand écran). */
export const densityCount = (w: number, h: number, areaPerItem: number, min: number, max: number): number =>
  clamp(Math.round((w * h) / areaPerItem), min, max);

/** Halo radial pré-rendu une fois : `drawImage` coûte bien moins qu'un dégradé par image. */
function glowSprite(rgb: string, core: number): HTMLCanvasElement {
  const size = 64;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(core, `rgba(${rgb}, 0.55)`);
    g.addColorStop(0.5, `rgba(${rgb}, 0.14)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return sprite;
}

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Particules lumineuses : poussières dorées et lilas qui montent en se balançant. */
function particles(seed: number): CanvasScene {
  const rnd = prng(seed);
  const items = Array.from({ length: 120 }, () => ({
    x: rnd(),
    y: rnd(),
    speed: 7 + rnd() * 13,
    sway: 8 + rnd() * 22,
    swayFreq: 0.12 + rnd() * 0.25,
    phase: rnd() * TAU,
    size: 9 + rnd() * rnd() * 38,
    alpha: 0.5 + rnd() * 0.5,
    pulse: 0.3 + rnd() * 0.6,
    warm: rnd() < 0.68,
  }));
  let warm: HTMLCanvasElement | undefined;
  let cool: HTMLCanvasElement | undefined;
  return {
    draw(ctx, w, h, t) {
      warm ??= glowSprite('255, 220, 160', 0.16);
      cool ??= glowSprite('206, 190, 255', 0.16);
      const s = sizeScale(w, h);
      const n = densityCount(w, h, 11000, 14, items.length);
      const margin = 40 * s;
      const span = h + margin * 2;
      for (let i = 0; i < n; i += 1) {
        const p = items[i];
        if (!p) continue;
        const y = h + margin - mod(p.y * span + p.speed * s * t, span);
        const x = p.x * w + Math.sin(t * p.swayFreq + p.phase) * p.sway * s;
        const size = p.size * s;
        // Apparition douce en bas, disparition en haut.
        const edge = clamp(Math.min(y + margin, h + margin - y) / (h * 0.22), 0, 1);
        ctx.globalAlpha = p.alpha * edge * (0.65 + 0.35 * Math.sin(t * p.pulse + p.phase * 2));
        ctx.drawImage(p.warm ? warm : cool, x - size / 2, y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Constellation : points en dérive lente (courbes de Lissajous), reliés quand ils sont proches. */
function constellation(seed: number): CanvasScene {
  const rnd = prng(seed);
  const items = Array.from({ length: 84 }, () => ({
    cx: rnd(),
    cy: rnd(),
    ax: 0.04 + rnd() * 0.09,
    ay: 0.05 + rnd() * 0.11,
    fx: 0.025 + rnd() * 0.05,
    fy: 0.02 + rnd() * 0.05,
    px: rnd() * TAU,
    py: rnd() * TAU,
    r: 0.9 + rnd() * 1.3,
    bright: rnd() < 0.16,
  }));
  const xs = new Float32Array(items.length);
  const ys = new Float32Array(items.length);
  const LEVELS = 4;
  let glow: HTMLCanvasElement | undefined;
  return {
    draw(ctx, w, h, t) {
      glow ??= glowSprite('170, 205, 255', 0.1);
      const s = sizeScale(w, h);
      // Petit écran : points plus serrés et liens proportionnellement plus longs, sinon rien ne se relie.
      const n = densityCount(w, h, 17000 * clamp(s * s * 1.3, 0.4, 1), 10, items.length);
      const reach = 150 * clamp(s, 0.42, 1.25) * (s < 0.75 ? 1.25 : 1);
      for (let i = 0; i < n; i += 1) {
        const p = items[i];
        if (!p) continue;
        xs[i] = w * (p.cx + p.ax * Math.sin(t * p.fx + p.px));
        ys[i] = h * (p.cy + p.ay * Math.sin(t * p.fy + p.py));
      }
      // Liens regroupés par niveau d'opacité : quatre tracés par image, quel que soit leur nombre.
      ctx.lineWidth = Math.max(0.6, s);
      for (let level = 0; level < LEVELS; level += 1) {
        const near = (reach * level) / LEVELS;
        const far = (reach * (level + 1)) / LEVELS;
        ctx.beginPath();
        for (let i = 0; i < n; i += 1) {
          for (let j = i + 1; j < n; j += 1) {
            const dx = (xs[i] ?? 0) - (xs[j] ?? 0);
            if (dx > far || dx < -far) continue;
            const dy = (ys[i] ?? 0) - (ys[j] ?? 0);
            const d = Math.hypot(dx, dy);
            if (d < near || d >= far) continue;
            ctx.moveTo(xs[i] ?? 0, ys[i] ?? 0);
            ctx.lineTo(xs[j] ?? 0, ys[j] ?? 0);
          }
        }
        ctx.strokeStyle = `rgba(160, 196, 255, ${(0.34 * (1 - (level + 0.5) / LEVELS)).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(214, 228, 255, 0.85)';
      ctx.beginPath();
      for (let i = 0; i < n; i += 1) {
        const p = items[i];
        if (!p) continue;
        const x = xs[i] ?? 0;
        const y = ys[i] ?? 0;
        const r = p.r * Math.max(0.6, s);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
        if (p.bright) {
          const g = 22 * s;
          ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 0.6 + p.px);
          ctx.drawImage(glow, x - g / 2, y - g / 2, g, g);
          ctx.globalAlpha = 1;
        }
      }
      ctx.fill();
    },
  };
}

/** Lucioles : errance lente et clignotement, chacune à son rythme. */
function fireflies(seed: number): CanvasScene {
  const rnd = prng(seed);
  const items = Array.from({ length: 36 }, () => ({
    cx: 0.06 + rnd() * 0.88,
    cy: 0.12 + rnd() * 0.82,
    a1: 0.05 + rnd() * 0.09,
    a2: 0.02 + rnd() * 0.04,
    f1: 0.05 + rnd() * 0.08,
    f2: 0.17 + rnd() * 0.2,
    p1: rnd() * TAU,
    p2: rnd() * TAU,
    blink: 0.35 + rnd() * 0.55,
    size: 20 + rnd() * 26,
  }));
  let glow: HTMLCanvasElement | undefined;
  return {
    draw(ctx, w, h, t) {
      glow ??= glowSprite('214, 246, 132', 0.14);
      const s = sizeScale(w, h);
      const n = densityCount(w, h, 34000, 6, items.length);
      for (let i = 0; i < n; i += 1) {
        const p = items[i];
        if (!p) continue;
        const lit = Math.max(0, Math.sin(t * p.blink + p.p2));
        const alpha = 0.08 + 0.8 * lit * lit;
        const x = w * (p.cx + p.a1 * Math.sin(t * p.f1 + p.p1) + p.a2 * Math.sin(t * p.f2 + p.p2));
        const y = h * (p.cy + p.a1 * Math.cos(t * p.f1 * 0.8 + p.p2) + p.a2 * Math.sin(t * p.f2 * 1.3 + p.p1));
        const size = p.size * s * (0.8 + 0.4 * lit);
        ctx.globalAlpha = alpha;
        ctx.drawImage(glow, x - size / 2, y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Neige : trois plans de flocons, les plus proches plus gros et plus rapides. */
function snow(seed: number): CanvasScene {
  const rnd = prng(seed);
  const DEPTHS = [
    { alpha: 0.3, radius: 0.9, speed: 14 },
    { alpha: 0.44, radius: 1.5, speed: 24 },
    { alpha: 0.58, radius: 2.1, speed: 38 },
  ] as const;
  const items = Array.from({ length: 132 }, (_, i) => ({
    depth: i % DEPTHS.length,
    x: rnd(),
    y: rnd(),
    jitter: 0.75 + rnd() * 0.5,
    sway: 6 + rnd() * 16,
    swayFreq: 0.2 + rnd() * 0.4,
    phase: rnd() * TAU,
  }));
  return {
    draw(ctx, w, h, t) {
      const s = sizeScale(w, h);
      const n = densityCount(w, h, 9000, 18, items.length);
      const span = h + 12;
      DEPTHS.forEach((depth, d) => {
        ctx.fillStyle = `rgba(236, 242, 255, ${depth.alpha})`;
        ctx.beginPath();
        for (let i = d; i < n; i += DEPTHS.length) {
          const p = items[i];
          if (!p) continue;
          const y = mod(p.y * span + depth.speed * p.jitter * s * t, span) - 6;
          const x = mod(p.x * w + Math.sin(t * p.swayFreq + p.phase) * p.sway * s + depth.speed * 0.18 * s * t, w + 12) - 6;
          const r = depth.radius * p.jitter * Math.max(0.55, s);
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TAU);
        }
        ctx.fill();
      });
    },
  };
}

export interface CanvasSceneDef {
  create: (seed: number) => CanvasScene;
  /**
   * Cadence à pleine vitesse (≤ 30). Une scène lente n'a pas besoin de plus : à 6 px/s, 15 images
   * par seconde déplacent un point de moins d'un demi-pixel par image.
   */
  fps: number;
  /** Fraction de la résolution d'affichage : des halos flous se dessinent sans perte à moitié moins de pixels. */
  resolution: number;
}

/** Scènes de canevas par identifiant d'animation. */
export const CANVAS_SCENES: Readonly<Record<string, CanvasSceneDef>> = {
  particles: { create: particles, fps: 20, resolution: 0.6 },
  constellation: { create: constellation, fps: 12, resolution: 0.75 },
  fireflies: { create: fireflies, fps: 15, resolution: 0.5 },
  snow: { create: snow, fps: 20, resolution: 0.6 },
};
