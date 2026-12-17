/** Carte et son contenu, activité, fichiers (SPEC §4). */
import type { CustomFieldValue } from './board';
import type { CardGithub } from './v2';
import type { ISO, ID, MemberId } from './base';

// ---------------------------------------------------------------------------------------------
// Carte
// ---------------------------------------------------------------------------------------------

/**
 * Couverture d'une carte.
 * - `kind: 'color'` : `value` est un `LabelColor`.
 * - `kind: 'image'` : `value` est l'**id de la pièce jointe** image de la carte (pas une URL),
 *   à résoudre avec `selectAttachmentUrl`.
 */
export interface CardCover {
  kind: 'color' | 'image';
  value: string;
  size: 'normal' | 'full';
}

export interface CheckItem {
  id: ID;
  text: string;
  done: boolean;
  due?: ISO;
  memberId?: MemberId;
  /**
   * Élément qui représente une carte liée (comme les cartes « Micro » d'une carte « Master »).
   * Le texte contient le lien `#c-<id>` (éventuellement entouré de texte). Facultatif : à la
   * lecture, un élément dont le texte n'est qu'un lien de carte Flowboard le reçoit en mémoire.
   */
  cardId?: ID;
}

export interface Checklist {
  id: ID;
  title: string;
  items: CheckItem[];
  hideCompleted: boolean;
}

export type AttachmentKind = 'link' | 'file' | 'card' | 'board';

/**
 * Pièce jointe.
 * - `link` : `url` (https uniquement) + `name`.
 * - `file` : le contenu vit dans la collection `files` (document `files/<attachment.id>`), pas
 *   dans la carte : un document est plafonné à 256 Kio en artifact. `dataUrl` n'est renseigné
 *   que dans les exports/imports ; à l'écran, utiliser `selectAttachmentUrl`.
 * - `card` / `board` : `refId` = id de la carte ou du tableau lié.
 */
export interface Attachment {
  id: ID;
  kind: AttachmentKind;
  name: string;
  url?: string;
  dataUrl?: string;
  mime?: string;
  bytes?: number;
  refId?: ID;
  addedAt: ISO;
  addedBy: MemberId;
}

export interface Comment {
  id: ID;
  authorId: MemberId;
  /** Markdown. */
  text: string;
  createdAt: ISO;
  editedAt?: ISO;
  /** v2 : personnes mentionnées choisies dans l'autocomplétion (en plus de l'analyse du texte). */
  mentions?: MemberId[];
}

export interface Card {
  id: ID;
  boardId: ID;
  listId: ID;
  pos: number;
  title: string;
  /** Markdown. */
  description: string;
  labelIds: ID[];
  memberIds: MemberId[];
  start?: ISO;
  due?: ISO;
  dueComplete: boolean;
  /** Rappel : minutes avant l'échéance (0 = à l'heure). Absent = aucun. */
  reminderMinutes?: number;
  cover?: CardCover;
  checklists: Checklist[];
  attachments: Attachment[];
  comments: Comment[];
  customFieldValues: Record<ID, CustomFieldValue>;
  /** Liens entre cartes, bidirectionnels ; maintenus exclusivement par le store. */
  linkedCardIds: ID[];
  /** Événement Google lié (Planner). */
  calendarEventId?: string;
  archived: boolean;
  isTemplate: boolean;
  watchers: MemberId[];
  createdAt: ISO;
  updatedAt: ISO;
  createdBy: MemberId;
  /**
   * v2 (SPEC §11) : numéro court, unique dans le tableau (`#12`, référence `KEY-12`). Attribué à
   * la création ; pour une carte ancienne, dérivé de façon déterministe par le store sans être
   * écrit (enregistré à la prochaine modification). Lire avec `cardNumber(card)`.
   */
  number?: number;
  /** v2 (SPEC §11) : éléments GitHub liés (PR, issues, branches, commits). */
  github?: CardGithub;
}

// ---------------------------------------------------------------------------------------------
// Activité et fichiers
// ---------------------------------------------------------------------------------------------

/** Types d'activité journalisés par le store. Additif : ajouter ici, jamais renommer. */
export const ACTIVITY_TYPES = [
  'board.create',
  'board.update',
  'board.close',
  'board.reopen',
  'board.copy',
  'board.import',
  'list.create',
  'list.rename',
  'list.move',
  'list.archive',
  'list.restore',
  'list.delete',
  'list.copy',
  'card.create',
  'card.rename',
  'card.describe',
  'card.move',
  'card.copy',
  'card.archive',
  'card.restore',
  'card.delete',
  'card.dates',
  'card.complete',
  'card.uncomplete',
  'card.member.add',
  'card.member.remove',
  'card.attach',
  'card.detach',
  'card.link',
  'card.unlink',
  'card.checklist.add',
  'card.checklist.remove',
  'card.checkitem.done',
  'card.checkitem.undone',
  'card.comment',
  'card.template',
  // v2
  'card.github.link',
  'card.github.unlink',
  'automation.run',
  'automation.create',
  'automation.update',
  'automation.delete',
  'board.github',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/**
 * Entrée du journal. `type` est un `ActivityType` (chaîne libre côté données : toujours prévoir
 * un rendu par défaut). `data` ne contient que du texte (titres au moment de l'action, etc.).
 */
export interface Activity {
  id: ID;
  boardId: ID;
  cardId?: ID;
  actorId: MemberId;
  type: string;
  data: Record<string, string>;
  at: ISO;
}

/** Contenu d'une pièce jointe `file` (collection `files`, id = id de la pièce jointe). */
export interface FileBlob {
  id: ID;
  boardId: ID;
  cardId: ID;
  dataUrl: string;
}
