import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byText, render, settle, typeInto, update } from './render';
import { BoardPage } from '../BoardPage';
import { boardUi, useBoardUi } from '../boardUi';
import { setPlatformForTests } from '@/platform';
import { createTestPlatform } from '@/platform/testing';
import { actions, useStore } from '@/store';
import { BOB, ME, boardWithLists, resetAs, switchUser, type Fixture } from '@/test/setup';

let fx: Fixture;

beforeEach(() => {
  resetAs(ME);
  setPlatformForTests(createTestPlatform());
  fx = boardWithLists();
  actions.createCard({ listId: fx.todo, title: 'Écrire le brief', due: '2020-01-01T09:00:00.000Z' });
  actions.createCard({ listId: fx.todo, title: 'Relire' });
  boardUi.reset();
});

afterEach(() => {
  setPlatformForTests(null);
  document.body.innerHTML = '';
});

describe('BoardPage', () => {
  it('affiche les listes, les cartes et l’échéance en retard', async () => {
    const errors = vi.spyOn(console, 'error');
    const view = await render(<BoardPage boardId={fx.boardId} />);
    const lists = view.container.querySelectorAll('section[data-list-id]');
    expect(lists).toHaveLength(3);
    expect(byText(view.container, 'h1 button', /Projet/)).toBeDefined();
    expect(byText(view.container, '[data-card-id] a', 'Écrire le brief')).toBeDefined();
    expect(view.container.textContent).toContain('en retard');
    expect(byText(view.container, 'button', 'Ajouter une liste')).toBeDefined();
    expect(errors).not.toHaveBeenCalled();
    view.unmount();
  });

  it('crée des cartes au clavier depuis le formulaire rapide', async () => {
    const view = await render(<BoardPage boardId={fx.boardId} />);
    const add = view.container.querySelectorAll<HTMLButtonElement>('section[data-list-id] footer button')[1];
    await update(() => add?.click());
    const field = view.container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Titre de la nouvelle carte"]');
    expect(field).not.toBeNull();
    await update(() => typeInto(field!, 'Nouvelle tâche'));
    await update(() => field!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    const cards = Object.values(useStore.getState().cards).filter((c) => c.listId === fx.doing);
    expect(cards.map((c) => c.title)).toEqual(['Nouvelle tâche']);
    expect(useBoardUi.getState().composer).toEqual({ listId: fx.doing, position: 'bottom' });
    view.unmount();
  });

  it('applique le filtre et affiche le compteur', async () => {
    const view = await render(<BoardPage boardId={fx.boardId} />);
    await update(() => actions.setFilter(fx.boardId, { keyword: 'brief' }));
    expect(view.container.querySelectorAll('[data-card-id]')).toHaveLength(1);
    expect(view.container.querySelector('button[aria-label^="Filtrer :"]')?.getAttribute('aria-label')).toBe('Filtrer : 1 carte sur 2');
    view.unmount();
  });

  it('bascule les étiquettes entre pastilles et libellés (préférence mémorisée)', async () => {
    const labelId = useStore.getState().boards[fx.boardId]!.labels[0]!.id;
    const cardId = Object.values(useStore.getState().cards)[0]!.id;
    actions.toggleCardLabel(cardId, labelId, true);
    const view = await render(<BoardPage boardId={fx.boardId} />);
    const before = useStore.getState().prefs.labelsExpanded;
    await update(() => view.container.querySelector<HTMLButtonElement>('button[aria-label^="Étiquettes :"]')?.click());
    expect(useStore.getState().prefs.labelsExpanded).toBe(!before);
    view.unmount();
  });

  it('raccourci « c » : archive la carte survolée', async () => {
    const view = await render(<BoardPage boardId={fx.boardId} />);
    const card = Object.values(useStore.getState().cards).find((c) => c.title === 'Relire')!;
    await update(() => boardUi.hover(card.id));
    await update(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true })));
    expect(useStore.getState().cards[card.id]?.archived).toBe(true);
    view.unmount();
  });

  it('observateur : lecture seule, aucun contrôle d’édition', async () => {
    actions.setMemberRole(fx.boardId, BOB, 'observer');
    switchUser(BOB);
    const view = await render(<BoardPage boardId={fx.boardId} />);
    expect(view.container.querySelectorAll('[data-card-id]')).toHaveLength(2);
    expect(byText(view.container, 'button', 'Ajouter une carte')).toBeUndefined();
    expect(byText(view.container, 'button', 'Ajouter une liste')).toBeUndefined();
    expect(view.container.querySelector('button[aria-label="Édition rapide"]')).toBeNull();
    expect(view.container.textContent).toContain('Vous observez ce tableau');
    await update(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true })));
    expect(useBoardUi.getState().composer).toBeNull();
    view.unmount();
  });

  it('observateur : replie et déplie une liste (préférence privée, tableau intact)', async () => {
    actions.setMemberRole(fx.boardId, BOB, 'observer');
    switchUser(BOB);
    const listBefore = useStore.getState().lists[fx.todo];
    const view = await render(<BoardPage boardId={fx.boardId} />);
    await update(() => actions.setListCollapsed(fx.todo, true));
    expect(useStore.getState().prefs.collapsedListIds).toEqual([fx.todo]);
    const expand = view.container.querySelector<HTMLButtonElement>('button[aria-label^="Déplier la liste"]');
    expect(expand).not.toBeNull();
    expect(expand!.disabled).toBe(false);
    await update(() => expand!.click());
    expect(useStore.getState().prefs.collapsedListIds).toEqual([]);
    expect(useStore.getState().lists[fx.todo]).toBe(listBefore);
    expect(view.container.querySelectorAll('section[data-list-id]')).toHaveLength(3);
    view.unmount();
  });

  it('raccourci « n » : ouvre l’ajout juste sous la carte survolée et y insère', async () => {
    const view = await render(<BoardPage boardId={fx.boardId} />);
    const first = Object.values(useStore.getState().cards).find((c) => c.title === 'Écrire le brief')!;
    await update(() => boardUi.hover(first.id));
    await update(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true })));
    expect(useBoardUi.getState().composer).toEqual({ listId: fx.todo, position: 'bottom', afterCardId: first.id });
    const tile = view.container.querySelector(`[data-card-id="${first.id}"]`);
    const field = view.container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Titre de la nouvelle carte"]');
    expect(field).not.toBeNull();
    // Le formulaire suit immédiatement la carte survolée dans le DOM.
    expect(tile!.compareDocumentPosition(field!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await update(() => typeInto(field!, 'Intercalée'));
    await update(() => field!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    await update(() => typeInto(field!, 'Ensuite'));
    await update(() => field!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    const order = Object.values(useStore.getState().cards)
      .filter((c) => c.listId === fx.todo)
      .sort((a, b) => a.pos - b.pos)
      .map((c) => c.title);
    expect(order).toEqual(['Écrire le brief', 'Intercalée', 'Ensuite', 'Relire']);
    view.unmount();
  });

  it('menu du tableau : se ferme au clic extérieur et au changement de vue', async () => {
    const view = await render(<BoardPage boardId={fx.boardId} />);
    await update(() => boardUi.openMenu());
    await settle(() => document.querySelector('#board-menu-title') !== null);
    expect(document.querySelector('#board-menu-title')).not.toBeNull();
    await update(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    expect(useBoardUi.getState().menuOpen).toBe(false);
    await update(() => boardUi.openMenu());
    await settle(() => document.querySelector('#board-menu-title') !== null);
    expect(document.querySelector('#board-menu-title')).not.toBeNull();
    await update(() => actions.setBoardView(fx.boardId, 'table'));
    await settle(() => document.querySelector('[role="tabpanel"] table, [role="tabpanel"] [role="grid"]') !== null, 1500);
    expect(useBoardUi.getState().menuOpen).toBe(false);
    view.unmount();
  });
});
