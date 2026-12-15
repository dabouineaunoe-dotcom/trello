import { Pencil, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LabelEditor } from './LabelEditor';
import styles from './labels.module.css';
import p from './pickers.module.css';
import { foldText } from '@/lib/filters';
import { labelColorName } from '@/lib/colors';
import { actions, useBoard, useCan, useCard } from '@/store';
import { Button, Checkbox, IconButton, Input, LabelChip } from '@/ui';

export interface LabelsPickerProps {
  cardId: string;
  onClose: () => void;
}

type Screen = { kind: 'list' } | { kind: 'edit'; labelId?: string };

/**
 * Étiquettes : recherche, bascule, création, édition du nom, de la couleur et de la nuance.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="Étiquettes">`.
 */
export function LabelsPicker({ cardId }: LabelsPickerProps) {
  const card = useCard(cardId);
  const board = useBoard(card?.boardId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  const canEditBoard = useCan(card?.boardId, 'board.edit');
  const [query, setQuery] = useState('');
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });

  const labels = useMemo(() => {
    const all = board?.labels ?? [];
    const q = foldText(query.trim());
    if (!q) return all;
    return all.filter((l) => foldText(`${l.name} ${labelColorName(l.color, l.shade)}`).includes(q));
  }, [board?.labels, query]);

  if (!card || !board) return null;

  if (screen.kind === 'edit') {
    return (
      <LabelEditor
        boardId={board.id}
        label={board.labels.find((l) => l.id === screen.labelId)}
        initialName={screen.labelId ? '' : query.trim()}
        onDone={(createdId) => {
          if (createdId && canEdit) actions.toggleCardLabel(cardId, createdId, true);
          setQuery('');
          setScreen({ kind: 'list' });
        }}
      />
    );
  }

  return (
    <div className={p.stack}>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Rechercher une étiquette…"
        aria-label="Rechercher une étiquette"
        iconLeft={<Search />}
        data-autofocus
      />
      <div className={p.group}>
        <span className={p.groupLabel} id={`labels-${cardId}`}>
          Étiquettes
        </span>
        {labels.length === 0 ? (
          <p className={p.empty}>{query ? 'Aucune étiquette ne correspond.' : 'Ce tableau n’a pas encore d’étiquette.'}</p>
        ) : (
          <ul className={p.rows} aria-labelledby={`labels-${cardId}`}>
            {labels.map((label) => {
              const on = card.labelIds.includes(label.id);
              const name = label.name || labelColorName(label.color, label.shade);
              return (
                <li key={label.id} className={styles.labelRow}>
                  <Checkbox
                    checked={on}
                    disabled={!canEdit}
                    onChange={(next) => actions.toggleCardLabel(cardId, label.id, next)}
                    aria-label={`${on ? 'Retirer' : 'Ajouter'} l’étiquette ${name}`}
                  />
                  <LabelChip
                    color={label.color}
                    shade={label.shade}
                    name={label.name}
                    colorName={labelColorName(label.color, label.shade)}
                    size="lg"
                    block
                    className={styles.chip}
                    {...(canEdit ? { onClick: () => actions.toggleCardLabel(cardId, label.id, !on) } : {})}
                  />
                  {canEditBoard ? (
                    <IconButton
                      size="sm"
                      label={`Modifier l’étiquette ${name}`}
                      icon={<Pencil />}
                      onClick={() => setScreen({ kind: 'edit', labelId: label.id })}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {canEditBoard ? (
        <Button variant="subtle" fullWidth iconLeft={<Plus />} onClick={() => setScreen({ kind: 'edit' })}>
          {query.trim() ? `Créer « ${query.trim()} »` : 'Créer une étiquette'}
        </Button>
      ) : (
        <p className={p.note}>Seuls les membres du tableau peuvent créer ou modifier des étiquettes.</p>
      )}
    </div>
  );
}
