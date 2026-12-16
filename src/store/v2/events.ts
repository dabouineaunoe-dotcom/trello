/**
 * Événements de carte déduits d'une modification (état avant → après) : base commune des
 * notifications et des automatisations. Couvre toutes les actions, y compris les opérations en
 * lot (déplacer toutes les cartes, convertir un élément de checklist…).
 */
import type { CardEvent } from '@/lib/automation';
import type { Data } from '../state';
import type { Card, ID } from '@/types';

type DataView = Pick<Data, 'cards' | 'boards'>;

function checklistDone(items: readonly { done: boolean }[]): boolean {
  return items.length > 0 && items.every((i) => i.done);
}

function prState(state: string): 'opened' | 'merged' | 'closed' | null {
  if (state === 'open' || state === 'draft') return 'opened';
  if (state === 'merged') return 'merged';
  if (state === 'closed') return 'closed';
  return null;
}

function githubEvents(before: Card | undefined, after: Card, base: { cardId: ID; boardId: ID; chain: ID[] }): CardEvent[] {
  const out: CardEvent[] = [];
  const old = new Map((before?.github?.links ?? []).map((l) => [l.url, l.state]));
  for (const link of after.github?.links ?? []) {
    if (link.kind !== 'pr') continue;
    const now = prState(link.state);
    const was = old.has(link.url) ? prState(old.get(link.url) as string) : null;
    if (now && now !== was) out.push({ ...base, type: 'github.pr', state: now, url: link.url, title: link.title });
  }
  return out;
}

/** Événements d'une carte entre deux versions (`before` absent = carte créée). */
export function diffCard(before: Card | undefined, after: Card): CardEvent[] {
  const base = { cardId: after.id, boardId: after.boardId, chain: [] as ID[] };
  const out: CardEvent[] = [];
  if (after.isTemplate || after.archived) return out;
  if (!before) {
    out.push({ ...base, type: 'card.created', listId: after.listId });
    for (const memberId of after.memberIds) out.push({ ...base, type: 'member.added', memberId });
    for (const labelId of after.labelIds) out.push({ ...base, type: 'label.added', labelId });
    if (after.description.includes('@')) out.push({ ...base, type: 'description.changed', before: '', after: after.description });
    out.push(...githubEvents(undefined, after, base));
    return out;
  }
  if (before.listId !== after.listId) out.push({ ...base, type: 'card.moved', fromListId: before.listId, toListId: after.listId });
  if (!before.dueComplete && after.dueComplete) out.push({ ...base, type: 'card.completed' });
  if (before.checklists !== after.checklists) {
    const old = new Map(before.checklists.map((cl) => [cl.id, cl]));
    for (const cl of after.checklists) {
      const prev = old.get(cl.id);
      if (prev && !checklistDone(prev.items) && checklistDone(cl.items)) {
        out.push({ ...base, type: 'checklist.completed', checklistId: cl.id, checklistTitle: cl.title });
      }
    }
  }
  for (const labelId of after.labelIds) if (!before.labelIds.includes(labelId)) out.push({ ...base, type: 'label.added', labelId });
  for (const memberId of after.memberIds) if (!before.memberIds.includes(memberId)) out.push({ ...base, type: 'member.added', memberId });
  if (before.comments !== after.comments) {
    const known = new Set(before.comments.map((c) => c.id));
    for (const c of after.comments) {
      if (!known.has(c.id)) out.push({ ...base, type: 'comment.added', commentId: c.id, text: c.text, mentions: c.mentions ?? [] });
    }
  }
  if (before.description !== after.description && after.description.includes('@')) {
    out.push({ ...base, type: 'description.changed', before: before.description, after: after.description });
  }
  if (before.github !== after.github) out.push(...githubEvents(before, after, base));
  return out;
}

/**
 * Événements de toutes les cartes `ids` entre `prev` et `next`. Les cartes d'un tableau créé par
 * la même modification (import, copie de tableau, exemple) n'en produisent pas.
 */
export function diffEvents(prev: DataView, next: DataView, ids: Iterable<ID>): CardEvent[] {
  const out: CardEvent[] = [];
  for (const id of ids) {
    const after = next.cards[id];
    if (!after || !prev.boards[after.boardId]) continue;
    out.push(...diffCard(prev.cards[id], after));
  }
  return out;
}
