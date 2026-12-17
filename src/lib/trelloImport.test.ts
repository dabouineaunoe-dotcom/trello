import { describe, expect, it } from 'vitest';
import { serializeBundle } from './bundle';
import { isId } from './ids';
import { ImportError, importTrelloBoard, importedMemberId, mapTrelloColor, parseImport } from './trelloImport';

/** Extrait réaliste d'un export JSON Trello (champs inutiles omis). */
const TRELLO = {
  id: '5f0000000000000000000001',
  name: 'Lancement produit',
  desc: 'Préparer le lancement',
  closed: false,
  prefs: { background: 'blue', permissionLevel: 'private' },
  labels: [
    { id: 'lab1', name: 'Urgent', color: 'red' },
    { id: 'lab2', name: 'Design', color: 'purple_dark' },
    { id: 'lab3', name: 'Sans couleur', color: null },
  ],
  members: [{ id: 'mem1', fullName: 'Camille Martin', username: 'camille' }],
  lists: [
    { id: 'list2', name: 'En cours', pos: 2048, closed: false },
    { id: 'list1', name: 'À faire', pos: 1024, closed: false },
    { id: 'list3', name: 'Ancienne', pos: 4096, closed: true },
  ],
  customFields: [
    { id: 'cf1', name: 'Estimation', type: 'number', display: { cardFront: true } },
    { id: 'cf2', name: 'Priorité', type: 'list', options: [{ id: 'o1', value: { text: 'Haute' }, color: 'red', pos: 1 }] },
  ],
  cards: [
    {
      id: '5f1000000000000000000002',
      idList: 'list1',
      name: 'Rédiger le communiqué',
      desc: 'Voir **brief**',
      pos: 2,
      closed: false,
      idLabels: ['lab1', 'lab2', 'inconnu'],
      idMembers: ['mem1'],
      due: '2026-12-20T16:00:00.000Z',
      dueComplete: false,
      start: '2026-12-16T08:00:00.000Z',
      cover: { color: 'green', size: 'full' },
      attachments: [
        { id: 'a1', name: 'Brief', url: 'https://exemple.fr/brief' },
        { id: 'a2', name: 'Piège', url: 'javascript:alert(1)' },
      ],
      customFieldItems: [
        { idCustomField: 'cf1', value: { number: '5' } },
        { idCustomField: 'cf2', idValue: 'o1' },
      ],
    },
    { id: 'c2', idList: 'list1', name: 'Premier', pos: 1, closed: false },
    { id: 'c3', idList: 'list2', name: 'Archivée', pos: 1, closed: true },
    { id: 'c4', idList: 'listeAbsente', name: 'Orpheline', pos: 1 },
  ],
  checklists: [
    {
      id: 'ch1',
      idCard: '5f1000000000000000000002',
      name: 'Relectures',
      pos: 1,
      checkItems: [
        { id: 'i2', name: 'Juridique', state: 'incomplete', pos: 2 },
        { id: 'i1', name: 'Marketing', state: 'complete', pos: 1 },
      ],
    },
  ],
  actions: [
    {
      type: 'commentCard',
      idMemberCreator: 'mem1',
      memberCreator: { fullName: 'Camille Martin' },
      date: '2026-12-01T10:00:00.000Z',
      data: { text: 'Premier jet prêt', card: { id: '5f1000000000000000000002' } },
    },
    { type: 'updateCard', data: {} },
  ],
};

