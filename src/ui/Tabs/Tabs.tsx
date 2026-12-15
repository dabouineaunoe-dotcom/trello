import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import styles from './Tabs.module.css';
import { cx } from '../utils/cx';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  /** Compteur discret après le libellé. */
  count?: number;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  items: readonly TabItem<T>[];
  /** Onglet actif. */
  value: T;
  onChange: (id: T) => void;
  /** Nom accessible du groupe (« Vue du tableau »). */
  ariaLabel: string;
  /**
   * `underline` (défaut) onglets de section · `segmented` sélecteur compact sur surface ·
   * `glass` sélecteur sur fond de tableau (Tableau · Table · Calendrier).
   */
  variant?: 'underline' | 'segmented' | 'glass';
  size?: 'sm' | 'md';
  /** Préfixe d'`id` : l'onglet porte `id="<idBase>-tab-<id>"` et contrôle `<idBase>-panel-<id>`. */
  idBase?: string;
  /** Masque les libellés sous 640 px quand une icône existe (le nom accessible reste). */
  iconOnlyOnMobile?: boolean;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Onglets (`role="tablist"`). Clavier : ← → (en boucle), Début / Fin ; l'onglet focalisé devient
 * actif. Le panneau est rendu par l'appelant (`role="tabpanel"`, `aria-labelledby`).
 */
export function Tabs<T extends string = string>({ items, value, onChange, ariaLabel, variant = 'underline', size = 'md', idBase, iconOnlyOnMobile, fullWidth, className }: TabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = items.filter((t) => !t.disabled);
    const index = enabled.findIndex((t) => t.id === value);
    let next: TabItem<T> | undefined;
    if (event.key === 'ArrowRight') next = enabled[(index + 1) % enabled.length];
    else if (event.key === 'ArrowLeft') next = enabled[(index - 1 + enabled.length) % enabled.length];
    else if (event.key === 'Home') next = enabled[0];
    else if (event.key === 'End') next = enabled[enabled.length - 1];
    if (!next) return;
    event.preventDefault();
    onChange(next.id);
    listRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`)?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cx(styles.tabs, styles[variant], styles[size], fullWidth && styles.fullWidth, iconOnlyOnMobile && styles.iconOnlyOnMobile, className)}
      onKeyDown={onKeyDown}
    >
      {items.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={idBase ? `${idBase}-tab-${tab.id}` : undefined}
            aria-controls={idBase ? `${idBase}-panel-${tab.id}` : undefined}
            aria-selected={selected}
            aria-label={tab.icon && iconOnlyOnMobile ? tab.label : undefined}
            tabIndex={selected ? 0 : -1}
            disabled={tab.disabled}
            data-tab={tab.id}
            className={cx(styles.tab, selected && styles.selected)}
            onClick={() => onChange(tab.id)}
          >
            {tab.icon ? <span className={styles.icon}>{tab.icon}</span> : null}
            <span className={styles.label}>{tab.label}</span>
            {tab.count !== undefined ? <span className={styles.count}>{tab.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
