import { Search } from 'lucide-react';
import styles from './GlobalSearch.module.css';

/**
 * RENDU PROVISOIRE (équipe Vues) — recherche globale. Montée par l'AppShell dans la barre haute
 * (≥ 640 px) et dans une modale plein écran sur mobile (onglet « Recherche »).
 * Le champ s'habille avec les variables `--search-*` fournies par la barre haute.
 */
export function GlobalSearch() {
  return (
    <label className={styles.search}>
      <Search aria-hidden />
      <input type="search" className={styles.input} placeholder="Rechercher des cartes, des tableaux" aria-label="Rechercher" />
      <kbd className={styles.kbd} aria-hidden>
        /
      </kbd>
    </label>
  );
}
