import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import styles from './labels.module.css';
import p from './pickers.module.css';
import { LABEL_SWATCHES, labelColorName } from '@/lib/colors';
import { actions } from '@/store';
import type { Label, LabelColor, LabelShade } from '@/types';
import { Button, ColorSwatch, IconButton, Input, LabelChip } from '@/ui';

interface LabelEditorProps {
  boardId: string;
  /** Étiquette à modifier ; absente = création. */
  label: Label | undefined;
  initialName: string;
  /** Fin d'édition ; reçoit l'id créé le cas échéant. */
  onDone: (createdId?: string) => void;
}

/** Écran imbriqué du sélecteur d'étiquettes : nom, teinte × nuance, suppression. */
export function LabelEditor({ boardId, label, initialName, onDone }: LabelEditorProps) {
  const [name, setName] = useState(label?.name ?? initialName);
  const [color, setColor] = useState<LabelColor>(label?.color ?? 'purple');
  const [shade, setShade] = useState<LabelShade>(label?.shade ?? 'base');

  const save = () => {
    if (label) {
      actions.updateLabel(boardId, label.id, { name, color, shade });
      onDone();
    } else {
      onDone(actions.createLabel(boardId, { name, color, shade }) ?? undefined);
    }
  };

  return (
    <form
      className={p.stack}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className={p.backRow}>
        <IconButton size="sm" label="Retour aux étiquettes" icon={<ArrowLeft />} onClick={() => onDone()} />
        <span className={p.backTitle}>{label ? 'Modifier l’étiquette' : 'Nouvelle étiquette'}</span>
      </div>
      <div className={styles.preview}>
        <LabelChip color={color} shade={shade} name={name.trim()} colorName={labelColorName(color, shade)} size="lg" />
      </div>
      <Input label="Titre" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Sans titre (couleur seule)" data-autofocus />
      <div className={p.group}>
        <span className={p.groupLabel} id={`swatches-${boardId}`}>
          Couleur
        </span>
        <div className={styles.swatches} role="group" aria-labelledby={`swatches-${boardId}`}>
          {LABEL_SWATCHES.map((s) => (
            <ColorSwatch
              key={`${s.color}-${s.shade}`}
              color={`var(--label-${s.color}-${s.shade})`}
              checkColor={`var(--label-${s.color}-${s.shade}-fg)`}
              label={labelColorName(s.color, s.shade)}
              selected={s.color === color && s.shade === shade}
              onSelect={() => {
                setColor(s.color);
                setShade(s.shade);
              }}
              shape="wide"
            />
          ))}
        </div>
      </div>
      <div className={label ? `${p.actions} ${p.actionsSplit}` : p.actions}>
        {label ? (
          <Button
            variant="danger"
            onClick={() => {
              actions.deleteLabel(boardId, label.id);
              onDone();
            }}
          >
            Supprimer
          </Button>
        ) : null}
        <Button type="submit" variant="primary">
          {label ? 'Enregistrer' : 'Créer l’étiquette'}
        </Button>
      </div>
    </form>
  );
}
