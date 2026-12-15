import { useState } from 'react';
import { useDestination } from './Destination';
import p from './pickers.module.css';
import { actions, useCard } from '@/store';
import { Button, Checkbox, Textarea, toast } from '@/ui';

export interface CopyCardPickerProps {
  cardId: string;
  onClose: () => void;
}

type KeepKey = 'labels' | 'members' | 'checklists' | 'attachments' | 'comments' | 'customFields' | 'dates';

/**
 * Copier : titre, éléments conservés, destination.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="Copier la carte">`.
 */
export function CopyCardPicker({ cardId, onClose }: CopyCardPickerProps) {
  const card = useCard(cardId);
  const dest = useDestination(card, 'copy');
  const [title, setTitle] = useState(card?.title ?? '');
  const [keep, setKeep] = useState<Record<KeepKey, boolean>>({
    labels: true,
    members: true,
    checklists: true,
    attachments: true,
    comments: false,
    customFields: true,
    dates: true,
  });
  if (!card) return null;

  const counts: { key: KeepKey; label: string; count: number }[] = [
    { key: 'labels', label: 'Étiquettes', count: card.labelIds.length },
    { key: 'members', label: 'Membres', count: card.memberIds.length },
    { key: 'checklists', label: 'Checklists', count: card.checklists.length },
    { key: 'attachments', label: 'Pièces jointes', count: card.attachments.length },
    { key: 'comments', label: 'Commentaires', count: card.comments.length },
    { key: 'customFields', label: 'Champs personnalisés', count: Object.keys(card.customFieldValues).length },
    { key: 'dates', label: 'Dates', count: Number(Boolean(card.start)) + Number(Boolean(card.due)) },
  ];
  const available = counts.filter((c) => c.count > 0);

  const copy = () => {
    const id = actions.copyCard(cardId, { listId: dest.value.listId, index: dest.value.index, title, keep });
    if (id) {
      toast.success('Carte copiée');
      onClose();
    }
  };

  return (
    <form
      className={p.stack}
      onSubmit={(e) => {
        e.preventDefault();
        copy();
      }}
    >
      <Textarea label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} minRows={2} maxRows={5} data-autofocus />
      {available.length > 0 ? (
        <fieldset className={`${p.group} ${p.fieldset}`}>
          <legend className={p.groupLabel}>Conserver…</legend>
          {available.map((c) => (
            <Checkbox
              key={c.key}
              checked={keep[c.key]}
              onChange={(v) => setKeep((k) => ({ ...k, [c.key]: v }))}
              label={`${c.label} (${c.count})`}
            />
          ))}
        </fieldset>
      ) : null}
      <div className={p.group}>
        <span className={p.groupLabel}>Copier vers…</span>
        {dest.fields}
      </div>
      <Button type="submit" variant="primary" fullWidth disabled={!dest.valid || !title.trim()}>
        Créer la copie
      </Button>
    </form>
  );
}
