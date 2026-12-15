import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Field } from './Field';
import styles from './Field.module.css';
import { cx } from '../utils/cx';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Libellé visible. Sans libellé, fournir `aria-label`. */
  label?: ReactNode;
  /** Aide sous le champ. */
  hint?: ReactNode;
  /** Message d'erreur : passe le champ en état invalide. */
  error?: ReactNode;
  /** Icône ou préfixe à gauche. */
  iconLeft?: ReactNode;
  /** Élément à droite (bouton d'effacement, unité, raccourci). */
  trailing?: ReactNode;
  /** `sm` 28 px · `md` 32 px (défaut) · `lg` 40 px ; sur mobile 36 / 40 / 44 px. */
  size?: 'sm' | 'md' | 'lg';
  /** Classe du conteneur extérieur. */
  wrapperClassName?: string;
}

/** Champ de saisie sur une ligne. La `ref` pointe l'`<input>`. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, iconLeft, trailing, size = 'md', wrapperClassName, className, id, disabled, required, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-msg`;
  const control = (
    <div className={cx(styles.control, styles[size], error ? styles.invalid : undefined, disabled && styles.disabled, !label && wrapperClassName)}>
      {iconLeft ? <span className={styles.adornment}>{iconLeft}</span> : null}
      <input
        ref={ref}
        id={inputId}
        className={cx(styles.native, className)}
        disabled={disabled}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        {...rest}
      />
      {trailing}
    </div>
  );
  if (!label && !hint && !error) return control;
  return (
    <Field label={label} htmlFor={inputId} hint={hint} error={error} messageId={messageId} required={required} className={label ? wrapperClassName : undefined}>
      {control}
    </Field>
  );
});
