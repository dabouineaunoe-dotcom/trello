import { format } from 'date-fns';
import { CalendarClock, ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react';
import styles from './CalendarView.module.css';
import type { CalendarMode } from './CalendarView';
import { routeHash } from '@/app/router';
import { formatMonthTitle, LOCALE, weekDays } from '@/lib/dates';
import type { CalendarError, CalendarStatus } from '@/platform';
import { actions } from '@/store';
import { Button, IconButton, Spinner, Switch, Tabs, Tooltip } from '@/ui';

export interface CalendarToolbarProps {
  mode: CalendarMode;
  cursor: Date;
  onMode: (mode: CalendarMode) => void;
  onStep: (delta: number) => void;
  onToday: () => void;
  overlay: boolean;
  status: CalendarStatus;
  agendaError: CalendarError | null;
  agendaLoading: boolean;
  undated: number;
}

function weekTitle(cursor: Date): string {
  const days = weekDays(cursor);
  const first = days[0] ?? cursor;
  const last = days[6] ?? cursor;
  const sameMonth = first.getMonth() === last.getMonth();
  return `${format(first, sameMonth ? 'd' : 'd MMM', { locale: LOCALE })} – ${format(last, 'd MMM yyyy', { locale: LOCALE })}`;
}

/** Barre du Calendrier, posée sur le fond du tableau (contrôles « verre »). */
export function CalendarToolbar({ mode, cursor, onMode, onStep, onToday, overlay, status, agendaError, agendaLoading, undated }: CalendarToolbarProps) {
  const unit = mode === 'month' ? 'mois' : 'semaine';
  const canOverlay = status.state !== 'unavailable';
  return (
    <div className={styles.toolbar}>
      <div className={styles.nav}>
        <IconButton variant="glass" label={`${unit === 'mois' ? 'Mois' : 'Semaine'} précédent${unit === 'mois' ? '' : 'e'}`} icon={<ChevronLeft />} onClick={() => onStep(-1)} />
        <IconButton variant="glass" label={`${unit === 'mois' ? 'Mois' : 'Semaine'} suivant${unit === 'mois' ? '' : 'e'}`} icon={<ChevronRight />} onClick={() => onStep(1)} />
        <Button variant="glass" size="sm" onClick={onToday}>
          Aujourd’hui
        </Button>
        <h2 className={styles.period} aria-live="polite">
          {mode === 'month' ? formatMonthTitle(cursor) : weekTitle(cursor)}
        </h2>
      </div>
      <div className={styles.tools}>
        {undated > 0 ? (
          <Tooltip content="Ces cartes n’apparaissent pas dans le calendrier : donnez-leur une échéance.">
            <span className={styles.undated} tabIndex={0}>
              {undated} sans échéance
            </span>
          </Tooltip>
        ) : null}
        {canOverlay ? (
          <span className={styles.overlaySwitch}>
            {agendaLoading ? <Spinner size={14} label="Chargement de l’agenda" /> : null}
            {agendaError ? (
              <Tooltip content={agendaError.message}>
                <CircleAlert className={styles.overlayError} aria-label={`Agenda : ${agendaError.message}`} tabIndex={0} />
              </Tooltip>
            ) : null}
            <Switch checked={overlay} onChange={(on) => actions.setCalendarOverlay(on)} label="Agenda Google" />
          </span>
        ) : null}
        {overlay && status.state !== 'connected' && canOverlay ? (
          <a className={styles.connectLink} href={routeHash({ name: 'planner' })}>
            <CalendarClock aria-hidden /> Connecter
          </a>
        ) : null}
        <Tabs
          items={[
            { id: 'month', label: 'Mois' },
            { id: 'week', label: 'Semaine' },
          ]}
          value={mode}
          onChange={onMode}
          ariaLabel="Période affichée"
          variant="glass"
          size="sm"
        />
      </div>
    </div>
  );
}
