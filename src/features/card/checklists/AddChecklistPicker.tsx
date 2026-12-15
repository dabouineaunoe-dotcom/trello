import { useMemo, useState } from 'react';
import { requestItemForm } from '../lib/checklistFocus';
import p from '../pickers/pickers.module.css';
import { actions, useBoardCards, useCard } from '@/store';
import { Button, Input, Select } from '@/ui';

/** Popover « Checklist » : titre, et copie facultative des items d'une checklist existante. */
export function AddChecklistPicker({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const card = useCard(cardId);
  const cards = useBoardCards(card?.boardId ?? '', false);
  const [title, setTitle] = useState('Checklist');
  const [source, setSource] = useState('');
  const options = useMemo(
    () =>
      cards.flatMap((c) =>
        c.checklists.filter((cl) => cl.items.length > 0).map((cl) => ({ value: `${c.id}:${cl.id}`, label: `${c.title} — ${cl.title} (${cl.items.length})` })),
      ),
    [cards],
  );
  if (!card) return null;

  const add = () => {
    const [srcCard, srcList] = source.split(':');
    const created = actions.addChecklist(cardId, title, srcCard && srcList ? { cardId: srcCard, checklistId: srcList } : undefined);
    // Enchaîne sur la saisie du premier élément (formulaire ouvert, focus dedans).
    if (created) requestItemForm(created);
    onClose();
  };

  return (
    <form
      className={p.stack}
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <Input label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} data-autofocus onFocus={(e) => e.target.select()} />
      {options.length > 0 ? (
        <Select label="Copier les éléments de…" value={source} onChange={(e) => setSource(e.target.value)} options={[{ value: '', label: '(aucune)' }, ...options]} />
      ) : null}
      <Button type="submit" variant="primary" fullWidth>
        Ajouter la checklist
      </Button>
    </form>
  );
}
