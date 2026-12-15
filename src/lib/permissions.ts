import type { Board, BoardRole, MemberId, Permission } from '@/types';

/**
 * Droits par tableau (SPEC §5.7). Fonctions pures ; le point de vérité exposé à l'interface et
 * aux actions est `can(boardId, permission)` du store, qui s'appuie sur elles.
 *
 * Limite assumée : ce contrôle est appliqué par l'application. Le serveur n'impose que les
 * niveaux de la page (lecteur / contributeur).
 */

const GRANTS: Record<BoardRole, readonly Permission[]> = {
  admin: ['board.admin', 'board.edit', 'card.edit', 'comment'],
  member: ['board.edit', 'card.edit', 'comment'],
  observer: ['comment'],
};

export const ROLE_LABEL: Record<BoardRole, string> = {
  admin: 'Administrateur',
  member: 'Membre',
  observer: 'Observateur',
};

export const ROLE_DESCRIPTION: Record<BoardRole, string> = {
  admin: 'Tout : réglages, membres et rôles, fermeture et suppression.',
  member: 'Listes, cartes et commentaires.',
  observer: 'Lecture seule, commentaires et suivi.',
};

export const PERMISSION_DENIED_MESSAGE: Record<Permission, string> = {
  'board.admin': 'Réservé aux administrateurs de ce tableau.',
  'board.edit': 'Vous n’avez pas le droit de modifier ce tableau.',
  'card.edit': 'Vous n’avez pas le droit de modifier les cartes de ce tableau.',
  comment: 'Vous n’avez pas le droit de commenter sur ce tableau.',
};

/** Rôle d'une personne sur un tableau ; `undefined` si elle n'en est pas membre. */
export function roleOf(board: Pick<Board, 'roles'>, memberId: MemberId): BoardRole | undefined {
  return memberId && Object.hasOwn(board.roles, memberId) ? board.roles[memberId] : undefined;
}

/** Vrai si `memberId` détient `permission` sur le tableau. Sans identité : toujours faux. */
export function boardCan(board: Pick<Board, 'roles'>, memberId: MemberId, permission: Permission): boolean {
  const role = roleOf(board, memberId);
  return role !== undefined && GRANTS[role].includes(permission);
}

/** Message de refus sur un tableau fermé (lecture seule jusqu'à sa réouverture). */
export const CLOSED_BOARD_MESSAGE = 'Ce tableau est fermé : rouvrez-le pour le modifier.';

/**
 * Règle complète appliquée par `can` et par les actions : le rôle, et un tableau FERMÉ est en
 * lecture seule (seul `board.admin` reste possible : rouvrir, supprimer, gérer les membres).
 */
export function boardAllows(board: Pick<Board, 'roles' | 'closed'>, memberId: MemberId, permission: Permission): boolean {
  return boardCan(board, memberId, permission) && (!board.closed || permission === 'board.admin');
}

/** Tableau `private` : visible de ses seuls membres. `workspace` / `public` : visible de tous. */
export function canViewBoard(board: Pick<Board, 'roles' | 'visibility'>, memberId: MemberId): boolean {
  return board.visibility !== 'private' || roleOf(board, memberId) !== undefined;
}

export function countAdmins(board: Pick<Board, 'roles'>): number {
  return Object.values(board.roles).filter((r) => r === 'admin').length;
}
