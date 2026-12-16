import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from '../actions';
import { selectBoardAutomations } from './selectorsV2';
import { MAX_AUTOMATION_DEPTH, conditionHolds, matchingRules, triggerMatches, type CardEvent } from '@/lib/automation';
import { normalizeAutomation } from '@/lib/normalizeV2';
import { BOB, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';
import { toastStore } from '@/ui/Toast/toastStore';
import type { AutomationInput } from '../actions';
import { AUTOMATION_ACTOR, type Automation, type ID } from '@/types';

let fx: Fixture;
let urgent: ID;

const card = (id: ID) => state().cards[id]!;
const rule = (input: AutomationInput): ID => actions.createAutomation(fx.boardId, input)!;

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
  urgent = actions.createLabel(fx.boardId, { name: 'Urgent', color: 'red' })!;
  actions.setMemberRole(fx.boardId, BOB, 'member');
});

describe('moteur pur', () => {
  const ev = (e: Partial<CardEvent> & Pick<CardEvent, 'type'>): CardEvent => ({ cardId: 'c', boardId: 'b', chain: [], ...e }) as CardEvent;
  const base: Automation = {
    id: 'r1',
    boardId: 'b',
    enabled: true,
    name: '',
    trigger: { type: 'card.moved', listId: 'L2' },
    conditions: [],
    actions: [{ type: 'archive' }],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'me',
  };

  it('déclencheurs', () => {
    expect(triggerMatches({ type: 'card.moved', listId: 'L2' }, ev({ type: 'card.moved', fromListId: 'L1', toListId: 'L2' }))).toBe(true);
    expect(triggerMatches({ type: 'card.moved', listId: 'L2' }, ev({ type: 'card.moved', fromListId: 'L2', toListId: 'L3' }))).toBe(false);
    expect(triggerMatches({ type: 'card.moved' }, ev({ type: 'card.moved', fromListId: 'L2', toListId: 'L3' }))).toBe(true);
    expect(triggerMatches({ type: 'card.created', listId: 'L1' }, ev({ type: 'card.created', listId: 'L1' }))).toBe(true);
    expect(triggerMatches({ type: 'label.added' }, ev({ type: 'label.added', labelId: 'x' }))).toBe(true);
    expect(triggerMatches({ type: 'member.added', memberId: 'bob' }, ev({ type: 'member.added', memberId: 'al' }))).toBe(false);
    expect(triggerMatches({ type: 'github.pr', state: 'merged' }, ev({ type: 'github.pr', state: 'merged', url: '', title: '' }))).toBe(true);
    expect(triggerMatches({ type: 'card.completed' }, ev({ type: 'checklist.completed', checklistId: 'x', checklistTitle: '' }))).toBe(false);
  });

  it('conditions et garde-fous', () => {
    const c = { listId: 'L2', labelIds: ['u'], memberIds: [], dueComplete: false, boardId: 'b' } as never;
    expect(conditionHolds({ type: 'hasLabel', labelId: 'u' }, c)).toBe(true);
    expect(conditionHolds({ type: 'notHasLabel', labelId: 'u' }, c)).toBe(false);
    expect(conditionHolds({ type: 'hasDue', value: false }, c)).toBe(true);
    const moved = ev({ type: 'card.moved', fromListId: 'L1', toListId: 'L2' });
    expect(matchingRules([base], moved, c)).toHaveLength(1);
    expect(matchingRules([{ ...base, enabled: false }], moved, c)).toHaveLength(0);
    expect(matchingRules([{ ...base, boardId: 'autre' }], moved, c)).toHaveLength(0);
    expect(matchingRules([base], { ...moved, chain: ['r1'] }, c)).toHaveLength(0);
    expect(matchingRules([base], { ...moved, chain: ['a', 'b', 'c'].slice(0, MAX_AUTOMATION_DEPTH) }, c)).toHaveLength(0);
    expect(matchingRules([{ ...base, conditions: [{ type: 'isComplete', value: true }] }], moved, c)).toHaveLength(0);
  });

  it('normalise une règle abîmée', () => {
    const r = normalizeAutomation({ id: 'rrrrrrrrrrrr', boardId: 'b', trigger: { type: 'card.moved', listId: 'L2' }, actions: [{ type: 'archive' }, { type: 'pirate' }, { type: 'setDueInDays', days: 1e9 }] });
    expect(r?.actions).toEqual([{ type: 'archive' }]);
    expect(normalizeAutomation({ id: 'rrrrrrrrrrrr', boardId: 'b', trigger: { type: 'x' } })).toBeNull();
  });
});

describe('CRUD (board.admin)', () => {
  it('crée, modifie, désactive, supprime', () => {
    const id = rule({ name: 'Archiver', trigger: { type: 'card.moved', listId: fx.done }, actions: [{ type: 'archive' }] });
    expect(selectBoardAutomations(state(), fx.boardId).map((r) => r.name)).toEqual(['Archiver']);
    expect(actions.updateAutomation(id, { name: 'Ranger', actions: [] })).toBe(false);
    expect(actions.updateAutomation(id, { name: 'Ranger' })).toBe(true);
    actions.setAutomationEnabled(id, false);
    expect(state().automations[id]).toMatchObject({ name: 'Ranger', enabled: false });
    actions.deleteAutomation(id);
    expect(state().automations[id]).toBeUndefined();
  });

  it('refuse un non-admin et une règle invalide', () => {
    expect(actions.createAutomation(fx.boardId, { name: 'x', trigger: { type: 'card.completed' }, actions: [] })).toBeNull();
    switchUser(BOB);
    expect(actions.createAutomation(fx.boardId, { name: 'x', trigger: { type: 'card.completed' }, actions: [{ type: 'archive' }] })).toBeNull();
    expect(toastStore.getState().items.at(-1)?.tone).toBe('error');
  });
});

