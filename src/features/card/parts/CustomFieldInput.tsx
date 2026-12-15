import { CalendarDays } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import styles from './CustomFields.module.css';
import { formatDue, parseDate, toISO } from '@/lib/dates';
import { actions } from '@/store';
import type { CustomFieldDef, CustomFieldValue } from '@/types';
import { Button, Checkbox, DatePicker, Field, Input, Popover, Select, usePopover } from '@/ui';

interface Props {
  cardId: string;
  def: CustomFieldDef;
  value: CustomFieldValue | undefined;
  disabled: boolean;
}

/** Texte ou nombre : enregistré à la perte de focus ou avec Entrée. */
function TextLike({ cardId, def, value, disabled }: Props) {
  const initial = value === undefined || value === null ? '' : String(value);
  const [text, setText] = useState(initial);
  useEffect(() => setText(initial), [initial]);
  const commit = () => {
    if (text === initial) return;
    if (def.type === 'number') {
      const n = text.trim() === '' ? null : Number(text.replace(',', '.'));
      if (n === null || Number.isFinite(n)) actions.setCardCustomField(cardId, def.id, n);
      else setText(initial);
    } else actions.setCardCustomField(cardId, def.id, text.trim() || null);
  };
  return (
    <Input
      label={def.name}
      value={text}
      disabled={disabled}
      inputMode={def.type === 'number' ? 'decimal' : undefined}
      placeholder={def.type === 'number' ? '0' : 'Ajouter du texte…'}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          e.stopPropagation();
          setText(initial);
        }
      }}
    />
  );
}

function DateField({ cardId, def, value, disabled }: Props) {
  const pop = usePopover();
  const id = useId();
  const date = typeof value === 'string' ? parseDate(value) : null;
  return (
    <Field label={def.name} htmlFor={id}>
      <Button {...pop.triggerProps} id={id} variant="secondary" alignStart fullWidth disabled={disabled} iconLeft={<CalendarDays />}>
        {date ? formatDue(date) : <span className={styles.muted}>Choisir une date…</span>}
      </Button>
      <Popover open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} title={def.name}>
        <div className={styles.popStack}>
          <DatePicker
            value={date}
            withTime
            defaultTime="09:00"
            onChange={(d) => actions.setCardCustomField(cardId, def.id, toISO(d))}
            ariaLabel={`Calendrier : ${def.name}`}
          />
          {date ? (
            <Button
              variant="subtle"
              fullWidth
              onClick={() => {
                actions.setCardCustomField(cardId, def.id, null);
                pop.close();
              }}
            >
              Effacer la date
            </Button>
          ) : null}
        </div>
      </Popover>
    </Field>
  );
}

/** Contrôle d'un champ personnalisé selon son type : texte, nombre, date, case, liste. */
export function CustomFieldInput(props: Props) {
  const { cardId, def, value, disabled } = props;
  const id = useId();
  switch (def.type) {
    case 'text':
    case 'number':
      return <TextLike {...props} />;
    case 'date':
      return <DateField {...props} />;
    case 'checkbox':
      return (
        <Field label={def.name} htmlFor={id}>
          <div className={styles.checkRow}>
            <Checkbox id={id} checked={value === true} disabled={disabled} onChange={(v) => actions.setCardCustomField(cardId, def.id, v)} label={value === true ? 'Oui' : 'Non'} />
          </div>
        </Field>
      );
    case 'list':
      return (
        <Select
          label={def.name}
          value={typeof value === 'string' ? value : ''}
          disabled={disabled}
          onChange={(e) => actions.setCardCustomField(cardId, def.id, e.target.value || null)}
          options={[{ value: '', label: '— Aucune valeur —' }, ...(def.options ?? []).map((o) => ({ value: o.id, label: o.label }))]}
        />
      );
    default:
      return null;
  }
}
