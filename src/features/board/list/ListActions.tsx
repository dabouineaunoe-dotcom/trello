import { useState, type FormEvent } from 'react';
import styles from './ListActions.module.css';
import { LABEL_COLOR_NAMES } from '@/lib/colors';
import { actions, can, useBoardLists, useOpenBoards, type ListSort } from '@/store';
import { LABEL_COLORS, type Board, type List } from '@/types';
import { Button, ColorSwatch, Input, Select } from '@/ui';

export type ListScreen = 'copy' | 'move' | 'sort' | 'moveAll' | 'color';

interface ScreenProps {
  list: List;
  board: Board;
  onDone: () => void;
}

const SORTS: { id: ListSort; label: string }[] = [
  { id: 'createdDesc', label: 'Date de création (plus récentes d’abord)' },
  { id: 'createdAsc', label: 'Date de création (plus anciennes d’abord)' },
  { id: 'due', label: 'Échéance (la plus proche d’abord)' },
  { id: 'alpha', label: 'Ordre alphabétique' },
];

function CopyList({ list, onDone }: ScreenProps) {
  const [title, setTitle] = useState(list.title);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (actions.copyList(list.id, title.trim() || list.title)) onDone();
  };
  return (
    <form className={styles.stack} onSubmit={submit}>
      <Input label="Nom de la nouvelle liste" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
      <Button type="submit" variant="primary" fullWidth>
        Créer la copie
      </Button>
    </form>
  );
}

function MoveList({ list, board, onDone }: ScreenProps) {
  const boards = useOpenBoards().filter((b) => can(b.id, 'board.edit'));
  const [boardId, setBoardId] = useState(board.id);
  const lists = useBoardLists(boardId).filter((l) => l.id !== list.id);
  const current = useBoardLists(board.id).findIndex((l) => l.id === list.id);
  const [index, setIndex] = useState(Math.max(0, current));
  const safeIndex = Math.min(index, lists.length);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    actions.moveList(list.id, { index: safeIndex, ...(boardId !== board.id ? { boardId } : {}) }, { undoable: true });
    onDone();
  };
  return (
    <form className={styles.stack} onSubmit={submit}>
      <Select
        label="Tableau"
        value={boardId}
        onChange={(e) => {
          setBoardId(e.target.value);
          setIndex(e.target.value === board.id ? Math.max(0, current) : 0);
        }}
        options={boards.map((b) => ({ value: b.id, label: b.id === board.id ? `${b.title} (actuel)` : b.title }))}
      />
      <Select
        label="Position"
        value={String(safeIndex)}
        onChange={(e) => setIndex(Number(e.target.value))}
        options={Array.from({ length: lists.length + 1 }, (_, i) => ({ value: String(i), label: boardId === board.id && i === current ? `${i + 1} (actuelle)` : String(i + 1) }))}
      />
      <Button type="submit" variant="primary" fullWidth>
        Déplacer la liste
      </Button>
    </form>
  );
}

function SortList({ list, onDone }: ScreenProps) {
  return (
    <div className={styles.choices}>
      {SORTS.map((s) => (
        <Button
          key={s.id}
          variant="ghost"
          alignStart
          fullWidth
          onClick={() => {
            actions.sortList(list.id, s.id);
            onDone();
          }}
        >
          {s.label}
        </Button>
      ))}
    </div>
  );
}

function MoveAllCards({ list, board, onDone }: ScreenProps) {
  const lists = useBoardLists(board.id);
  return (
    <div className={styles.choices}>
      <p className={styles.hint}>Les cartes de « {list.title} » iront à la fin de la liste choisie.</p>
      {lists.map((l) => (
        <Button
          key={l.id}
          variant="ghost"
          alignStart
          fullWidth
          disabled={l.id === list.id}
          onClick={() => {
            actions.moveAllCards(list.id, l.id);
            onDone();
          }}
        >
          {l.id === list.id ? `${l.title} (actuelle)` : l.title}
        </Button>
      ))}
    </div>
  );
}

function ListColor({ list, onDone }: ScreenProps) {
  return (
    <div className={styles.stack}>
      <div className={styles.swatches}>
        {LABEL_COLORS.map((c) => (
          <ColorSwatch
            key={c}
            color={`var(--label-${c}-base)`}
            checkColor={`var(--label-${c}-base-fg)`}
            label={LABEL_COLOR_NAMES[c]}
            selected={list.color === c}
            onSelect={() => {
              actions.setListColor(list.id, c);
              onDone();
            }}
          />
        ))}
      </div>
      <Button
        variant="subtle"
        fullWidth
        disabled={!list.color}
        onClick={() => {
          actions.setListColor(list.id, null);
          onDone();
        }}
      >
        Retirer la couleur
      </Button>
    </div>
  );
}

const SCREENS: Record<ListScreen, (props: ScreenProps) => JSX.Element> = {
  copy: CopyList,
  move: MoveList,
  sort: SortList,
  moveAll: MoveAllCards,
  color: ListColor,
};

/** Écrans secondaires du menu de liste (contenu de popover). */
export function ListActions({ screen, ...props }: ScreenProps & { screen: ListScreen }) {
  const Screen = SCREENS[screen];
  return <Screen {...props} />;
}
