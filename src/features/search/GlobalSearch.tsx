import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import styles from './GlobalSearch.module.css';
import { onSearchRequest, takePendingSearch, type SearchMode } from './searchBus';
import { itemKey, type SearchGroup, type SearchItem } from './searchItems';
import { SearchResults } from './SearchResults';
import { navigate } from '@/app/router';
import { appUi } from '@/app/uiStore';
import { useMyCards, useSearch } from '@/store';
import { cx, useIsMobile } from '@/ui';

/**
 * Recherche globale (SPEC §5.6) : cartes et tableaux, résultats groupés, clavier (↑ ↓ Entrée
 * Échap), `/` pour focaliser, `q` pour « Mes cartes ». Montée dans la barre haute (≥ 640 px,
 * résultats en panneau déroulant) et dans la modale plein écran sur mobile (résultats en ligne).
 */
export function GlobalSearch() {
  const inline = useIsMobile();
  const idBase = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<SearchMode>('query');
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const found = useSearch(query, 12);
  const mine = useMyCards();
  const groups = useMemo<SearchGroup[]>(() => {
    if (mode === 'mine' && !query.trim()) return [{ title: 'Mes cartes', items: mine.slice(0, 30).map((card) => ({ kind: 'card', card })) }];
    return [
      { title: 'Cartes', items: found.cards.map((card) => ({ kind: 'card', card })) },
      { title: 'Tableaux', items: found.boards.map((board) => ({ kind: 'board', board })) },
    ];
  }, [mode, query, mine, found]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const activeIndex = flat.findIndex((item) => itemKey(item) === activeKey);
  const active = activeIndex >= 0 ? activeKey : flat[0] ? itemKey(flat[0]) : null;

  const focus = useCallback((next: SearchMode) => {
    setMode(next);
    if (next === 'mine') setQuery('');
    setActiveKey(null);
    setOpen(true);
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // Raccourcis `/` et `q` (voir ShortcutsHelp) ; sur mobile, demande gardée jusqu'au montage.
  useEffect(() => {
    if (inline) {
      const pending = takePendingSearch();
      if (pending) focus(pending);
      else inputRef.current?.focus();
      return undefined;
    }
    return onSearchRequest(focus);
  }, [inline, focus]);

  // Fermeture du panneau au clic extérieur (ordinateur).
  useEffect(() => {
    if (!open || inline) return undefined;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, inline]);

  const pick = (item: SearchItem) => {
    setOpen(false);
    setQuery('');
    setMode('query');
    inputRef.current?.blur();
    appUi.closeSearch();
    navigate(item.kind === 'board' ? { name: 'board', boardId: item.board.id } : { name: 'card', cardId: item.card.id });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (flat.length === 0) return;
      event.preventDefault();
      setOpen(true);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const next = flat[(Math.max(activeIndex, 0) + delta + flat.length) % flat.length];
      if (next) {
        const key = itemKey(next);
        setActiveKey(key);
        document.getElementById(`${idBase}-${key}`)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (event.key === 'Enter') {
      const item = flat.find((i) => itemKey(i) === active);
      if (item) {
        event.preventDefault();
        pick(item);
      }
    } else if (event.key === 'Escape' && !inline) {
      event.preventDefault();
      if (query || mode === 'mine') {
        setQuery('');
        setMode('query');
      } else {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
  };

  const showPanel = inline || open;
  const listId = `${idBase}-list`;

  return (
    <div ref={rootRef} className={cx(styles.root, inline && styles.inline)}>
      <label className={styles.search}>
        <Search aria-hidden />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active && flat.length > 0 ? `${idBase}-${active}` : undefined}
          className={styles.input}
          placeholder={mode === 'mine' ? 'Mes cartes — tapez pour chercher partout' : 'Rechercher des cartes, des tableaux'}
          aria-label="Rechercher"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setMode('query');
            setActiveKey(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {query ? (
          <button type="button" className={styles.clear} aria-label="Effacer la recherche" onClick={() => focus('query')}>
            <X aria-hidden />
          </button>
        ) : (
          <kbd className={styles.kbd} aria-hidden>
            /
          </kbd>
        )}
      </label>
      {showPanel ? (
        <div className={cx(styles.panel, inline && styles.panelInline)} data-surface="solid">
          <SearchResults
            idBase={idBase}
            groups={groups}
            activeKey={active}
            query={query}
            mine={mode === 'mine'}
            onPick={pick}
            onHover={setActiveKey}
            onShowMine={() => focus('mine')}
          />
        </div>
      ) : null}
    </div>
  );
}
