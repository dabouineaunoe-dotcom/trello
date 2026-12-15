/**
 * Modèle de données de Flowboard (SPEC §4).
 *
 * Entités normalisées : un document par entité, clé = `id`. Tout ce qui est persisté doit rester
 * du JSON pur (pas de `Date`, pas de `undefined` dans les tableaux, pas de classes).
 * Les champs optionnels absents sont simplement omis.
 */

/** Identifiant d'entité : nanoid de 12 caractères `[A-Za-z0-9]` (voir `lib/ids`). */
export type ID = string;
/**
 * Identifiant de personne. Opaque : en artifact c'est la valeur de `user.id()` (`u_…`), en
 * autonome un identifiant local. Ne jamais l'analyser ni l'afficher ; le résoudre avec
 * `useMembers` / `IdentityAdapter.profiles`.
 */
export type MemberId = string;
/** Date-heure ISO 8601 en UTC (`2026-01-31T09:00:00.000Z`). */
export type ISO = string;

// ---------------------------------------------------------------------------------------------
// Étiquettes
// ---------------------------------------------------------------------------------------------

export const LABEL_COLORS = [
  'green',
  'yellow',
  'orange',
  'red',
  'purple',
  'blue',
  'sky',
  'lime',
  'pink',
  'black',
] as const;
export type LabelColor = (typeof LABEL_COLORS)[number];

export const LABEL_SHADES = ['light', 'base', 'dark'] as const;
export type LabelShade = (typeof LABEL_SHADES)[number];

export interface Label {
  id: ID;
  name: string;
  color: LabelColor;
  shade: LabelShade;
}

// ---------------------------------------------------------------------------------------------
// Tableau
// ---------------------------------------------------------------------------------------------

export type BoardBackgroundKind = 'color' | 'gradient' | 'image';

/**
 * Fond d'un tableau. `value` est une **clé** de `lib/backgrounds` pour `color` et `gradient`
 * (jamais du CSS libre venant de la base), et une data: URL d'image pour `image`.
 */
export interface BoardBackground {
  kind: BoardBackgroundKind;
  value: string;
}

export type BoardVisibility = 'private' | 'workspace' | 'public';

/**
 * Rôle d'une personne sur un tableau (SPEC §5.7).
 * - `admin` : tout (réglages, membres et rôles, fermeture / suppression) ;
 * - `member` : listes, cartes, commentaires ;
 * - `observer` : lecture seule + commentaires + suivi.
 */
export type BoardRole = 'admin' | 'member' | 'observer';
export const BOARD_ROLES = ['admin', 'member', 'observer'] as const satisfies readonly BoardRole[];

/**
 * Permissions vérifiées par `can(boardId, permission)` (store) :
 * - `board.admin` : réglages du tableau, membres et rôles, fermer / rouvrir / supprimer ;
 * - `board.edit` : listes, étiquettes, champs personnalisés ;
 * - `card.edit` : tout le contenu des cartes ;
 * - `comment` : commenter et suivre une carte.
 */
export type Permission = 'board.admin' | 'board.edit' | 'card.edit' | 'comment';

export type CustomFieldType = 'text' | 'number' | 'date' | 'checkbox' | 'list';

export interface CustomFieldOption {
  id: ID;
  label: string;
  color?: LabelColor;
}

export interface CustomFieldDef {
  id: ID;
  name: string;
  type: CustomFieldType;
  /** Uniquement pour `type: 'list'`. */
  options?: CustomFieldOption[];
  showOnFront: boolean;
}

/**
 * Valeur d'un champ personnalisé sur une carte : texte, nombre, booléen (case),
 * ISO (date) ou id d'option (liste). `null` = vide.
 */
export type CustomFieldValue = string | number | boolean | null;

export interface Board {
  id: ID;
  title: string;
  description: string;
  background: BoardBackground;
  visibility: BoardVisibility;
  closed: boolean;
  createdAt: ISO;
  updatedAt: ISO;
  labels: Label[];
  customFields: CustomFieldDef[];
  /**
   * Rôle de chaque membre. Source de vérité des droits ; le créateur est `admin` et il reste
   * toujours au moins un admin. Ne se modifie que par `actions.setMemberRole` / `removeMember`.
   */
  roles: Record<MemberId, BoardRole>;
  /** Dérivé de `roles` (ses clés), maintenu par le store : pratique pour afficher les avatars. */
  memberIds: MemberId[];
  /** Créateur du tableau (information ; les droits viennent de `roles`). */
  ownerId: MemberId;
}

// ---------------------------------------------------------------------------------------------
// Liste
// ---------------------------------------------------------------------------------------------

export interface List {
  id: ID;
  boardId: ID;
  title: string;
  pos: number;
  archived: boolean;
  collapsed: boolean;
  /** Clé de couleur d'étiquette (`LabelColor`) ; absent = neutre. */
  color?: string;
}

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
}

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
