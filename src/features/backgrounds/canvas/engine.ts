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

export interface TickerOptions {
  /** 0 = aucune image (scène fixe). */
  fps: number;
  timeScale: number;
  /** Pause demandée par l'appelant (tableau masqué). L'onglet caché met en pause de lui-même. */
  paused?: boolean;
  /** Temps virtuel de départ (s). */
  startTime?: number;
}

export interface Ticker {
  /** Temps virtuel courant (s). */
  time(): number;
  stop(): void;
}

/**
 * Boucle `requestAnimationFrame` limitée en cadence : appelle `onFrame(t)` au plus `fps` fois par
 * seconde, s'arrête quand `document.hidden` et reprend au retour, sans saut de temps. `stop()`
 * annule l'image en attente et débranche l'écouteur.
 */
export function startTicker(options: TickerOptions, onFrame: (t: number) => void): Ticker {
  const clock = createFrameClock(options);
  const fps = Math.min(MAX_FPS, options.fps);
  const animated = options.fps > 0 && options.timeScale > 0 && !options.paused;
  // Entre deux images, on dort (setTimeout) au lieu de demander 60 `requestAnimationFrame` par
  // seconde pour n'en dessiner que 12 à 30 : chaque rAF réveille tout le pipeline de rendu.
  const sleep = fps > 0 ? Math.max(0, 1000 / fps - 12) : 0;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const loop = (now: number) => {
    frame = 0;
    if (stopped) return;
    const t = clock.tick(now);
    if (t !== null) onFrame(t);
    if (t !== null && sleep > 0) timer = setTimeout(request, sleep);
    else request();
  };
  function request(): void {
    timer = undefined;
    if (!stopped && frame === 0) frame = requestAnimationFrame(loop);
  }
  const start = () => {
    if (stopped || frame !== 0 || timer !== undefined || !animated || document.hidden) return;
    clock.resume();
    request();
  };
  const halt = () => {
    if (frame !== 0) cancelAnimationFrame(frame);
    if (timer !== undefined) clearTimeout(timer);
    frame = 0;
    timer = undefined;
  };
  const onVisibility = () => (document.hidden ? halt() : start());
  if (animated) document.addEventListener('visibilitychange', onVisibility);
  start();
  return {
    time: () => clock.time(),
    stop() {
      stopped = true;
      halt();
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

export interface CanvasLoopOptions extends TickerOptions {
  dprCap?: number;
  /** Fraction de la résolution d'affichage réellement dessinée (1 par défaut). */
  resolution?: number;
}

/**
 * Monte une scène sur un canevas : dimensionnement (ResizeObserver, DPR plafonné) et boucle
 * limitée en cadence. `fps: 0` = image fixe (une image à `STILL_TIME`, redessinée au
 * redimensionnement). Renvoie le nettoyage (boucle, écouteurs, observateur).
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
  let width = 0;
  let height = 0;

  const paint = (t: number) => {
    if (width === 0 || height === 0) return;
    context.clearRect(0, 0, width, height);
    scene.draw(context, width, height, t);
  };
  const ticker = startTicker(options, paint);

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = cappedDpr(window.devicePixelRatio, options.dprCap) * (options.resolution ?? 1);
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    const bw = Math.max(1, Math.round(width * dpr));
    const bh = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(ticker.time());
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  resize();

  return () => {
    ticker.stop();
    observer?.disconnect();
  };
}

/**
 * Pilote les animations CSS d'une scène à cadence limitée : chaque animation est mise en pause
 * puis avancée à la main (`currentTime`) au plus `fps` fois par seconde. Sans cela, le
 * compositeur produirait 60 images par seconde (ou plus) pour des mouvements très lents.
 * Reprend là où la scène s'était arrêtée. Sans `getAnimations` (vieux navigateur), ne fait rien :
 * les animations CSS tournent alors d'elles-mêmes.
 */
export function driveCssScene(root: HTMLElement, options: TickerOptions): () => void {
  if (typeof root.getAnimations !== 'function' || !(options.fps > 0) || !(options.timeScale > 0) || options.paused) return () => undefined;
  const animations = root.getAnimations({ subtree: true });
  if (animations.length === 0) return () => undefined;
  let startTime = 0;
  for (const animation of animations) {
    animation.pause();
    startTime = Math.max(startTime, Number(animation.currentTime ?? 0) / 1000);
  }
  root.setAttribute('data-driven', '');
  const ticker = startTicker({ ...options, startTime }, (t) => {
    const ms = t * 1000;
    for (const animation of animations) animation.currentTime = ms;
  });
  return () => {
    ticker.stop();
    root.removeAttribute('data-driven');
  };
}
