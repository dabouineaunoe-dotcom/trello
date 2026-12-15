import { AlarmClock, CalendarCheck, CalendarDays, CalendarRange, CalendarX, Search, Tag, UserRound, UserX, X } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './FilterPopover.module.css';
import { countActiveCriteria, isFilterActive } from '@/lib/filters';
import { DUE_FILTER_LABEL } from '@/lib/dates';
import { actions, useBoard, useFilter, useFilterCount, useMe, useMembers } from '@/store';
import type { CompletionFilter, DueFilter } from '@/types';
import { Avatar, Button, Checkbox, Input, LabelChip, cx } from '@/ui';

const DUE_ICONS: Record<DueFilter, ReactNode> = {
  none: <CalendarX />,
  overdue: <AlarmClock />,
  today: <CalendarCheck />,
  week: <CalendarRange />,
  month: <CalendarDays />,
};
const DUE_ORDER: DueFilter[] = ['none', 'overdue', 'today', 'week', 'month'];
const COMPLETION: { id: CompletionFilter; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'incomplete', label: 'Non terminées' },
  { id: 'complete', label: 'Terminées' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className={styles.section}>
      <legend className={styles.legend}>{title}</legend>
      <div className={styles.options}>{children}</div>
    </fieldset>
  );
}

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className={styles.rowLabel}>
      <span className={styles.rowIcon} aria-hidden>
        {icon}
      </span>
      {children}
    </span>
  );
}

/**
 * Filtres du tableau (SPEC §5.2) : mot-clé, membres (« sans membre », « moi »), étiquettes,
 * échéance, état. Contenu de popover : BoardPage fournit `<Popover title="Filtrer les cartes">`.
 * Les filtres s'appliquent en direct à toutes les vues du tableau.
 */
export function FilterPopover({ boardId }: { boardId: string }) {
  const board = useBoard(boardId);
  const filter = useFilter(boardId);
  const count = useFilterCount(boardId);
  const me = useMe();
  const people = useMembers(board?.memberIds ?? []);
  if (!board) return null;

  const active = isFilterActive(filter);
  const criteria = countActiveCriteria(filter);
  const others = board.memberIds.filter((id) => id !== me.id);

  return (
    <div className={styles.root}>
      <Input
        type="search"
        size="sm"
        aria-label="Mot-clé"
        placeholder="Mot-clé : titre, description, étiquette"
        iconLeft={<Search />}
        value={filter.keyword}
        onChange={(e) => actions.setFilter(boardId, { keyword: e.target.value })}
        data-autofocus
      />

      <div className={cx(styles.summary, active && styles.summaryActive)} role="status" aria-live="polite">
        <span>
          {active ? (
            <>
              <strong>{count.matching}</strong> carte{count.matching > 1 ? 's' : ''} sur {count.total}
              <span className={styles.criteria}> · {criteria} critère{criteria > 1 ? 's' : ''}</span>
            </>
          ) : (
            `${count.total} carte${count.total > 1 ? 's' : ''}, aucun filtre`
          )}
        </span>
        <Button size="sm" variant="ghost" iconLeft={<X />} disabled={!active} onClick={() => actions.clearFilter(boardId)}>
          Effacer
        </Button>
      </div>

      <Section title="Membres">
        <Checkbox
          checked={filter.noMember}
          onChange={(on) => actions.setFilter(boardId, { noMember: on })}
          label={<Row icon={<UserX />}>Sans membre</Row>}
        />
        {me.id ? (
          <Checkbox
            checked={filter.memberIds.includes(me.id)}
            onChange={() => actions.toggleFilterValue(boardId, 'memberIds', me.id)}
            label={
              <Row icon={<Avatar name={me.name || 'Moi'} color={me.color} {...(me.avatarUrl ? { src: me.avatarUrl } : {})} size="xs" />}>
                Mes cartes <span className={styles.muted}>(moi)</span>
              </Row>
            }
          />
        ) : null}
        {others.map((id) => {
          const person = people[id];
          const name = person?.name || 'Quelqu’un';
          return (
            <Checkbox
              key={id}
              checked={filter.memberIds.includes(id)}
              onChange={() => actions.toggleFilterValue(boardId, 'memberIds', id)}
              label={<Row icon={person ? <Avatar name={name} color={person.color} {...(person.avatarUrl ? { src: person.avatarUrl } : {})} size="xs" /> : <UserRound />}>{name}</Row>}
            />
          );
        })}
      </Section>

      <Section title="Étiquettes">
        <Checkbox checked={filter.noLabel} onChange={(on) => actions.setFilter(boardId, { noLabel: on })} label={<Row icon={<Tag />}>Sans étiquette</Row>} />
        {board.labels.map((label) => (
          <Checkbox
            key={label.id}
            className={styles.labelRow}
            checked={filter.labelIds.includes(label.id)}
            onChange={() => actions.toggleFilterValue(boardId, 'labelIds', label.id)}
            aria-label={label.name || 'Étiquette sans nom'}
            label={<LabelChip color={label.color} shade={label.shade} name={label.name} size="md" block />}
          />
        ))}
        {board.labels.length === 0 ? <p className={styles.muted}>Ce tableau n’a pas encore d’étiquette.</p> : null}
      </Section>

      <Section title="Échéance">
        {DUE_ORDER.map((due) => (
          <Checkbox
            key={due}
            checked={filter.due.includes(due)}
            onChange={() => actions.toggleFilterValue(boardId, 'due', due)}
            label={<Row icon={DUE_ICONS[due]}>{DUE_FILTER_LABEL[due]}</Row>}
          />
        ))}
      </Section>

      <fieldset className={styles.section}>
        <legend className={styles.legend}>État</legend>
        <div className={styles.segmented}>
          {COMPLETION.map((option) => (
            <label key={option.id} className={cx(styles.segment, filter.completion === option.id && styles.segmentOn)}>
              <input
                type="radio"
                name={`completion-${boardId}`}
                className={styles.radio}
                checked={filter.completion === option.id}
                onChange={() => actions.setFilter(boardId, { completion: option.id })}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
