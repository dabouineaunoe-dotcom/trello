import { beforeEach, describe, expect, it } from 'vitest';
import { ANIMATED_FALLBACK_CSS, backgroundCss, backgroundFilter, clampBlur, effectiveBackgroundMotion, isKnownBackground } from './backgrounds';
import { normalizeBoard, normalizePrefs } from './normalize';
import { actions } from '@/store/actions';
import { ME, boardWithLists, resetAs, state } from '@/test/setup';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('fonds animés et photo (v2, SPEC §12)', () => {
  it('accepte un identifiant d’animation bien formé, refuse le reste', () => {
    expect(isKnownBackground({ kind: 'animated', value: 'aurora' })).toBe(true);
    expect(isKnownBackground({ kind: 'animated', value: 'nuit-etoilee-2' })).toBe(true);
    expect(isKnownBackground({ kind: 'animated', value: 'Aurora' })).toBe(false);
    expect(isKnownBackground({ kind: 'animated', value: 'url(x)' })).toBe(false);
    expect(isKnownBackground({ kind: 'animated', value: '' })).toBe(false);
  });

  it('normalise animated et le flou photo sans casser les fonds existants', () => {
    const raw = { id: 'boardAAAAAAA', ownerId: 'alice' };
    expect(normalizeBoard({ ...raw, background: { kind: 'animated', value: 'waves' } })!.background).toEqual({ kind: 'animated', value: 'waves' });
    expect(normalizeBoard({ ...raw, background: { kind: 'image', value: PNG, blur: 12.4 } })!.background).toEqual({ kind: 'image', value: PNG, blur: 12 });
    expect(normalizeBoard({ ...raw, background: { kind: 'image', value: PNG, blur: 'x' } })!.background).toEqual({ kind: 'image', value: PNG });
    expect(normalizeBoard({ ...raw, background: { kind: 'gradient', value: 'ember', blur: 5 } })!.background).toEqual({ kind: 'gradient', value: 'ember' });
    expect(normalizeBoard({ ...raw, background: { kind: 'animated', value: '<script>' } })!.background).toEqual({ kind: 'gradient', value: 'aurora' });
  });

  it('CSS de repli et filtre de flou', () => {
    expect(backgroundCss({ kind: 'animated', value: 'bokeh' })).toBe(ANIMATED_FALLBACK_CSS);
    expect(backgroundFilter({ kind: 'image', value: PNG, blur: 8 })).toBe('blur(8px)');
    expect(backgroundFilter({ kind: 'image', value: PNG })).toBeUndefined();
    expect(backgroundFilter({ kind: 'gradient', value: 'aurora' })).toBeUndefined();
    expect(clampBlur(99)).toBe(40);
    expect(clampBlur(-3)).toBe(0);
  });

  it('prefers-reduced-motion l’emporte sur la préférence', () => {
    expect(effectiveBackgroundMotion('on', false)).toBe('on');
    expect(effectiveBackgroundMotion('reduced', false)).toBe('reduced');
    expect(effectiveBackgroundMotion('on', true)).toBe('off');
  });
});

describe('préférence backgroundMotion', () => {
  beforeEach(() => resetAs(ME));

  it('vaut « on » par défaut, y compris pour des préférences anciennes', () => {
    expect(normalizePrefs({ theme: 'dark' }).backgroundMotion).toBe('on');
    expect(normalizePrefs({ backgroundMotion: 'reduced' }).backgroundMotion).toBe('reduced');
    expect(normalizePrefs({ backgroundMotion: 'turbo' }).backgroundMotion).toBe('on');
  });

  it('setBackgroundMotion modifie la préférence', () => {
    actions.setBackgroundMotion('off');
    expect(state().prefs.backgroundMotion).toBe('off');
    actions.setBackgroundMotion('bogus' as never);
    expect(state().prefs.backgroundMotion).toBe('off');
  });

  it('updateBoard accepte un fond animé et refuse un fond invalide', () => {
    const { boardId } = boardWithLists();
    actions.updateBoard(boardId, { background: { kind: 'animated', value: 'constellation' } });
    expect(state().boards[boardId]!.background).toEqual({ kind: 'animated', value: 'constellation' });
    actions.updateBoard(boardId, { background: { kind: 'animated', value: 'javascript:alert(1)' } });
    expect(state().boards[boardId]!.background.value).toBe('constellation');
    actions.updateBoard(boardId, { background: { kind: 'image', value: PNG, blur: 6 } });
    expect(state().boards[boardId]!.background).toEqual({ kind: 'image', value: PNG, blur: 6 });
  });
});
