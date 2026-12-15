import { Filter, X } from 'lucide-react';
import { useRef } from 'react';
import styles from './BoardHeader.module.css';
import { boardUi, useBoardUi } from '../boardUi';
import { FilterPopover } from '@/features/search/FilterPopover';
import { countActiveCriteria } from '@/lib/filters';
import { actions, useFilter, useFilterCount } from '@/store';
import type { ID } from '@/types';
import { Button, IconButton, Popover } from '@/ui';

/** Bouton « Filtrer » de l'en-tête : ouvre FilterPopover (équipe Vues), affiche le compteur. */
export function FilterButton({ boardId }: { boardId: ID }) {
  const open = useBoardUi((s) => s.filterOpen);
  const filter = useFilter(boardId);
  const count = useFilterCount(boardId);
  const criteria = countActiveCriteria(filter);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const active = criteria > 0;

  return (
    <div className={styles.filter}>
      <Button
        ref={anchorRef}
        variant="glass"
        iconLeft={<Filter />}
        pressed={active}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={styles.filterButton}
        onClick={() => boardUi.setFilterOpen(!open)}
        aria-label={active ? `Filtrer : ${count.matching} carte${count.matching > 1 ? 's' : ''} sur ${count.total}` : 'Filtrer les cartes'}
      >
        <span className={styles.filterLabel}>Filtrer</span>
        {active ? (
          <span className={styles.filterCount} aria-hidden>
            {count.matching}/{count.total}
          </span>
        ) : null}
      </Button>
      {active ? <IconButton variant="glass" size="sm" icon={<X />} label="Effacer les filtres" className={styles.filterClear} onClick={() => actions.clearFilter(boardId)} /> : null}
      <span className="visually-hidden" role="status">
        {active ? `${count.matching} carte${count.matching > 1 ? 's' : ''} affichée${count.matching > 1 ? 's' : ''} sur ${count.total}` : ''}
      </span>
      <Popover open={open} onClose={() => boardUi.setFilterOpen(false)} anchorRef={anchorRef} title="Filtrer les cartes" placement="bottom-end" width={320}>
        <FilterPopover boardId={boardId} />
      </Popover>
    </div>
  );
}
