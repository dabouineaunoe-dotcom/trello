import { useEffect } from 'react';
import { usePrefs } from '@/store';
import { useMediaQuery } from '@/ui';

export type ResolvedTheme = 'light' | 'dark';

/** Pose `data-theme` sur `<html>` (et la couleur de la barre du navigateur). */
export function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
}

/** Thème du système, pour le tout premier affichage (avant l'arrivée des préférences). */
export function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Thème effectif : la préférence, « système » étant résolu et suivi en direct. */
export function useResolvedTheme(): ResolvedTheme {
  const pref = usePrefs().theme;
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
}

/** À monter une fois (App) : garde `data-theme` synchronisé avec la préférence. */
export function useThemeSync(): void {
  const theme = useResolvedTheme();
  useEffect(() => applyTheme(theme), [theme]);
}
