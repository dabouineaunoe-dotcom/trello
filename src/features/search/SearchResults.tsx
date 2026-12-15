import { Clock, CornerDownLeft, LayoutGrid, SearchX, StickyNote, UserRoundCheck } from 'lucide-react';
import { itemKey, type SearchGroup, type SearchItem } from './searchItems';
import styles from './SearchResults.module.css';
import { backgroundStyle } from '@/lib/backgrounds';
import { dueStatus, formatDue } from '@/lib/dates';
import { useStore } from '@/store';
import type { Card } from '@/types';
import { Badge, Kbd, cx, type BadgeTone } from '@/ui';


const DUE_TONE: Record<string, BadgeTone> = { overdue: 'danger', soon: 'warning', complete: 'success' };

function CardRow({ card }: { card: Card }) {
  const board = useStore((s) => s.boards[card.boardId]);
  const list = useStore((s) => s.lists[card.listId]);
  const status = dueStatus(card);
  return (
    <>
      <span className={styles.icon} aria-hidden>
        <StickyNote />
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{card.title}</span>
        <span className={styles.meta}>
          {board?.title ?? 'Tableau'} · {list?.title ?? 'Liste'}
        </span>
      </span>
      {card.due ? (
        <Badge size="sm" variant={DUE_TONE[status] ? 'soft' : 'plain'} tone={DUE_TONE[status] ?? 'neutral'} icon={<Clock />} className={styles.badge}>
          {formatDue(card.due)}
        </Badge>
      ) : null}
    </>
  );
}

export interface SearchResultsProps {
  idBase: string;
  groups: SearchGroup[];
  activeKey: string | null;
  query: string;
  mine: boolean;
  onPick: (item: SearchItem) => void;
  onHover: (key: string) => void;
  onShowMine: () => void;
}

/** Résultats groupés (`role="listbox"`) de la recherche globale ; navigation clavier par l'appelant. */
export function SearchResults({ idBase, groups, activeKey, query, mine, onPick, onHover, onShowMine }: SearchResultsProps) {
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  if (!query.trim() && !mine) {
    return (
      <div className={styles.hint}>
        <p>Cherchez une carte par son titre ou sa description, ou un tableau par son nom.</p>
        <button type="button" className={styles.mineButton} onClick={onShowMine}>
          <UserRoundCheck aria-hidden /> Mes cartes <Kbd>q</Kbd>
        </button>
      </div>
    );
  }
  if (total === 0) {
    return (
      <div className={styles.empty} role="status">
        <SearchX aria-hidden />
        <p>{mine ? 'Aucune carte ne vous est assignée pour le moment.' : 'Aucun résultat. Essayez un autre mot.'}</p>
      </div>
    );
  }
  return (
    <div id={`${idBase}-list`} role="listbox" aria-label="Résultats de recherche" className={styles.list}>
      {groups.map((group, index) =>
        group.items.length === 0 ? null : (
          <div key={group.title} role="group" aria-labelledby={`${idBase}-g${index}`} className={styles.group}>
            <div id={`${idBase}-g${index}`} className={styles.groupTitle}>
              {group.title} <span className={styles.count}>{group.items.length}</span>
            </div>
            {group.items.map((item) => {
              const key = itemKey(item);
              const active = key === activeKey;
              return (
                <div
                  key={key}
                  id={`${idBase}-${key}`}
                  role="option"
                  aria-selected={active}
                  className={cx(styles.option, active && styles.active)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onPick(item)}
                  onMouseMove={() => onHover(key)}
                >
                  {item.kind === 'board' ? (
                    <>
                      <span className={styles.swatch} style={backgroundStyle(item.board.background)} aria-hidden>
                        <LayoutGrid />
                      </span>
                      <span className={styles.text}>
                        <span className={styles.title}>{item.board.title}</span>
                        <span className={styles.meta}>{item.board.closed ? 'Tableau fermé' : 'Tableau'}</span>
                      </span>
                    </>
                  ) : (
                    <CardRow card={item.card} />
                  )}
                  {active ? <CornerDownLeft className={styles.enter} aria-hidden /> : null}
                </div>
              );
            })}
          </div>
        ),
      )}
    </div>
  );
}
