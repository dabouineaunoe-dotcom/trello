import { Plus, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import styles from './AddList.module.css';
import { actions } from '@/store';
import type { ID } from '@/types';
import { Button, IconButton, Input } from '@/ui';

/** Tuile « Ajouter une liste » en bout de tableau ; Entrée crée et garde le formulaire ouvert. */
export function AddList({ boardId, empty }: { boardId: ID; empty: boolean }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const tileRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (wasOpen.current) tileRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return inputRef.current?.focus();
    if (actions.createList(boardId, title)) setTitle('');
    requestAnimationFrame(() => inputRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  };

  if (!open) {
    return (
      <button ref={tileRef} type="button" className={styles.tile} onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        {empty ? 'Ajouter une première liste' : 'Ajouter une liste'}
      </button>
    );
  }

  return (
    <form
      className={styles.form}
      data-surface="solid"
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <Input ref={inputRef} aria-label="Titre de la nouvelle liste" placeholder="Titre de la liste" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
      <div className={styles.row}>
        <Button type="submit" size="sm" variant="primary">
          Ajouter la liste
        </Button>
        <IconButton size="sm" icon={<X />} label="Fermer le formulaire" tooltip={false} onClick={() => setOpen(false)} />
      </div>
    </form>
  );
}
