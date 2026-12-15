import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';
import { Pencil } from 'lucide-react';
import type { CSSProperties, MouseEvent } from 'react';
import { CardBadges } from './CardBadges';
import { CardLabels } from './CardLabels';
import styles from './CardTile.module.css';
import { boardUi } from '../boardUi';
import { navigate, routeHash } from '@/app/router';
import { isLabelColor } from '@/lib/colors';
import { actions, useCoverImageUrl, useMe, useMembers } from '@/store';
import type { Board, Card } from '@/types';
import { AvatarStack, Checkbox, IconButton, cx } from '@/ui';

export interface CardTileDnd {
  setNodeRef: (el: HTMLElement | null) => void;
  setActivatorNodeRef: (el: HTMLElement | null) => void;
  listeners: DraggableSyntheticListeners;
  attributes: DraggableAttributes;
  style?: CSSProperties;
}

export interface CardTileProps {
  card: Card;
  board: Board;
  canEdit: boolean;
  /** `overlay` : « en main » (DragOverlay), incliné et soulevé ; `still` : aperçu sans interaction. */
  mode?: 'live' | 'overlay' | 'still';
  /** Emplacement d'origine pendant le glisser : silhouette en creux. */
  ghost?: boolean;
  dnd?: CardTileDnd;
}

const stop = (event: MouseEvent) => event.stopPropagation();

/** Recto d'une carte (DESIGN § 7.2). Clic = ouvre la carte (`#c-<id>`, la fenêtre est montée par le shell). */
export function CardTile({ card, board, canEdit, mode = 'live', ghost = false, dnd }: CardTileProps) {
  const overlay = mode === 'overlay';
  const passive = mode !== 'live';
  const me = useMe();
  const people = useMembers(card.memberIds);
  const coverUrl = useCoverImageUrl(card);
  const href = routeHash({ name: 'card', cardId: card.id });
  const cover = card.cover;
  const coverColor = cover?.kind === 'color' && isLabelColor(cover.value) ? cover.value : null;
  const full = cover?.size === 'full' && (coverColor !== null || coverUrl !== undefined);
  const members = card.memberIds.map((id) => people[id]).filter((p) => p !== undefined);
  const { role: _role, tabIndex: _tab, 'aria-pressed': _pressed, ...a11y } = dnd?.attributes ?? ({} as Partial<DraggableAttributes>);

  const open = (event: MouseEvent) => {
    if (passive || event.defaultPrevented || boardUi.justDragged()) return;
    if (event.target instanceof Element && event.target.closest('a')) return;
    navigate({ name: 'card', cardId: card.id });
  };

  return (
    <div
      ref={dnd?.setNodeRef}
      data-card-id={passive ? undefined : card.id}
      className={cx(styles.card, card.dueComplete && styles.done, ghost && styles.ghost, overlay && styles.overlay, full && styles.fullCard)}
      style={{ ...dnd?.style, ...(full && coverColor ? { background: `var(--label-${coverColor}-base)`, color: `var(--label-${coverColor}-base-fg)` } : {}) }}
      {...dnd?.listeners}
      onClick={open}
      onMouseEnter={passive ? undefined : () => boardUi.hover(card.id)}
      onMouseLeave={passive ? undefined : () => boardUi.hover(null)}
      onContextMenu={(event) => {
        if (!canEdit || passive) return;
        event.preventDefault();
        boardUi.openQuickEdit(card.id, 'main', { x: event.clientX, y: event.clientY });
      }}
    >
      {coverUrl ? (
        <img className={cx(styles.coverImage, full && styles.coverImageFull)} src={coverUrl} alt="" draggable={false} />
      ) : coverColor && !full ? (
        <div className={styles.cover} style={{ background: `var(--label-${coverColor}-base)` }} aria-hidden />
      ) : null}
      <div className={cx(styles.body, full && coverUrl && styles.bodyOnImage)}>
        {full ? null : <CardLabels board={board} labelIds={card.labelIds} interactive={!passive} />}
        <div className={styles.titleRow}>
          {canEdit && !full ? (
            <span className={cx(styles.check, card.dueComplete && styles.checkOn)} onClick={stop}>
              <Checkbox
                shape="round"
                size="sm"
                checked={card.dueComplete}
                aria-label={card.dueComplete ? 'Marquer comme non terminée' : 'Marquer comme terminée'}
                tabIndex={passive ? -1 : undefined}
                onChange={(done) => actions.setDueComplete(card.id, done)}
              />
            </span>
          ) : null}
          <a
            ref={dnd?.setActivatorNodeRef}
            href={href}
            className={styles.title}
            tabIndex={passive ? -1 : undefined}
            {...a11y}
            onFocus={() => boardUi.hover(card.id)}
            onClick={(event) => {
              if (boardUi.justDragged()) event.preventDefault();
            }}
          >
            {card.title}
          </a>
        </div>
        {full ? null : (
          <div className={styles.meta}>
            <CardBadges card={card} board={board} meId={me.id} />
            {members.length > 0 ? <AvatarStack people={members} size="sm" max={3} className={styles.avatars} /> : null}
          </div>
        )}
      </div>
      {canEdit && !passive ? (
        <IconButton
          className={styles.quick}
          size="sm"
          variant="subtle"
          icon={<Pencil />}
          label="Édition rapide"
          tooltip={false}
          onClick={(event) => {
            event.stopPropagation();
            boardUi.openQuickEdit(card.id);
          }}
          onMouseDown={stop}
          onTouchStart={(e) => e.stopPropagation()}
        />
      ) : null}
    </div>
  );
}
