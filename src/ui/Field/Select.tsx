import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Field } from './Field';
import styles from './Field.module.css';
import { cx } from '../utils/cx';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'children'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Les choix. Pour des groupes, passer des `children` (`<optgroup>`) à la place. */
  options?: SelectOption[];
  children?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  wrapperClassName?: string;
}

/** Liste déroulante native habillée (accessible et confortable sur mobile). */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, options, children, size = 'md', wrapperClassName, className, id, disabled, required, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const messageId = `${selectId}-msg`;
  const control = (
    <div className={cx(styles.control, styles.selectControl, styles[size], error ? styles.invalid : undefined, disabled && styles.disabled, !label && wrapperClassName)}>
      <select
        ref={ref}
        id={selectId}
        disabled={disabled}
        required={required}
        className={cx(styles.native, styles.select, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        {...rest}
      >
        {options
          ? options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))
          : children}
      </select>
      <span className={cx(styles.adornment, styles.chevron)} aria-hidden>
        <ChevronDown />
      </span>
    </div>
  );
  if (!label && !hint && !error) return control;
  return (
    <Field label={label} htmlFor={selectId} hint={hint} error={error} messageId={messageId} required={required} className={label ? wrapperClassName : undefined}>
      {control}
    </Field>
  );
});
