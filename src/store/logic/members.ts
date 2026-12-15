import type { Ctx, Data } from '../state';
import { allow, cardsOfBoard, deny } from './helpers';
import { isSafeKey } from '@/lib/ids';
import { countAdmins, roleOf } from '@/lib/permissions';
import type { Board, BoardRole, ID, MemberId } from '@/types';

export type MemberChangeResult = { ok: true } | { ok: false; reason: 'missing' | 'forbidden' | 'last_admin' };


const LAST_ADMIN = 'Au moins un administrateur doit rester sur le tableau.';

function syncMembers(board: Board): void {
  board.memberIds = Object.keys(board.roles);
}

/**
 * Invite une personne (si elle n'est pas membre) ou change son rôle. Réservé aux admins.
 * Refusé si cela retirait le dernier administrateur.
 */
export function setMemberRole(d: Data, ctx: Ctx, boardId: ID, memberId: MemberId, role: BoardRole): MemberChangeResult {
  const board = d.boards[boardId];
  if (!board || !isSafeKey(memberId)) return { ok: false, reason: 'missing' };
  if (!allow(d, ctx, boardId, 'board.admin')) return { ok: false, reason: 'forbidden' };
  if (roleOf(board, memberId) === 'admin' && role !== 'admin' && countAdmins(board) <= 1) {
    deny(ctx, LAST_ADMIN);
    return { ok: false, reason: 'last_admin' };
  }
  board.roles[memberId] = role;
  syncMembers(board);
  board.updatedAt = ctx.now;
  return { ok: true };
}

/**
 * Retire une personne du tableau (et de ses cartes). Réservé aux admins ; chacun peut aussi se
 * retirer soi-même (quitter le tableau). Refusé si cela retirait le dernier administrateur.
 */
export function removeMember(d: Data, ctx: Ctx, boardId: ID, memberId: MemberId): MemberChangeResult {
  const board = d.boards[boardId];
  const role = board ? roleOf(board, memberId) : undefined;
  if (!board || role === undefined) return { ok: false, reason: 'missing' };
  if (memberId !== ctx.me && !allow(d, ctx, boardId, 'board.admin')) return { ok: false, reason: 'forbidden' };
  if (role === 'admin' && countAdmins(board) <= 1) {
    deny(ctx, LAST_ADMIN);
    return { ok: false, reason: 'last_admin' };
  }
  delete board.roles[memberId];
  syncMembers(board);
  for (const card of cardsOfBoard(d, boardId)) {
    if (card.memberIds.includes(memberId)) card.memberIds = card.memberIds.filter((id) => id !== memberId);
    if (card.watchers.includes(memberId)) card.watchers = card.watchers.filter((id) => id !== memberId);
  }
  board.updatedAt = ctx.now;
  return { ok: true };
}
