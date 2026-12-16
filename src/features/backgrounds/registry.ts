import { ANIMATED_FALLBACK_CSS, backgroundCss, backgroundFilter } from '@/lib/backgrounds';
import type { BoardBackground } from '@/types';

/** Technique d'une animation : calques CSS seuls, ou calques CSS + un `<canvas>` 2D léger. */
export type SceneEngine = 'css' | 'canvas';

export interface AnimatedBackgroundDef {
  /** Identifiant persisté dans `Board.background.value` (forme `ANIMATED_ID`). Ne jamais renommer. */
  id: string;
  name: string;
  /** Une ligne pour le sélecteur (infobulle, lecteur d'écran). */
  description: string;
  engine: SceneEngine;
  /** Nombre de calques CSS (`<i>`) de la scène. */
  layers: number;
  /** Cadence des calques CSS à pleine vitesse (≤ 30) : une scène lente se contente de moins. */
  fps: number;
  /**
   * Image fixe représentative en CSS pur : sert de repli sous le calque animé (avant montage) et
   * partout où l'animation n'est pas montée. Toujours profonde (texte clair AA).
   */
  still: string;
}

/**
 * Catalogue des fonds animés (SPEC §12). L'ordre est celui du sélecteur. Les couleurs vivent dans
 * `scenes.module.css` (calques) et `canvas/scenes.ts` ; `still` en est le résumé fixe.
 */
export const ANIMATED_BACKGROUNDS: readonly AnimatedBackgroundDef[] = [
  {
    id: 'borealis',
    name: 'Aurore boréale',
    description: 'Voiles verts et violets qui ondulent dans un ciel polaire',
    engine: 'css',
    layers: 5,
    fps: 15,
    still:
      'radial-gradient(ellipse 70% 55% at 30% 18%, rgba(46, 196, 150, 0.42), transparent 70%), radial-gradient(ellipse 60% 50% at 78% 10%, rgba(124, 92, 220, 0.4), transparent 70%), linear-gradient(180deg, #060b22 0%, #0a1a3c 55%, #0d2a40 100%)',
  },
  {
    id: 'waves',
    name: 'Vagues',
    description: 'Houle lente sur une mer profonde',
    engine: 'css',
    layers: 5,
    fps: 24,
    still: 'linear-gradient(180deg, #0a1d44 0%, #0d3a6e 42%, #0f5f86 58%, #0c4a70 76%, #082c50 100%)',
  },
  {
    id: 'flow',
    name: 'Dégradé fluide',
    description: 'Couleurs qui glissent lentement les unes dans les autres',
    engine: 'css',
    layers: 2,
    fps: 24,
    still: 'linear-gradient(120deg, #2b1f6b 0%, #5a3fd6 35%, #a13fae 68%, #1f6fb5 100%)',
  },
  {
    id: 'mesh',
    name: 'Maille',
    description: 'Taches de couleur qui dérivent et se mélangent',
    engine: 'css',
    layers: 5,
    fps: 20,
    still:
      'radial-gradient(circle at 18% 22%, rgba(98, 72, 224, 0.85), transparent 46%), radial-gradient(circle at 82% 18%, rgba(186, 62, 134, 0.7), transparent 44%), radial-gradient(circle at 70% 84%, rgba(22, 128, 160, 0.75), transparent 48%), radial-gradient(circle at 20% 88%, rgba(196, 84, 62, 0.5), transparent 42%), #15123c',
  },
  {
    id: 'bokeh',
    name: 'Bokeh',
    description: 'Lumières floues d’une ville au crépuscule',
    engine: 'css',
    layers: 14,
    fps: 15,
    still:
      'radial-gradient(circle at 22% 30%, rgba(255, 190, 140, 0.2) 0 9%, transparent 10%), radial-gradient(circle at 72% 62%, rgba(255, 150, 190, 0.16) 0 13%, transparent 14%), radial-gradient(circle at 56% 20%, rgba(190, 160, 255, 0.16) 0 7%, transparent 8%), linear-gradient(160deg, #1a1036 0%, #3a1a4c 52%, #58233f 100%)',
  },
  {
    id: 'starry',
    name: 'Nuit étoilée',
    description: 'Étoiles qui scintillent, une étoile filante de temps en temps',
    engine: 'css',
    layers: 8,
    fps: 24,
    still:
      'radial-gradient(ellipse 90% 40% at 60% 40%, rgba(96, 86, 190, 0.28), transparent 70%), linear-gradient(180deg, #070a20 0%, #101a42 58%, #1d2554 100%)',
  },
  {
    id: 'particles',
    name: 'Particules lumineuses',
    description: 'Poussières dorées qui montent doucement',
    engine: 'canvas',
    layers: 1,
    fps: 0,
    still: 'radial-gradient(ellipse 80% 60% at 50% 110%, rgba(214, 120, 84, 0.35), transparent 70%), linear-gradient(170deg, #120f34 0%, #2a1a5e 58%, #45216c 100%)',
  },
  {
    id: 'constellation',
    name: 'Constellation',
    description: 'Points qui dérivent et se relient quand ils se croisent',
    engine: 'canvas',
    layers: 1,
    fps: 0,
    still: 'radial-gradient(ellipse 70% 60% at 80% 0%, rgba(56, 120, 200, 0.35), transparent 70%), linear-gradient(160deg, #0a0f2e 0%, #13255a 55%, #1a3a70 100%)',
  },
  {
    id: 'fireflies',
    name: 'Lucioles',
    description: 'Lucioles qui clignotent dans un sous-bois au crépuscule',
    engine: 'canvas',
    layers: 1,
    fps: 0,
    still: 'radial-gradient(ellipse 80% 55% at 50% 105%, rgba(96, 150, 70, 0.3), transparent 70%), linear-gradient(180deg, #081c1c 0%, #0e3229 55%, #18402a 100%)',
  },
  {
    id: 'snow',
    name: 'Neige',
    description: 'Flocons qui tombent sans bruit, la nuit',
    engine: 'canvas',
    layers: 1,
    fps: 0,
    still: 'radial-gradient(ellipse 90% 50% at 50% 110%, rgba(150, 176, 226, 0.3), transparent 70%), linear-gradient(180deg, #131b34 0%, #22355a 60%, #344a74 100%)',
  },
];

