import { ArrowDown, ArrowUp, ChevronsUpDown, FilterX, Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CustomFieldCell, DueCell, ListCell } from './TableCells';
import styles from './TableView.module.css';
import { nextSort, sortCards, type SortKey, type SortState } from './tableSort';
import { routeHash } from '@/app/router';
import { isFilterActive } from '@/lib/filters';
import { actions, useBoard, useBoardCards, useBoardLists, useCan, useFilter, useFilterCount, useMembers } from '@/store';
import type { Board, Card, List, Member } from '@/types';
import { AvatarStack, Button, Checkbox, EmptyState, LabelChip, cx } from '@/ui';

interface Column {
  key: SortKey;
  label: string;
  className?: string;
}

function SortHeader({ column, sort, onSort }: { column: Column; sort: SortState | null; onSort: (key: SortKey) => void }) {
  const active = sort?.key === column.key;
  const Icon = !active ? ChevronsUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" className={cx(styles.th, column.className)} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={cx(styles.sortButton, active && styles.sorted)} onClick={() => onSort(column.key)}>
        <span className={styles.thLabel}>{column.label}</span>
        <Icon aria-hidden className={styles.sortIcon} />
      </button>
    </th>
  );
}

function Row({ card, board, lists, people, editable }: { card: Card; board: Board; lists: readonly List[]; people: Record<string, Member>; editable: boolean }) {
  const labels = board.labels.filter((l) => card.labelIds.includes(l.id));
  return (
    <tr className={cx(styles.row, card.dueComplete && styles.done)}>
      <th scope="row" className={cx(styles.td, styles.titleCell)}>
        <span className={styles.titleInner}>
          <Checkbox
            className={styles.check}
            shape="round"
            size="sm"
            checked={card.dueComplete}
            disabled={!editable}
            aria-label={card.dueComplete ? `Marquer « ${card.title} » comme non terminée` : `Marquer « ${card.title} » comme terminée`}
            onChange={(on) => actions.setDueComplete(card.id, on)}
          />
          <a className={styles.cardLink} href={routeHash({ name: 'card', cardId: card.id })}>
            {card.title}
          </a>
        </span>
      </th>
      <td className={styles.td}>
        <ListCell card={card} lists={lists} editable={editable} />
      </td>
      <td className={styles.td}>
        {labels.length ? (
          <span className={styles.labels}>
            {labels.map((l) => (
              <LabelChip key={l.id} color={l.color} shade={l.shade} name={l.name} size="sm" />
            ))}
          </span>
        ) : (
          <span className={styles.empty}>—</span>
        )}
      </td>
      <td className={styles.td}>
        {card.memberIds.length ? (
          <AvatarStack size="sm" max={3} people={card.memberIds.map((id) => people[id] ?? { id, name: '' })} />
        ) : (
          <span className={styles.empty}>—</span>
        )}
      </td>
      <td className={styles.td}>
        <DueCell card={card} editable={editable} />
      </td>
      {board.customFields.map((field) => (
        <td key={field.id} className={styles.td}>
          <CustomFieldCell field={field} card={card} />
        </td>
      ))}
    </tr>
  );
}

/**
 * Vue Table (SPEC §5.4) : une ligne par carte, tri par colonne, édition en ligne de la liste et
 * de l'échéance, mêmes filtres que le tableau. Rendue sous l'en-tête, sur le fond du tableau.
 */
export function TableView({ boardId }: { boardId: string }) {
  const board = useBoard(boardId);
  const lists = useBoardLists(boardId);
  const cards = useBoardCards(boardId);
  const filter = useFilter(boardId);
  const count = useFilterCount(boardId);
  const editable = useCan(boardId, 'card.edit');
  const [sort, setSort] = useState<SortState | null>(null);
  const memberIds = useMemo(() => [...new Set(cards.flatMap((c) => c.memberIds))], [cards]);
  const people = useMembers(memberIds);
  const rows = useMemo(() => (board ? sortCards(cards, sort, board, lists) : []), [cards, sort, board, lists]);
  if (!board) return null;

  const columns: Column[] = [
    { key: 'list', label: 'Liste' },
    { key: 'labels', label: 'Étiquettes' },
    { key: 'members', label: 'Membres' },
    { key: 'due', label: 'Échéance' },
    ...board.customFields.map((f) => ({ key: `cf:${f.id}` as const, label: f.name || 'Champ' })),
  ];
  const onSort = (key: SortKey) => setSort((s) => nextSort(s, key));

  if (rows.length === 0) {
    const filtering = isFilterActive(filter);
    return (
      <div className={styles.centered}>
        <EmptyState
          tone="glass"
          icon={filtering ? <FilterX /> : <Table2 />}
          title={filtering ? 'Aucune carte ne correspond aux filtres' : 'Aucune carte pour le moment'}
          description={filtering ? `${count.total} carte${count.total > 1 ? 's' : ''} masquée${count.total > 1 ? 's' : ''} par les filtres.` : 'Ajoutez des cartes dans la vue Tableau : elles apparaîtront ici, une par ligne.'}
          actions={
            filtering ? (
              <Button variant="glass" onClick={() => actions.clearFilter(boardId)}>
                Effacer les filtres
              </Button>
            ) : (
              <Button variant="glass" onClick={() => actions.setBoardView(boardId, 'board')}>
                Aller à la vue Tableau
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.panel} data-surface="solid">
        <div className={styles.scroller} tabIndex={0} role="region" aria-label={`Table des cartes de « ${board.title} »`}>
          <table className={styles.table}>
            <thead>
              <tr>
                <SortHeader column={{ key: 'title', label: 'Carte', className: styles.titleHead }} sort={sort} onSort={onSort} />
                {columns.map((c) => (
                  <SortHeader key={c.key} column={c} sort={sort} onSort={onSort} />
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((card) => (
                <Row key={card.id} card={card} board={board} lists={lists} people={people} editable={editable} />
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.footer} role="status">
          {rows.length} carte{rows.length > 1 ? 's' : ''}
          {count.matching < count.total ? ` sur ${count.total} (filtrées)` : ''}
          {sort ? (
            <button type="button" className={styles.resetSort} onClick={() => setSort(null)}>
              Revenir à l’ordre du tableau
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
