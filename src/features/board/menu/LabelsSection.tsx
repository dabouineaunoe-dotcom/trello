import { Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import s from './sections.module.css';
import { usePerms } from '../usePerms';
import { LABEL_SWATCHES, labelColorName } from '@/lib/colors';
import { actions, useBoardCards } from '@/store';
import type { Board, Label, LabelColor, LabelShade } from '@/types';
import { Button, ColorSwatch, IconButton, Input, LabelChip } from '@/ui';

function LabelForm({ board, label, onDone }: { board: Board; label: Label | null; onDone: () => void }) {
  const [name, setName] = useState(label?.name ?? '');
  const [color, setColor] = useState<{ color: LabelColor; shade: LabelShade }>(label ?? { color: 'green', shade: 'base' });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (label) actions.updateLabel(board.id, label.id, { name, ...color });
    else actions.createLabel(board.id, { name, ...color });
    onDone();
  };
  return (
    <form className={s.card} onSubmit={submit}>
      <LabelChip color={color.color} shade={color.shade} name={name || labelColorName(color.color, color.shade)} size="lg" block />
      <Input data-autofocus label="Nom" value={name} maxLength={60} placeholder="Facultatif" onChange={(e) => setName(e.target.value)} />
      <div className={s.group}>
        <span className={s.groupTitle} id="label-colors">
          Couleur
        </span>
        <div className={s.swatchesDense} role="group" aria-labelledby="label-colors">
          {LABEL_SWATCHES.map((sw) => (
            <ColorSwatch
              key={`${sw.color}-${sw.shade}`}
              size="sm"
              color={`var(--label-${sw.color}-${sw.shade})`}
              checkColor={`var(--label-${sw.color}-${sw.shade}-fg)`}
              label={labelColorName(sw.color, sw.shade)}
              selected={color.color === sw.color && color.shade === sw.shade}
              onSelect={() => setColor(sw)}
            />
          ))}
        </div>
      </div>
      <div className={s.rowEnd}>
        {label ? (
          <Button
            variant="danger"
            className={s.grow}
            onClick={() => {
              actions.deleteLabel(board.id, label.id);
              onDone();
            }}
          >
            Supprimer
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" variant="primary">
          {label ? 'Enregistrer' : 'Créer'}
        </Button>
      </div>
    </form>
  );
}

/** Étiquettes du tableau : créer, renommer, recolorer, supprimer (annulable). */
export function LabelsSection({ board }: { board: Board }) {
  const { editBoard } = usePerms(board.id);
  const cards = useBoardCards(board.id, false);
  const [editing, setEditing] = useState<Label | 'new' | null>(null);
  const usage = (id: string) => cards.filter((c) => c.labelIds.includes(id)).length;

  return (
    <div className={s.section}>
      {editing ? (
        <LabelForm key={editing === 'new' ? 'new' : editing.id} board={board} label={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : null}
      <ul className={s.list} aria-label="Étiquettes du tableau">
        {board.labels.map((label) => (
          <li key={label.id} className={s.row}>
            <span className={s.grow}>
              <LabelChip color={label.color} shade={label.shade} name={label.name} colorName={labelColorName(label.color, label.shade)} size="lg" block />
            </span>
            <span className={s.itemMeta} title="Cartes portant cette étiquette">
              {usage(label.id)}
            </span>
            {editBoard ? <IconButton size="sm" icon={<Pencil />} label={`Modifier l’étiquette ${label.name || labelColorName(label.color, label.shade)}`} onClick={() => setEditing(label)} /> : null}
          </li>
        ))}
      </ul>
      {board.labels.length === 0 ? <p className={s.empty}>Aucune étiquette pour l’instant.</p> : null}
      {editBoard && editing === null ? (
        <Button variant="subtle" iconLeft={<Plus />} fullWidth onClick={() => setEditing('new')}>
          Créer une étiquette
        </Button>
      ) : null}
    </div>
  );
}
