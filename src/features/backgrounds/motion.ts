import { effectiveBackgroundMotion } from '@/lib/backgrounds';
import { actions, useBackgroundMotion } from '@/store';
import type { BackgroundMotion } from '@/types';
import { useMediaQuery } from '@/ui';

/** Ce que fait réellement une scène : pleine vitesse, très lente, ou image fixe. */
export type SceneMotion = 'full' | 'slow' | 'still';

export interface MotionPlan {
  /** Images par seconde d'un canevas (0 = une seule image). */
  fps: number;
  /** Facteur appliqué au temps d'un canevas. */
  timeScale: number;
  /** Facteur appliqué aux durées des animations CSS. */
  cssSlowdown: number;
}

/** Plafond absolu (SPEC §12). */
export const MAX_FPS = 30;

const PLANS: Record<SceneMotion, MotionPlan> = {
  full: { fps: MAX_FPS, timeScale: 1, cssSlowdown: 1 },
  slow: { fps: 12, timeScale: 0.2, cssSlowdown: 5 },
  still: { fps: 0, timeScale: 0, cssSlowdown: 1 },
};

export function motionPlan(motion: SceneMotion): MotionPlan {
  return PLANS[motion];
}

/**
 * Préférence + système → mouvement de la scène. `prefers-reduced-motion` l'emporte toujours
 * (image fixe) ; « réduites » = mouvement très lent ; « désactivées » = image fixe.
 */
export function resolveSceneMotion(pref: BackgroundMotion, systemReducedMotion: boolean): SceneMotion {
  const effective = effectiveBackgroundMotion(pref, systemReducedMotion);
  if (effective === 'off') return 'still';
  return effective === 'reduced' ? 'slow' : 'full';
}

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Mouvement effectif des fonds pour l'utilisateur courant (suivi en direct). */
export function useSceneMotion(): SceneMotion {
  const pref = useBackgroundMotion();
  const systemReduced = useMediaQuery(REDUCED_MOTION_QUERY);
  return resolveSceneMotion(pref, systemReduced);
}

export interface MotionOption {
  id: BackgroundMotion;
  label: string;
  description: string;
}

/** Libellés de la préférence « Animations des fonds » (SPEC §12). */
export const MOTION_OPTIONS: readonly MotionOption[] = [
  { id: 'on', label: 'Activées', description: 'Les fonds animés bougent normalement' },
  { id: 'reduced', label: 'Réduites', description: 'Mouvement très lent' },
  { id: 'off', label: 'Désactivées', description: 'Image fixe' },
];

export function setBackgroundMotion(mode: BackgroundMotion): void {
  actions.setBackgroundMotion(mode);
}
