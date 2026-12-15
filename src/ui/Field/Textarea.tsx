import { forwardRef, useCallback, useId, useLayoutEffect, useRef, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { Field } from './Field';
import styles from './Field.module.css';
import { cx } from '../utils/cx';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Nombre de lignes minimal (défaut 2). */
  minRows?: number;
  /** Au-delà, la zone défile (défaut 12). */
  maxRows?: number;
  /** `true` : sans cadre ni fond (édition en place d'un titre) ; le parent fournit le style du texte. */
  bare?: boolean;
  wrapperClassName?: string;
}

/** Zone de texte qui grandit avec son contenu, entre `minRows` et `maxRows`. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, minRows = 2, maxRows = 12, bare = false, wrapperClassName, className, id, disabled, required, onInput, value, ...rest },
  ref,
) {
  const autoId = useId();
  const areaId = id ?? autoId;
  const messageId = `${areaId}-msg`;
  const inner = useRef<HTMLTextAreaElement | null>(null);

  const resize = useCallback(() => {
    const el = inner.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
    const extra = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    el.style.height = 'auto';
    const wanted = Math.min(Math.max(el.scrollHeight, line * minRows + extra), line * maxRows + extra);
    el.style.height = `${Math.ceil(wanted)}px`;
    el.style.overflowY = el.scrollHeight > wanted + 1 ? 'auto' : 'hidden';
  }, [minRows, maxRows]);

  useLayoutEffect(resize, [resize, value]);

  const setRef = (node: HTMLTextAreaElement | null) => {
    inner.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const area = (
    <textarea
      ref={setRef}
      id={areaId}
      rows={minRows}
      value={value}
      disabled={disabled}
      required={required}
      className={cx(!bare && styles.native, className)}
      aria-invalid={error ? true : undefined}
      aria-describedby={error || hint ? messageId : undefined}
      onInput={(e) => {
        resize();
        onInput?.(e);
      }}
      {...rest}
    />
  );
  if (bare) return area;
  const control = (
    <div className={cx(styles.control, styles.textareaControl, error ? styles.invalid : undefined, disabled && styles.disabled, !label && wrapperClassName)}>
      {area}
    </div>
  );
  if (!label && !hint && !error) return control;
  return (
    <Field label={label} htmlFor={areaId} hint={hint} error={error} messageId={messageId} required={required} className={label ? wrapperClassName : undefined}>
      {control}
    </Field>
  );
});
