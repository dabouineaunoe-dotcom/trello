import { act, createElement, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { actions } from './actions';
import { useBoardLists, useCan, useFilterCount, useListCards, useMyCards, useSearch } from './hooks';
import { useMembers } from './members';
import { ME, boardWithLists, resetAs, type Fixture } from '@/test/setup';
import { setPlatformForTests } from '@/platform';
import { createTestPlatform } from '@/platform/testing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let fx: Fixture;
let container: HTMLDivElement;
const renders = { count: 0 };

function Probe({ listId, boardId }: { listId: string; boardId: string }): ReactElement {
  renders.count += 1;
  const cards = useListCards(listId);
  const lists = useBoardLists(boardId);
  const count = useFilterCount(boardId);
  const canEdit = useCan(boardId, 'card.edit');
  const mine = useMyCards();
  const search = useSearch('tache');
  const people = useMembers([ME]);
  return createElement(
    'output',
    null,
    `${cards.map((c) => c.title).join(',')}|${lists.length}|${count.matching}/${count.total}|${String(canEdit)}|${mine.length}|${search.cards.length}|${people[ME]?.name ?? '?'}`,
  );
}

beforeEach(() => {
  resetAs(ME);
  setPlatformForTests(createTestPlatform());
  fx = boardWithLists();
  container = document.createElement('div');
  renders.count = 0;
});

afterEach(() => {
  setPlatformForTests(null);
});

describe('hooks React', () => {
  it('rendent des valeurs stables et se mettent à jour sur changement', async () => {
    const errors = vi.spyOn(console, 'error');
    const root = createRoot(container);
    await act(async () => {
      root.render(createElement(Probe, { listId: fx.todo, boardId: fx.boardId }));
      await Promise.resolve();
    });
    expect(container.textContent).toBe('|3|0/0|true|0|0|' + ME);
    const settled = renders.count;
    await act(async () => {
      actions.setTheme('dark'); // ne touche aucune donnée lue par la sonde
      await Promise.resolve();
    });
    expect(renders.count).toBe(settled);
    await act(async () => {
      actions.createCard({ listId: fx.todo, title: 'Tâche', memberIds: [ME] });
      await Promise.resolve();
    });
    expect(container.textContent).toBe('Tâche|3|1/1|true|1|1|' + ME);
    expect(errors).not.toHaveBeenCalled();
    act(() => root.unmount());
  });
});
