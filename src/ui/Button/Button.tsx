import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import styles from './Button.module.css';
import { Spinner } from '../Spinner/Spinner';
import { cx } from '../utils/cx';

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger' | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * `primary` action principale (une par vue) · `secondary` bordée · `subtle` fond teinté neutre
   * (boutons de la colonne d'actions d'une carte) · `ghost` sans fond · `danger` destructrice ·
   * `glass` sur un fond de tableau.
   */
  variant?: ButtonVariant;
  /** `sm` 28 px · `md` 32 px (défaut) · `lg` 40 px. Sur mobile : 36 / 40 / 44 px. */
  size?: ButtonSize;
  /** Icône avant le libellé (lucide, 16 px). */
  iconLeft?: ReactNode;
  /** Icône après le libellé. */
  iconRight?: ReactNode;
  /** Affiche un spinner et désactive le bouton. */
  loading?: boolean;
  /** Occupe toute la largeur du parent. */
  fullWidth?: boolean;
  /** État enfoncé (bascule) : pose `aria-pressed` et le style actif. */
  pressed?: boolean;
  /** Aligne le contenu à gauche (boutons de menu latéral). */
  alignStart?: boolean;
}

/** Bouton d'action. `type="button"` par défaut. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', iconLeft, iconRight, loading = false, fullWidth, pressed, alignStart, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(styles.button, styles[variant], styles[size], fullWidth && styles.fullWidth, alignStart && styles.alignStart, className)}
      disabled={disabled || loading}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      data-pressed={pressed || undefined}
      {...rest}
    >
      {loading ? <Spinner size={14} label="" /> : iconLeft ? <span className={styles.icon}>{iconLeft}</span> : null}
      {children !== undefined && children !== null && children !== false ? <span className={styles.label}>{children}</span> : null}
      {iconRight ? <span className={styles.icon}>{iconRight}</span> : null}
    </button>
  );
});
