/** Tableau, étiquettes, rôles, champs personnalisés, listes (SPEC §4, §5.7). */
import type { ISO, ID, MemberId } from './base';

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

export type BoardBackgroundKind = 'color' | 'gradient' | 'image' | 'animated';

/**
 * Fond d'un tableau. `value` est une **clé** de `lib/backgrounds` pour `color` et `gradient`
 * (jamais du CSS libre venant de la base), une data: URL d'image pour `image` (fond photo), et
 * l'**identifiant** d'une animation pour `animated` (v2, SPEC §12 : `[a-z][a-z0-9-]{0,39}`, rendu
 * par `features/backgrounds` ; identifiant inconnu = fond fixe de repli `backgroundCss`).
 */
export interface BoardBackground {
  kind: BoardBackgroundKind;
  value: string;
  /** v2, `kind: 'image'` uniquement : flou en pixels (entier 1..40). Absent = net. */
  blur?: number;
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
  /**
   * v2 (SPEC §11) : préfixe des références de cartes (`K4L` → `K4L-12`), `[A-Z][A-Z0-9]{1,5}`.
   * Absent d'un document ancien : le store en dérive un du titre, unique, **sans l'écrire**
   * (il sera enregistré à la prochaine modification du tableau). Lire avec `boardKey(board)`.
   */
  key?: string;
  /** v2 (SPEC §9) : personnes qui suivent tout le tableau. */
  watchers?: MemberId[];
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
  /** Hérité (SPEC §4) : n'est plus lu ni écrit ; le repli est une préférence privée (`UserPrefs.collapsedListIds`). */
  collapsed: boolean;
  /** Clé de couleur d'étiquette (`LabelColor`) ; absent = neutre. */
  color?: string;
  /** v2 (SPEC §9) : personnes qui suivent toutes les cartes de la liste. */
  watchers?: MemberId[];
}
