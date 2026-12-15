import type { HTMLAttributes, ReactNode } from 'react';
import styles from './Badge.module.css';
import { cx } from '../utils/cx';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Couleur sémantique. Échéances : `danger` en retard, `warning` bientôt, `success` terminée. */
  tone?: BadgeTone;
  /** `soft` fond teinté (défaut) · `solid` fond plein · `plain` sans fond (badges du recto de carte). */
  variant?: 'soft' | 'solid' | 'plain';
  /** Icône avant le texte (lucide 12–14 px). */
  icon?: ReactNode;
  /** `sm` 20 px (recto de carte) · `md` 24 px (défaut). */
  size?: 'sm' | 'md';
  children?: ReactNode;
}

/**
 * Petite information d'état : échéance, compteur, statut. La couleur n'est jamais le seul
 * signal : toujours une icône ou un texte.
 */
export function Badge({ tone = 'neutral', variant = 'soft', icon, size = 'md', className, children, ...rest }: BadgeProps) {
  return (
    <span className={cx(styles.badge, styles[tone], styles[variant], styles[size], className)} {...rest}>
      {icon ? <span className={styles.icon}>{icon}</span> : null}
      {children}
    </span>
  );
}

export interface KbdProps {
  children: ReactNode;
}

/** Touche de clavier (aide des raccourcis, indices dans les menus). */
export function Kbd({ children }: KbdProps) {
  return <kbd className={styles.kbd}>{children}</kbd>;
}