const BY_ID = new Map(ANIMATED_BACKGROUNDS.map((def) => [def.id, def]));

/** Premier fond animé proposé (onglet « Animés » ouvert sans sélection). */
export const DEFAULT_ANIMATED_ID = 'borealis';

export function getAnimatedBackground(id: string | undefined): AnimatedBackgroundDef | undefined {
  return id === undefined ? undefined : BY_ID.get(id);
}

export function isKnownAnimatedId(id: string): boolean {
  return BY_ID.has(id);
}

/** Image fixe d'une animation ; identifiant inconnu (version plus récente) = repli commun. */
export function animatedStillCss(id: string): string {
  return BY_ID.get(id)?.still ?? ANIMATED_FALLBACK_CSS;
}

/**
 * Valeur CSS `background` fixe de n'importe quel fond : comme `backgroundCss`, mais un fond animé
 * rend son image fixe représentative (vignettes, repli sous le calque animé).
 */
export function stillBackgroundCss(bg: BoardBackground | undefined): string {
  return bg?.kind === 'animated' ? animatedStillCss(bg.value) : backgroundCss(bg);
}

/** Nom lisible d'un fond (« Aurore boréale », « Photo »…) pour les libellés accessibles. */
export function animatedName(id: string): string {
  return BY_ID.get(id)?.name ?? 'Fond animé';
}

/** Un fond a besoin du calque `BoardBackdrop` s'il est animé ou si c'est une photo floutée. */
export function needsBackdrop(bg: BoardBackground | undefined): boolean {
  return bg?.kind === 'animated' || backgroundFilter(bg) !== undefined;
}
