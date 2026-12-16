import type { CSSProperties } from 'react';
import { prng, seedOf } from './prng';

type LayerStyle = CSSProperties & Record<`--${string}`, string>;

const STAR_LAYERS = 5;
const STARS_PER_LAYER = 46;
const STAR_TINTS = ['255, 255, 255', '206, 222, 255', '255, 236, 210'] as const;

/** Un champ d'étoiles = un élément de 1 px et une liste d'ombres (positions en unités de conteneur). */
export function starField(layer: number, count = STARS_PER_LAYER): string {
  const rnd = prng(seedOf(`starry-${layer}`));
  const stars: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const x = (rnd() * 100).toFixed(2);
    // Un peu plus d'étoiles vers le haut du ciel.
    const y = (Math.pow(rnd(), 1.25) * 100).toFixed(2);
    const big = rnd() < 0.16;
    const spread = (big ? 0.9 + rnd() * 0.7 : 0.25 + rnd() * 0.5).toFixed(2);
    const alpha = (big ? 0.92 + rnd() * 0.08 : 0.62 + rnd() * 0.36).toFixed(2);
    const tint = STAR_TINTS[Math.floor(rnd() * STAR_TINTS.length)] ?? STAR_TINTS[0];
    stars.push(`${x}cqw ${y}cqh ${big ? '3px' : '0'} ${spread}px rgba(${tint}, ${alpha})`);
  }
  return stars.join(', ');
}

const BOKEH_TINTS = ['255, 196, 150', '255, 158, 190', '196, 170, 255', '255, 222, 170'] as const;

/** Disque de bokeh : position, taille, teinte, opacité et dérive tirées d'une graine stable. */
export function bokehDisc(index: number): LayerStyle {
  const rnd = prng(seedOf(`bokeh-${index}`));
  const signed = () => rnd() * 2 - 1;
  // Répartition en grille 5 × 3 décalée (jamais d'amas ni de grand vide), ordre brassé.
  const cell = (index * 7) % 15;
  const x = ((cell % 5) + 0.15 + rnd() * 0.7) * 20;
  const y = (Math.floor(cell / 5) + 0.1 + rnd() * 0.8) * 33.3;
  return {
    '--x': `${x.toFixed(1)}%`,
    '--y': `${y.toFixed(1)}%`,
    '--s': `${(8 + rnd() * rnd() * 30).toFixed(1)}cqmin`,
    '--c': BOKEH_TINTS[index % BOKEH_TINTS.length] ?? BOKEH_TINTS[0],
    '--o': (0.1 + rnd() * 0.17).toFixed(2),
    '--d': `${(16 + rnd() * 18).toFixed(1)}s`,
    '--dx': `${(signed() * 9).toFixed(1)}cqmin`,
    '--dy': `${(signed() * 7).toFixed(1)}cqmin`,
  };
}

/** Style en ligne du calque `index` (base 0) d'une scène CSS, quand il est calculé. */
export function layerStyle(sceneId: string, index: number): LayerStyle | undefined {
  if (sceneId === 'bokeh') return bokehDisc(index);
  if (sceneId === 'starry' && index < STAR_LAYERS) return { boxShadow: starField(index) };
  return undefined;
}
