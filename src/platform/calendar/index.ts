import { createArtifactCalendar } from './artifactCalendar';
import { createMockCalendar } from './mock';
import { createStandaloneCalendar } from './standaloneCalendar';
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

export function createCalendar(kind: PlatformKind): CalendarAdapter {
  if (wantsMock()) return createMockCalendar();
  return kind === 'artifact' ? createArtifactCalendar() : createStandaloneCalendar();
}

export * from './types';
export { createMockCalendar } from './mock';
export { createUnavailableCalendar } from './unavailable';
