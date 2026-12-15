import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateBoardDialog } from '../CreateBoardDialog';
import { HomePage } from '../HomePage';
import { importFileError } from '../useImportBoard';
import { byText, render, typeInto, update } from '@/features/board/__tests__/render';
import { setPlatformForTests } from '@/platform';
import { createTestPlatform } from '@/platform/testing';
import { actions, useStore } from '@/store';
import { ME, resetAs } from '@/test/setup';

beforeEach(() => {
  resetAs(ME);
  setPlatformForTests(createTestPlatform());
  window.location.hash = '#home';
});

afterEach(() => {
  setPlatformForTests(null);
  document.body.innerHTML = '';
});

describe('HomePage', () => {
  it('base vide : état vide avec créer, exemple et import', async () => {
    const view = await render(<HomePage />);
    expect(view.container.textContent).toContain('Votre premier tableau commence ici');
    for (const label of ['Créer un tableau', 'Charger un exemple', 'Importer un export JSON']) {
      expect(byText(view.container, 'button', label)).toBeDefined();
    }
    await update(() => byText(view.container, 'button', 'Charger un exemple')?.click());
    expect(Object.keys(useStore.getState().boards)).toHaveLength(1);
    expect(window.location.hash).toMatch(/^#b-/);
    view.unmount();
  });

  it('sections favoris, récents, tous et fermés', async () => {
    const a = actions.createBoard({ title: 'Alpha' })!;
    const b = actions.createBoard({ title: 'Bêta' })!;
    const c = actions.createBoard({ title: 'Gamma' })!;
    actions.toggleStar(b);
    actions.closeBoard(c);
    const view = await render(<HomePage />);
    const titles = (id: string) => Array.from(view.container.querySelectorAll(`section[aria-labelledby="${id}"] li a`)).map((el) => el.textContent);
    expect(titles('home-starred').join()).toContain('Bêta');
    expect(titles('home-all').map((t) => t?.replace(/(Privé|Espace de travail|Public)$/, ''))).toEqual(['Alpha', 'Bêta']);
    expect(titles('home-recent').length).toBeGreaterThan(0);
    const closed = byText(view.container, 'button', /Tableaux fermés/);
    await update(() => closed?.click());
    expect(view.container.textContent).toContain('Gamma');
    await update(() => byText(view.container, 'button', 'Rouvrir')?.click());
    expect(useStore.getState().boards[c]?.closed).toBe(false);
    expect(a).toBeTruthy();
    view.unmount();
  });

  it('l’étoile d’une tuile bascule le favori', async () => {
    const id = actions.createBoard({ title: 'Alpha' })!;
    const view = await render(<HomePage />);
    await update(() => view.container.querySelector<HTMLButtonElement>('button[aria-label="Ajouter « Alpha » aux favoris"]')?.click());
    expect(useStore.getState().prefs.starredBoardIds).toContain(id);
    view.unmount();
  });
});

describe('CreateBoardDialog', () => {
  it('exige un titre puis crée le tableau à partir du modèle choisi', async () => {
    const errors = vi.spyOn(console, 'error');
    const onClose = vi.fn();
    const view = await render(<CreateBoardDialog open onClose={onClose} />);
    const form = document.getElementById('create-board-form') as HTMLFormElement;
    await update(() => form.requestSubmit());
    expect(document.body.textContent).toContain('Donnez un titre à votre tableau.');
    await update(() => typeInto(document.querySelector<HTMLInputElement>('input[required]')!, 'Sprint 12'));
    const kanban = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="board-template"]'))[1];
    await update(() => kanban?.click());
    await update(() => form.requestSubmit());
    const board = Object.values(useStore.getState().boards)[0];
    expect(board?.title).toBe('Sprint 12');
    expect(Object.values(useStore.getState().lists).filter((l) => l.boardId === board?.id).length).toBeGreaterThan(2);
    expect(onClose).toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    view.unmount();
  });
});

describe('import', () => {
  it('refuse les fichiers non JSON, vides ou trop gros', () => {
    expect(importFileError({ name: 'a.txt', type: 'text/plain', size: 10 })).toMatch(/\.json/);
    expect(importFileError({ name: 'a.json', type: '', size: 0 })).toMatch(/vide/);
    expect(importFileError({ name: 'a.json', type: 'application/json', size: 30 * 1024 * 1024 })).toMatch(/volumineux/);
    expect(importFileError({ name: 'export.json', type: 'application/json', size: 1200 })).toBeNull();
  });
});
