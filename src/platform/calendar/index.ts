import { createArtifactCalendar } from './artifactCalendar';
import { createMockCalendar } from './mock';
import { createStandaloneCalendar, type GoogleProfile } from './standaloneCalendar';
import type { CalendarAdapter } from './types';
import type { PlatformKind } from '../types';

/**
 * L'agenda factice n'existe qu'en développement (`npm run dev`) : `?mockCalendar` dans l'adresse
 * ou `VITE_MOCK_CALENDAR=1`. En production la branche est éliminée du build.
 */
function wantsMock(): boolean {
  if (!import.meta.env.DEV) return false;
  if (import.meta.env.VITE_MOCK_CALENDAR === '1') return true;
  return new URLSearchParams(window.location.search).has('mockCalendar');
}

/**
 * @param onProfile autonome : appelé après connexion Google avec le profil du compte (la
 *   plateforme l'utilise pour renommer le profil local « Moi »).
 */
export function createCalendar(kind: PlatformKind, onProfile?: (profile: GoogleProfile) => void): CalendarAdapter {
  if (wantsMock()) return createMockCalendar();
  return kind === 'artifact' ? createArtifactCalendar() : createStandaloneCalendar(onProfile ? { onProfile } : {});
}

export type { GoogleProfile };
export * from './types';
export { createMockCalendar } from './mock';
export { createUnavailableCalendar } from './unavailable';
