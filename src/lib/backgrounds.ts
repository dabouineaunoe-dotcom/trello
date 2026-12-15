import type { BoardBackground } from '@/types';

/**
 * Fonds de tableau. On ne persiste que la **clé** ; le CSS vient d'ici (aucune valeur CSS libre
 * issue de la base). Tous les fonds sont profonds : le texte posé dessus est toujours clair.
 */
export interface BackgroundPreset {
  key: string;
  name: string;
  css: string;
}

export const BOARD_COLORS: BackgroundPreset[] = [
  { key: 'indigo', name: 'Indigo', css: '#3d348b' },
  { key: 'violet', name: 'Violet', css: '#5b3aa8' },
  { key: 'ocean', name: 'Océan', css: '#17568c' },
  { key: 'teal', name: 'Sarcelle', css: '#136b6b' },
  { key: 'forest', name: 'Forêt', css: '#22663f' },
  { key: 'amber', name: 'Ambre', css: '#96540f' },
  { key: 'rose', name: 'Framboise', css: '#9c2f5b' },
  { key: 'slate', name: 'Ardoise', css: '#343650' },
];

export const BOARD_GRADIENTS: BackgroundPreset[] = [
  { key: 'aurora', name: 'Aurore', css: 'linear-gradient(135deg, #2b1f6b 0%, #5a3fd6 48%, #b455c9 100%)' },
  { key: 'abyss', name: 'Abysses', css: 'linear-gradient(140deg, #0b1f4a 0%, #14508f 55%, #1b8aa8 100%)' },
  { key: 'dusk', name: 'Crépuscule', css: 'linear-gradient(135deg, #321a5e 0%, #8a2f7a 55%, #e0624f 100%)' },
  { key: 'lagoon', name: 'Lagon', css: 'linear-gradient(140deg, #0c3b4a 0%, #117a78 55%, #3fae7c 100%)' },
  { key: 'ember', name: 'Braise', css: 'linear-gradient(135deg, #4a1528 0%, #a3332f 55%, #dd7a2e 100%)' },
  { key: 'nebula', name: 'Nébuleuse', css: 'linear-gradient(145deg, #15133a 0%, #3a2a86 45%, #1f6fb5 100%)' },
  { key: 'orchid', name: 'Orchidée', css: 'linear-gradient(135deg, #3c1766 0%, #7c3fc4 50%, #d05fa2 100%)' },
  { key: 'moss', name: 'Mousse', css: 'linear-gradient(140deg, #16301f 0%, #2f6b3c 55%, #7f9a2e 100%)' },
  { key: 'midnight', name: 'Minuit', css: 'linear-gradient(145deg, #0d0f24 0%, #24264f 55%, #4a3f8f 100%)' },
  { key: 'steel', name: 'Acier', css: 'linear-gradient(140deg, #1c2333 0%, #36455f 55%, #5d7a94 100%)' },
];

const FALLBACK_CSS = 'linear-gradient(135deg, #2b1f6b 0%, #5a3fd6 48%, #b455c9 100%)';

export const DEFAULT_BACKGROUND: BoardBackground = { kind: 'gradient', value: 'aurora' };

const BY_KEY = new Map<string, BackgroundPreset>(
  [...BOARD_COLORS.map((p) => [`color:${p.key}`, p] as const), ...BOARD_GRADIENTS.map((p) => [`gradient:${p.key}`, p] as const)],
);

const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;

export function isKnownBackground(bg: BoardBackground): boolean {
  if (bg.kind === 'image') return DATA_IMAGE.test(bg.value);
  return BY_KEY.has(`${bg.kind}:${bg.value}`);
}

/** Valeur CSS `background` d'un fond. Clé inconnue = fond par défaut. */
export function backgroundCss(bg: BoardBackground | undefined): string {
  if (bg?.kind === 'image' && DATA_IMAGE.test(bg.value)) {
    return `linear-gradient(rgba(12, 12, 30, 0.35), rgba(12, 12, 30, 0.35)), url("${bg.value}") center / cover no-repeat`;
  }
  const preset = bg ? BY_KEY.get(`${bg.kind}:${bg.value}`) : undefined;
  return preset?.css ?? FALLBACK_CSS;
}

/** Style en ligne pour une tuile ou la page d'un tableau. */
export function backgroundStyle(bg: BoardBackground | undefined): { background: string } {
  return { background: backgroundCss(bg) };
}
