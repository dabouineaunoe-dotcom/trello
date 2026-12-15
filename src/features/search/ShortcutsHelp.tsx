import { useEffect } from 'react';
import { isTyping, requestSearch } from './searchBus';
import styles from './ShortcutsHelp.module.css';
import { appUi, useAppUi } from '@/app/uiStore';
import { Kbd, Modal, openLayerCount } from '@/ui';

const GROUPS: { title: string; items: [keys: string[], action: string][] }[] = [
  {
    title: 'Partout',
    items: [
      [['/'], 'Rechercher des cartes et des tableaux'],
      [['q'], 'Mes cartes'],
      [['?'], 'Afficher cette aide'],
      [['Échap'], 'Fermer le panneau ou la fenêtre'],
    ],
  },
  {
    title: 'Sur un tableau',
    items: [
      [['n'], 'Nouvelle carte'],
      [['f'], 'Filtrer les cartes'],
    ],
  },
  {
    title: 'Sur la carte survolée',
    items: [
      [['e'], 'Édition rapide'],
      [['l'], 'Étiquettes'],
      [['d'], 'Dates'],
      [['m'], 'Membres'],
      [['c'], 'Archiver'],
    ],
  },
  {
    title: 'Dans la recherche',
    items: [
      [['↑', '↓'], 'Parcourir les résultats'],
      [['Entrée'], 'Ouvrir le résultat'],
    ],
  },
];

/**
 * Aide des raccourcis clavier (`?`) et raccourcis globaux `/` (rechercher) et `q` (mes cartes).
 * Montée une fois par l'AppShell ; s'ouvre aussi avec `appUi.openShortcuts()`. Les raccourcis
 * s'abstiennent pendant une saisie ou quand un calque (popover, modale) est ouvert.
 */
export function ShortcutsHelp() {
  const open = useAppUi((s) => s.shortcutsOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isTyping(event.target) || openLayerCount() > 0) return;
      if (event.key === '?') appUi.openShortcuts();
      else if (event.key === '/') requestSearch('query');
      else if (event.key === 'q' || event.key === 'Q') requestSearch('mine');
      else return;
      event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <Modal open={open} onClose={appUi.closeShortcuts} title="Raccourcis clavier" size="sm">
      <div className={styles.groups}>
        {GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className={styles.groupTitle}>{group.title}</h3>
            <dl className={styles.list}>
              {group.items.map(([keys, action]) => (
                <div key={action} className={styles.row}>
                  <dt>{action}</dt>
                  <dd className={styles.keys}>
                    {keys.map((key) => (
                      <Kbd key={key}>{key}</Kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
