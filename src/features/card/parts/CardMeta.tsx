import { Bell, Clock, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './CardMeta.module.css';
import { PickerPopover } from './PickerPopover';
import { REMINDER_OPTIONS } from '../lib/reminders';
import { DatesPicker } from '../pickers/DatesPicker';
import { LabelsPicker } from '../pickers/LabelsPicker';
import { MembersPicker } from '../pickers/MembersPicker';
import { DUE_STATUS_LABEL, dueStatus, formatFull, formatRange } from '@/lib/dates';
import { labelColorName } from '@/lib/colors';
import { useBoard, useMembers } from '@/store';
import type { Card } from '@/types';
import { Avatar, Badge, Button, IconButton, LabelChip, type BadgeTone } from '@/ui';

const DUE_TONE: Record<string, BadgeTone> = { overdue: 'danger', soon: 'warning', complete: 'success' };

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.group} role="group" aria-label={label}>
      <span className={styles.label}>{label}</span>
      <div className={styles.items}>{children}</div>
    </div>
  );
}

/** Rangée de métadonnées sous l'en-tête : membres, étiquettes, dates. */
export function CardMeta({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const board = useBoard(card.boardId);
  const people = useMembers(card.memberIds);
  const labels = (board?.labels ?? []).filter((l) => card.labelIds.includes(l.id));
  const status = dueStatus(card);
  const reminder = REMINDER_OPTIONS.find((o) => o.value === String(card.reminderMinutes));

  return (
    <div className={styles.meta}>
      {card.memberIds.length > 0 ? (
        <Group label="Membres">
          {card.memberIds.map((id) => {
            const m = people[id];
            return <Avatar key={id} name={m?.name ?? ''} color={m?.color} {...(m?.avatarUrl ? { src: m.avatarUrl } : {})} size="lg" />;
          })}
          {canEdit ? (
            <PickerPopover cardId={card.id} title="Membres" picker={MembersPicker}>
              {(pop) => <IconButton {...pop.triggerProps} round variant="subtle" size="lg" label="Ajouter un membre" icon={<Plus />} />}
            </PickerPopover>
          ) : null}
        </Group>
      ) : null}

      {labels.length > 0 ? (
        <Group label="Étiquettes">
          {canEdit ? (
            <PickerPopover cardId={card.id} title="Étiquettes" picker={LabelsPicker}>
              {(pop) => (
                <>
                  {labels.map((l) => (
                    <LabelChip key={l.id} color={l.color} shade={l.shade} name={l.name} colorName={labelColorName(l.color, l.shade)} size="lg" onClick={pop.toggle} />
                  ))}
                  <IconButton {...pop.triggerProps} variant="subtle" size="md" label="Modifier les étiquettes" icon={<Plus />} />
                </>
              )}
            </PickerPopover>
          ) : (
            labels.map((l) => <LabelChip key={l.id} color={l.color} shade={l.shade} name={l.name} colorName={labelColorName(l.color, l.shade)} size="lg" />)
          )}
        </Group>
      ) : null}

      {card.due || card.start ? (
        <Group label={card.due ? (card.start ? 'Dates' : 'Échéance') : 'Début'}>
          <PickerPopover cardId={card.id} title="Dates" picker={DatesPicker}>
            {(pop) => (
              <Button
                {...pop.triggerProps}
                variant="subtle"
                disabled={!canEdit}
                iconLeft={<Clock />}
                title={card.due ? `Échéance : ${formatFull(card.due)}` : undefined}
              >
                {formatRange(card.start, card.due)}
                {status !== 'none' && status !== 'later' ? (
                  <Badge size="sm" tone={DUE_TONE[status] ?? 'neutral'} variant="solid" className={styles.badge}>
                    {DUE_STATUS_LABEL[status]}
                  </Badge>
                ) : null}
              </Button>
            )}
          </PickerPopover>
          {reminder && card.due ? (
            <span className={styles.reminder} title="Rappel">
              <Bell aria-hidden />
              <span className={styles.srOnly}>Rappel : </span>
              {reminder.label}
            </span>
          ) : null}
        </Group>
      ) : null}

    </div>
  );
}
