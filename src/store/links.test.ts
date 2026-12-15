import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from './actions';
import { selectLinkedCards } from './selectors';
import { ME, boardWithLists, resetAs, state, titles, type Fixture } from '@/test/setup';
import type { ID } from '@/types';

let fx: Fixture;
let a: ID;
let b: ID;

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
  a = actions.createCard({ listId: fx.todo, title: 'A' })!;
  b = actions.createCard({ listId: fx.doing, title: 'B' })!;
});

describe('liens bidirectionnels entre cartes', () => {
  it('lie dans les deux sens, sans doublon ni auto-lien', () => {
    expect(actions.linkCards(a, b)).toBe(true);
    expect(actions.linkCards(b, a)).toBe(false);
    expect(actions.linkCards(a, a)).toBe(false);
    expect(state().cards[a]?.linkedCardIds).toEqual([b]);
    expect(state().cards[b]?.linkedCardIds).toEqual([a]);
    expect(titles(selectLinkedCards(state(), b))).toEqual(['A']);
  });

  it('délie des deux côtés', () => {
    actions.linkCards(a, b);
    actions.unlinkCards(b, a);
    expect(state().cards[a]?.linkedCardIds).toEqual([]);
    expect(state().cards[b]?.linkedCardIds).toEqual([]);
  });

  it('une pièce jointe « carte » crée le lien ; la retirer le défait', () => {
    const res = actions.addCardAttachment(a, b);
    expect(res).toMatchObject({ ok: true });
    expect(state().cards[b]?.linkedCardIds).toEqual([a]);
    expect(actions.addCardAttachment(a, b)).toEqual({ ok: false, reason: 'duplicate' });
    actions.removeAttachment(a, (res as { id: ID }).id);
    expect(state().cards[a]?.linkedCardIds).toEqual([]);
    expect(state().cards[b]?.linkedCardIds).toEqual([]);
  });

  it('reconnaît un lien Flowboard collé', () => {
    const res = actions.addLinkAttachment(a, { url: `https://exemple.fr/app/#c-${b}` });
    expect(res).toMatchObject({ ok: true });
    expect(state().cards[a]?.attachments[0]).toMatchObject({ kind: 'card', refId: b });
    const board = actions.addLinkAttachment(a, { url: `#b-${fx.boardId}` });
    expect(board).toMatchObject({ ok: true });
    expect(state().cards[a]?.attachments[1]).toMatchObject({ kind: 'board', refId: fx.boardId });
    expect(actions.addLinkAttachment(a, { url: 'javascript:alert(1)' })).toEqual({ ok: false, reason: 'bad_url' });
  });

  it('supprimer une carte nettoie les liens et pièces jointes qui la visent', () => {
    actions.addCardAttachment(a, b);
    actions.deleteCard(b);
    expect(state().cards[a]?.linkedCardIds).toEqual([]);
    expect(state().cards[a]?.attachments).toEqual([]);
  });

  it('la copie d’une carte n’hérite pas des liens', () => {
    actions.linkCards(a, b);
    const copy = actions.copyCard(a, { listId: fx.todo })!;
    expect(state().cards[copy]?.linkedCardIds).toEqual([]);
    expect(state().cards[b]?.linkedCardIds).toEqual([a]);
  });

  it('copier un tableau conserve les liens internes, avec les nouveaux ids', () => {
    actions.linkCards(a, b);
    const copyId = actions.copyBoard(fx.boardId)!;
    const copies = Object.values(state().cards).filter((c) => c.boardId === copyId);
    const ca = copies.find((c) => c.title === 'A')!;
    const cb = copies.find((c) => c.title === 'B')!;
    expect(ca.linkedCardIds).toEqual([cb.id]);
    expect(cb.linkedCardIds).toEqual([ca.id]);
  });

  it('joint un fichier stocké à part et en fait une couverture', () => {
    const res = actions.addFileAttachment(a, { name: 'p.png', mime: 'image/png', bytes: 3, dataUrl: 'data:image/png;base64,AAAA' });
    expect(res).toMatchObject({ ok: true });
    const id = (res as { id: ID }).id;
    expect(state().files[id]?.dataUrl).toBe('data:image/png;base64,AAAA');
    actions.setCardCover(a, { kind: 'image', value: id, size: 'full' });
    expect(state().cards[a]?.cover?.value).toBe(id);
    expect(actions.addFileAttachment(a, { name: 'x.exe', mime: 'application/x-msdownload', bytes: 1, dataUrl: 'data:application/x-msdownload;base64,AA' })).toEqual({
      ok: false,
      reason: 'bad_type',
    });
    expect(actions.addFileAttachment(a, { name: 'big.png', mime: 'image/png', bytes: 10_000_000, dataUrl: 'data:image/png;base64,AA' })).toEqual({
      ok: false,
      reason: 'too_large',
    });
    actions.removeAttachment(a, id);
    expect(state().files[id]).toBeUndefined();
    expect(state().cards[a]?.cover).toBeUndefined();
  });
});
