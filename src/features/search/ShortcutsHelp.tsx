import { useEffect } from 'react';
import styles from './ShortcutsHelp.module.css';
import { appUi, useAppUi } from '@/app/uiStore';
import { Kbd, Modal, openLayerCount } from '@/ui';

const SHORTCUTS: [key: string, action: string][] = [
  ['/', 'Rechercher'],
  ['n', 'Nouvelle carte'],
  ['f', 'Filtrer les cartes'],
  ['q', 'Mes cartes'],
  ['e', 'Édition rapide de la carte survolée'],
  ['l', 'Étiquettes'],
  ['d', 'Dates'],
  ['m', 'Membres'],
  ['c', 'Archiver la carte survolée'],
  ['Échap', 'Fermer'],
  ['?', 'Afficher cette aide'],
];

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * RENDU PROVISOIRE (équipe Vues) — aide des raccourcis clavier. Montée une fois par l'AppShell ;
 * s'ouvre avec `?` ou `appUi.openShortcuts()` (menu du compte).
 */
export function ShortcutsHelp() {
  const open = useAppUi((s) => s.shortcutsOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '?' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target) || openLayerCount() > 0) return;
      event.preventDefault();
      appUi.openShortcuts();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <Modal open={open} onClose={appUi.closeShortcuts} title="Raccourcis clavier" size="sm">
      <dl className={styles.list}>
        {SHORTCUTS.map(([key, action]) => (
          <div key={key} className={styles.row}>
            <dt>{action}</dt>
            <dd>
              <Kbd>{key}</Kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
