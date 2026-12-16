/**
 * Notifications et suivi automatique (SPEC §9), produits à partir des événements d'une
 * modification. Destinataires : suiveurs de la carte, de sa liste et du tableau + membres
 * assignés + personnes mentionnées — jamais l'acteur, jamais quelqu'un qui ne voit pas le
 * tableau. Une seule notification par (destinataire, carte) et par modification : le type le
 * plus précis l'emporte (assigné > mention > commentaire > terminée > checklist > déplacée > GitHub).
 */
import type { Ctx, Data } from '../state';
import { knownName } from './peopleCache';
import { ruleLabel } from './automationRun';
import type { CardEvent } from '@/lib/automation';
import { newId } from '@/lib/ids';
import { parseMentions, type MentionCandidate } from '@/lib/mentions';
import { canViewBoard } from '@/lib/permissions';
import type { AppNotification, Card, ID, MemberId, NotificationType } from '@/types';

const PRIORITY: NotificationType[] = ['assigned', 'mention', 'comment', 'completed', 'checklist', 'moved', 'github', 'due_soon', 'overdue'];

/** Suiveurs + assignés d'une carte (liste et tableau compris). */
export function audienceOf(d: Pick<Data, 'boards' | 'lists'>, card: Card): Set<MemberId> {
  const out = new Set<MemberId>(card.watchers);
  for (const id of d.lists[card.listId]?.watchers ?? []) out.add(id);
  for (const id of d.boards[card.boardId]?.watchers ?? []) out.add(id);
  for (const id of card.memberIds) out.add(id);
  return out;
}

/** Membres du tableau dont le nom est connu (pour résoudre `@nom`). */
export function mentionCandidates(d: Pick<Data, 'boards'>, boardId: ID, me?: { id: MemberId; name: string }): MentionCandidate[] {
  const board = d.boards[boardId];
  if (!board) return [];
  const out: MentionCandidate[] = [];
  for (const id of Object.keys(board.roles)) {
    const name = me && id === me.id ? me.name || knownName(id) : knownName(id);
    if (name) out.push({ id, name });
  }
  return out;
}

function mentionedIn(d: Data, boardId: ID, text: string): MemberId[] {
  return parseMentions(text, mentionCandidates(d, boardId));
}

interface Pending {
  type: NotificationType;
  data: Record<string, string>;
}

function excerpt(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > 200 ? `${flat.slice(0, 199)}…` : flat;
}

/** Destinataires → (type, données) d'un événement. */
function recipientsOf(d: Data, card: Card, event: CardEvent): Map<MemberId, Pending> {
  const out = new Map<MemberId, Pending>();
  const audience = (type: NotificationType, data: Record<string, string> = {}): void => {
    for (const id of audienceOf(d, card)) out.set(id, { type, data });
  };
  switch (event.type) {
    case 'member.added':
      out.set(event.memberId, { type: 'assigned', data: {} });
      break;
    case 'comment.added': {
      audience('comment', { excerpt: excerpt(event.text) });
      const mentioned = new Set([...event.mentions, ...mentionedIn(d, card.boardId, event.text)]);
      for (const id of mentioned) out.set(id, { type: 'mention', data: { excerpt: excerpt(event.text) } });
      break;
    }
    case 'description.changed': {
      const before = new Set(mentionedIn(d, card.boardId, event.before));
      for (const id of mentionedIn(d, card.boardId, event.after)) {
        if (!before.has(id)) out.set(id, { type: 'mention', data: { excerpt: excerpt(event.after) } });
      }
      break;
    }
    case 'card.moved': {
      // Les suiveurs de la liste quittée sont prévenus aussi.
      const data = { fromList: d.lists[event.fromListId]?.title ?? '', toList: d.lists[event.toListId]?.title ?? '' };
      for (const id of d.lists[event.fromListId]?.watchers ?? []) out.set(id, { type: 'moved', data });
      audience('moved', data);
      break;
    }
    case 'card.completed':
      audience('completed');
      break;
    case 'checklist.completed':
      audience('checklist', { checklist: event.checklistTitle });
      break;
    case 'github.pr':
      audience('github', { state: event.state, url: event.url, title: event.title });
      break;
    default:
      break;
  }
  return out;
}

/**
 * Crée les notifications des `events` dans `d.notifications`. Renvoie les ids créés.
 * L'acteur (`ctx.me`) n'est jamais destinataire ; sans identité, rien n'est créé.
 */
export function createNotifications(d: Data, ctx: Ctx, events: readonly CardEvent[]): ID[] {
  if (!ctx.me || events.length === 0) return [];
  const byKey = new Map<string, { userId: MemberId; card: Card; pending: Pending; via?: string }>();
  for (const event of events) {
    const card = d.cards[event.cardId];
    const board = card ? d.boards[card.boardId] : undefined;
    if (!card || !board || card.isTemplate) continue;
    const ruleId = event.chain[event.chain.length - 1];
    const via = ruleId ? d.automations[ruleId] : undefined;
    for (const [userId, pending] of recipientsOf(d, card, event)) {
      if (userId === ctx.me || !canViewBoard(board, userId)) continue;
      const key = `${userId}|${card.id}`;
      const current = byKey.get(key);
      if (current && PRIORITY.indexOf(current.pending.type) <= PRIORITY.indexOf(pending.type)) continue;
      byKey.set(key, { userId, card, pending, ...(via ? { via: ruleLabel(via) } : {}) });
    }
  }
  const ids: ID[] = [];
  for (const { userId, card, pending, via } of byKey.values()) {
    const id = newId();
    const n: AppNotification = {
      id,
      userId,
      boardId: card.boardId,
      cardId: card.id,
      type: pending.type,
      actorId: ctx.me,
      data: {
        card: card.title,
        board: d.boards[card.boardId]?.title ?? '',
        list: d.lists[card.listId]?.title ?? '',
        ...pending.data,
        ...(via ? { via } : {}),
      },
      createdAt: ctx.now,
      read: false,
    };
    d.notifications[id] = n;
    ids.push(id);
  }
  return ids;
}

/**
 * Suivi automatique de l'acteur (préférence `prefs.autoWatch`) : cartes qu'il crée, qu'il
 * commente, ou auxquelles il s'assigne.
 */
export function applyAutoWatch(d: Data, ctx: Ctx, events: readonly CardEvent[]): void {
  if (!ctx.me || !d.prefs.autoWatch) return;
  for (const event of events) {
    if (event.chain.length > 0) continue;
    const self =
      event.type === 'card.created' ||
      event.type === 'comment.added' ||
      (event.type === 'member.added' && event.memberId === ctx.me);
    if (!self) continue;
    const card = d.cards[event.cardId];
    if (event.type === 'card.created' && card?.createdBy !== ctx.me) continue;
    if (card && !card.watchers.includes(ctx.me)) card.watchers.push(ctx.me);
  }
}
