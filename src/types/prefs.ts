/** Préférences privées, personnes, filtres (SPEC §4, §5). */
import type { ISO, ID, MemberId } from './base';

// ---------------------------------------------------------------------------------------------
// Préférences utilisateur (privées)
// ---------------------------------------------------------------------------------------------

export type ThemePref = 'light' | 'dark' | 'system';
export type BoardViewKind = 'board' | 'table' | 'calendar';
export type PlannerRange = 'day' | '3days' | 'week';

/** Note rapide de la boîte de réception personnelle, à déposer plus tard dans une liste. */
export interface InboxItem {
  id: ID;
  title: string;
  note?: string;
  due?: ISO;
  createdAt: ISO;
}

export interface Inbox {
  items: InboxItem[];
}

export interface PlannerPrefs {
  /** Tiroir Planner ouvert (ordinateur). */
  open: boolean;
  range: PlannerRange;
  /** Agendas masqués (ids du `CalendarAdapter`). */
  hiddenCalendarIds: string[];
  /** Agenda cible par défaut pour les créations. */
  defaultCalendarId?: string;
}

export interface UserPrefs {
  theme: ThemePref;
  starredBoardIds: ID[];
  /** Du plus récent au plus ancien, 12 au maximum. */
  recentBoardIds: ID[];
  sidebarOpen: boolean;
  inbox: Inbox;
  /** Recto des cartes : étiquettes en libellés (true) ou en pastilles (false). */
  labelsExpanded: boolean;
  /** Dernière vue choisie par tableau. */
  boardViews: Record<ID, BoardViewKind>;
  planner: PlannerPrefs;
  /** Superposer les événements de l'agenda dans la vue Calendrier. */
  calendarOverlay: boolean;
  /**
   * Listes repliées par cet utilisateur (préférence d'affichage privée : un observateur peut
   * replier/déplier sans modifier le tableau).
   */
  collapsedListIds: ID[];
}

/** Personne telle que l'utilisateur courant la voit, maintenant. Ne jamais persister. */
export interface Member {
  id: MemberId;
  /** `''` si non résoluble : afficher `member.name || 'Quelqu’un'`. */
  name: string;
  /** URL affichable dans un `<img>` ; absent = initiales sur `color`. */
  avatarUrl?: string;
  /** Couleur CSS stable par personne. */
  color: string;
  isMe: boolean;
}

// ---------------------------------------------------------------------------------------------
// Filtres (état d'interface, non persisté)
// ---------------------------------------------------------------------------------------------

export type DueFilter = 'none' | 'overdue' | 'today' | 'week' | 'month';
export type CompletionFilter = 'all' | 'complete' | 'incomplete';

export interface CardFilter {
  keyword: string;
  /** Cartes ayant au moins un de ces membres (« moi » = id de l'utilisateur courant). */
  memberIds: MemberId[];
  noMember: boolean;
  labelIds: ID[];
  noLabel: boolean;
  /** Union des critères cochés. */
  due: DueFilter[];
  completion: CompletionFilter;
}
