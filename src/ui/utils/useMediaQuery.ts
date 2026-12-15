import { useCallback, useSyncExternalStore } from 'react';

/** Points de rupture de Flowboard (voir DESIGN.md). */
export const BREAKPOINTS = { mobile: 640, desktop: 1024 } as const;

/** `true` quand la media query est satisfaite ; se met à jour en direct. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** < 640 px : feuilles basses, modales plein écran, barre d'onglets. */
export const useIsMobile = (): boolean => useMediaQuery(`(max-width: ${BREAKPOINTS.mobile - 0.02}px)`);
/** ≥ 1024 px : barre latérale fixe, modale de carte en deux colonnes. */
export const useIsDesktop = (): boolean => useMediaQuery(`(min-width: ${BREAKPOINTS.desktop}px)`);
