/**
 * Espace de travail multi-tableaux (SPEC §8) et « Mes cartes » (SPEC §9) : fonctions pures sur
 * des cartes déjà visibles (voir `selectWorkspaceRows`). Dates relatives à `now` (semaine au lundi).
 */
import { endOfWeek, isSameDay } from 'date-fns';
import { dueStatus, matchesDueFilter, parseDate, WEEK_OPTIONS, type DueStatus } from './dates';
import { foldText } from './filters';
import type { Board, Card, CompletionFilter, DueFilter, ID, List, MemberId } from '@/types';

/** Une carte avec son tableau et sa liste (ligne de la Table, puce du Calendrier). */
export interface WorkspaceRow {
  card: Card;
  board: Board;
  list: List;
}

export interface WorkspaceFilter {
  keyword: string;
  /** Tableaux affichés (vide = tous) — la légende cliquable du calendrier. */
  boardIds: ID[];
  /** Au moins un de ces membres (OU). */
  memberIds: MemberId[];
  /** Au moins une de ces étiquettes (ids, propres à chaque tableau). */
  labelIds: ID[];
  /** Seulement les cartes assignées à l'utilisateur courant. */
  mine: boolean;
  completion: CompletionFilter;
  /** Union des critères cochés (comme le filtre d'un tableau). */
  due: DueFilter[];
}

export const EMPTY_WORKSPACE_FILTER: WorkspaceFilter = {
  keyword: '',
  boardIds: [],
  memberIds: [],
  labelIds: [],
  mine: false,
  completion: 'all',
  due: [],
};

export function rowMatches(row: WorkspaceRow, filter: WorkspaceFilter, me: MemberId, now: Date = new Date()): boolean {
  const { card, board } = row;
  if (filter.boardIds.length > 0 && !filter.boardIds.includes(board.id)) return false;
  if (filter.mine && (!me || !card.memberIds.includes(me))) return false;
  if (filter.memberIds.length > 0 && !filter.memberIds.some((m) => card.memberIds.includes(m))) return false;
  if (filter.labelIds.length > 0 && !filter.labelIds.some((l) => card.labelIds.includes(l))) return false;
  if (filter.completion === 'complete' && !card.dueComplete) return false;
  if (filter.completion === 'incomplete' && card.dueComplete) return false;
  if (filter.due.length > 0 && !filter.due.some((d) => matchesDueFilter(card, d, now))) return false;
  const keyword = foldText(filter.keyword.trim());
  if (keyword) {
    const labels = board.labels.filter((l) => card.labelIds.includes(l.id)).map((l) => l.name);
    const haystack = foldText([card.title, card.description, board.title, row.list.title, ...labels].join('\n'));
    if (!keyword.split(/\s+/).every((w) => haystack.includes(w))) return false;
  }
  return true;
}

export function filterRows(rows: readonly WorkspaceRow[], filter: WorkspaceFilter, me: MemberId, now: Date = new Date()): WorkspaceRow[] {
  return rows.filter((r) => rowMatches(r, filter, me, now));
}

// ------------------------------------------------------------------------------ échéances

/** Tranche d'échéance (Mes cartes, regroupement « échéance »). */
export type DueBucket = 'overdue' | 'today' | 'week' | 'later' | 'none' | 'complete';
export const DUE_BUCKETS: readonly DueBucket[] = ['overdue', 'today', 'week', 'later', 'none', 'complete'];
export const DUE_BUCKET_LABEL: Record<DueBucket, string> = {
  overdue: 'En retard',
  today: 'Aujourd’hui',
  week: 'Cette semaine',
  later: 'Plus tard',
  none: 'Sans date',
  complete: 'Terminées',
};

export function dueBucket(card: Pick<Card, 'due' | 'dueComplete'>, now: Date = new Date()): DueBucket {
  const due = parseDate(card.due);
  if (!due) return 'none';
  if (card.dueComplete) return 'complete';
  if (due.getTime() < now.getTime()) return 'overdue';
  if (isSameDay(due, now)) return 'today';
  if (due <= endOfWeek(now, WEEK_OPTIONS)) return 'week';
  return 'later';
}

// ----------------------------------------------------------------------------- regroupements

export type WorkspaceGroupBy = 'none' | 'board' | 'list' | 'member' | 'label' | 'due';

export interface RowGroup {
  /** Id de tableau / liste / membre / étiquette, tranche d'échéance, `''` = « sans ». */
  key: string;
  /**
   * Libellé prêt à afficher (titre de tableau, « Tableau › Liste », nom d'étiquette, tranche).
   * Pour `member`, `''` : résoudre le nom avec `useMembers([key])` (`''` → « Sans membre »).
   */
  label: string;
  rows: WorkspaceRow[];
}

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

/**
 * Regroupe les lignes. Une carte à plusieurs membres / étiquettes apparaît dans chaque groupe.
 * Ordre : tableaux et listes par titre, tranches d'échéance dans l'ordre chronologique,
 * groupe « sans » en dernier.
 */
export function groupRows(rows: readonly WorkspaceRow[], by: WorkspaceGroupBy, now: Date = new Date()): RowGroup[] {
  if (by === 'none') return [{ key: '', label: '', rows: [...rows] }];
  const groups = new Map<string, RowGroup>();
  const add = (key: string, label: string, row: WorkspaceRow): void => {
    const g = groups.get(key);
    if (g) g.rows.push(row);
    else groups.set(key, { key, label, rows: [row] });
  };
  for (const row of rows) {
    const { card, board, list } = row;
    if (by === 'board') add(board.id, board.title, row);
    else if (by === 'list') add(list.id, `${board.title} › ${list.title}`, row);
    else if (by === 'due') {
      const b = dueBucket(card, now);
      add(b, DUE_BUCKET_LABEL[b], row);
    } else if (by === 'member') {
      if (card.memberIds.length === 0) add('', 'Sans membre', row);
      for (const m of card.memberIds) add(m, '', row);
    } else {
      const labels = board.labels.filter((l) => card.labelIds.includes(l.id));
      if (labels.length === 0) add('', 'Sans étiquette', row);
      for (const l of labels) add(l.id, l.name || `Étiquette ${l.color}`, row);
    }
  }
  const out = [...groups.values()];
  if (by === 'due') return DUE_BUCKETS.map((b) => groups.get(b)).filter((g): g is RowGroup => g !== undefined);
  return out.sort((a, b) => (a.key === '' ? 1 : b.key === '' ? -1 : collator.compare(a.label, b.label)));
}

/** « Mes cartes » groupées par échéance (sans les terminées, sauf `includeComplete`). */
export function groupMyCards(
  rows: readonly WorkspaceRow[],
  now: Date = new Date(),
  options: { includeComplete?: boolean } = {},
): { bucket: DueBucket; label: string; rows: WorkspaceRow[] }[] {
  const groups = groupRows(
    rows.filter((r) => options.includeComplete || !r.card.dueComplete),
    'due',
    now,
  );
  for (const g of groups) g.rows.sort((a, b) => (a.card.due ?? '9999').localeCompare(b.card.due ?? '9999') || collator.compare(a.card.title, b.card.title));
  return groups.map((g) => ({ bucket: g.key as DueBucket, label: g.label, rows: g.rows }));
}

/** Statut d'échéance d'une ligne (colonne « Statut » de la Table). */
export function rowStatus(row: WorkspaceRow, now: Date = new Date()): DueStatus {
  return dueStatus(row.card, now);
}
