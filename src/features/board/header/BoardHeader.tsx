import { CalendarDays, Columns3, MoreHorizontal, Star, Table2, UserPlus } from 'lucide-react';
import { createElement } from 'react';
import styles from './BoardHeader.module.css';
import { FilterButton } from './FilterButton';
import { VISIBILITY, VISIBILITY_ORDER } from './visibility';
import { boardUi } from '../boardUi';
import { usePerms } from '../usePerms';
import { actions, useBoardView, useIsStarred, useMembers } from '@/store';
import type { Board, BoardViewKind } from '@/types';
import { AvatarStack, Button, IconButton, InlineEdit, Menu, Tabs, Tooltip, usePopover, type TabItem } from '@/ui';

const VIEWS: TabItem<BoardViewKind>[] = [
  { id: 'board', label: 'Tableau', icon: <Columns3 /> },
  { id: 'table', label: 'Table', icon: <Table2 /> },
  { id: 'calendar', label: 'Calendrier', icon: <CalendarDays /> },
];

/** En-tête du tableau (52 px, posé sur le fond) : titre, favori, visibilité, membres, filtre, vues, menu. */
export function BoardHeader({ board }: { board: Board }) {
  const perms = usePerms(board.id);
  const starred = useIsStarred(board.id);
  const view = useBoardView(board.id);
  const people = useMembers(board.memberIds);
  const visibility = usePopover('menu');
  const vis = VISIBILITY[board.visibility];
  const members = board.memberIds.map((id) => people[id]).filter((m) => m !== undefined);

  return (
    <header className={styles.header}>
      <div className={styles.identity}>
        <InlineEdit
          value={board.title}
          onSubmit={(title) => actions.updateBoard(board.id, { title })}
          ariaLabel="Titre du tableau"
          headingLevel={1}
          onGlass
          disabled={!perms.admin}
          maxLength={120}
          className={styles.title}
        />
        <IconButton
          variant="glass"
          label={starred ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          icon={<Star className={starred ? styles.starOn : undefined} />}
          pressed={starred}
          onClick={() => actions.toggleStar(board.id)}
        />
        {perms.admin ? (
          <>
            <IconButton {...visibility.triggerProps} variant="glass" icon={createElement(vis.icon)} label={`Visibilité : ${vis.label}`} />
            <Menu
              open={visibility.open}
              onClose={visibility.close}
              anchorRef={visibility.anchorRef}
              title="Visibilité"
              width={300}
              items={VISIBILITY_ORDER.map((v) => ({
                id: v,
                label: VISIBILITY[v].label,
                description: VISIBILITY[v].description,
                icon: createElement(VISIBILITY[v].icon),
                checked: board.visibility === v,
                onSelect: () => actions.updateBoard(board.id, { visibility: v }),
              }))}
            />
          </>
        ) : (
          <Tooltip content={`${vis.label} · ${vis.description}`}>
            <span className={styles.visibility} tabIndex={0} aria-label={`Visibilité : ${vis.label}`}>
              {createElement(vis.icon, { 'aria-hidden': true })}
            </span>
          </Tooltip>
        )}
        {board.closed ? <span className={styles.closedTag}>Fermé</span> : null}
      </div>

      <div className={styles.tools}>
        <button type="button" className={styles.members} data-board-menu-trigger onClick={() => boardUi.openMenu('members')} aria-label={`Membres du tableau (${members.length})`}>
          <AvatarStack people={members} size="sm" max={4} onGlass />
          {perms.admin ? <UserPlus className={styles.invite} aria-hidden /> : null}
        </button>
        <FilterButton boardId={board.id} />
        <Tabs items={VIEWS} value={view} onChange={(v) => actions.setBoardView(board.id, v)} ariaLabel="Vue du tableau" variant="glass" iconOnlyOnMobile idBase={`vue-${board.id}`} />
        <Button variant="glass" className={styles.menuLabel} iconLeft={<MoreHorizontal />} data-board-menu-trigger onClick={() => boardUi.openMenu()} aria-haspopup="dialog">
          Menu
        </Button>
        <IconButton variant="glass" className={styles.menuIcon} icon={<MoreHorizontal />} label="Menu du tableau" data-board-menu-trigger onClick={() => boardUi.openMenu()} />
      </div>
    </header>
  );
}
