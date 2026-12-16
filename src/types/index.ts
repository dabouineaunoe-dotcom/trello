/**
 * Modèle de données de Flowboard (SPEC §4).
 *
 * Entités normalisées : un document par entité, clé = `id`. Tout ce qui est persisté doit rester
 * du JSON pur (pas de `Date`, pas de `undefined` dans les tableaux, pas de classes).
 * Les champs optionnels absents sont simplement omis.
 */

import type { Board, List } from './board';
import type { Activity, Card, FileBlob } from './card';
import type { MemberId } from './base';
import type { AppNotification, Automation, EmailSubscription, GitHubBoardConfig } from './v2';

export * from './base';
export * from './board';
export * from './card';
export * from './prefs';
export * from './v2';

// ---------------------------------------------------------------------------------------------
// Collections persistées
// ---------------------------------------------------------------------------------------------

export interface CollectionMap {
  boards: Board;
  lists: List;
  cards: Card;
  activity: Activity;
  files: FileBlob;
  /** v2 : une par destinataire (abonnement filtré sur l'utilisateur courant). */
  notifications: AppNotification;
  /** v2 : règles d'automatisation. */
  automations: Automation;
  /** v2 : réglages GitHub, id = id du tableau. */
  github: GitHubBoardConfig;
  /** v2 : consentement e-mail, id = id de la personne (seule la sienne est lue). */
  subscriptions: EmailSubscription;
}
export type CollectionName = keyof CollectionMap;
export const COLLECTION_NAMES = [
  'boards',
  'lists',
  'cards',
  'activity',
  'files',
  'notifications',
  'automations',
  'github',
  'subscriptions',
] as const satisfies readonly CollectionName[];
/**
 * Collections v2 : une erreur d'abonnement (règles anciennes, collection refusée…) n'est pas
 * fatale — la collection reste vide et la page fonctionne ; un refus d'écriture ne fait pas
 * passer la page en lecture seule.
 */
export const OPTIONAL_COLLECTIONS: readonly CollectionName[] = ['notifications', 'automations', 'github', 'subscriptions'];

// ---------------------------------------------------------------------------------------------
// Lots (modèles, import, export, copie)
// ---------------------------------------------------------------------------------------------

/** Tableau complet, autonome, prêt à être inséré par `importBundle`. */
export interface BoardBundle {
  board: Board;
  lists: List[];
  cards: Card[];
  files: FileBlob[];
  /** Noms des personnes référencées, quand la source les connaît (import Trello). */
  people?: { id: MemberId; name: string }[];
}
