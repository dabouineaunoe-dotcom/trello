import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import styles from './InlineEdit.module.css';
import { Textarea } from '../Field/Textarea';
import { cx } from '../utils/cx';

export interface InlineEditProps {
  /** Valeur affichée. */
  value: string;
  /** Appelé avec la valeur nettoyée (`trim`) quand elle a changé. */
  onSubmit: (value: string) => void;
  /** Nom accessible du champ (« Titre de la liste »). */
  ariaLabel: string;
  /** Affiché quand la valeur est vide. */
  placeholder?: string;
  /** `true` : le texte peut passer à la ligne (titres longs). Entrée valide quand même. */
  multiline?: boolean;
  /** Accepte une valeur vide (défaut : non, la saisie vide est annulée). */
  allowEmpty?: boolean;
  /** Lecture seule : simple texte, pas d'édition. */
  disabled?: boolean;
  /** Longueur maximale. */
  maxLength?: number;
  /** Style du texte : la classe s'applique à l'affichage ET au champ (même typographie). */
  className?: string;
  /** Sur un fond de tableau (texte clair, survol en verre). */
  onGlass?: boolean;
  /** Niveau de titre sémantique pour l'affichage (`2` → `<h2>`). Sans : `<span>`. */
  headingLevel?: 1 | 2 | 3 | 4;
}

/**
 * Édition en place : le texte devient un champ au clic ou à Entrée. Entrée ou perte de focus
 * enregistre, Échap annule. Même typographie dans les deux états : rien ne saute.
 */
export function InlineEdit({
  value,
  onSubmit,
  ariaLabel,
  placeholder,
  multiline = false,
  allowEmpty = false,
  disabled = false,
  maxLength,
  className,
  onGlass = false,
  headingLevel,
}: InlineEditProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);

  useEffect(() => {
    if (editing) {
      fieldRef.current?.focus();
      fieldRef.current?.select();
    } else if (refocus.current) {
      refocus.current = false;
      buttonRef.current?.focus();
    }
  }, [editing]);

  const finish = (save: boolean, viaKeyboard: boolean) => {
    const next = draft.replace(/\s*\n\s*/g, ' ').trim();
    refocus.current = viaKeyboard;
    setEditing(false);
    if (save && next !== value && (next !== '' || allowEmpty)) onSubmit(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      finish(true, true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      finish(false, true);
    }
  };

  const Tag = headingLevel ? (`h${headingLevel}` as const) : 'span';
  const tone = onGlass ? styles.glass : undefined;

  if (disabled) {
    return <Tag className={cx(styles.static, !multiline && styles.single, className)}>{value || placeholder}</Tag>;
  }

  if (editing) {
    return (
      <Textarea
        ref={fieldRef}
        bare
        minRows={1}
        maxRows={multiline ? 8 : 1}
        value={draft}
        maxLength={maxLength}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className={cx(styles.field, tone, className)}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => finish(true, false)}
      />
    );
  }

  return (
    <Tag className={styles.wrap}>
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles.display, !multiline && styles.single, !value && styles.empty, tone, className)}
        aria-label={`${ariaLabel} : ${value || placeholder || 'vide'}. Modifier`}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
      >
        {value || placeholder}
      </button>
    </Tag>
  );
}
