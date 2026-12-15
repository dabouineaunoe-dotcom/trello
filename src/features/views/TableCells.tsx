import { CalendarPlus, Check, Clock } from 'lucide-react';
import { DUE_TONE } from './dueTone';
import styles from './TableView.module.css';
import { customFieldText } from './tableSort';
import { DUE_STATUS_LABEL, dueStatus, formatDay, formatDue, formatFull, parseDate } from '@/lib/dates';
import { actions } from '@/store';
import type { Card, CustomFieldDef, List } from '@/types';
import { Badge, Button, DatePicker, LabelChip, Popover, cx, usePopover } from '@/ui';


/** Liste de la carte, modifiable en place (déplacement annulable). */
export function ListCell({ card, lists, editable }: { card: Card; lists: readonly List[]; editable: boolean }) {
  const current = lists.find((l) => l.id === card.listId);
  if (!editable) return <span className={styles.plain}>{current?.title ?? '—'}</span>;
  return (
    <span className={styles.selectWrap}>
      <select
        className={styles.select}
        value={card.listId}
        aria-label={`Liste de la carte « ${card.title} »`}
        onChange={(e) => actions.moveCard(card.id, { listId: e.target.value }, { undoable: true })}
      >
        {lists.map((l) => (
          <option key={l.id} value={l.id}>
            {l.title}
          </option>
        ))}
      </select>
    </span>
  );
}

/** Échéance, modifiable en place dans un sélecteur de date (popover / feuille basse). */
export function DueCell({ card, editable }: { card: Card; editable: boolean }) {
  const pop = usePopover();
  const status = dueStatus(card);
  const tone = DUE_TONE[status];
  const label = card.due ? formatDue(card.due) : '';
  const badge = card.due ? (
    <Badge size="sm" tone={tone ?? 'neutral'} variant={tone ? 'soft' : 'plain'} icon={<Clock />}>
      {label}
    </Badge>
  ) : null;
  if (!editable) return badge ?? <span className={styles.empty}>—</span>;
  const title = card.due ? `Échéance : ${formatFull(card.due)} (${DUE_STATUS_LABEL[status]}). Modifier` : 'Ajouter une échéance';
  return (
    <>
      <button {...pop.triggerProps} type="button" className={cx(styles.cellButton, !card.due && styles.cellAdd)} aria-label={title}>
        {badge ?? (
          <>
            <CalendarPlus aria-hidden /> Ajouter
          </>
        )}
      </button>
      <Popover
        open={pop.open}
        onClose={pop.close}
        anchorRef={pop.anchorRef}
        title="Échéance"
        footer={
          card.due ? (
            <div className={styles.popFooter}>
              <Button size="sm" variant="ghost" onClick={() => { actions.setCardDates(card.id, { due: null }); pop.close(); }}>
                Retirer
              </Button>
              <Button size="sm" variant="secondary" iconLeft={<Check />} onClick={() => actions.setDueComplete(card.id, !card.dueComplete)}>
                {card.dueComplete ? 'Marquer non terminée' : 'Marquer terminée'}
              </Button>
            </div>
          ) : undefined
        }
      >
        <DatePicker value={parseDate(card.due)} withTime defaultTime="18:00" ariaLabel="Échéance" onChange={(d) => actions.setCardDates(card.id, { due: d.toISOString() })} />
      </Popover>
    </>
  );
}

/** Valeur d'un champ personnalisé (lecture). */
export function CustomFieldCell({ field, card }: { field: CustomFieldDef; card: Card }) {
  const raw = card.customFieldValues[field.id];
  if (field.type === 'checkbox') {
    return raw === true ? <Check className={styles.yes} aria-label="Oui" /> : <span className={styles.empty}>—</span>;
  }
  if (field.type === 'date') {
    const d = typeof raw === 'string' ? parseDate(raw) : null;
    return d ? <span className={styles.plain}>{formatDay(d)}</span> : <span className={styles.empty}>—</span>;
  }
  if (field.type === 'list') {
    const option = field.options?.find((o) => o.id === raw);
    if (!option) return <span className={styles.empty}>—</span>;
    return option.color ? <LabelChip color={option.color} name={option.label} size="sm" /> : <span className={styles.plain}>{option.label}</span>;
  }
  const text = customFieldText(field, raw);
  return text ? <span className={cx(styles.plain, field.type === 'number' && styles.number)}>{text}</span> : <span className={styles.empty}>—</span>;
}
