import { Bold, Code, Heading, Italic, Link, List, ListChecks, ListOrdered, Quote, Strikethrough } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import styles from './MarkdownEditor.module.css';
import { Markdown } from '../Markdown';
import { applyMarkdown, MARKDOWN_SHORTCUTS, type MarkdownCommand } from '../lib/markdownEdit';
import { Button, IconButton, Tabs, Textarea } from '@/ui';

const TOOLS: { command: MarkdownCommand; label: string; icon: ReactNode; shortcut?: string }[] = [
  { command: 'bold', label: 'Gras', icon: <Bold />, shortcut: 'Ctrl B' },
  { command: 'italic', label: 'Italique', icon: <Italic />, shortcut: 'Ctrl I' },
  { command: 'strike', label: 'Barré', icon: <Strikethrough /> },
  { command: 'heading', label: 'Titre', icon: <Heading /> },
  { command: 'bullet', label: 'Liste à puces', icon: <List /> },
  { command: 'numbered', label: 'Liste numérotée', icon: <ListOrdered /> },
  { command: 'task', label: 'Liste de tâches', icon: <ListChecks /> },
  { command: 'quote', label: 'Citation', icon: <Quote /> },
  { command: 'code', label: 'Code', icon: <Code />, shortcut: 'Ctrl E' },
  { command: 'link', label: 'Lien', icon: <Link />, shortcut: 'Ctrl K' },
];

export interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  ariaLabel: string;
  placeholder?: string;
  saveLabel?: string;
  /** Désactive « Enregistrer » (texte vide pour un commentaire). */
  canSave?: boolean;
  minRows?: number;
  autoFocus?: boolean;
}

/** Éditeur Markdown : petite barre d'outils, onglets Écrire / Aperçu, Enregistrer / Annuler. */
export function MarkdownEditor({ value, onChange, onSave, onCancel, ariaLabel, placeholder, saveLabel = 'Enregistrer', canSave = true, minRows = 5, autoFocus = true }: MarkdownEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const pendingSelection = useRef<[number, number] | null>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  useEffect(() => {
    const sel = pendingSelection.current;
    if (!sel || !ref.current) return;
    pendingSelection.current = null;
    ref.current.focus();
    ref.current.setSelectionRange(sel[0], sel[1]);
  }, [value]);

  const run = (command: MarkdownCommand) => {
    const el = ref.current;
    if (!el) return;
    const next = applyMarkdown({ value, start: el.selectionStart, end: el.selectionEnd }, command);
    pendingSelection.current = [next.start, next.end];
    onChange(next.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key === 'Enter') {
      event.preventDefault();
      if (canSave) onSave();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    } else if (mod && !event.shiftKey && !event.altKey) {
      const command = MARKDOWN_SHORTCUTS[event.key.toLowerCase()];
      if (command) {
        event.preventDefault();
        run(command);
      }
    }
  };

  return (
    <div className={styles.editor}>
      <div className={styles.frame}>
        <div className={styles.toolbar}>
          <Tabs
            variant="segmented"
            size="sm"
            ariaLabel="Mode de l’éditeur"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'write', label: 'Écrire' },
              { id: 'preview', label: 'Aperçu' },
            ]}
          />
          {tab === 'write' ? (
            <div className={styles.tools} role="toolbar" aria-label="Mise en forme">
              {TOOLS.map((t) => (
                <IconButton key={t.command} size="sm" label={t.label} icon={t.icon} onClick={() => run(t.command)} {...(t.shortcut ? { shortcut: t.shortcut } : {})} />
              ))}
            </div>
          ) : null}
        </div>
        {tab === 'write' ? (
          <Textarea
            ref={ref}
            bare
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label={ariaLabel}
            placeholder={placeholder}
            minRows={minRows}
            maxRows={20}
            className={styles.text}
          />
        ) : (
          <div className={styles.preview} role="region" aria-label="Aperçu">
            {value.trim() ? <Markdown source={value} /> : <p className={styles.previewEmpty}>Rien à prévisualiser.</p>}
          </div>
        )}
      </div>
      <div className={styles.footer}>
        <Button variant="primary" onClick={onSave} disabled={!canSave}>
          {saveLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <span className={styles.hint}>Markdown pris en charge · Ctrl + Entrée pour enregistrer</span>
      </div>
    </div>
  );
}
