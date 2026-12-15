import { format } from 'date-fns';
import { ChevronLeft, ChevronRight, Layers, LogOut, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import styles from './PlannerPanel.module.css';
import { LOCALE, formatRelative } from '@/lib/dates';
import type { CalendarInfo } from '@/platform';
import { actions, usePrefs } from '@/store';
import type { PlannerRange } from '@/types';
import { Button, Checkbox, IconButton, Popover, Tabs, cx, usePopover } from '@/ui';

const RANGES = [
  { id: 'day', label: 'Jour' },
  { id: '3days', label: '3 jours' },
  { id: 'week', label: 'Semaine' },
] as const;

function periodLabel(days: Date[]): string {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return '';
  if (days.length === 1) return format(first, 'EEEE d MMMM', { locale: LOCALE });
  const sameMonth = first.getMonth() === last.getMonth();
  return `${format(first, sameMonth ? 'd' : 'd MMM', { locale: LOCALE })} – ${format(last, 'd MMM yyyy', { locale: LOCALE })}`;
}

/** Fraîcheur des données (« à jour il y a 2 minutes »), recalculée toutes les 30 s. */
function Freshness({ storedAt, refreshing }: { storedAt: number | null; refreshing: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  if (refreshing) return <span className={styles.fresh}>Actualisation…</span>;
  if (!storedAt) return null;
  const age = Date.now() - storedAt;
  return <span className={cx(styles.fresh, age > 15 * 60_000 && styles.stale)}>{age < 45_000 ? 'À jour' : `Mis à jour ${formatRelative(new Date(storedAt))}`}</span>;
}

export interface PlannerToolbarProps {
  days: Date[];
  calendars: readonly CalendarInfo[] | null;
  storedAt: number | null;
  refreshing: boolean;
  canCreate: boolean;
  onStep: (delta: number) => void;
  onToday: () => void;
  onNew: () => void;
  onRefresh: () => void;
  onDisconnect: () => void;
}

/** Période (jour / 3 jours / semaine), navigation, agendas affichés, actualisation. */
export function PlannerToolbar({ days, calendars, storedAt, refreshing, canCreate, onStep, onToday, onNew, onRefresh, onDisconnect }: PlannerToolbarProps) {
  const prefs = usePrefs().planner;
  const picker = usePopover();
  const hidden = prefs.hiddenCalendarIds;
  const toggle = (id: string, on: boolean) =>
    actions.updatePlannerPrefs({ hiddenCalendarIds: on ? hidden.filter((h) => h !== id) : [...hidden, id] });

  return (
    <div className={styles.toolbar}>
      <div className={styles.toolbarRow}>
        <Tabs items={RANGES} value={prefs.range} onChange={(range: PlannerRange) => actions.updatePlannerPrefs({ range })} ariaLabel="Période du Planner" variant="segmented" size="sm" />
        <span className={styles.spacer} />
        <IconButton size="sm" label="Agendas affichés" icon={<Layers />} {...picker.triggerProps} />
        <IconButton size="sm" label="Actualiser" icon={<RefreshCw className={cx(refreshing && styles.spin)} />} onClick={onRefresh} />
        <IconButton size="sm" variant="primary" label="Nouvel événement" icon={<Plus />} onClick={onNew} disabled={!canCreate} />
      </div>
      <div className={styles.toolbarRow}>
        <IconButton size="sm" label="Période précédente" icon={<ChevronLeft />} onClick={() => onStep(-1)} />
        <IconButton size="sm" label="Période suivante" icon={<ChevronRight />} onClick={() => onStep(1)} />
        <Button size="sm" variant="ghost" onClick={onToday}>
          Aujourd’hui
        </Button>
        <span className={styles.period} aria-live="polite">
          {periodLabel(days)}
        </span>
        <Freshness storedAt={storedAt} refreshing={refreshing} />
      </div>
      <Popover
        open={picker.open}
        onClose={picker.close}
        anchorRef={picker.anchorRef}
        title="Agendas affichés"
        placement="bottom-end"
        footer={
          <Button size="sm" variant="ghost" iconLeft={<LogOut />} onClick={onDisconnect} fullWidth>
            Déconnecter l’agenda
          </Button>
        }
      >
        <div className={styles.calendarList}>
          {(calendars ?? []).map((c) => (
            <Checkbox
              key={c.id}
              checked={!hidden.includes(c.id)}
              onChange={(on) => toggle(c.id, on)}
              label={
                <span className={styles.calendarName}>
                  <span className={styles.calendarSwatch} style={{ background: c.color }} aria-hidden />
                  {c.name}
                </span>
              }
              description={c.writable ? (c.primary ? 'Agenda principal' : undefined) : 'Lecture seule'}
            />
          ))}
          {calendars?.length === 0 ? <p className={styles.muted}>Aucun agenda trouvé.</p> : null}
        </div>
      </Popover>
    </div>
  );
}
