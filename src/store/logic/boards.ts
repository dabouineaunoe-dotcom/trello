import type { Ctx, Data } from '../state';
import { allow, cardsOfBoard, deny, log } from './helpers';
import { visitBoard } from './prefs';
import { clampBlur, isKnownBackground } from '@/lib/backgrounds';
import { remapBundle } from '@/lib/bundle';
import { makeBoard } from '@/lib/factories';
import { canViewBoard } from '@/lib/permissions';
import { getTemplate } from '@/lib/templates';
import type { Board, BoardBackground, BoardBundle, BoardVisibility, ID } from '@/types';

export const NO_IDENTITY = 'Vous devez être identifié pour faire cela.';

export interface CreateBoardInput {
  title: string;
  background?: BoardBackground;
  visibility?: BoardVisibility;
  description?: string;
  /** `kanban` | `bugs` | `team` | `weekly` (voir `lib/templates`). */
  templateId?: string;
}

/**
 * Insère un lot complet (modèle, import, copie). Les ids du lot doivent être neufs.
 * Les fichiers embarqués dans les pièces jointes (`dataUrl`) sont déplacés vers `files`.
 */
export function insertBundle(d: Data, _ctx: Ctx, bundle: BoardBundle): ID {
  const { board } = bundle;
  d.boards[board.id] = board;
  for (const list of bundle.lists) d.lists[list.id] = list;
  for (const file of bundle.files) d.files[file.id] = file;
  for (const source of bundle.cards) {
    const card = { ...source, attachments: source.attachments.map((a) => ({ ...a })) };
    for (const att of card.attachments) {
      if (att.kind === 'file' && att.dataUrl) {
        d.files[att.id] = { id: att.id, boardId: board.id, cardId: card.id, dataUrl: att.dataUrl };
      }
      delete att.dataUrl;
    }
    // Une pièce jointe « fichier » sans contenu n'a pas de sens : on la retire.
    card.attachments = card.attachments.filter((a) => a.kind !== 'file' || d.files[a.id] !== undefined);
    d.cards[card.id] = card;
  }
  return board.id;
}

export function createBoard(d: Data, ctx: Ctx, input: CreateBoardInput): ID | null {
  const title = input.title.trim();
  if (!title) return null;
  if (!ctx.me) {
    deny(ctx, NO_IDENTITY);
    return null;
  }
  const template = input.templateId ? getTemplate(input.templateId) : undefined;
  let id: ID;
  if (template) {
    const bundle = template.build({ ownerId: ctx.me, title, ...(input.background ? { background: input.background } : {}) });
    if (input.visibility) bundle.board.visibility = input.visibility;
    if (input.description !== undefined) bundle.board.description = input.description;
    id = insertBundle(d, ctx, bundle);
  } else {
    const board = makeBoard({
      title,
      ownerId: ctx.me,
      ...(input.background ? { background: input.background } : {}),
      ...(input.visibility ? { visibility: input.visibility } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    });
    d.boards[board.id] = board;
    id = board.id;
  }
  log(d, ctx, id, 'board.create', { title });
  visitBoard(d, ctx, id);
  return id;
}

export function importBundle(d: Data, ctx: Ctx, bundle: BoardBundle): ID | null {
  if (!ctx.me) {
    deny(ctx, NO_IDENTITY);
    return null;
  }
  const id = insertBundle(d, ctx, bundle);
  log(d, ctx, id, 'board.import', { title: bundle.board.title });
  visitBoard(d, ctx, id);
  return id;
}

/** Fond accepté par `updateBoard` (forme validée, flou borné), ou `null` si invalide. */
function sanitizeBackground(bg: BoardBackground): BoardBackground | null {
  const out: BoardBackground = { kind: bg.kind, value: bg.value };
  if (bg.kind === 'image' && clampBlur(bg.blur)) out.blur = clampBlur(bg.blur);
  return isKnownBackground(out) ? out : null;
}

export type BoardPatch = Partial<Pick<Board, 'title' | 'description' | 'background' | 'visibility'>>;

export function updateBoard(d: Data, ctx: Ctx, boardId: ID, patch: BoardPatch): void {
  if (!allow(d, ctx, boardId, 'board.admin')) return;
  const board = d.boards[boardId];
  if (!board) return;
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (title && title !== board.title) {
      log(d, ctx, boardId, 'board.update', { field: 'title', from: board.title, to: title });
      board.title = title;
    }
  }
  if (patch.description !== undefined) board.description = patch.description;
  if (patch.background !== undefined) {
    const bg = sanitizeBackground(patch.background);
    if (bg) board.background = bg;
  }
  if (patch.visibility !== undefined) board.visibility = patch.visibility;
  board.updatedAt = ctx.now;
}

