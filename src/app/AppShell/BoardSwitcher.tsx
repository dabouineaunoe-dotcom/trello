import { ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BoardLinks } from './BoardLinks';
import styles from './BoardSwitcher.module.css';
import { selectOpenBoards, selectRecentBoards, selectStarredBoards, usePrefs, useStore } from '@/store';
import { Button, EmptyState, Input, Popover, usePopover } from '@/ui';

export interface BoardSwitcherProps {
  activeId?: string;
  /** Barre haute posée sur un fond de tableau. */
  glass: boolean;
}

/** Sélecteur de tableaux de la barre haute : recherche, favoris, récents, tous. */
export function BoardSwitcher({ activeId, glass }: BoardSwitcherProps) {
  const pop = usePopover();
  return (
    <>
      <Button {...pop.triggerProps} variant={glass ? 'glass' : 'ghost'} iconRight={<ChevronDown />} pressed={pop.open || undefined}>
        Tableaux
      </Button>
      <Popover open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} title="Tableaux" width={320} padded={false}>
        <SwitcherContent activeId={activeId} onNavigate={pop.close} />
      </Popover>
    </>
  );
}

function SwitcherContent({ activeId, onNavigate }: { activeId?: string; onNavigate: () => void }) {
  const [query, setQuery] = useState('');
  const open = useStore(selectOpenBoards);
  const starred = useStore(selectStarredBoards);
  const recent = useStore(selectRecentBoards);
  const starredIds = usePrefs().starredBoardIds;

  const q = query.trim().toLocaleLowerCase('fr');
  const matches = useMemo(() => (q ? open.filter((b) => b.title.toLocaleLowerCase('fr').includes(q)) : []), [open, q]);
  const common = { activeId, starredIds, onNavigate };

  if (open.length === 0) {
    return <EmptyState compact title="Aucun tableau" description="Créez votre premier tableau avec le bouton « Créer »." headingLevel={3} />;
  }

  return (
    <div className={styles.switcher}>
      <div className={styles.search}>
        <Input
          data-autofocus
          type="search"
          aria-label="Chercher un tableau"
          placeholder="Chercher un tableau"
          iconLeft={<Search />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className={styles.results}>
        {q ? (
          matches.length > 0 ? (
            <BoardLinks boards={matches} {...common} />
          ) : (
            <p className={styles.none}>Aucun tableau ne correspond à « {query.trim()} ».</p>
          )
        ) : (
          <>
            {starred.length > 0 ? (
              <section>
                <h3 className={styles.heading}>Favoris</h3>
                <BoardLinks boards={starred} {...common} />
              </section>
            ) : null}
            {recent.length > 0 ? (
              <section>
                <h3 className={styles.heading}>Récemment consultés</h3>
                <BoardLinks boards={recent.slice(0, 5)} {...common} />
              </section>
            ) : null}
            <section>
              <h3 className={styles.heading}>Tous les tableaux</h3>
              <BoardLinks boards={open} {...common} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
