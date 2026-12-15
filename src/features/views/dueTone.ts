import type { DueStatus } from '@/lib/dates';
import type { BadgeTone } from '@/ui';

/** Ton du badge d'échéance (DESIGN §3 Badge) : `danger` en retard, `warning` bientôt, `success` terminée. */
export const DUE_TONE: Partial<Record<DueStatus, BadgeTone>> = { overdue: 'danger', soon: 'warning', complete: 'success' };
