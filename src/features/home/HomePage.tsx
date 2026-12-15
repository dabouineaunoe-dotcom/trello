import { Clock, FileJson, LayoutGrid, Plus, Sparkles, Star, Upload } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { BoardSection } from './BoardSection';
import { ClosedBoards } from './ClosedBoards';
import styles from './HomePage.module.css';
import { useImportBoard } from './useImportBoard';
import { navigate } from '@/app/router';
import { appUi } from '@/app/uiStore';
import { actions, useCanCreateBoard, useClosedBoards, useOpenBoards, useRecentBoards, useStarredBoards } from '@/store';
import { Button, EmptyState, cx } from '@/ui';

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files');

/** Accueil : favoris, récents, tous les tableaux, tableaux fermés ; création et import (choisi ou déposé). */
export function HomePage() {
  const open = useOpenBoards();
  const closed = useClosedBoards();
  const starred = useStarredBoards();
  const recent = useRecentBoards();
  const canCreate = useCanCreateBoard();
  const importer = useImportBoard();
  const [dropping, setDropping] = useState(false);
  const depth = useRef(0);

  const drop = {
    onDragEnter: (e: DragEvent) => {
      if (!canCreate || !hasFiles(e)) return;
      depth.current += 1;
      setDropping(true);
    },
    onDragOver: (e: DragEvent) => {
      if (canCreate && hasFiles(e)) e.preventDefault();
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDropping(false);
    },
    onDrop: (e: DragEvent) => {
      if (!canCreate || !hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDropping(false);
      const file = e.dataTransfer.files[0];
      if (file) void importer.importFile(file);
    },
  };

  const importButton = (
    <Button size="lg" variant="ghost" iconLeft={<Upload />} disabled={!canCreate} loading={importer.busy} onClick={importer.choose}>
      Importer un export JSON
    </Button>
  );
  const example = (
    <Button
      size="lg"
      variant="secondary"
      iconLeft={<Sparkles />}
      disabled={!canCreate}
      onClick={() => {
        const id = actions.loadExample();
        if (id) navigate({ name: 'board', boardId: id });
      }}
    >
      Charger un exemple
    </Button>
  );

  const dropLayer = dropping ? (
    <div className={styles.dropLayer} aria-hidden>
      <div className={styles.dropCard}>
        <FileJson />
        <strong>Déposez l’export pour créer le tableau</strong>
        <span>Fichier .json exporté de Trello ou de Flowboard</span>
      </div>
    </div>
  ) : null;

  if (open.length === 0 && closed.length === 0) {
    return (
      <div className={cx(styles.page, styles.emptyPage)} {...drop}>
        {importer.input}
        <h1 className="visually-hidden">Accueil</h1>
        <EmptyState
          headingLevel={2}
          title="Votre premier tableau commence ici"
          description="Un tableau rassemble des listes et des cartes : de quoi suivre un projet du premier jet à la livraison. Partez d’une page blanche, d’un exemple, ou importez un export JSON (Trello ou Flowboard) — vous pouvez aussi le déposer ici."
          actions={
            <>
              <Button variant="primary" size="lg" iconLeft={<Plus />} disabled={!canCreate} onClick={appUi.openCreateBoard}>
                Créer un tableau
              </Button>
              {example}
              {importButton}
            </>
          }
        />
        {!canCreate ? <p className={styles.notice}>Vous devez être identifié et pouvoir modifier cette page pour créer un tableau.</p> : null}
        {dropLayer}
      </div>
    );
  }

  return (
    <div className={styles.page} {...drop}>
      {importer.input}
      <div className={styles.inner}>
        <header className={styles.hero}>
          <div>
            <h1 className={styles.title}>Vos tableaux</h1>
            <p className={styles.subtitle}>
              {open.length} tableau{open.length > 1 ? 'x' : ''} ouvert{open.length > 1 ? 's' : ''}
              {closed.length ? ` · ${closed.length} fermé${closed.length > 1 ? 's' : ''}` : ''}
              <span className={styles.dropHint}> · glissez un export JSON ici pour l’importer</span>
            </p>
          </div>
          <div className={styles.heroActions}>
            <Button variant="secondary" iconLeft={<Upload />} disabled={!canCreate} loading={importer.busy} onClick={importer.choose}>
              Importer
            </Button>
            <Button variant="primary" iconLeft={<Plus />} disabled={!canCreate} onClick={appUi.openCreateBoard}>
              Créer un tableau
            </Button>
          </div>
        </header>
        {starred.length > 0 ? <BoardSection id="home-starred" title="Favoris" icon={<Star />} boards={starred} /> : null}
        {recent.length > 0 ? <BoardSection id="home-recent" title="Récemment consultés" icon={<Clock />} boards={recent.slice(0, 4)} /> : null}
        <BoardSection id="home-all" title="Tous les tableaux" icon={<LayoutGrid />} boards={open} withCreate canCreate={canCreate} />
        {closed.length > 0 ? <ClosedBoards boards={closed} /> : null}
      </div>
      {dropLayer}
    </div>
  );
}
