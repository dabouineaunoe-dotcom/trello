import type { DraggableSyntheticListeners } from '@dnd-kit/core';
import { Archive, ArchiveRestore, ArrowDownUp, ArrowRightLeft, ChevronsRightLeft, Copy, MoreHorizontal, MoveRight, Palette, PenLine, Plus } from 'lucide-react';
import { useRef, useState, type SyntheticEvent } from 'react';
import { ListActions, type ListScreen } from './ListActions';
import styles from './ListColumn.module.css';
import { boardUi } from '../boardUi';
import { actions } from '@/store';
import type { Board, List } from '@/types';
import { IconButton, InlineEdit, Menu, Popover, usePopover, type MenuItem } from '@/ui';

const SCREEN_TITLE: Record<ListScreen, string> = {
  copy: 'Copier la liste',
  move: 'Déplacer la liste',
  sort: 'Trier les cartes',
  moveAll: 'Déplacer toutes les cartes',
  color: 'Couleur de la liste',
};

/** Ne démarre pas de glisser depuis un champ en cours d'édition. */
function guardListeners(listeners: DraggableSyntheticListeners): Record<string, (event: SyntheticEvent) => void> {
  const out: Record<string, (event: SyntheticEvent) => void> = {};
  for (const [name, handler] of Object.entries(listeners ?? {})) {
    out[name] = (event) => {
      if (event.target instanceof Element && event.target.closest('textarea, input')) return;
      (handler as (e: SyntheticEvent) => void)(event);
    };
  }
  return out;
}

export interface ListHeaderProps {
  list: List;
  board: Board;
  countText: string;
  canEditBoard: boolean;
  canEditCards: boolean;
  dragListeners: DraggableSyntheticListeners;
}

export function ListHeader({ list, board, countText, canEditBoard, canEditCards, dragListeners }: ListHeaderProps) {
  const menu = usePopover('menu');
  const [screen, setScreen] = useState<ListScreen | null>(null);
  const headerRef = useRef<HTMLElement>(null);

  const rename = () => headerRef.current?.querySelector<HTMLButtonElement>('h2 button')?.click();
  const items: MenuItem[] = [
    ...(canEditCards
      ? ([
          { id: 'add', label: 'Ajouter une carte', icon: <Plus />, hint: 'N', onSelect: () => boardUi.openComposer(list.id, 'top') },
          { id: 'moveAll', label: 'Déplacer toutes les cartes…', icon: <ArrowRightLeft />, onSelect: () => setScreen('moveAll') },
        ] satisfies MenuItem[])
      : []),
    ...(canEditBoard
      ? ([
          { id: 'rename', label: 'Renommer', icon: <PenLine />, onSelect: () => setTimeout(rename, 0) },
          { id: 'copy', label: 'Copier la liste…', icon: <Copy />, onSelect: () => setScreen('copy') },
          { id: 'move', label: 'Déplacer la liste…', icon: <MoveRight />, onSelect: () => setScreen('move') },
          { id: 'sort', label: 'Trier par…', icon: <ArrowDownUp />, onSelect: () => setScreen('sort') },
          { id: 'color', label: 'Couleur de la liste…', icon: <Palette />, onSelect: () => setScreen('color') },
          { type: 'separator' },
          { id: 'archiveAll', label: 'Archiver toutes les cartes', icon: <ArchiveRestore />, onSelect: () => actions.archiveAllCards(list.id) },
          { id: 'archive', label: 'Archiver la liste', icon: <Archive />, onSelect: () => actions.archiveList(list.id) },
        ] satisfies MenuItem[])
      : []),
    // Le repli est une préférence d'affichage personnelle : disponible pour tous, observateurs compris.
    ...([
          ...(canEditBoard || canEditCards ? ([{ type: 'separator' }] satisfies MenuItem[]) : []),
          { id: 'collapse', label: 'Replier la liste', icon: <ChevronsRightLeft />, onSelect: () => actions.setListCollapsed(list.id, true) },
        ] satisfies MenuItem[]),
  ];

  return (
    <header ref={headerRef} className={styles.header} {...guardListeners(dragListeners)}>
      <InlineEdit
        value={list.title}
        onSubmit={(title) => actions.renameList(list.id, title)}
        ariaLabel="Titre de la liste"
        headingLevel={2}
        disabled={!canEditBoard}
        maxLength={160}
        className={styles.title}
      />
      <span className={styles.count} aria-hidden>
        {countText}
      </span>
      {items.length > 0 ? <IconButton {...menu.triggerProps} size="sm" icon={<MoreHorizontal />} label={`Actions de la liste ${list.title}`} tooltip={false} /> : null}
      <Menu open={menu.open} onClose={menu.close} anchorRef={menu.anchorRef} items={items} title="Actions de la liste" />
      <Popover
        open={screen !== null}
        onClose={() => setScreen(null)}
        anchorRef={menu.anchorRef}
        title={screen ? SCREEN_TITLE[screen] : undefined}
      >
        {screen ? <ListActions screen={screen} list={list} board={board} onDone={() => setScreen(null)} /> : null}
      </Popover>
    </header>
  );
}