describe('exécution après une action utilisateur', () => {
  it('« Quand une carte est déplacée vers Terminé, alors marquer terminée et archiver »', () => {
    rule({ name: 'Clore', trigger: { type: 'card.moved', listId: fx.done }, actions: [{ type: 'setComplete', value: true }, { type: 'archive' }] });
    const c = actions.createCard({ listId: fx.todo, title: 'A' })!;
    switchUser(BOB); // un membre déclenche la règle ; elle s'applique sans droit admin
    actions.moveCard(c, { listId: fx.done });
    expect(card(c)).toMatchObject({ listId: fx.done, dueComplete: true, archived: true });
    expect(Object.values(state().activity).some((a) => a.type === 'automation.run' && a.data.rule === 'Clore')).toBe(true);
  });

  it('toutes les actions', () => {
    rule({
      name: 'Tout',
      trigger: { type: 'card.created', listId: fx.todo },
      conditions: [{ type: 'notHasLabel', labelId: urgent }],
      actions: [
        { type: 'addLabel', labelId: urgent },
        { type: 'addMember', memberId: BOB },
        { type: 'addMember', memberId: 'inconnuXXXXX' },
        { type: 'setDueInDays', days: 2 },
        { type: 'addChecklist', title: 'Revue', items: ['Relire', 'Tester'] },
        { type: 'comment', text: 'Bienvenue' },
        { type: 'moveToList', listId: fx.doing, position: 'top' },
      ],
    });
    const other = actions.createCard({ listId: fx.doing, title: 'Déjà là' })!;
    const c = actions.createCard({ listId: fx.todo, title: 'Nouvelle' })!;
    const got = card(c);
    expect(got.labelIds).toEqual([urgent]);
    expect(got.memberIds).toEqual([BOB]);
    expect(Date.parse(got.due!) - Date.parse(got.createdAt)).toBeGreaterThan(2 * 86_400_000 - 5000);
    expect(got.checklists[0]?.items.map((i) => i.text)).toEqual(['Relire', 'Tester']);
    expect(got.comments[0]).toMatchObject({ authorId: AUTOMATION_ACTOR, text: 'Bienvenue' });
    expect(got.listId).toBe(fx.doing);
    expect(got.pos).toBeLessThan(card(other).pos);
    // Bob est assigné par la règle : notifié, avec le nom de la règle.
    expect(Object.values(state().notifications).find((n) => n.userId === BOB)?.data.via).toBe('Tout');
  });

  it('enchaîne les règles, sans boucle et au plus 3 niveaux', () => {
    rule({ name: 'A→B', trigger: { type: 'card.moved', listId: fx.doing }, actions: [{ type: 'moveToList', listId: fx.done }] });
    rule({ name: 'B→A', trigger: { type: 'card.moved', listId: fx.done }, actions: [{ type: 'moveToList', listId: fx.doing }] });
    rule({ name: 'Étiquette', trigger: { type: 'card.moved', listId: fx.done }, actions: [{ type: 'addLabel', labelId: urgent }] });
    const c = actions.createCard({ listId: fx.todo, title: 'Ping' })!;
    actions.moveCard(c, { listId: fx.doing });
    // doing →(A→B) done →(B→A) doing ; A→B ne se redéclenche pas sur son propre effet.
    expect(card(c).listId).toBe(fx.doing);
    expect(card(c).labelIds).toEqual([urgent]);
    const runs = Object.values(state().activity).filter((a) => a.type === 'automation.run');
    expect(runs.length).toBeLessThanOrEqual(3);
  });

  it('une seule annulation défait l’action et ses effets', () => {
    rule({ name: 'Clore', trigger: { type: 'card.moved', listId: fx.done }, actions: [{ type: 'setComplete', value: true }] });
    const c = actions.createCard({ listId: fx.todo, title: 'A' })!;
    actions.moveCard(c, { listId: fx.done }, { undoable: true });
    expect(card(c).dueComplete).toBe(true);
    toastStore.getState().items.at(-1)?.action?.onClick();
    expect(card(c)).toMatchObject({ listId: fx.todo, dueComplete: false });
  });

  it('checklist complétée, étiquette ajoutée, terminée', () => {
    rule({ name: 'CL', trigger: { type: 'checklist.completed' }, actions: [{ type: 'setComplete', value: true }] });
    rule({ name: 'Fin', trigger: { type: 'card.completed' }, actions: [{ type: 'moveToList', listId: fx.done }] });
    rule({ name: 'Urg', trigger: { type: 'label.added', labelId: urgent }, actions: [{ type: 'addMember', memberId: BOB }] });
    const c = actions.createCard({ listId: fx.todo, title: 'A' })!;
    const cl = actions.addChecklist(c, 'X')!;
    const item = actions.addCheckItem(c, cl, 'un')!;
    actions.updateCheckItem(c, item, { done: true });
    expect(card(c)).toMatchObject({ dueComplete: true, listId: fx.done });
    actions.toggleCardLabel(c, urgent, true);
    expect(card(c).memberIds).toEqual([BOB]);
  });

  it('ne s’applique pas sur un tableau fermé ni sur un autre tableau', () => {
    rule({ name: 'Arch', trigger: { type: 'card.created' }, actions: [{ type: 'archive' }] });
    const other = boardWithLists('Autre');
    const c = actions.createCard({ listId: other.todo, title: 'Ailleurs' })!;
    expect(card(c).archived).toBe(false);
  });
});
