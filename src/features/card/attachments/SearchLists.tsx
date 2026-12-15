import { LayoutGrid, Search, StickyNote } from 'lucide-react';
import { useMemo, useState } from 'react';
import p from '../pickers/pickers.module.css';
import styles from './Attachments.module.css';
import { backgroundStyle } from '@/lib/backgrounds';
import { foldText } from '@/lib/filters';
import { useBoard, useBoardCards, useList, useOpenBoards, useSearch } from '@/store';
import type { Board, Card } from '@/types';
import { Input } from '@/ui';

function CardOption({ card, onPick }: { card: Card; onPick: (id: string) => void }) {
  const list = useList(card.listId);
  const board = useBoard(card.boardId);
  return (
    <li>
      <button type="button" className={p.option} onClick={() => onPick(card.id)}>
        <StickyNote className={styles.optionIcon} aria-hidden />
        <span className={p.optionText}>
          <span className={p.optionTitle}>{card.title}</span>
          <span className={p.optionHint}>
            {board?.title ?? ''} · {list?.title ?? ''}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Recherche d'une carte (titre, description) ; sans requête : cartes du tableau courant. */
export function CardSearchList({ boardId, excludeIds, onPick }: { boardId: string; excludeIds: readonly string[]; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const results = useSearch(query, 30);
  const local = useBoardCards(boardId, false);
  const cards = (query.trim() ? results.cards : local).filter((c) => !excludeIds.includes(c.id)).slice(0, 12);
  return (
    <div className={p.stack}>
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une carte…" aria-label="Rechercher une carte" iconLeft={<Search />} data-autofocus />
      <span className={p.groupLabel}>{query.trim() ? 'Résultats' : 'Cartes de ce tableau'}</span>
      {cards.length === 0 ? (
        <p className={p.empty}>{query.trim() ? 'Aucune carte ne correspond.' : 'Aucune autre carte sur ce tableau.'}</p>
      ) : (
        <ul className={`${p.rows} ${p.scroll}`}>
          {cards.map((c) => (
            <CardOption key={c.id} card={c} onPick={onPick} />
          ))}
        </ul>
      )}
    </div>
  );
}

function BoardOption({ board, onPick }: { board: Board; onPick: (id: string) => void }) {
  return (
    <li>
      <button type="button" className={p.option} onClick={() => onPick(board.id)}>
        <span className={styles.boardSwatch} style={backgroundStyle(board.background)} aria-hidden>
          <LayoutGrid />
        </span>
        <span className={p.optionText}>
          <span className={p.optionTitle}>{board.title}</span>
        </span>
      </button>
    </li>
  );
}

/** Recherche d'un tableau ouvert et visible. */
export function BoardSearchList({ excludeIds, onPick }: { excludeIds: readonly string[]; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const boards = useOpenBoards();
  const shown = useMemo(() => {
    const q = foldText(query.trim());
    return boards.filter((b) => !excludeIds.includes(b.id) && (!q || foldText(b.title).includes(q)));
  }, [boards, excludeIds, query]);
  return (
    <div className={p.stack}>
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un tableau…" aria-label="Rechercher un tableau" iconLeft={<Search />} data-autofocus />
      {shown.length === 0 ? (
        <p className={p.empty}>Aucun tableau ne correspond.</p>
      ) : (
        <ul className={`${p.rows} ${p.scroll}`}>
          {shown.map((b) => (
            <BoardOption key={b.id} board={b} onPick={onPick} />
          ))}
        </ul>
      )}
    </div>
  );
}
