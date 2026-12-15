import { useBoard, useCan } from '@/store';
import type { ID } from '@/types';

export interface BoardPerms {
  /** Réglages, membres et rôles, fermeture / suppression. */
  admin: boolean;
  /** Listes, étiquettes, champs personnalisés (tableau ouvert). */
  editBoard: boolean;
  /** Contenu des cartes (tableau ouvert). */
  editCards: boolean;
}

/**
 * Droits de l'utilisateur sur un tableau, tels que l'interface les applique : `useCan` (point de
 * vérité du store) ; un tableau fermé est en lecture seule tant qu'il n'est pas rouvert.
 */
export function usePerms(boardId: ID): BoardPerms {
  const board = useBoard(boardId);
  const admin = useCan(boardId, 'board.admin');
  const editBoard = useCan(boardId, 'board.edit');
  const editCards = useCan(boardId, 'card.edit');
  const open = board !== undefined && !board.closed;
  return { admin, editBoard: editBoard && open, editCards: editCards && open };
}
