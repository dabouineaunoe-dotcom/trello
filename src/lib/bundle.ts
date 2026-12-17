import { nowISO } from './dates';
import { newId } from './ids';
import { normalizeBoard, normalizeCard, normalizeFile, normalizeList } from './normalize';
import type { Board, BoardBundle, Card, CustomFieldValue, FileBlob, List, MemberId } from '@/types';

export const EXPORT_FORMAT = 'flowboard';
export const EXPORT_VERSION = 1;

/** Forme du JSON d'export (SPEC §5.1). */
export interface BoardExport {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  board: Board;
  lists: List[];
  cards: Card[];
  files: FileBlob[];
}

/** Sérialise un tableau complet (listes et cartes archivées comprises) en JSON lisible. */
export function serializeBundle(bundle: BoardBundle): string {
  const payload: BoardExport = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: nowISO(),
    board: bundle.board,
    lists: bundle.lists,
    cards: bundle.cards,
    files: bundle.files,
  };
  return JSON.stringify(payload, null, 2);
}

/** Vrai si `raw` ressemble à un export Flowboard. */
export function isFlowboardExport(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && (raw as { format?: unknown }).format === EXPORT_FORMAT;
}

/** Lit un export Flowboard (données non fiables) ; `null` si le tableau est illisible. */
export function parseFlowboardExport(raw: unknown): BoardBundle | null {
  if (!isFlowboardExport(raw)) return null;
  const data = raw as Record<string, unknown>;
  const board = normalizeBoard(data.board);
  if (!board) return null;
  const many = <T>(value: unknown, fn: (x: unknown) => T | null): T[] =>
    Array.isArray(value) ? value.map(fn).filter((x): x is T => x !== null) : [];
  return {
    board,
    lists: many(data.lists, normalizeList).filter((l) => l.boardId === board.id),
    cards: many(data.cards, normalizeCard).filter((c) => c.boardId === board.id),
    files: many(data.files, normalizeFile).filter((f) => f.boardId === board.id),
  };
}

export interface RemapOptions {
  /** Propriétaire du nouveau tableau. */
  ownerId: MemberId;
  title?: string;
  /** `false` : ne garde que la structure (listes, étiquettes, champs), sans les cartes. */
  keepCards?: boolean;
  /**
   * `true` : conserve membres, commentaires et suiveurs (copie au sein du même espace).
   * `false` (import) : les personnes d'une autre origine sont retirées.
   */
  keepPeople?: boolean;
}

/**
 * Copie profonde d'un lot avec **tous** les identifiants régénérés (tableau, listes, cartes,
 * étiquettes, champs, options, checklists, items, pièces jointes, commentaires, fichiers).
 * Les références internes sont réécrites ; les liens vers des cartes hors du lot sont retirés.
 */
export function remapBundle(source: BoardBundle, options: RemapOptions): BoardBundle {
  const now = nowISO();
  const keepPeople = options.keepPeople ?? false;
  const ids = new Map<string, string>();
  const remap = (old: string): string => {
    let next = ids.get(old);
    if (!next) {
      next = newId();
      ids.set(old, next);
    }
    return next;
  };

  const optionIds = new Set<string>();
  const board: Board = {
    ...source.board,
    id: remap(source.board.id),
    title: options.title ?? source.board.title,
    closed: false,
    createdAt: now,
    updatedAt: now,
    ownerId: options.ownerId,
    // Celui qui copie ou importe devient administrateur du nouveau tableau.
    roles: keepPeople ? { ...source.board.roles, [options.ownerId]: 'admin' } : { [options.ownerId]: 'admin' },
    memberIds: keepPeople ? [...new Set([...Object.keys(source.board.roles), options.ownerId])] : [options.ownerId],
    labels: source.board.labels.map((l) => ({ ...l, id: remap(l.id) })),
    customFields: source.board.customFields.map((f) => ({
      ...f,
      id: remap(f.id),
      ...(f.options
        ? {
            options: f.options.map((o) => {
              optionIds.add(o.id);
              return { ...o, id: remap(o.id) };
            }),
          }
        : {}),
    })),
  };

  const lists: List[] = source.lists.map((l) => ({ ...l, id: remap(l.id), boardId: board.id }));
  const listIds = new Set(source.lists.map((l) => l.id));
  const sourceCards = options.keepCards === false ? [] : source.cards.filter((c) => listIds.has(c.listId));
  const cardIds = new Set(sourceCards.map((c) => c.id));
  const fieldIds = new Set(source.board.customFields.map((f) => f.id));
  const labelIds = new Set(source.board.labels.map((l) => l.id));

  const cards: Card[] = sourceCards.map((c) => {
    const customFieldValues: Record<string, CustomFieldValue> = {};
    for (const [fieldId, value] of Object.entries(c.customFieldValues)) {
      if (!fieldIds.has(fieldId)) continue;
      customFieldValues[remap(fieldId)] = typeof value === 'string' && optionIds.has(value) ? remap(value) : value;
    }
    const attachments = c.attachments
      .filter((a) => a.kind !== 'card' || (a.refId !== undefined && cardIds.has(a.refId)))
      .map((a) => {
        const { dataUrl: _dataUrl, ...rest } = a;
        const next = { ...rest, id: remap(a.id), addedBy: keepPeople ? a.addedBy : options.ownerId };
        if (a.kind === 'card' && a.refId) next.refId = remap(a.refId);
        if (a.kind === 'board' && a.refId === source.board.id) next.refId = board.id;
        return next;
      });
    const card: Card = {
      ...c,
      id: remap(c.id),
      boardId: board.id,
      listId: remap(c.listId),
      labelIds: c.labelIds.filter((id) => labelIds.has(id)).map(remap),
      memberIds: keepPeople ? [...c.memberIds] : [],
      watchers: keepPeople ? [...c.watchers] : [],
      checklists: c.checklists.map((cl) => ({
        ...cl,
        id: remap(cl.id),
        items: cl.items.map((it) => {
          const { memberId, ...rest } = it;
          const next = keepPeople && memberId ? { ...rest, id: remap(it.id), memberId } : { ...rest, id: remap(it.id) };
          // Élément-carte vers une carte du lot : suit la nouvelle carte (texte et champ).
          if (it.cardId && cardIds.has(it.cardId)) {
            const to = remap(it.cardId);
            next.cardId = to;
            next.text = it.text.split(`#c-${it.cardId}`).join(`#c-${to}`);
          }
          return next;
        }),
      })),
      attachments,
      comments: keepPeople ? c.comments.map((cm) => ({ ...cm, id: remap(cm.id) })) : [],
      customFieldValues,
      linkedCardIds: c.linkedCardIds.filter((id) => cardIds.has(id)).map(remap),
      createdBy: keepPeople ? c.createdBy : options.ownerId,
    };
    delete card.calendarEventId;
    if (card.cover?.kind === 'image') {
      const attached = c.attachments.some((a) => a.id === c.cover?.value);
      if (attached) card.cover = { ...card.cover, value: remap(card.cover.value) };
      else delete card.cover;
    }
    return card;
  });

  const fileOwners = new Map<string, Card>();
  for (const c of sourceCards) for (const a of c.attachments) if (a.kind === 'file') fileOwners.set(a.id, c);
  const files: FileBlob[] = source.files
    .filter((f) => fileOwners.has(f.id))
    .map((f) => ({ id: remap(f.id), boardId: board.id, cardId: remap(f.cardId), dataUrl: f.dataUrl }));

  return { board, lists, cards, files };
}
