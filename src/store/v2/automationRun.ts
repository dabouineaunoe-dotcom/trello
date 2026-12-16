/**
 * Application des automatisations (SPEC §10) sur les données, après une action de
 * l'utilisateur, dans la même modification (une seule annulation, une seule écriture).
 * Les actions de règle ne repassent pas par les droits de l'acteur : la règle a été créée par un
 * administrateur ; elles sont ignorées sur un tableau fermé ou si leur cible n'existe plus.
 */
import type { Ctx, Data } from '../state';
import { cardsOf, insertPosition, log } from '../logic/helpers';
import { MAX_AUTOMATION_STEPS, matchingRules, type CardEvent } from '@/lib/automation';
import { newId } from '@/lib/ids';
import { roleOf } from '@/lib/permissions';
import { AUTOMATION_ACTOR, type Automation, type AutomationAction, type Card, type ID } from '@/types';

const DAY_MS = 86_400_000;

/** Applique une action ; renvoie les événements qu'elle produit (sans chaîne : ajoutée par l'appelant). */
function applyAction(d: Data, ctx: Ctx, card: Card, action: AutomationAction): CardEvent[] {
  const base = { cardId: card.id, boardId: card.boardId, chain: [] as ID[] };
  switch (action.type) {
    case 'moveToList': {
      const list = d.lists[action.listId];
      if (!list || list.archived || list.boardId !== card.boardId || list.id === card.listId) return [];
      const siblings = cardsOf(d, list.id).filter((c) => c.id !== card.id);
      const from = card.listId;
      card.pos = insertPosition(siblings, action.position === 'top' ? 0 : siblings.length);
      card.listId = list.id;
      return [{ ...base, type: 'card.moved', fromListId: from, toListId: list.id }];
    }
    case 'setComplete':
      if (card.dueComplete === action.value) return [];
      card.dueComplete = action.value;
      return action.value ? [{ ...base, type: 'card.completed' }] : [];
    case 'addLabel':
      if (card.labelIds.includes(action.labelId) || !d.boards[card.boardId]?.labels.some((l) => l.id === action.labelId)) return [];
      card.labelIds.push(action.labelId);
      return [{ ...base, type: 'label.added', labelId: action.labelId }];
    case 'removeLabel':
      card.labelIds = card.labelIds.filter((l) => l !== action.labelId);
      return [];
    case 'addMember': {
      const board = d.boards[card.boardId];
      if (!board || card.memberIds.includes(action.memberId) || roleOf(board, action.memberId) === undefined) return [];
      card.memberIds.push(action.memberId);
      return [{ ...base, type: 'member.added', memberId: action.memberId }];
    }
    case 'removeMember':
      card.memberIds = card.memberIds.filter((m) => m !== action.memberId);
      return [];
    case 'setDueInDays':
      card.due = new Date(Date.parse(ctx.now) + action.days * DAY_MS).toISOString();
      return [];
    case 'addChecklist':
      card.checklists.push({
        id: newId(),
        title: action.title,
        hideCompleted: false,
        items: (action.items ?? []).map((text) => ({ id: newId(), text, done: false })),
      });
      return [];
    case 'archive':
      card.archived = true;
      return [];
    case 'comment':
      card.comments.push({ id: newId(), authorId: AUTOMATION_ACTOR, text: action.text, createdAt: ctx.now });
      return [];
  }
}

/** Le nom à afficher pour une règle (journal, notifications). */
export function ruleLabel(rule: Pick<Automation, 'name'>): string {
  return rule.name.trim() || 'Automatisation';
}

/**
 * Exécute les règles déclenchées par `events` (puis par leurs propres effets, profondeur ≤ 3).
 * Renvoie les événements produits par les règles (chaîne renseignée), pour les notifications.
 */
export function runAutomations(d: Data, ctx: Ctx, events: readonly CardEvent[]): CardEvent[] {
  const rules = Object.values(d.automations);
  if (rules.length === 0) return [];
  const produced: CardEvent[] = [];
  const queue = [...events];
  let steps = 0;
  while (queue.length > 0 && steps < MAX_AUTOMATION_STEPS) {
    const event = queue.shift() as CardEvent;
    const card = d.cards[event.cardId];
    const board = card ? d.boards[card.boardId] : undefined;
    if (!card || !board || board.closed || card.archived || card.isTemplate) continue;
    for (const rule of matchingRules(rules, event, card)) {
      let changed = false;
      for (const action of rule.actions) {
        if (steps >= MAX_AUTOMATION_STEPS || card.archived) break;
        steps += 1;
        const before = JSON.stringify(card);
        const effects = applyAction(d, ctx, card, action);
        if (JSON.stringify(card) !== before) changed = true;
        for (const e of effects) {
          const chained = { ...e, chain: [...event.chain, rule.id] } as CardEvent;
          produced.push(chained);
          queue.push(chained);
        }
      }
      if (changed) {
        card.updatedAt = ctx.now;
        log(d, ctx, card.boardId, 'automation.run', { rule: ruleLabel(rule), card: card.title }, card.id);
      }
    }
  }
  return produced;
}
