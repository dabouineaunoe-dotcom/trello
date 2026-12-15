import { CalendarDays, Columns3, Filter, Plus, Star, Table2 } from 'lucide-react';
import styles from './BoardPage.module.css';
import { routeHash } from '@/app/router';
// Styles de référence des listes et des cartes : à recopier dans vos modules (DESIGN.md § 7).
import s from '@/app/UiKit/specimen.module.css';
import { FilterPopover } from '@/features/search/FilterPopover';
import { CalendarView } from '@/features/views/CalendarView';
import { TableView } from '@/features/views/TableView';
import { actions, selectBoardView, selectIsStarred, useBoard, useBoardLists, useListCards, useStore } from '@/store';
import type { BoardViewKind, List } from '@/types';
import { Button, IconButton, LabelChip, Popover, Tabs, cx, usePopover, type TabItem } from '@/ui';

const VIEWS: TabItem<BoardViewKind>[] = [
  { id: 'board', label: 'Tableau', icon: <Columns3 /> },
  { id: 'table', label: 'Table', icon: <Table2 /> },
  { id: 'calendar', label: 'Calendrier', icon: <CalendarDays /> },
];

/**
 * RENDU PROVISOIRE (équipe Tableau) — en-tête et listes en lecture seule.
 * Le fond du tableau est peint par l'AppShell : cette page reste transparente.
 */
export function BoardPage({ boardId }: { boardId: string }) {
  const board = useBoard(boardId);
  const lists = useBoardLists(boardId);
  const view = useStore((st) => selectBoardView(st, boardId));
  const starred = useStore((st) => selectIsStarred(st, boardId));
  const filter = usePopover();
  if (!board) return null;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{board.title}</h1>
        <IconButton
          variant="glass"
          label={starred ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          icon={<Star className={starred ? styles.starOn : undefined} />}
          pressed={starred}
          onClick={() => actions.toggleStar(boardId)}
        />
        <span className={styles.spacer} />
        <Tabs items={VIEWS} value={view} onChange={(v) => actions.setBoardView(boardId, v)} ariaLabel="Vue du tableau" variant="glass" iconOnlyOnMobile />
        <Button {...filter.triggerProps} variant="glass" iconLeft={<Filter />}>
          Filtrer
        </Button>
        <Popover open={filter.open} onClose={filter.close} anchorRef={filter.anchorRef} title="Filtrer les cartes" placement="bottom-end">
          <FilterPopover boardId={boardId} />
        </Popover>
      </header>

      {view === 'table' ? <TableView boardId={boardId} /> : null}
      {view === 'calendar' ? <CalendarView boardId={boardId} /> : null}
      {view === 'board' ? (
        <div className={s.canvas}>
          {lists.map((list) => (
            <ListColumn key={list.id} list={list} labels={board.labels} />
          ))}
          <button type="button" className={s.addList} disabled>
            <Plus aria-hidden /> Ajouter une liste
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ListColumn({ list, labels }: { list: List; labels: { id: string; name: string; color: string; shade: string }[] }) {
  const cards = useListCards(list.id);
  return (
    <section className={s.list} data-surface="solid" aria-label={list.title}>
      <header className={s.listHeader}>
        <h2 className={s.listTitle}>{list.title}</h2>
        <span className={s.listCount}>{cards.length}</span>
      </header>
      <div className={s.cards}>
        {cards.map((card) => (
          <a key={card.id} href={routeHash({ name: 'card', cardId: card.id })} className={cx(s.card, card.dueComplete && s.cardDone)}>
            <div className={s.cardBody}>
              {card.labelIds.length > 0 ? (
                <div className={s.cardLabels}>
                  {labels
                    .filter((l) => card.labelIds.includes(l.id))
                    .map((l) => (
                      <LabelChip key={l.id} color={l.color} shade={l.shade} name={l.name} size="sm" />
                    ))}
                </div>
              ) : null}
              <div className={s.cardTitle}>{card.title}</div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
