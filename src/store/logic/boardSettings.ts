import type { Ctx, Data } from '../state';
import { allow, cardsOfBoard, touchBoard } from './helpers';
import { newId } from '@/lib/ids';
import type { CustomFieldDef, CustomFieldOption, CustomFieldType, ID, Label, LabelColor, LabelShade } from '@/types';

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
