import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronsLeftRight, Plus } from 'lucide-react';
import { Fragment, memo, type CSSProperties, type KeyboardEventHandler } from 'react';
import { CardComposer } from './CardComposer';
import { ListHeader } from './ListHeader';
import styles from './ListColumn.module.css';
import { boardUi, useBoardUi } from '../boardUi';
import { SortableCard } from '../card/SortableCard';
import { listDndId } from '../dnd/dndLogic';
import { isLabelColor } from '@/lib/colors';
import { actions, useListCollapsed } from '@/store';
import type { Board, Card, List } from '@/types';
import { cx } from '@/ui';

export interface ListColumnProps {
  list: List;
  board: Board;
  cards: readonly Card[];
  /** Nombre de cartes de la liste sans filtre (compteur « 3 / 8 »). */
  total: number;
  canEditBoard: boolean;
  canEditCards: boolean;
  /** Une carte survole cette liste pendant un glisser. */
  dropTarget?: boolean;
}

/** Une liste du tableau : en-tête, cartes déplaçables, ajout de cartes (DESIGN § 7.1). */
export const ListColumn = memo(function ListColumn({ list, board, cards, total, canEditBoard, canEditCards, dropTarget = false }: ListColumnProps) {
  const sortable = useSortable({
    id: listDndId(list.id),
    data: { type: 'list' },
    disabled: !canEditBoard,
    attributes: { roleDescription: 'liste déplaçable' },
  });
  const collapsed = useListCollapsed(list.id);
  const composer = useBoardUi((s) => (s.composer?.listId === list.id ? s.composer.position : null));
  const composerAfter = useBoardUi((s) => (s.composer?.listId === list.id ? (s.composer.afterCardId ?? null) : null));
  // Formulaire « sous la carte » : seulement si cette carte est affichée (sinon, en bas).
  const afterId = composerAfter && cards.some((c) => c.id === composerAfter) ? composerAfter : null;
  const accent = list.color && isLabelColor(list.color) ? list.color : null;
  const style: CSSProperties = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    ...(accent ? ({ '--list-accent': `var(--label-${accent}-base)` } as CSSProperties) : {}),
  };
  const filtered = cards.length !== total;
  const countText = filtered ? `${cards.length} sur ${total} cartes` : `${total} carte${total > 1 ? 's' : ''}`;
  const { onKeyDown: keyListener, ...pointerListeners } = sortable.listeners ?? {};
  const onKeyDown = keyListener as KeyboardEventHandler<HTMLElement> | undefined;
  const { role: _role, 'aria-pressed': _pressed, ...attributes } = sortable.attributes;

  if (collapsed) {
    return (
      <section
        ref={(el) => {
          sortable.setNodeRef(el);
          sortable.setActivatorNodeRef(el);
        }}
        className={cx(styles.list, styles.collapsed, accent && styles.colored, sortable.isDragging && styles.ghost, dropTarget && styles.dropTarget)}
        style={style}
        data-surface="solid"
        aria-label={`Liste ${list.title} (repliée), ${countText}`}
        {...attributes}
        onKeyDown={onKeyDown}
        {...pointerListeners}
      >
        <button type="button" className={styles.expand} onClick={() => actions.setListCollapsed(list.id, false)} aria-label={`Déplier la liste ${list.title}`}>
          <ChevronsLeftRight aria-hidden />
        </button>
        <h2 className={styles.verticalTitle}>{list.title}</h2>
        <span className={styles.count}>{filtered ? `${cards.length}/${total}` : total}</span>
      </section>
    );
  }

  return (
    <section
      ref={(el) => {
        sortable.setNodeRef(el);
        sortable.setActivatorNodeRef(el);
      }}
      className={cx(styles.list, accent && styles.colored, sortable.isDragging && styles.ghost, dropTarget && styles.dropTarget)}
      style={style}
      data-surface="solid"
      data-list-id={list.id}
      aria-label={`Liste ${list.title}, ${countText}`}
      {...attributes}
      onKeyDown={onKeyDown}
    >
      <ListHeader list={list} board={board} countText={filtered ? `${cards.length}/${total}` : String(total)} canEditBoard={canEditBoard} canEditCards={canEditCards} dragListeners={pointerListeners} />
      <div className={styles.cards}>
        {composer === 'top' ? <CardComposer listId={list.id} position="top" /> : null}
        <SortableContext id={list.id} items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <Fragment key={card.id}>
              <SortableCard card={card} board={board} canEdit={canEditCards} />
              {afterId === card.id ? <CardComposer listId={list.id} position="bottom" afterCardId={card.id} /> : null}
            </Fragment>
          ))}
        </SortableContext>
        {composer === 'bottom' && !afterId ? <CardComposer listId={list.id} position="bottom" /> : null}
      </div>
      {canEditCards && composer !== 'bottom' ? (
        <footer className={styles.footer}>
          <button type="button" className={styles.addCard} onClick={() => boardUi.openComposer(list.id, 'bottom')}>
            <Plus aria-hidden />
            Ajouter une carte
          </button>
        </footer>
      ) : null}
    </section>
  );
});
