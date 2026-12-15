import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import styles from './Composer.module.css';
import { joinLines, splitPastedLines } from './pasteLines';
import { boardUi, useBoardUi } from '../boardUi';
import { actions } from '@/store';
import type { ID } from '@/types';
import { Button, IconButton, Textarea } from '@/ui';

/**
 * Ajout rapide de cartes (DESIGN § 4.3) : Entrée crée et garde le formulaire ouvert, Échap
 * ferme, le brouillon survit à la fermeture. Coller plusieurs lignes propose « Créer N cartes ».
 */
export function CardComposer({ listId, position }: { listId: ID; position: 'top' | 'bottom' }) {
  const draft = useBoardUi((s) => s.drafts[listId] ?? '');
  const [pending, setPending] = useState<string[] | null>(null);
  const insertAt = useRef(0);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fieldRef.current?.focus();
    fieldRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  const create = (titles: string[]) => {
    const target = position === 'top' ? insertAt.current : 'bottom';
    const created = titles.length === 1 ? [actions.createCard({ listId, title: titles[0] ?? '', position: target })].filter(Boolean) : (actions.createCards(listId, titles, target) ?? []);
    insertAt.current += created.length;
    boardUi.setDraft(listId, '');
    setPending(null);
    requestAnimationFrame(() => {
      fieldRef.current?.focus();
      fieldRef.current?.scrollIntoView({ block: 'nearest' });
    });
  };

  const submit = () => {
    const lines = splitPastedLines(draft);
    if (lines.length > 1) setPending(lines);
    else if (lines.length === 1) create(lines);
    else fieldRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      boardUi.closeComposer();
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const lines = splitPastedLines(event.clipboardData.getData('text/plain'));
    if (lines.length > 1) {
      event.preventDefault();
      setPending(lines);
    }
  };

  return (
    <div className={styles.composer}>
      <Textarea
        ref={fieldRef}
        minRows={2}
        maxRows={8}
        value={draft}
        aria-label="Titre de la nouvelle carte"
        placeholder="Saisissez un titre ou collez plusieurs lignes…"
        className={styles.field}
        onChange={(e) => {
          boardUi.setDraft(listId, e.target.value);
          if (pending) setPending(null);
        }}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
      />
      {pending ? (
        <div className={styles.paste} role="group" aria-label="Plusieurs lignes collées">
          <p className={styles.pasteText} role="status">
            {pending.length} lignes détectées. Une carte par ligne ?
          </p>
          <div className={styles.row}>
            <Button size="sm" variant="primary" onClick={() => create(pending)}>
              Créer {pending.length} cartes
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                boardUi.setDraft(listId, joinLines(pending.join('\n')));
                setPending(null);
                fieldRef.current?.focus();
              }}
            >
              Une seule carte
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.row}>
          <Button size="sm" variant="primary" onClick={submit}>
            Ajouter la carte
          </Button>
          <IconButton size="sm" icon={<X />} label="Fermer le formulaire" tooltip={false} onClick={boardUi.closeComposer} />
        </div>
      )}
    </div>
  );
}
