import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CardModal } from '../CardModal';
import { setPlatformForTests } from '@/platform';
import { createTestPlatform } from '@/platform/testing';
import { actions } from '@/store';
import { BOB, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let fx: Fixture;
let master: string;
let micro: string;
let checklist: string;
let root: Root;
let container: HTMLDivElement;

async function render(cardId: string): Promise<void> {
  await act(async () => {
    root.render(createElement(CardModal, { cardId, onClose: () => undefined }));
    await Promise.resolve();
  });
}

const body = () => document.body;
// Dans la checklist (la section « Cartes liées » montre aussi la carte, avec le même libellé).
const byLabel = (label: string) => body().querySelector<HTMLElement>(`ul[aria-label="Éléments de Cartes"] [aria-label="${label}"]`);
const buttonTexts = () => Array.from(body().querySelectorAll('button')).map((b) => (b.textContent ?? '').trim());

beforeEach(() => {
  resetAs(ME);
  setPlatformForTests(createTestPlatform());
  fx = boardWithLists();
  master = actions.createCard({ listId: fx.todo, title: 'Master' })!;
  micro = actions.createCard({ listId: fx.doing, title: 'Micro front' })!;
  const urgent = actions.createLabel(fx.boardId, { name: 'Urgent', color: 'red' })!;
  actions.toggleCardLabel(micro, urgent, true);
  actions.setCardDates(micro, { due: '2030-01-15T10:00:00.000Z' });
  checklist = actions.addChecklist(master, 'Cartes')!;
  actions.addCardCheckItem(master, checklist, micro);
  container = document.createElement('div');
  body().appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  body().innerHTML = '';
  setPlatformForTests(null);
});

describe('élément de checklist « carte liée »', () => {
  it('affiche la vignette de la carte (titre, tableau · liste, étiquette, échéance) et l’ouvre au clic', async () => {
    await render(master);
    const link = byLabel('Ouvrir la carte Micro front') as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe(`#c-${micro}`);
    expect(link?.textContent).toContain('Projet · En cours');
    expect(link?.textContent).toContain('Urgent');
    expect(link?.querySelector('[title^="Échéance"]')).not.toBeNull();
    // Pas d'URL brute à l'écran.
    expect(body().textContent).not.toContain(`#c-${micro}`);
    // Cochable indépendamment, nommé par le titre de la carte.
    const box = byLabel('Micro front') as HTMLInputElement | null;
    expect(box?.disabled).toBe(false);
    act(() => {
      box?.click();
    });
    expect(state().cards[master]?.checklists[0]?.items[0]?.done).toBe(true);
    expect(state().cards[micro]?.dueComplete).toBe(false);
    expect(buttonTexts()).toContain('Lier une carte');
  });

  it('indique une carte archivée', async () => {
    actions.archiveCard(micro);
    await render(master);
    expect(byLabel('Ouvrir la carte Micro front')?.textContent).toContain('Archivée');
  });

  it('observateur : voit la vignette mais ne peut rien modifier', async () => {
    actions.setMemberRole(fx.boardId, BOB, 'observer');
    switchUser(BOB);
    await render(master);
    expect(byLabel('Ouvrir la carte Micro front')).not.toBeNull();
    expect((byLabel('Micro front') as HTMLInputElement | null)?.disabled).toBe(true);
    expect(byLabel('Actions de l’élément')).toBeNull();
    expect(buttonTexts()).not.toContain('Lier une carte');
    expect(buttonTexts()).not.toContain('Ajouter un élément');
  });

  it('carte privée invisible : « Carte inaccessible », sans fuite d’information', async () => {
    switchUser(BOB);
    const secretBoard = actions.createBoard({ title: 'Tableau secret', visibility: 'private' })!;
    const secretList = actions.createList(secretBoard, 'Liste cachée')!;
    const secret = actions.createCard({ listId: secretList, title: 'Projet confidentiel' })!;
    switchUser(ME);
    actions.addCheckItem(master, checklist, `#c-${secret}`);
    await render(master);
    expect(body().textContent).toContain('Carte inaccessible');
    expect(body().textContent).not.toContain('Projet confidentiel');
    expect(body().textContent).not.toContain('Tableau secret');
    expect(body().textContent).not.toContain(secret);
    expect(byLabel('Carte inaccessible')).not.toBeNull();
  });
});
