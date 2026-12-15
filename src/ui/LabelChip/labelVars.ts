import type { CSSProperties } from 'react';

const COLORS = new Set(['green', 'yellow', 'orange', 'red', 'purple', 'blue', 'sky', 'lime', 'pink', 'black']);
const SHADES = new Set(['light', 'base', 'dark']);

/** Variables CSS d'une étiquette (`--label-<teinte>-<nuance>` de tokens.css). */
export function labelVars(color: string, shade: string = 'base'): CSSProperties {
  const c = COLORS.has(color) ? color : 'black';
  const s = SHADES.has(shade) ? shade : 'base';
  return { backgroundColor: `var(--label-${c}-${s})`, color: `var(--label-${c}-${s}-fg)` };
}
