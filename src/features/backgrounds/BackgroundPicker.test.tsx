import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackgroundMotionSetting } from './BackgroundMotionSetting';
import { BackgroundPicker } from './BackgroundPicker';
import { ANIMATED_BACKGROUNDS } from './registry';
import { byText, render, update } from '@/features/board/__tests__/render';
import { actions, useStore } from '@/store';
import { ME, resetAs } from '@/test/setup';
import type { BoardBackground } from '@/types';

beforeEach(() => {
  resetAs(ME);
  // jsdom n'a pas de canevas : les scènes s'en passent (aucun dessin, aucun bruit dans la sortie).
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  document.body.innerHTML = '';
});

const tab = (root: HTMLElement, label: string) => Array.from(root.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((b) => b.textContent === label);

describe('BackgroundPicker', () => {
  it('quatre onglets ; celui du fond courant est ouvert', async () => {
    const view = await render(<BackgroundPicker value={{ kind: 'color', value: 'ocean' }} onChange={() => undefined} />);
    const tabs = Array.from(view.container.querySelectorAll('[role="tab"]'));
    expect(tabs.map((t) => t.textContent)).toEqual(['Dégradés', 'Couleurs', 'Animés', 'Photo']);
    expect(tab(view.container, 'Couleurs')?.getAttribute('aria-selected')).toBe('true');
    expect(view.container.querySelector('[role="tabpanel"] [aria-pressed="true"]')?.getAttribute('aria-label')).toBe('Océan');
    view.unmount();
  });

  it('changer d’onglet ne change pas le fond ; choisir une animation le change', async () => {
    const onChange = vi.fn<(bg: BoardBackground) => void>();
    const view = await render(<BackgroundPicker value={{ kind: 'gradient', value: 'aurora' }} onChange={onChange} />);
    await update(() => tab(view.container, 'Animés')?.click());
    expect(onChange).not.toHaveBeenCalled();
    const thumbs = Array.from(view.container.querySelectorAll<HTMLButtonElement>('[role="tabpanel"] button[aria-pressed]'));
    expect(thumbs).toHaveLength(ANIMATED_BACKGROUNDS.length);
    // au repos, toutes les vignettes sont des images fixes
    expect(view.container.querySelectorAll('[data-scene][data-motion="still"]')).toHaveLength(ANIMATED_BACKGROUNDS.length);
    await update(() => thumbs.find((b) => b.getAttribute('aria-label')?.startsWith('Vagues'))?.click());
    expect(onChange).toHaveBeenCalledWith({ kind: 'animated', value: 'waves' });
    view.unmount();
  });

  it('une vignette ne s’anime qu’au focus ou au survol, une seule à la fois', async () => {
    const view = await render(<BackgroundPicker value={{ kind: 'animated', value: 'mesh' }} onChange={() => undefined} />);
    const thumbs = Array.from(view.container.querySelectorAll<HTMLButtonElement>('[role="tabpanel"] button[aria-pressed]'));
    expect(thumbs.find((b) => b.getAttribute('aria-pressed') === 'true')?.getAttribute('aria-label')).toMatch(/^Maille/);
    await update(() => thumbs[0]?.focus());
    expect(view.container.querySelectorAll('[data-scene][data-motion="full"]')).toHaveLength(1);
    await update(() => thumbs[1]?.focus());
    const moving = view.container.querySelectorAll('[data-scene][data-motion="full"]');
    expect(moving).toHaveLength(1);
    expect(moving[0]?.getAttribute('data-scene')).toBe(ANIMATED_BACKGROUNDS[1]?.id);
    await update(() => thumbs[1]?.blur());
    expect(view.container.querySelectorAll('[data-scene][data-motion="full"]')).toHaveLength(0);
    view.unmount();
  });

  it('animations désactivées : les vignettes restent fixes même au focus', async () => {
    actions.setBackgroundMotion('off');
    const view = await render(<BackgroundPicker value={{ kind: 'animated', value: 'mesh' }} onChange={() => undefined} />);
    await update(() => view.container.querySelector<HTMLButtonElement>('[role="tabpanel"] button[aria-pressed]')?.focus());
    expect(view.container.querySelectorAll('[data-scene][data-motion="full"]')).toHaveLength(0);
    view.unmount();
  });

  it('onglet Photo : import proposé, curseur de flou quand une photo est choisie', async () => {
    const onChange = vi.fn<(bg: BoardBackground) => void>();
    const photo = 'data:image/png;base64,AAAA';
    const view = await render(<BackgroundPicker value={{ kind: 'image', value: photo, blur: 8 }} onChange={onChange} />);
    expect(tab(view.container, 'Photo')?.getAttribute('aria-selected')).toBe('true');
    expect(byText(view.container, 'button', 'Remplacer la photo')).toBeDefined();
    const range = view.container.querySelector<HTMLInputElement>('input[type="range"]');
    expect(range?.value).toBe('8');
    expect(range?.max).toBe('40');
    view.unmount();

    const empty = await render(<BackgroundPicker value={{ kind: 'gradient', value: 'aurora' }} onChange={onChange} />);
    await update(() => tab(empty.container, 'Photo')?.click());
    expect(byText(empty.container, 'button', 'Importer une photo')).toBeDefined();
    expect(empty.container.querySelector('input[type="range"]')).toBeNull();
    expect(empty.container.querySelector('input[type="file"]')?.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
    empty.unmount();
  });
});

describe('BackgroundMotionSetting', () => {
  it('groupe radio relié à la préférence ; flèches pour changer', async () => {
    const view = await render(<BackgroundMotionSetting />);
    const radios = () => Array.from(view.container.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    expect(radios().map((r) => r.textContent)).toEqual(['Activées', 'Réduites', 'Désactivées']);
    expect(radios()[0]?.getAttribute('aria-checked')).toBe('true');
    await update(() => radios()[2]?.click());
    expect(useStore.getState().prefs.backgroundMotion).toBe('off');
    expect(radios()[2]?.getAttribute('aria-checked')).toBe('true');
    await update(() => radios()[2]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(useStore.getState().prefs.backgroundMotion).toBe('on');
    await update(() => radios()[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })));
    expect(useStore.getState().prefs.backgroundMotion).toBe('off');
    view.unmount();
  });
});
