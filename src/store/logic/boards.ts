import type { Ctx, Data } from '../state';
import { allow, cardsOfBoard, deny, log, touchBoard } from './helpers';
import { visitBoard } from './prefs';
import { remapBundle } from '@/lib/bundle';
import { makeBoard } from '@/lib/factories';
import { isSafeKey, newId } from '@/lib/ids';
import { canViewBoard, countAdmins, roleOf } from '@/lib/permissions';
import { getTemplate } from '@/lib/templates';
import type {
  Board,
  BoardBackground,
  BoardBundle,
  BoardVisibility,
  CustomFieldDef,
  CustomFieldOption,
  CustomFieldType,
  ID,
  Label,
  LabelColor,
  LabelShade,
  MemberId,
} from '@/types';
import type { BoardRole } from '@/types';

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
  if (patch.background !== undefined) board.background = patch.background;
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

export type MemberChangeResult = { ok: true } | { ok: false; reason: 'missing' | 'forbidden' | 'last_admin' };

const NO_IDENTITY = 'Vous devez être identifié pour faire cela.';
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

// ------------------------------------------------------------------------------- étiquettes

export function createLabel(
  d: Data,
  ctx: Ctx,
  boardId: ID,
  input: { name: string; color: LabelColor; shade?: LabelShade },
): ID | null {
  if (!allow(d, ctx, boardId, 'board.edit')) return null;
  const board = d.boards[boardId];
  if (!board) return null;
  const label: Label = { id: newId(), name: input.name.trim(), color: input.color, shade: input.shade ?? 'base' };
  board.labels.push(label);
  touchBoard(d, boardId, ctx);
  return label.id;
}

export function updateLabel(d: Data, ctx: Ctx, boardId: ID, labelId: ID, patch: Partial<Omit<Label, 'id'>>): void {
  if (!allow(d, ctx, boardId, 'board.edit')) return;
  const label = d.boards[boardId]?.labels.find((l) => l.id === labelId);
  if (!label) return;
  if (patch.name !== undefined) label.name = patch.name.trim();
  if (patch.color !== undefined) label.color = patch.color;
  if (patch.shade !== undefined) label.shade = patch.shade;
  touchBoard(d, boardId, ctx);
}

export function deleteLabel(d: Data, ctx: Ctx, boardId: ID, labelId: ID): void {
  if (!allow(d, ctx, boardId, 'board.edit')) return;
  const board = d.boards[boardId];
  if (!board) return;
  board.labels = board.labels.filter((l) => l.id !== labelId);
  for (const card of cardsOfBoard(d, boardId)) {
    if (card.labelIds.includes(labelId)) card.labelIds = card.labelIds.filter((id) => id !== labelId);
  }
  touchBoard(d, boardId, ctx);
}

// ------------------------------------------------------------------- champs personnalisés

export interface CustomFieldInput {
  name: string;
  type: CustomFieldType;
  /** Libellés des options (type `list`). */
  options?: { label: string; color?: LabelColor }[];
  showOnFront?: boolean;
}

export function createCustomField(d: Data, ctx: Ctx, boardId: ID, input: CustomFieldInput): ID | null {
  if (!allow(d, ctx, boardId, 'board.edit')) return null;
  const board = d.boards[boardId];
  const name = input.name.trim();
  if (!board || !name) return null;
  const def: CustomFieldDef = { id: newId(), name, type: input.type, showOnFront: input.showOnFront ?? true };
  if (input.type === 'list') {
    def.options = (input.options ?? []).map((o) => ({ id: newId(), label: o.label.trim(), ...(o.color ? { color: o.color } : {}) }));
  }
  board.customFields.push(def);
  touchBoard(d, boardId, ctx);
  return def.id;
}

export interface CustomFieldPatch {
  name?: string;
  showOnFront?: boolean;
  /** Remplace la liste d'options ; une option sans `id` est créée, une option absente est supprimée. */
  options?: (Omit<CustomFieldOption, 'id'> & { id?: ID })[];
}

export function updateCustomField(d: Data, ctx: Ctx, boardId: ID, fieldId: ID, patch: CustomFieldPatch): void {
  if (!allow(d, ctx, boardId, 'board.edit')) return;
  const def = d.boards[boardId]?.customFields.find((f) => f.id === fieldId);
  if (!def) return;
  if (patch.name?.trim()) def.name = patch.name.trim();
  if (patch.showOnFront !== undefined) def.showOnFront = patch.showOnFront;
  if (patch.options && def.type === 'list') {
    def.options = patch.options.map((o) => ({ id: o.id ?? newId(), label: o.label.trim(), ...(o.color ? { color: o.color } : {}) }));
    const valid = new Set(def.options.map((o) => o.id));
    for (const card of cardsOfBoard(d, boardId)) {
      const value = card.customFieldValues[fieldId];
      if (typeof value === 'string' && !valid.has(value)) delete card.customFieldValues[fieldId];
    }
  }
  touchBoard(d, boardId, ctx);
}

export function deleteCustomField(d: Data, ctx: Ctx, boardId: ID, fieldId: ID): void {
  if (!allow(d, ctx, boardId, 'board.edit')) return;
  const board = d.boards[boardId];
  if (!board) return;
  board.customFields = board.customFields.filter((f) => f.id !== fieldId);
  for (const card of cardsOfBoard(d, boardId)) {
    if (fieldId in card.customFieldValues) delete card.customFieldValues[fieldId];
  }
  touchBoard(d, boardId, ctx);
}

export function moveCustomField(d: Data, ctx: Ctx, boardId: ID, fieldId: ID, toIndex: number): void {
  if (!allow(d, ctx, boardId, 'board.edit')) return;
  const board = d.boards[boardId];
  if (!board) return;
  const from = board.customFields.findIndex((f) => f.id === fieldId);
  if (from === -1) return;
  const [def] = board.customFields.splice(from, 1);
  board.customFields.splice(Math.max(0, Math.min(toIndex, board.customFields.length)), 0, def as CustomFieldDef);
  touchBoard(d, boardId, ctx);
}
