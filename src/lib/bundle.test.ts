import { describe, expect, it } from 'vitest';
import { parseFlowboardExport, remapBundle, serializeBundle } from './bundle';
import { makeBoard, makeCard, makeList } from './factories';
import { BOARD_TEMPLATES, buildExampleBoard, getTemplate } from './templates';
import type { BoardBundle } from '@/types';

function sample(): BoardBundle {
  const board = makeBoard({ title: 'Source', ownerId: 'moi' });
  board.customFields = [{ id: 'fieldAAAAAAA', name: 'Prio', type: 'list', showOnFront: true, options: [{ id: 'optAAAAAAAAA', label: 'Haute' }] }];
  const list = makeList({ boardId: board.id, title: 'L', pos: 1 });
  const a = makeCard({ boardId: board.id, listId: list.id, title: 'A', pos: 1, createdBy: 'moi', memberIds: ['moi'] });
  const b = makeCard({ boardId: board.id, listId: list.id, title: 'B', pos: 2, createdBy: 'moi' });
  a.linkedCardIds = [b.id, 'horsDuLotXXX'];
  b.linkedCardIds = [a.id];
  a.labelIds = [board.labels[0]!.id];
  a.customFieldValues = { fieldAAAAAAA: 'optAAAAAAAAA' };
  a.attachments = [{ id: 'fileAAAAAAAA', kind: 'file', name: 'img.png', mime: 'image/png', bytes: 3, addedAt: a.createdAt, addedBy: 'moi' }];
  a.cover = { kind: 'image', value: 'fileAAAAAAAA', size: 'normal' };
  return { board, lists: [list], cards: [a, b], files: [{ id: 'fileAAAAAAAA', boardId: board.id, cardId: a.id, dataUrl: 'data:image/png;base64,AAAA' }] };
}

describe('lots (export, copie)', () => {
  it('fait l’aller-retour export → lecture', () => {
    const src = sample();
    const parsed = parseFlowboardExport(JSON.parse(serializeBundle(src)));
    expect(parsed?.board).toEqual(src.board);
    expect(parsed?.cards).toEqual(src.cards);
    expect(parsed?.files).toEqual(src.files);
  });

  it('régénère tous les ids et réécrit les références internes', () => {
    const src = sample();
    const copy = remapBundle(src, { ownerId: 'autre', keepPeople: false });
    const [a, b] = copy.cards;
    expect(copy.board.id).not.toBe(src.board.id);
    expect(a!.id).not.toBe(src.cards[0]!.id);
    expect(a!.linkedCardIds).toEqual([b!.id]);
    expect(b!.linkedCardIds).toEqual([a!.id]);
    expect(a!.labelIds).toEqual([copy.board.labels[0]!.id]);
    const field = copy.board.customFields[0]!;
    expect(a!.customFieldValues[field.id]).toBe(field.options![0]!.id);
    expect(a!.cover?.value).toBe(a!.attachments[0]!.id);
    expect(copy.files[0]).toMatchObject({ id: a!.attachments[0]!.id, cardId: a!.id, boardId: copy.board.id });
    expect(a!.memberIds).toEqual([]);
    expect(copy.board.roles).toEqual({ autre: 'admin' });
  });

  it('peut ne garder que la structure', () => {
    const copy = remapBundle(sample(), { ownerId: 'moi', keepCards: false });
    expect(copy.cards).toEqual([]);
    expect(copy.files).toEqual([]);
    expect(copy.lists).toHaveLength(1);
  });
});

describe('modèles de tableaux', () => {
  it('propose les quatre modèles de la spécification', () => {
    expect(BOARD_TEMPLATES.map((t) => t.id)).toEqual(['kanban', 'bugs', 'team', 'weekly']);
  });

  it.each(BOARD_TEMPLATES.map((t) => t.id))('construit le modèle %s de façon cohérente', (id) => {
    const bundle = getTemplate(id)!.build({ ownerId: 'moi', title: 'Mon tableau' });
    expect(bundle.board.title).toBe('Mon tableau');
    expect(bundle.board.roles).toEqual({ moi: 'admin' });
    const listIds = new Set(bundle.lists.map((l) => l.id));
    const labelIds = new Set(bundle.board.labels.map((l) => l.id));
    expect(bundle.lists.length).toBeGreaterThan(0);
    for (const card of bundle.cards) {
      expect(listIds.has(card.listId)).toBe(true);
      expect(card.boardId).toBe(bundle.board.id);
      for (const l of card.labelIds) expect(labelIds.has(l)).toBe(true);
    }
  });

  it('construit un exemple riche', () => {
    const example = buildExampleBoard({ ownerId: 'moi' });
    expect(example.cards.length).toBeGreaterThan(3);
  });
});
