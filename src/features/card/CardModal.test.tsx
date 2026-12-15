import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CardModal } from './CardModal';
import { Markdown } from './Markdown';
import { registerPlanInCalendar, getPlanInCalendar } from './planHook';
import { setPlatformForTests } from '@/platform';
import { createTestPlatform } from '@/platform/testing';
import { actions } from '@/store';
import { BOB, ME, boardWithLists, resetAs, switchUser, type Fixture } from '@/test/setup';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let fx: Fixture;
let cardId: string;
let root: Root;
let container: HTMLDivElement;

async function render(element: Parameters<Root['render']>[0]): Promise<void> {
  await act(async () => {
    root.render(element);
    await Promise.resolve();
  });
}

const buttons = (): string[] => Array.from(document.body.querySelectorAll('button')).map((b) => (b.textContent ?? '').trim());

beforeEach(() => {
  resetAs(ME);
  setPlatformForTests(createTestPlatform());
  fx = boardWithLists();
  cardId = actions.createCard({ listId: fx.todo, title: 'Rédiger le plan' }) as string;
  actions.updateCard(cardId, { description: 'Un **texte** riche' });
  actions.addComment(cardId, 'Premier commentaire');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
  setPlatformForTests(null);
});

describe('CardModal', () => {
  it('affiche la carte et toutes ses actions pour un membre', async () => {
    await render(createElement(CardModal, { cardId, onClose: () => undefined }));
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-label')).toBe('Carte : Rédiger le plan');
    expect(document.body.textContent).toContain('dans la liste');
    expect(document.body.querySelector('strong')?.textContent).toBe('texte');
    const labels = buttons();
    for (const label of ['Membres', 'Étiquettes', 'Checklist', 'Dates', 'Pièce jointe', 'Déplacer', 'Copier', 'Créer un modèle', 'Archiver', 'Partager', 'Suivre']) {
      expect(labels).toContain(label);
    }
    expect(labels).toContain('Modifier');
  });

  it('observateur : lecture seule, mais commentaires et suivi', async () => {
    actions.setMemberRole(fx.boardId, BOB, 'observer');
    switchUser(BOB);
    await render(createElement(CardModal, { cardId, onClose: () => undefined }));
    const labels = buttons();
    expect(labels).not.toContain('Archiver');
    expect(labels).not.toContain('Déplacer');
    expect(labels).not.toContain('Membres');
    expect(labels).toContain('Suivre');
    expect(labels).toContain('Partager');
    expect(labels).toContain('Écrire un commentaire…');
    // Le commentaire d'un autre n'est pas modifiable.
    expect(labels).not.toContain('Supprimer');
  });

  it('montre « Planifier dans l’agenda » seulement si une fonction est enregistrée', async () => {
    await render(createElement(CardModal, { cardId, onClose: () => undefined }));
    const planButton = () => document.body.querySelector<HTMLButtonElement>('button[aria-label="Planifier dans l’agenda"]');
    expect(planButton()).toBeNull();
    const calls: string[] = [];
    let unregister = () => undefined as void;
    await act(async () => {
      unregister = registerPlanInCalendar(({ cardId: id }) => calls.push(id));
      await Promise.resolve();
    });
    const plan = planButton();
    expect(plan).not.toBeNull();
    // Libellé visible court, libellé complet en nom accessible et en infobulle.
    expect(plan?.textContent).toBe('Planifier');
    expect(plan?.title).toBe('Planifier dans l’agenda');
    act(() => plan?.click());
    expect(calls).toEqual([cardId]);
    act(() => unregister());
    expect(getPlanInCalendar()).toBeNull();
  });

  it('« Ajouter la checklist » ouvre le champ du premier élément avec le focus', async () => {
    const g = globalThis as { ResizeObserver?: unknown };
    const saved = g.ResizeObserver;
    g.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    try {
      await render(createElement(CardModal, { cardId, onClose: () => undefined }));
      const byText = (text: string) => Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);
      await act(async () => {
        byText('Checklist')?.click();
        await Promise.resolve();
      });
      await act(async () => {
        byText('Ajouter la checklist')?.click();
        await Promise.resolve();
      });
      const field = document.body.querySelector('textarea[aria-label="Nouvel élément"]');
      expect(field).not.toBeNull();
      expect(document.activeElement).toBe(field);
    } finally {
      g.ResizeObserver = saved;
    }
  });

  it('carte archivée : bandeau avec Restaurer', async () => {
    actions.archiveCard(cardId);
    await render(createElement(CardModal, { cardId, onClose: () => undefined }));
    expect(document.body.textContent).toContain('Cette carte est archivée.');
    const restore = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'Restaurer');
    act(() => restore?.click());
    expect(document.body.textContent).not.toContain('Cette carte est archivée.');
  });
});

describe('Markdown', () => {
  it('assainit le HTML et ne garde que les liens https', async () => {
    await render(
      createElement(Markdown, { source: '<script>alert(1)</script>\n\n[a](javascript:alert(1)) [b](https://ex.fr) <img src="https://x/y.png">' }),
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    const links = Array.from(container.querySelectorAll('a'));
    expect(links.map((l) => l.getAttribute('href'))).toEqual([null, 'https://ex.fr']);
  });
});
