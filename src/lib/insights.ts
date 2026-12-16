/**
 * Chronologie (Gantt) et tableau de bord d'un tableau (SPEC §8) : données pures, prêtes à
 * dessiner (SVG maison côté interface). Dates relatives à `now`, semaine au lundi.
 */
import { addWeeks, startOfWeek } from 'date-fns';
import { dueStatus, parseDate, WEEK_OPTIONS, type DueStatus } from './dates';
import type { Activity, Board, Card, ID, LabelColor, LabelShade, List, MemberId } from '@/types';

// ------------------------------------------------------------------------------ chronologie

export interface TimelineBar {
  card: Card;
  /** Début de la barre (ISO) : `start`, sinon l'échéance (jalon). */
  start: string;
  /** Fin de la barre (ISO) : `due`, sinon le début. `start <= end` toujours. */
  end: string;
  /** Une seule des deux dates : barre d'un point (jalon). */
  milestone: boolean;
}

export type TimelineGroupBy = 'list' | 'member' | 'label';

export interface TimelineGroup {
  /** Id de liste / membre / étiquette ; `''` = « sans ». */
  key: string;
  /** Titre de liste ou nom d'étiquette ; `''` pour un membre (résoudre avec `useMembers`). */
  label: string;
  bars: TimelineBar[];
}

export interface TimelineData {
  groups: TimelineGroup[];
  /** Cartes sans aucune date (colonne à part, à glisser sur la chronologie). */
  undated: Card[];
  /** Étendue des barres (ISO) ; `null` sans barre. */
  range: { start: string; end: string } | null;
}

export function timelineBar(card: Card): TimelineBar | null {
  const s = parseDate(card.start);
  const d = parseDate(card.due);
  if (!s && !d) return null;
  const a = (s ?? d) as Date;
  const b = (d ?? s) as Date;
  const [start, end] = a <= b ? [a, b] : [b, a];
  return { card, start: start.toISOString(), end: end.toISOString(), milestone: !s || !d };
}

/**
 * Barres d'un ensemble de cartes (non archivées, d'un tableau), regroupées. Ordre des groupes :
 * listes dans l'ordre du tableau, étiquettes dans l'ordre du tableau, membres dans l'ordre
 * d'apparition ; « sans » en dernier. Barres triées par début puis titre.
 */
export function buildTimeline(cards: readonly Card[], board: Board, lists: readonly List[], groupBy: TimelineGroupBy): TimelineData {
  const groups = new Map<string, TimelineGroup>();
  const undated: Card[] = [];
  let min: string | null = null;
  let max: string | null = null;
  const order: string[] = groupBy === 'list' ? lists.map((l) => l.id) : groupBy === 'label' ? board.labels.map((l) => l.id) : [];
  const labelOf = (key: string): string =>
    groupBy === 'list'
      ? (lists.find((l) => l.id === key)?.title ?? '')
      : groupBy === 'label'
        ? (board.labels.find((l) => l.id === key)?.name ?? '')
        : '';
  const add = (key: string, bar: TimelineBar): void => {
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, label: key ? labelOf(key) : groupBy === 'member' ? 'Sans membre' : 'Sans étiquette', bars: [] }));
    g.bars.push(bar);
  };
  for (const card of cards) {
    const bar = timelineBar(card);
    if (!bar) {
      undated.push(card);
      continue;
    }
    if (min === null || bar.start < min) min = bar.start;
    if (max === null || bar.end > max) max = bar.end;
    if (groupBy === 'list') add(card.listId, bar);
    else {
      const keys = groupBy === 'member' ? card.memberIds : card.labelIds.filter((id) => board.labels.some((l) => l.id === id));
      if (keys.length === 0) add('', bar);
      for (const k of keys) add(k, bar);
    }
  }
  for (const g of groups.values()) g.bars.sort((a, b) => a.start.localeCompare(b.start) || a.card.title.localeCompare(b.card.title, 'fr'));
  const rank = (key: string): number => (key === '' ? Number.MAX_SAFE_INTEGER : order.includes(key) ? order.indexOf(key) : order.length);
  const sorted = [...groups.values()].sort((a, b) => rank(a.key) - rank(b.key));
  return { groups: sorted, undated, range: min && max ? { start: min, end: max } : null };
}

/**
 * Nouvelles dates après un glisser (`deltaMs` sur les deux bornes) ou un redimensionnement
 * (`edge` : `start` ou `end`). Le résultat se passe à `actions.setCardDates(cardId, patch)`.
 */