export function setBoardClosed(d: Data, ctx: Ctx, boardId: ID, closed: boolean): void {
  if (!allow(d, ctx, boardId, 'board.admin')) return;
  const board = d.boards[boardId];
  if (!board || board.closed === closed) return;
  board.closed = closed;
  board.updatedAt = ctx.now;
  log(d, ctx, boardId, closed ? 'board.close' : 'board.reopen', { title: board.title });
}

/** Suppression définitive : tableau, listes, cartes, fichiers, activité, et liens entrants. */
export function deleteBoard(d: Data, ctx: Ctx, boardId: ID): void {
  if (!allow(d, ctx, boardId, 'board.admin')) return;
  const removed = new Set<ID>();
  for (const card of cardsOfBoard(d, boardId)) {
    removed.add(card.id);
    delete d.cards[card.id];
  }
  for (const list of Object.values(d.lists)) if (list.boardId === boardId) delete d.lists[list.id];
  for (const file of Object.values(d.files)) if (file.boardId === boardId) delete d.files[file.id];
  for (const a of Object.values(d.activity)) if (a.boardId === boardId) delete d.activity[a.id];
  delete d.boards[boardId];
  for (const card of Object.values(d.cards)) {
    if (card.linkedCardIds.some((id) => removed.has(id))) {
      card.linkedCardIds = card.linkedCardIds.filter((id) => !removed.has(id));
    }
    if (card.attachments.some((a) => isDanglingRef(a.kind, a.refId, removed, boardId))) {
      card.attachments = card.attachments.filter((a) => !isDanglingRef(a.kind, a.refId, removed, boardId));
    }
  }
  d.prefs.starredBoardIds = d.prefs.starredBoardIds.filter((id) => id !== boardId);
  d.prefs.recentBoardIds = d.prefs.recentBoardIds.filter((id) => id !== boardId);
  delete d.prefs.boardViews[boardId];
}

function isDanglingRef(kind: string, refId: ID | undefined, removedCards: Set<ID>, removedBoard: ID): boolean {
  if (!refId) return false;
  return (kind === 'card' && removedCards.has(refId)) || (kind === 'board' && refId === removedBoard);
}

/** Lot autonome d'un tableau (export, copie) : listes et cartes archivées comprises. */
export function collectBundle(d: Data, boardId: ID): BoardBundle | null {
  const board = d.boards[boardId];
  if (!board) return null;
  return {
    board,
    lists: Object.values(d.lists).filter((l) => l.boardId === boardId),
    cards: cardsOfBoard(d, boardId),
    files: Object.values(d.files).filter((f) => f.boardId === boardId),
  };
}

export function copyBoard(d: Data, ctx: Ctx, boardId: ID, options: { title?: string; keepCards?: boolean } = {}): ID | null {
  const source = collectBundle(d, boardId);
  if (!source) return null;
  if (!ctx.me || !canViewBoard(source.board, ctx.me)) {
    deny(ctx, ctx.me ? 'Vous n’avez pas accès à ce tableau.' : NO_IDENTITY);
    return null;
  }
  const copy = remapBundle(source, {
    ownerId: ctx.me,
    title: options.title?.trim() || `${source.board.title} (copie)`,
    keepCards: options.keepCards ?? true,
    keepPeople: true,
  });
  const id = insertBundle(d, ctx, copy);
  log(d, ctx, id, 'board.copy', { title: copy.board.title, from: source.board.title });
  return id;
}

