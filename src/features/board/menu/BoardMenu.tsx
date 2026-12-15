import { Activity, Archive, ArchiveRestore, ChevronLeft, Copy, Download, Info, Palette, SlidersHorizontal, Tag, Trash2, Users, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AboutSection } from './AboutSection';
import { ActivitySection } from './ActivitySection';
import { ArchivedSection } from './ArchivedSection';
import { BackgroundSection } from './BackgroundSection';
import styles from './BoardMenu.module.css';
import { CopySection } from './CopySection';
import { ExportSection } from './ExportSection';
import { FieldsSection } from './FieldsSection';
import { LabelsSection } from './LabelsSection';
import { MembersSection } from './MembersSection';
import { boardUi, useBoardUi } from '../boardUi';
import { usePerms } from '../usePerms';
import { navigate } from '@/app/router';
import { actions } from '@/store';
import type { Board } from '@/types';
import { ConfirmDialog, IconButton } from '@/ui';
import { useLayer } from '@/ui/utils/useLayer';

type Section = 'about' | 'background' | 'labels' | 'fields' | 'members' | 'activity' | 'archived' | 'copy' | 'export';

const SECTIONS: Record<Section, { label: string; icon: ReactNode; Body: (props: { board: Board }) => JSX.Element; admin?: boolean }> = {
  about: { label: 'À propos de ce tableau', icon: <Info />, Body: AboutSection },
  background: { label: 'Changer le fond', icon: <Palette />, Body: BackgroundSection, admin: true },
  labels: { label: 'Étiquettes', icon: <Tag />, Body: LabelsSection },
  fields: { label: 'Champs personnalisés', icon: <SlidersHorizontal />, Body: FieldsSection },
  members: { label: 'Membres et rôles', icon: <Users />, Body: MembersSection },
  activity: { label: 'Activité', icon: <Activity />, Body: ActivitySection },
  archived: { label: 'Éléments archivés', icon: <Archive />, Body: ArchivedSection },
  copy: { label: 'Copier le tableau', icon: <Copy />, Body: CopySection },
  export: { label: 'Exporter en JSON', icon: <Download />, Body: ExportSection },
};

const isSection = (value: string | null): value is Section => value !== null && value in SECTIONS;

/** Menu du tableau : panneau latéral à droite (plein écran sur mobile). Échap le ferme. */
export function BoardMenu({ board }: { board: Board }) {
  const open = useBoardUi((s) => s.menuOpen);
  return open ? <BoardMenuPanel board={board} /> : null;
}

function BoardMenuPanel({ board }: { board: Board }) {
  const initial = useBoardUi((s) => s.menuSection);
  const [section, setSection] = useState<Section | null>(isSection(initial) ? initial : null);
  const [confirm, setConfirm] = useState<'close' | 'delete' | null>(null);
  const perms = usePerms(board.id);
  const panelRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useLayer(confirm === null, panelRef, {
    onEscape: () => (section ? setSection(null) : boardUi.closeMenu()),
    // Clic hors du panneau : il se ferme (sauf sur ses propres déclencheurs, qui le rouvrent).
    onOutside: (target) => {
      if (target instanceof Element && target.closest('[data-board-menu-trigger]')) return;
      boardUi.closeMenu();
    },
  });

  useEffect(() => {
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
    };
  }, []);
  useEffect(() => headingRef.current?.focus(), [section]);

  const current = section ? SECTIONS[section] : null;
  const Body = current?.Body;

  return (
    <aside ref={panelRef} className={styles.panel} aria-labelledby="board-menu-title" data-surface="solid">
      <header className={styles.header}>
        {section ? <IconButton size="sm" icon={<ChevronLeft />} label="Retour au menu" onClick={() => setSection(null)} className={styles.back} /> : null}
        <h2 id="board-menu-title" ref={headingRef} tabIndex={-1} className={styles.title}>
          {current ? current.label : 'Menu'}
        </h2>
        <IconButton size="sm" icon={<X />} label="Fermer le menu" onClick={boardUi.closeMenu} />
      </header>
      <div className={styles.body}>
        {Body ? (
          <Body board={board} />
        ) : (
          <nav aria-label="Menu du tableau">
            <ul className={styles.nav}>
              {(Object.keys(SECTIONS) as Section[])
                .filter((s) => !SECTIONS[s].admin || perms.admin)
                .map((s) => (
                  <li key={s}>
                    <button type="button" className={styles.navItem} onClick={() => setSection(s)}>
                      {SECTIONS[s].icon}
                      <span>{SECTIONS[s].label}</span>
                    </button>
                  </li>
                ))}
            </ul>
            {perms.admin ? (
              <ul className={styles.nav}>
                <li>
                  {board.closed ? (
                    <button type="button" className={styles.navItem} onClick={() => actions.reopenBoard(board.id)}>
                      <ArchiveRestore />
                      <span>Rouvrir le tableau</span>
                    </button>
                  ) : (
                    <button type="button" className={styles.navItem} onClick={() => setConfirm('close')}>
                      <Archive />
                      <span>Fermer le tableau…</span>
                    </button>
                  )}
                </li>
                <li>
                  <button type="button" className={styles.navDanger} onClick={() => setConfirm('delete')}>
                    <Trash2 />
                    <span>Supprimer définitivement…</span>
                  </button>
                </li>
              </ul>
            ) : null}
          </nav>
        )}
      </div>
      <ConfirmDialog
        open={confirm === 'close'}
        title="Fermer ce tableau ?"
        message="Il quittera la liste de vos tableaux et passera en lecture seule. Vous pourrez le rouvrir depuis l’accueil (« Tableaux fermés »)."
        confirmLabel="Fermer le tableau"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          actions.closeBoard(board.id);
          boardUi.closeMenu();
        }}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        tone="danger"
        title={`Supprimer « ${board.title} » ?`}
        message="Le tableau, ses listes, ses cartes, ses pièces jointes et son activité seront supprimés pour tous ses membres."
        confirmLabel="Supprimer définitivement"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          boardUi.closeMenu();
          navigate({ name: 'home' });
          actions.deleteBoard(board.id);
        }}
      />
    </aside>
  );
}
