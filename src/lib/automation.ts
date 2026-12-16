/**
 * Moteur d'automatisations (SPEC §10), partie pure : événements de carte, correspondance
 * déclencheur / conditions, garde-fous. L'application des actions sur les données est dans
 * `store/logic/automationRun.ts`.
 *
 * Garde-fous : une règle ne se déclenche jamais sur un événement que sa propre chaîne a produit
 * (`chain`), et la chaîne s'arrête à `MAX_AUTOMATION_DEPTH` règles enchaînées.
 */
import type { Automation, AutomationAction, AutomationCondition, AutomationTrigger, Card, ID, MemberId, PrState } from '@/types';

export const MAX_AUTOMATION_DEPTH = 3;
/** Plafond d'actions appliquées par modification (sécurité supplémentaire). */
export const MAX_AUTOMATION_STEPS = 100;

interface EventBase {
  cardId: ID;
  boardId: ID;
  /** Règles (ids) dont les actions ont produit cet événement, de la première à la dernière. */
  chain: ID[];
}

/** Ce qui est arrivé à une carte pendant une modification (diff avant/après, ou action de règle). */
export type CardEvent = EventBase &
  (
    | { type: 'card.created'; listId: ID }
    | { type: 'card.moved'; fromListId: ID; toListId: ID }
    | { type: 'card.completed' }
    | { type: 'checklist.completed'; checklistId: ID; checklistTitle: string }
    | { type: 'label.added'; labelId: ID }
    | { type: 'member.added'; memberId: MemberId }
    | { type: 'comment.added'; commentId: ID; text: string; mentions: MemberId[] }
    | { type: 'description.changed'; before: string; after: string }
    | { type: 'github.pr'; state: PrState; url: string; title: string }
  );
export type CardEventType = CardEvent['type'];

export function triggerMatches(trigger: AutomationTrigger, event: CardEvent): boolean {
  switch (trigger.type) {
    case 'card.created':
      return event.type === 'card.created' && (!trigger.listId || trigger.listId === event.listId);
    case 'card.moved':
      return event.type === 'card.moved' && (!trigger.listId || trigger.listId === event.toListId);
    case 'card.completed':
      return event.type === 'card.completed';
    case 'checklist.completed':
      return event.type === 'checklist.completed';
    case 'label.added':
      return event.type === 'label.added' && (!trigger.labelId || trigger.labelId === event.labelId);
    case 'member.added':
      return event.type === 'member.added' && (!trigger.memberId || trigger.memberId === event.memberId);
    case 'github.pr':
      return event.type === 'github.pr' && trigger.state === event.state;
  }
}

export function conditionHolds(condition: AutomationCondition, card: Card): boolean {
  switch (condition.type) {
    case 'inList':
      return card.listId === condition.listId;
    case 'hasLabel':
      return card.labelIds.includes(condition.labelId);
    case 'notHasLabel':
      return !card.labelIds.includes(condition.labelId);
    case 'hasMember':
      return card.memberIds.includes(condition.memberId);
    case 'isComplete':
      return card.dueComplete === condition.value;
    case 'hasDue':
      return (card.due !== undefined) === condition.value;
  }
}

/** Règles du tableau de la carte à appliquer pour cet événement (ordre de création). */
export function matchingRules(rules: Iterable<Automation>, event: CardEvent, card: Card): Automation[] {
  if (event.chain.length >= MAX_AUTOMATION_DEPTH) return [];
  const out: Automation[] = [];
  for (const rule of rules) {
    if (!rule.enabled || rule.boardId !== card.boardId || rule.actions.length === 0) continue;
    if (event.chain.includes(rule.id)) continue;
    if (!triggerMatches(rule.trigger, event)) continue;
    if (!rule.conditions.every((c) => conditionHolds(c, card))) continue;
    out.push(rule);
  }
  return out.sort((a, b) => (a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1));
}

/** Ids de listes, étiquettes et personnes qu'une règle référence (pour signaler une règle cassée). */
export function ruleReferences(rule: Pick<Automation, 'trigger' | 'conditions' | 'actions'>): { listIds: ID[]; labelIds: ID[] } {
  const listIds = new Set<ID>();
  const labelIds = new Set<ID>();
  const t = rule.trigger;
  if ((t.type === 'card.created' || t.type === 'card.moved') && t.listId) listIds.add(t.listId);
  if (t.type === 'label.added' && t.labelId) labelIds.add(t.labelId);
  for (const c of rule.conditions) {
    if (c.type === 'inList') listIds.add(c.listId);
    if (c.type === 'hasLabel' || c.type === 'notHasLabel') labelIds.add(c.labelId);
  }
  for (const a of rule.actions as AutomationAction[]) {
    if (a.type === 'moveToList') listIds.add(a.listId);
    if (a.type === 'addLabel' || a.type === 'removeLabel') labelIds.add(a.labelId);
  }
  return { listIds: [...listIds], labelIds: [...labelIds] };
}
