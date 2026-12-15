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

export * from './base';
export * from './board';
export * from './card';
export * from './prefs';

// ---------------------------------------------------------------------------------------------
// Collections persistées
// ---------------------------------------------------------------------------------------------

export interface CollectionMap {
  boards: Board;
  lists: List;
  cards: Card;
  activity: Activity;
  files: FileBlob;
}
export type CollectionName = keyof CollectionMap;
export const COLLECTION_NAMES = ['boards', 'lists', 'cards', 'activity', 'files'] as const satisfies readonly CollectionName[];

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
