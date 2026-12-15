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

export function createCalendar(kind: PlatformKind): CalendarAdapter {
  if (wantsMock()) return createMockCalendar();
  return kind === 'artifact' ? createArtifactCalendar() : createStandaloneCalendar({ onProfile: adoptGoogleProfile });
}

/** Après connexion Google (autonome) : le profil local « Moi » prend le nom et la photo du compte. */
function adoptGoogleProfile(profile: GoogleProfile): void {
  // Import différé : la plateforme importe ce module (dépendance circulaire évitée).
  void import('../index')
    .then(async ({ getPlatform, isPlatformReady }) => {
      if (!isPlatformReady()) return;
      const { identity } = getPlatform();
      const me = await identity.me();
      if (!me.id || !identity.local) return;
      identity.local.update(me.id, { ...(profile.name ? { name: profile.name } : {}), ...(profile.picture ? { avatarUrl: profile.picture } : {}) });
    })
    .catch(() => undefined);
}

export * from './types';
export { createMockCalendar } from './mock';
export { createUnavailableCalendar } from './unavailable';
