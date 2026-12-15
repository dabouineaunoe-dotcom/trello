import type { Checklist } from '@/types';

/**
 * Destination d'un item lâché sur `overId` : un autre item (on prend sa place) ou une
 * checklist (`checklist:<id>`, en fin de liste). `null` si rien ne change.
 */
export function resolveItemDrop(checklists: readonly Checklist[], activeId: string, overId: string | null): { checklistId: string; index: number } | null {
  if (!overId || overId === activeId) return null;
  const from = checklists.find((c) => c.items.some((i) => i.id === activeId));
  if (!from) return null;
  if (overId.startsWith('checklist:')) {
    const target = checklists.find((c) => c.id === overId.slice('checklist:'.length));
    if (!target) return null;
    if (target.id === from.id) return null;
    return { checklistId: target.id, index: target.items.length };
  }
  const target = checklists.find((c) => c.items.some((i) => i.id === overId));
  if (!target) return null;
  return { checklistId: target.id, index: target.items.findIndex((i) => i.id === overId) };
}
