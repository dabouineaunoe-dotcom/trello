import { useState, type FormEvent } from 'react';
import s from './sections.module.css';
import { navigate } from '@/app/router';
import { actions, useCanCreateBoard } from '@/store';
import type { Board } from '@/types';
import { Button, Checkbox, Input, toast } from '@/ui';

/** Copier le tableau : nouveau titre, cartes conservées ou non ; ouvre la copie. */
export function CopySection({ board }: { board: Board }) {
  const allowed = useCanCreateBoard();
  const [title, setTitle] = useState(`${board.title} (copie)`);
  const [keepCards, setKeepCards] = useState(true);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const id = actions.copyBoard(board.id, { title, keepCards });
    if (!id) return;
    toast.success('Tableau copié');
    navigate({ name: 'board', boardId: id });
  };

  return (
    <form className={s.section} onSubmit={submit}>
      <p className={s.text}>La copie reprend les listes, les étiquettes, les champs personnalisés et les membres. Vous en serez administrateur.</p>
      <Input data-autofocus label="Titre de la copie" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      <Checkbox checked={keepCards} onChange={setKeepCards} label="Conserver les cartes" description="Avec leurs checklists, pièces jointes et commentaires." />
      <Button type="submit" variant="primary" fullWidth disabled={!allowed || !title.trim()}>
        Créer la copie
      </Button>
    </form>
  );
}
