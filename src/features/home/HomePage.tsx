import { Plus, Sparkles } from 'lucide-react';
import styles from './HomePage.module.css';
import { navigate, routeHash } from '@/app/router';
import { appUi } from '@/app/uiStore';
import { backgroundStyle } from '@/lib/backgrounds';
import { actions, selectCanCreateBoard, selectOpenBoards, useStore } from '@/store';
import { Button, EmptyState } from '@/ui';

/**
 * RENDU PROVISOIRE (équipe Tableau) — accueil : grille des tableaux et état vide.
 * À faire : sections Favoris / Récents / Tous / Fermés, étoile au survol, import.
 */
export function HomePage() {
  const boards = useStore(selectOpenBoards);
  const canCreate = useStore(selectCanCreateBoard);

  if (boards.length === 0) {
    return (
      <div className={styles.empty}>
        <EmptyState
          headingLevel={2}
          title="Votre premier tableau commence ici"
          description="Un tableau rassemble des listes et des cartes : de quoi suivre un projet du premier jet à la livraison. Partez d’une page blanche ou d’un exemple à explorer."
          actions={
            <>
              <Button variant="primary" size="lg" iconLeft={<Plus />} disabled={!canCreate} onClick={appUi.openCreateBoard}>
                Créer un tableau
              </Button>
              <Button
                size="lg"
                iconLeft={<Sparkles />}
                disabled={!canCreate}
                onClick={() => {
                  const id = actions.loadExample();
                  if (id) navigate({ name: 'board', boardId: id });
                }}
              >
                Charger un exemple
              </Button>
            </>
          }
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1 className={styles.title}>Vos tableaux</h1>
        <ul className={styles.grid}>
          {boards.map((board) => (
            <li key={board.id}>
              <a href={routeHash({ name: 'board', boardId: board.id })} className={styles.tile} style={backgroundStyle(board.background)}>
                <span className={styles.tileTitle}>{board.title}</span>
              </a>
            </li>
          ))}
          <li>
            <button type="button" className={styles.newTile} disabled={!canCreate} onClick={appUi.openCreateBoard}>
              <Plus aria-hidden />
              Créer un tableau
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
