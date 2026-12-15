import { LABEL_COLORS, LABEL_SHADES, type LabelColor, type LabelShade } from '@/types';

/**
 * Palette d'étiquettes : 10 teintes × 3 nuances. Les couleurs sont choisies pour un contraste
 * AA du texte sur le fond, dans les deux thèmes (les étiquettes ne changent pas avec le thème).
 */
interface Swatch {
  bg: string;
  fg: string;
}

const PALETTE: Record<LabelColor, Record<LabelShade, Swatch>> = {
  green: { light: { bg: '#c9f2dc', fg: '#0f4a30' }, base: { bg: '#3fb27f', fg: '#06281a' }, dark: { bg: '#1c7a52', fg: '#ffffff' } },
  yellow: { light: { bg: '#fbeeb0', fg: '#574200' }, base: { bg: '#eac435', fg: '#3d2e00' }, dark: { bg: '#8f6f00', fg: '#ffffff' } },
  orange: { light: { bg: '#ffdcbd', fg: '#6b3200' }, base: { bg: '#f79248', fg: '#3f1d00' }, dark: { bg: '#b3560f', fg: '#ffffff' } },
  red: { light: { bg: '#ffd3cf', fg: '#7a1410' }, base: { bg: '#ef6a5e', fg: '#3d0805' }, dark: { bg: '#b8322a', fg: '#ffffff' } },
  purple: { light: { bg: '#e3d9ff', fg: '#3b2390' }, base: { bg: '#9a7df0', fg: '#1c0f52' }, dark: { bg: '#5f3fd0', fg: '#ffffff' } },
  blue: { light: { bg: '#cfe0ff', fg: '#0f3a8a' }, base: { bg: '#5a92f5', fg: '#06204f' }, dark: { bg: '#1f58c7', fg: '#ffffff' } },
  sky: { light: { bg: '#c6eefa', fg: '#0a4a5c' }, base: { bg: '#4cc3e0', fg: '#04303d' }, dark: { bg: '#11788f', fg: '#ffffff' } },
  lime: { light: { bg: '#dcf3b4', fg: '#35500a' }, base: { bg: '#93c93b', fg: '#22330a' }, dark: { bg: '#4f7a12', fg: '#ffffff' } },
  pink: { light: { bg: '#ffd6ec', fg: '#7a1552' }, base: { bg: '#ec74b4', fg: '#450a2c' }, dark: { bg: '#b0387c', fg: '#ffffff' } },
  black: { light: { bg: '#dcdde6', fg: '#2a2c3d' }, base: { bg: '#878aa1', fg: '#14151f' }, dark: { bg: '#3d3f55', fg: '#ffffff' } },
};

export const LABEL_COLOR_NAMES: Record<LabelColor, string> = {
  green: 'Vert',
  yellow: 'Jaune',
  orange: 'Orange',
  red: 'Rouge',
  purple: 'Violet',
  blue: 'Bleu',
  sky: 'Ciel',
  lime: 'Citron vert',
  pink: 'Rose',
  black: 'Ardoise',
};

export const LABEL_SHADE_NAMES: Record<LabelShade, string> = {
  light: 'clair',
  base: 'moyen',
  dark: 'foncé',
};

export function isLabelColor(value: unknown): value is LabelColor {
  return typeof value === 'string' && (LABEL_COLORS as readonly string[]).includes(value);
}

export function isLabelShade(value: unknown): value is LabelShade {
  return typeof value === 'string' && (LABEL_SHADES as readonly string[]).includes(value);
}

/** Couleurs d'une étiquette. Valeur inconnue (donnée non fiable) = ardoise. */
export function labelSwatch(color: string, shade: string = 'base'): Swatch {
  const c = isLabelColor(color) ? color : 'black';
  const s = isLabelShade(shade) ? shade : 'base';
  return PALETTE[c][s];
}

/** Style en ligne prêt à poser sur une pastille d'étiquette. */
export function labelStyle(color: string, shade: string = 'base'): { backgroundColor: string; color: string } {
  const { bg, fg } = labelSwatch(color, shade);
  return { backgroundColor: bg, color: fg };
}

/** « Vert foncé », pour `aria-label` et infobulles. */
export function labelColorName(color: LabelColor, shade: LabelShade = 'base'): string {
  return shade === 'base' ? LABEL_COLOR_NAMES[color] : `${LABEL_COLOR_NAMES[color]} ${LABEL_SHADE_NAMES[shade]}`;
}

/** Toutes les combinaisons, dans l'ordre d'affichage du sélecteur (une ligne par nuance). */
export const LABEL_SWATCHES: { color: LabelColor; shade: LabelShade }[] = LABEL_SHADES.flatMap((shade) =>
  LABEL_COLORS.map((color) => ({ color, shade })),
);

/** Couleurs des membres locaux et des avatars sans photo. */
export const MEMBER_COLORS = ['#6d5cf0', '#d6497f', '#1f8f6b', '#c7641a', '#2f74d0', '#8a4fd3', '#0f8ea6', '#b3402f'] as const;

/** Couleur stable dérivée d'un identifiant (avatars de personnes non résolues). */
export function colorFromId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return MEMBER_COLORS[h % MEMBER_COLORS.length] as string;
}

/** Noir ou blanc selon la luminance du fond `#rrggbb` (contraste lisible). */
export function readableTextOn(hex: string): '#ffffff' | '#14151f' {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return '#ffffff';
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => {
    const v = parseInt(x as string, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.4 ? '#14151f' : '#ffffff';
}
