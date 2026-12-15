import type { CalendarAdapter } from './types';
import { createUnavailableCalendar } from './unavailable';

/**
 * POINT D'INJECTION — équipe Vues.
 *
 * Implémentation de l'agenda en artifact, sur le connecteur « Google Calendar » de
 * l'utilisateur (capacité `mcp` : appeler `describe_capabilities` avec `mcp` avant d'écrire ;
 * étendre `ClaudeCapabilityMap` par fusion de déclarations dans ce fichier).
 *
 * Remplacer le corps de cette fonction. Elle est appelée une seule fois, de façon synchrone, au
 * démarrage : ne rien attendre ici ; résoudre `claude.use('mcp')` paresseusement dans
 * `connect()` (statut `disconnected` d'ici là) et gérer `null`, le consentement et les refus.
 */
export function createArtifactCalendar(): CalendarAdapter {
  return createUnavailableCalendar('La connexion à l’agenda n’est pas encore disponible ici.');
}
