import { DUE_STATUS_LABEL, dueStatus, formatDay, formatDue, type DueStatus } from '@/lib/dates';
import type { Board, Card, CustomFieldDef, CustomFieldValue } from '@/types';
import type { BadgeTone } from '@/ui';

/** Ton du badge d'échéance (DESIGN § 3 Badge). */
export const DUE_TONE: Record<DueStatus, BadgeTone> = {
  none: 'neutral',
  later: 'neutral',
  soon: 'warning',
  overdue: 'danger',
  complete: 'success',
};

export interface DueBadge {
  status: DueStatus;
  text: string;
  spoken: string;
}

/** Badge d'échéance du recto, ou `null` sans date. */
export function dueBadge(card: Pick<Card, 'start' | 'due' | 'dueComplete'>, now: Date = new Date()): DueBadge | null {
  if (!card.due) {
    return card.start ? { status: 'none', text: `Début : ${formatDay(card.start, now)}`, spoken: `Débute le ${formatDay(card.start, now)}` } : null;
  }
  const status = dueStatus(card, now);
  const text = card.start ? `${formatDay(card.start, now)} – ${formatDay(card.due, now)}` : formatDay(card.due, now);
  return { status, text, spoken: `Échéance ${formatDue(card.due, now)}${status === 'later' ? '' : ` (${DUE_STATUS_LABEL[status].toLowerCase()})`}` };
}

/** Texte affiché au recto pour un champ personnalisé, ou `null` s'il est vide. */
export function customFieldText(def: CustomFieldDef, value: CustomFieldValue | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  switch (def.type) {
    case 'checkbox':
      return value === true ? def.name : null;
    case 'date':
      return typeof value === 'string' ? `${def.name} : ${formatDay(value)}` : null;
    case 'list': {
      const option = def.options?.find((o) => o.id === value);
      return option ? `${def.name} : ${option.label}` : null;
    }
    case 'number':
      return typeof value === 'number' ? `${def.name} : ${value.toLocaleString('fr-FR')}` : null;
    default:
      return `${def.name} : ${String(value)}`;
  }
}

/** Champs personnalisés affichés au recto (`showOnFront` et non vides). */
export function frontFields(board: Pick<Board, 'customFields'>, card: Pick<Card, 'customFieldValues'>): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  for (const def of board.customFields) {
    if (!def.showOnFront) continue;
    const text = customFieldText(def, card.customFieldValues[def.id]);
    if (text) out.push({ id: def.id, text });
  }
  return out;
}

/** « 3 commentaires », « 1 pièce jointe »… */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n > 1 ? many : one}`;
}
