import { Check, Minus } from 'lucide-react';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import styles from './Checkbox.module.css';
import { cx } from '../utils/cx';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'size' | 'checked'> {
  checked: boolean;
  /** Reçoit le nouvel état. */
  onChange: (checked: boolean) => void;
  /** Libellé cliquable. Sans libellé, fournir `aria-label`. */
  label?: ReactNode;
  /** Texte secondaire sous le libellé. */
  description?: ReactNode;
  /** `square` (défaut) ou `round` : la pastille « terminée » des cartes (verte une fois cochée). */
  shape?: 'square' | 'round';
  /** État partiel (« certains sélectionnés »). */
  indeterminate?: boolean;
  /** `sm` 16 px · `md` 18 px (défaut) · `lg` 22 px. La zone cliquable fait toujours ≥ 40 px sur mobile. */
  size?: 'sm' | 'md' | 'lg';
  /** Barre le libellé quand la case est cochée (items de checklist). */
  strikeWhenChecked?: boolean;
}

/** Case à cocher (vrai `<input type="checkbox">`, donc Espace et formulaires fonctionnent). */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { checked, onChange, label, description, shape = 'square', indeterminate = false, size = 'md', strikeWhenChecked, className, id, disabled, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <label className={cx(styles.checkbox, styles[size], styles[shape], disabled && styles.disabled, className)} htmlFor={inputId}>
      <span className={styles.hit}>
        <input
          ref={(node) => {
            if (node) node.indeterminate = indeterminate && !checked;
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
          }}
          id={inputId}
          type="checkbox"
          className={styles.input}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          {...rest}
        />
        <span className={styles.box} aria-hidden>
          {indeterminate && !checked ? <Minus className={styles.mark} /> : <Check className={styles.mark} />}
        </span>
      </span>
      {label ? (
        <span className={styles.text}>
          <span className={cx(styles.label, strikeWhenChecked && checked && styles.struck)}>{label}</span>
          {description ? <span className={styles.description}>{description}</span> : null}
        </span>
      ) : null}
    </label>
  );
});

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked' | 'size'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Libellé cliquable. Sans libellé, fournir `aria-label`. */
  label?: ReactNode;
  /** Place le libellé à gauche et l'interrupteur à droite (lignes de réglages). */
  labelFirst?: boolean;
}

/** Interrupteur pour un réglage à effet immédiat (`role="switch"`). */
export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { checked, onChange, label, labelFirst, className, id, disabled, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <label className={cx(styles.switch, labelFirst && styles.labelFirst, disabled && styles.disabled, className)} htmlFor={inputId}>
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        role="switch"
        className={styles.input}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        {...rest}
      />
      <span className={styles.track} aria-hidden>
        <span className={styles.thumb} />
      </span>
      {label ? <span className={styles.label}>{label}</span> : null}
    </label>
  );
});
