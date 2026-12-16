import { MAX_FPS } from '../motion';

/** Scène de canevas : dessin **pur** en fonction du temps (secondes), sans état caché. */
export interface CanvasScene {
  /** `w`, `h` en pixels CSS ; le contexte est déjà mis à l'échelle et effacé. */
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}

/** Instant (s) de l'image fixe représentative d'une scène de canevas. */
export const STILL_TIME = 42;

/** Plafond de `devicePixelRatio` : au-delà, le coût croît sans gain visible pour des halos flous. */
export const MAX_DPR = 1.5;

export function cappedDpr(devicePixelRatio: number | undefined, cap = MAX_DPR): number {
  const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, cap);
}

/**
 * Horloge d'images : limite la cadence et fait avancer un temps **virtuel** qui ne court que
 * pendant que la scène tourne (aucun saut après une pause ou un onglet caché).
 */
export interface FrameClock {
  /** À appeler à chaque `requestAnimationFrame` : renvoie le temps virtuel (s) si une image est due, sinon `null`. */
  tick(nowMs: number): number | null;
  /** Oublie le dernier instant (à appeler à la reprise après une pause). */
  resume(): void;
  /** Temps virtuel courant (s). */
  time(): number;
}

export function createFrameClock(options: { fps: number; timeScale: number; startTime?: number }): FrameClock {
  const fps = Math.max(0, Math.min(MAX_FPS, options.fps));
  // Tolérance : un écran à 60 Hz livre une image toutes les 16,7 ms ; viser 33,3 ms exactement
  // ferait sauter une image sur trois au lieu d'une sur deux.
  const interval = fps > 0 ? 1000 / fps - 2 : Infinity;
  let virtual = options.startTime ?? STILL_TIME;
  let last: number | null = null;
  return {
    tick(nowMs) {
      if (last === null) {
        last = nowMs;
        return virtual;
      }
      const elapsed = nowMs - last;
      if (elapsed < interval) return null;
      last = nowMs;
      // Une image très en retard (onglet ralenti) n'avance pas le temps de plus de 100 ms.
      virtual += (Math.min(elapsed, 100) / 1000) * options.timeScale;
      return virtual;
    },
    resume() {
      last = null;
    },
    time: () => virtual,
  };
}

export interface CanvasLoopOptions {
  /** 0 = image fixe (une image à `STILL_TIME`, redessinée au redimensionnement). */
  fps: number;
  timeScale: number;
  /** Pause demandée par l'appelant (tableau masqué). L'onglet caché met en pause de lui-même. */
  paused?: boolean;
  dprCap?: number;
}

/**
 * Monte une scène sur un canevas : dimensionnement (ResizeObserver, DPR plafonné), boucle
 * `requestAnimationFrame` limitée en cadence, pause quand `document.hidden`. Renvoie le nettoyage
 * (annule l'image en attente, débranche les écouteurs et l'observateur).
 */
export function mountCanvasScene(canvas: HTMLCanvasElement, scene: CanvasScene, options: CanvasLoopOptions): () => void {
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return () => undefined;
  const context = ctx;

  const clock = createFrameClock({ fps: options.fps, timeScale: options.timeScale });
  const animated = options.fps > 0 && options.timeScale > 0 && !options.paused;
  let width = 0;
  let height = 0;
  let frame = 0;
  let disposed = false;

  const paint = (t: number) => {
    if (width === 0 || height === 0) return;
    context.clearRect(0, 0, width, height);
    scene.draw(context, width, height, t);
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = cappedDpr(window.devicePixelRatio, options.dprCap);
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    const bw = Math.max(1, Math.round(width * dpr));
    const bh = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(clock.time());
  };

  const loop = (now: number) => {
    frame = 0;
    if (disposed) return;
    const t = clock.tick(now);
    if (t !== null) paint(t);
    frame = requestAnimationFrame(loop);
  };
  const start = () => {
    if (disposed || frame !== 0 || !animated || document.hidden) return;
    clock.resume();
    frame = requestAnimationFrame(loop);
  };
  const stop = () => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  resize();
  if (animated) document.addEventListener('visibilitychange', onVisibility);
  start();

  return () => {
    disposed = true;
    stop();
    observer?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