export function shiftDates(
  card: Pick<Card, 'start' | 'due'>,
  deltaMs: number,
  edge: 'both' | 'start' | 'end' = 'both',
): { start?: string; due?: string } {
  const move = (iso: string | undefined): string | undefined => {
    const d = parseDate(iso);
    return d ? new Date(d.getTime() + deltaMs).toISOString() : undefined;
  };
  const start = edge === 'end' ? undefined : move(card.start);
  const due = edge === 'start' ? undefined : move(card.due);
  const out: { start?: string; due?: string } = {};
  // Une poignée ne passe pas de l'autre côté de la barre : on borne.
  if (start) out.start = edge === 'start' && card.due && start > card.due ? card.due : start;
  if (due) out.due = edge === 'end' && card.start && due < card.start ? card.start : due;
  return out;
}

// --------------------------------------------------------------------------- tableau de bord

export interface CountItem<K extends string = string> {
  key: K;
  label: string;
  count: number;
}

export interface DashboardData {
  total: number;
  byList: CountItem[];
  /** `label` vide : résoudre le nom (`useMembers`) ; clé `''` = sans membre. */
  byMember: CountItem<MemberId>[];
  byLabel: (CountItem & { color?: LabelColor; shade?: LabelShade })[];
  byDueStatus: CountItem<DueStatus>[];
  /** Cartes terminées par semaine (lundi ISO), `weeks` dernières semaines, la plus ancienne d'abord. */
  completedByWeek: { weekStart: string; count: number }[];
}

const DUE_ORDER: { key: DueStatus; label: string }[] = [
  { key: 'overdue', label: 'En retard' },
  { key: 'soon', label: 'Bientôt' },
  { key: 'later', label: 'Plus tard' },
  { key: 'complete', label: 'Terminée' },
  { key: 'none', label: 'Sans échéance' },
];

/**
 * Date de fin d'une carte terminée : dernière activité `card.complete` connue (journal limité à
 * 200 entrées par tableau), sinon `updatedAt`.
 */
export function completionDate(card: Card, activity: readonly Activity[]): string {
  let best: string | null = null;
  for (const a of activity) if (a.cardId === card.id && a.type === 'card.complete' && (!best || a.at > best)) best = a.at;
  return best ?? card.updatedAt;
}

/** Agrégats du tableau de bord sur les cartes non archivées d'un tableau (listes visibles). */
export function buildDashboard(
  cards: readonly Card[],
  board: Board,
  lists: readonly List[],
  activity: readonly Activity[],
  now: Date = new Date(),
  weeks = 8,
): DashboardData {
  const byList = lists.map((l) => ({ key: l.id, label: l.title, count: 0 }));
  const listIndex = new Map(byList.map((item) => [item.key, item]));
  const members = new Map<MemberId, number>();
  const labels = new Map<ID, number>();
  let noLabel = 0;
  const due = new Map<DueStatus, number>();
  const firstWeek = addWeeks(startOfWeek(now, WEEK_OPTIONS), -(weeks - 1));
  const perWeek = Array.from({ length: weeks }, (_, i) => ({ weekStart: addWeeks(firstWeek, i).toISOString(), count: 0 }));
  for (const card of cards) {
    const item = listIndex.get(card.listId);
    if (item) item.count += 1;
    if (card.memberIds.length === 0) members.set('', (members.get('') ?? 0) + 1);
    for (const m of card.memberIds) members.set(m, (members.get(m) ?? 0) + 1);
    const known = card.labelIds.filter((id) => board.labels.some((l) => l.id === id));
    if (known.length === 0) noLabel += 1;
    for (const id of known) labels.set(id, (labels.get(id) ?? 0) + 1);
    const status = dueStatus(card, now);
    due.set(status, (due.get(status) ?? 0) + 1);
    if (card.dueComplete) {
      const at = parseDate(completionDate(card, activity));
      if (at && at >= firstWeek) {
        const index = Math.floor((at.getTime() - firstWeek.getTime()) / (7 * 86_400_000));
        const bucket = perWeek[index];
        if (bucket) bucket.count += 1;
      }
    }
  }
  const byMember = [...members.entries()]
    .map(([key, count]) => ({ key, label: key ? '' : 'Sans membre', count }))
    .sort((a, b) => (a.key === '' ? 1 : b.key === '' ? -1 : b.count - a.count));
  const byLabel: DashboardData['byLabel'] = board.labels
    .filter((l) => labels.has(l.id))
    .map((l) => ({ key: l.id, label: l.name, count: labels.get(l.id) ?? 0, color: l.color, shade: l.shade }));
  if (noLabel) byLabel.push({ key: '', label: 'Sans étiquette', count: noLabel });
  return {
    total: cards.length,
    byList,
    byMember,
    byLabel,
    byDueStatus: DUE_ORDER.map(({ key, label }) => ({ key, label, count: due.get(key) ?? 0 })),
    completedByWeek: perWeek,
  };
}