describe('import Trello', () => {
  const bundle = importTrelloBoard(TRELLO, { ownerId: 'moi', people: 'keep' });
  const byTitle = (t: string) => bundle.cards.find((c) => c.title === t)!;

  it('crée le tableau avec des ids neufs et l’importateur admin', () => {
    expect(bundle.board.title).toBe('Lancement produit');
    expect(isId(bundle.board.id)).toBe(true);
    expect(bundle.board.visibility).toBe('private');
    expect(bundle.board.roles.moi).toBe('admin');
    expect(bundle.board.roles[importedMemberId('mem1')]).toBe('member');
    expect(bundle.board.background).toEqual({ kind: 'color', value: 'ocean' });
  });

  it('convertit les étiquettes et leurs couleurs', () => {
    expect(bundle.board.labels.map((l) => [l.name, l.color, l.shade])).toEqual([
      ['Urgent', 'red', 'base'],
      ['Design', 'purple', 'dark'],
      ['Sans couleur', 'black', 'light'],
    ]);
    expect(mapTrelloColor('green_light')).toEqual({ color: 'green', shade: 'light' });
  });

  it('ordonne listes et cartes selon pos et ignore les orphelines', () => {
    expect(bundle.lists.map((l) => l.title)).toEqual(['À faire', 'En cours', 'Ancienne']);
    expect(bundle.lists[2]?.archived).toBe(true);
    const todo = bundle.lists[0]!.id;
    const inTodo = bundle.cards.filter((c) => c.listId === todo).sort((a, b) => a.pos - b.pos);
    expect(inTodo.map((c) => c.title)).toEqual(['Premier', 'Rédiger le communiqué']);
    expect(bundle.cards.some((c) => c.title === 'Orpheline')).toBe(false);
    expect(byTitle('Archivée').archived).toBe(true);
  });

  it('reprend le contenu des cartes', () => {
    const card = byTitle('Rédiger le communiqué');
    expect(card.labelIds).toHaveLength(2);
    expect(card.memberIds).toEqual([importedMemberId('mem1')]);
    expect(card.due).toBe('2026-12-20T16:00:00.000Z');
    expect(card.start).toBe('2026-12-16T08:00:00.000Z');
    expect(card.cover).toEqual({ kind: 'color', value: 'green', size: 'full' });
    expect(card.attachments.map((a) => a.url)).toEqual(['https://exemple.fr/brief']);
    expect(card.checklists[0]?.items.map((i) => [i.text, i.done])).toEqual([
      ['Marketing', true],
      ['Juridique', false],
    ]);
    expect(card.comments[0]?.text).toBe('Premier jet prêt');
    expect(card.createdAt).toBe(new Date(0x5f100000 * 1000).toISOString());
  });

  it('convertit les champs personnalisés', () => {
    const card = byTitle('Rédiger le communiqué');
    const [estimate, priority] = bundle.board.customFields;
    expect(estimate?.showOnFront).toBe(true);
    expect(card.customFieldValues[estimate!.id]).toBe(5);
    expect(card.customFieldValues[priority!.id]).toBe(priority!.options![0]!.id);
  });

  it('sans membres locaux, garde le nom de l’auteur dans le commentaire', () => {
    const dropped = importTrelloBoard(TRELLO, { ownerId: 'moi', people: 'drop' });
    const card = dropped.cards.find((c) => c.title === 'Rédiger le communiqué')!;
    expect(card.memberIds).toEqual([]);
    expect(card.comments[0]?.authorId).toBe('moi');
    expect(card.comments[0]?.text).toContain('Camille Martin');
    expect(dropped.board.memberIds).toEqual(['moi']);
  });

  it('refuse un fichier qui n’est pas un export', () => {
    expect(() => parseImport('{', { ownerId: 'moi' })).toThrow(ImportError);
    expect(() => parseImport('{"foo":1}', { ownerId: 'moi' })).toThrow(ImportError);
  });

  it('réimporte un export Flowboard avec de nouveaux ids', () => {
    const again = parseImport(serializeBundle(bundle), { ownerId: 'autre' });
    expect(again.board.id).not.toBe(bundle.board.id);
    expect(again.board.title).toBe(bundle.board.title);
    expect(again.cards).toHaveLength(bundle.cards.length);
    expect(again.board.roles).toEqual({ autre: 'admin' });
  });
});

describe('import Trello : cartes liées (Master / Micro)', () => {
  const EXPORT = {
    name: 'K4L Master',
    lists: [{ id: 'l1', name: 'À faire', pos: 1 }],
    cards: [
      { id: 'm1', idList: 'l1', name: 'Master', pos: 1, shortLink: 'MASTER01', attachments: [
        { id: 'a1', name: 'https://trello.com/c/MICRO001', url: 'https://trello.com/c/MICRO001' },
        { id: 'a2', name: 'Ailleurs', url: 'https://trello.com/c/AUTRE001/3-autre-tableau' },
      ] },
      { id: 'u1', idList: 'l1', name: 'Micro front', pos: 2, url: 'https://trello.com/c/MICRO001/2-micro-front' },
    ],
    checklists: [
      { id: 'cl', idCard: 'm1', name: 'Cartes', pos: 1, checkItems: [
        { id: 'i1', name: 'https://trello.com/c/MICRO001', state: 'complete', pos: 1 },
        { id: 'i2', name: 'Lot 2 : https://trello.com/c/MICRO001/2-micro-front', state: 'incomplete', pos: 2 },
        { id: 'i3', name: 'https://trello.com/c/AUTRE001', state: 'incomplete', pos: 3 },
      ] },
    ],
  };

  it('transforme les liens de carte en éléments-cartes, pièces jointes carte et liens bidirectionnels', () => {
    const { cards } = importTrelloBoard(EXPORT, { ownerId: 'moi' });
    const master = cards.find((c) => c.title === 'Master')!;
    const micro = cards.find((c) => c.title === 'Micro front')!;
    const items = master.checklists[0]!.items;
    expect(items[0]).toMatchObject({ text: `#c-${micro.id}`, cardId: micro.id, done: true });
    expect(items[1]).toMatchObject({ text: `Lot 2 : #c-${micro.id}`, cardId: micro.id });
    expect(items[2]).toEqual({ id: items[2]!.id, text: 'https://trello.com/c/AUTRE001', done: false });
    expect(master.attachments[0]).toMatchObject({ kind: 'card', refId: micro.id, name: 'Micro front' });
    expect(master.attachments[0]?.url).toBeUndefined();
    expect(master.attachments[1]).toMatchObject({ kind: 'link', url: 'https://trello.com/c/AUTRE001/3-autre-tableau' });
    expect(master.linkedCardIds).toEqual([micro.id]);
    expect(micro.linkedCardIds).toEqual([master.id]);
  });

  it('résout une carte d’un autre tableau déjà importé', () => {
    const { cards } = importTrelloBoard(EXPORT, { ownerId: 'moi', resolveTrelloCard: (s) => (s === 'AUTRE001' ? { id: 'autreAAAAAAA', title: 'Autre' } : undefined) });
    const master = cards.find((c) => c.title === 'Master')!;
    expect(master.checklists[0]!.items[2]).toMatchObject({ text: '#c-autreAAAAAAA', cardId: 'autreAAAAAAA' });
    expect(master.attachments[1]).toMatchObject({ kind: 'card', refId: 'autreAAAAAAA', name: 'Autre' });
  });
});
