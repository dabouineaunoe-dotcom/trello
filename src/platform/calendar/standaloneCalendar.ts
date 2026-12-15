import type { CalendarAdapter } from './types';
import { createUnavailableCalendar } from './unavailable';

/**
 * POINT D'INJECTION — équipe Vues.
 *
 * Implémentation autonome : OAuth Google Identity Services (portée `calendar.events` + profil)
 * et API Calendar REST, avec `import.meta.env.VITE_GOOGLE_CLIENT_ID`. Le script GIS n'est chargé
 * qu'ici (jamais en artifact) et seulement dans `connect()`, sur un geste de l'utilisateur.
 * Après connexion, le profil peut alimenter l'identité locale :
 * `getPlatform().identity.local?.update(meId, { name, avatarUrl })`.
 *
 * Sans identifiant client configuré, l'agenda reste « non disponible ».
 */
export function createStandaloneCalendar(): CalendarAdapter {
  const clientId: unknown = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (typeof clientId !== 'string' || clientId === '') {
    return createUnavailableCalendar('Aucun identifiant client Google n’est configuré (VITE_GOOGLE_CLIENT_ID).');
  }
  return createUnavailableCalendar('La connexion à Google Agenda n’est pas encore disponible.');
}
