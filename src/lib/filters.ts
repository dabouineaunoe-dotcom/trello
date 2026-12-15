import { matchesDueFilter } from './dates';
import type { Board, Card, CardFilter } from '@/types';

/** Vrai si au moins un critère est actif. */
export function isFilterActive(filter: CardFilter): boolean {
  return (
    filter.keyword.trim() !== '' ||
    filter.memberIds.length > 0 ||
    filter.noMember ||
    filter.labelIds.length > 0 ||
    filter.noLabel ||
    filter.due.length > 0 ||
    filter.completion !== 'all'
  );
}

/** Nombre de critères actifs (pastille du bouton Filtre). */
export function countActiveCriteria(filter: CardFilter): number {
  return (
    (filter.keyword.trim() ? 1 : 0) +
    filter.memberIds.length +
    (filter.noMember ? 1 : 0) +
    filter.labelIds.length +
    (filter.noLabel ? 1 : 0) +
    filter.due.length +
    (filter.completion !== 'all' ? 1 : 0)
  );
}

/** Minuscules sans diacritiques, pour une recherche tolérante (« echeance » trouve « Échéance »). */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Vrai si la carte passe le filtre (SPEC §5.2).
 * - Entre familles de critères (mot-clé, membres, étiquettes, échéance, état) : ET.
 * - Dans une famille : OU (ex. membre A ou « sans membre »).
 * Le mot-clé cherche dans le titre, la description et le nom des étiquettes de la carte.
 */
export function cardMatchesFilter(
  card: Card,
  filter: CardFilter,
  context: { board?: Pick<Board, 'labels'>; now?: Date } = {},
): boolean {
  const now = context.now ?? new Date();

  const keyword = foldText(filter.keyword.trim());
  if (keyword) {
    const labelNames = (context.board?.labels ?? []).filter((l) => card.labelIds.includes(l.id)).map((l) => l.name);
    const haystack = foldText([card.title, card.description, ...labelNames].join('\n'));
    if (!keyword.split(/\s+/).every((word) => haystack.includes(word))) return false;
  }

  if (filter.memberIds.length > 0 || filter.noMember) {
    const byMember = filter.memberIds.some((id) => card.memberIds.includes(id));
    const byNone = filter.noMember && card.memberIds.length === 0;
    if (!byMember && !byNone) return false;
  }

  if (filter.labelIds.length > 0 || filter.noLabel) {
    const byLabel = filter.labelIds.some((id) => card.labelIds.includes(id));
    const byNone = filter.noLabel && card.labelIds.length === 0;
    if (!byLabel && !byNone) return false;
  }

  if (filter.due.length > 0 && !filter.due.some((d) => matchesDueFilter(card, d, now))) return false;

  if (filter.completion === 'complete' && !card.dueComplete) return false;
  if (filter.completion === 'incomplete' && card.dueComplete) return false;

  return true;
}
