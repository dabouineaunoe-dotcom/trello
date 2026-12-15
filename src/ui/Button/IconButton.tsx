import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import styles from './IconButton.module.css';
import { Tooltip } from '../Tooltip/Tooltip';
import { cx } from '../utils/cx';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  /** Nom accessible, obligatoire. Sert aussi d'infobulle. */
  label: string;
  /** L'icône (lucide, 16–18 px). */
  icon: ReactNode;
  /** `ghost` (défaut) · `subtle` fond teinté · `solid` bordé · `glass` sur fond de tableau · `primary`. */
  variant?: 'ghost' | 'subtle' | 'solid' | 'glass' | 'primary';
  /** `sm` 28 px · `md` 32 px (défaut) · `lg` 40 px ; sur mobile 36 / 40 / 44 px. */
  size?: 'sm' | 'md' | 'lg';
  /** Bouton rond (défaut : carré arrondi). */
  round?: boolean;
  /** État enfoncé (bascule). */
  pressed?: boolean;
  /** `false` pour ne pas afficher d'infobulle (le nom accessible reste). */
  tooltip?: boolean;
  /** Raccourci clavier affiché dans l'infobulle. */
  shortcut?: string;
}

/** Bouton réduit à une icône, avec nom accessible et infobulle. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = 'ghost', size = 'md', round, pressed, tooltip = true, shortcut, className, type = 'button', ...rest },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      data-pressed={pressed || undefined}
      className={cx(styles.iconButton, styles[variant], styles[size], round && styles.round, className)}
      {...rest}
    >
      {icon}
    </button>
  );
  return tooltip ? (
    <Tooltip content={label} shortcut={shortcut} describe={false}>
      {button}
    </Tooltip>
  ) : (
    button
  );
});
