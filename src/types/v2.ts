/**
 * Modèle v2 (SPEC §9 à §11) : notifications, abonnements e-mail, automatisations, GitHub.
 * Tout est additif : nouvelles collections et champs facultatifs.
 */
import type { ISO, ID, MemberId } from './base';

// ---------------------------------------------------------------------------- notifications

export const NOTIFICATION_TYPES = [
  'assigned',
  'mention',
  'comment',
  'moved',
  'due_soon',
  'overdue',
  'completed',
  'checklist',
  'github',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * Notification (collection `notifications/{id}`), une par destinataire. Créée par le store
 * (actions de l'utilisateur) ou par la tâche planifiée (`due_soon`, `overdue`, `github`).
 * `data` ne contient que du texte : `card` (titre), `board` (titre), `list`, `fromList`,
 * `toList`, `excerpt` (extrait de commentaire), `checklist`, `via` (nom de l'automatisation),
 * `url`, `state`… Toujours prévoir un rendu par défaut.
 */
export interface AppNotification {
  id: ID;
  /** Destinataire. */
  userId: MemberId;
  boardId: ID;
  cardId?: ID;
  type: NotificationType;
  /** Auteur de l'action (`AUTOMATION_ACTOR` / `SCHEDULER_ACTOR` possibles). */
  actorId: MemberId;
  data: Record<string, string>;
  createdAt: ISO;
  read: boolean;
  /** Posé par la tâche planifiée quand la notification a été envoyée par e-mail. */
  emailedAt?: ISO;
}

/** Auteur des effets d'une automatisation (commentaires, notifications). */
export const AUTOMATION_ACTOR = 'flowboard:automation';
/** Auteur des notifications créées par la tâche planifiée (échéances, GitHub). */
export const SCHEDULER_ACTOR = 'flowboard:scheduler';

// ------------------------------------------------------------------------- abonnements e-mail

export type EmailMode = 'hourly' | 'daily';

/**
 * Consentement aux alertes e-mail (collection `subscriptions/{userId}`, id du document = id de
 * la personne). Lisible par elle-même et par le propriétaire de l'artifact (tâche planifiée).
 */
export interface EmailSubscription {
  /** = `userId` (clé du document). */
  id: MemberId;
  userId: MemberId;
  email: string;
  mode: EmailMode;
  /** Types de notifications envoyés par e-mail. */
  types: NotificationType[];
  enabled: boolean;
  updatedAt: ISO;
  /** Posé par la tâche : dernier envoi (résumé quotidien : un par jour). */
  lastSentAt?: ISO;
}

// ---------------------------------------------------------------------------- automatisations

export type PrState = 'opened' | 'merged' | 'closed';

/** Déclencheur d'une règle. Un champ facultatif absent = « n'importe lequel ». */
export type AutomationTrigger =
  | { type: 'card.created'; listId?: ID }
  | { type: 'card.moved'; listId?: ID }
  | { type: 'card.completed' }
  | { type: 'checklist.completed' }
  | { type: 'label.added'; labelId?: ID }
  | { type: 'member.added'; memberId?: MemberId }
  | { type: 'github.pr'; state: PrState };
export type AutomationTriggerType = AutomationTrigger['type'];

/** Conditions (toutes doivent être vraies), évaluées sur la carte au moment du déclenchement. */
export type AutomationCondition =
  | { type: 'inList'; listId: ID }
  | { type: 'hasLabel'; labelId: ID }
  | { type: 'notHasLabel'; labelId: ID }
  | { type: 'hasMember'; memberId: MemberId }
  | { type: 'isComplete'; value: boolean }
  | { type: 'hasDue'; value: boolean };

export type AutomationAction =
  | { type: 'moveToList'; listId: ID; position?: 'top' | 'bottom' }
  | { type: 'setComplete'; value: boolean }
  | { type: 'addLabel'; labelId: ID }
  | { type: 'removeLabel'; labelId: ID }
  | { type: 'addMember'; memberId: MemberId }
  | { type: 'removeMember'; memberId: MemberId }
  | { type: 'setDueInDays'; days: number }
  | { type: 'addChecklist'; title: string; items?: string[] }
  | { type: 'archive' }
  | { type: 'comment'; text: string };
export type AutomationActionType = AutomationAction['type'];

/** Règle « Quand … si … alors … » (collection `automations/{id}`). Droit : `board.admin`. */
export interface Automation {
  id: ID;
  boardId: ID;
  enabled: boolean;
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  createdAt: ISO;
  updatedAt: ISO;
  createdBy: MemberId;
}

// ------------------------------------------------------------------------------------- GitHub

export type GitHubLinkKind = 'pr' | 'issue' | 'branch' | 'commit';
export type GitHubLinkState = 'open' | 'draft' | 'merged' | 'closed' | 'unknown';
export type GitHubChecks = 'pending' | 'success' | 'failure' | 'neutral';
export type GitHubReview = 'approved' | 'changes_requested' | 'commented' | 'pending';

/** Élément GitHub lié à une carte. `url` est toujours `https://github.com/…`. */
export interface GitHubLink {
  kind: GitHubLinkKind;
  url: string;
  /** `owner/repo`. */
  repo: string;
  /** Numéro de PR / issue ; absent pour branche et commit. */
  number?: number;
  /** Nom de branche ou SHA de commit. */
  ref?: string;
  title: string;
  state: GitHubLinkState;
  author?: string;
  review?: GitHubReview;
  checks?: GitHubChecks;
  updatedAt: ISO;
  /** `manual` : collé par quelqu'un ; `auto` : trouvé par la tâche (référence `KEY-n`). */
  source?: 'manual' | 'auto';
}

/** `Card.github` (facultatif) : écrit par la page (liaison manuelle) et par la tâche. */
export interface CardGithub {
  links: GitHubLink[];
}

/** Règles de déplacement selon l'état des PR liées (ids de listes du tableau). */
export interface GitHubRules {
  prOpenedListId?: ID;
  prMergedListId?: ID;
  /** Marquer la carte terminée quand la PR est fusionnée. */
  prMergedComplete?: boolean;
  prClosedListId?: ID;
}

/** Réglages GitHub d'un tableau (collection `github/{boardId}`, id = id du tableau). */
export interface GitHubBoardConfig {
  /** = `boardId`. */
  id: ID;
  boardId: ID;
  /** `owner/repo`. */
  repos: string[];
  rules: GitHubRules;
  /** Écrits par la tâche planifiée. */
  lastSyncAt?: ISO;
  lastError?: string;
  updatedAt: ISO;
}
