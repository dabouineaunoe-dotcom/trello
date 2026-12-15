import { addDays } from 'date-fns';
import { CircleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EventEditor } from './EventEditor';
import { MyCardsTray } from './MyCardsTray';
import styles from './PlannerPanel.module.css';
import { nextFreeSlot, stepDays, visibleDays } from './plannerModel';
import { plannerUi, usePlannerUi } from './plannerStore';
import { PlannerToolbar } from './PlannerToolbar';
import { TimeGrid } from './TimeGrid';
import { calendarAdapter, useCalendarEvents, useCalendars } from './useCalendar';
import { usePlannerActions } from './usePlannerActions';
import { usePrefs, useStore } from '@/store';
import { Button, Skeleton } from '@/ui';

/** Planner connecté : barre, grille horaire avec événements réels, « Mes cartes », éditeur. */
export function PlannerConnected() {
  const prefs = usePrefs().planner;
  const [cursor, setCursor] = useState(() => new Date());
  const { calendars, error: calendarsError, reload: reloadCalendars } = useCalendars(true);
  const days = useMemo(() => visibleDays(prefs.range, cursor), [prefs.range, cursor]);
  const range = useMemo(() => {
    const first = days[0] ?? cursor;
    return { start: first.toISOString(), end: addDays(first, days.length).toISOString() };
  }, [days, cursor]);
  const visibleIds = useMemo(() => calendars?.filter((c) => !prefs.hiddenCalendarIds.includes(c.id)).map((c) => c.id), [calendars, prefs.hiddenCalendarIds]);
  const agenda = useCalendarEvents({ ...range, ...(visibleIds ? { calendarIds: visibleIds } : {}) }, visibleIds !== undefined);

  const writable = calendars?.filter((c) => c.writable) ?? [];
  const defaultCalendar = writable.find((c) => c.id === prefs.defaultCalendarId) ?? writable.find((c) => c.primary) ?? writable[0];
  const reload = () => {
    agenda.reload();
    if (calendarsError) reloadCalendars();
  };
  const ops = usePlannerActions({ defaultCalendar, events: agenda.events, reload });
  const colorOf = (id: string) => calendars?.find((c) => c.id === id)?.color ?? '#6d5cf0';

  // Carte à planifier (bouton de la fenêtre de carte) : éditeur au prochain créneau libre.
  const pendingId = usePlannerUi((s) => s.pendingCardId);
  const pendingCard = useStore((s) => (pendingId ? s.cards[pendingId] : undefined));
  const ready = calendars !== null && !agenda.loading;
  useEffect(() => {
    if (!pendingCard || !ready) return;
    plannerUi.clearPending();
    ops.planCard(pendingCard);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois par demande
  }, [pendingCard, ready]);

  const onNew = () => {
    const slot = nextFreeSlot(agenda.events, days.some((d) => d.toDateString() === new Date().toDateString()) ? new Date() : (days[0] ?? new Date()));
    ops.createAt(slot.start, slot.end);
  };

  const failure = calendarsError ?? agenda.error;
  return (
    <>
      <PlannerToolbar
        days={days}
        calendars={calendars}
        storedAt={agenda.storedAt}
        refreshing={agenda.refreshing}
        canCreate={defaultCalendar !== undefined}
        onStep={(delta) => setCursor((c) => addDays(c, delta * stepDays(prefs.range)))}
        onToday={() => setCursor(new Date())}
        onNew={onNew}
        onRefresh={reload}
        onDisconnect={() => void calendarAdapter().disconnect()}
      />
      {failure ? (
        <div className={styles.banner} role="alert">
          <CircleAlert aria-hidden />
          <span className={styles.bannerText}>{failure.message}</span>
          <Button size="sm" variant="secondary" onClick={reload}>
            Réessayer
          </Button>
        </div>
      ) : null}
      <div className={styles.gridArea}>
        {agenda.loading || calendars === null ? (
          <div className={styles.skeleton} aria-busy="true" aria-label="Chargement de l’agenda">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={i % 2 ? 56 : 32} width={`${60 + ((i * 13) % 35)}%`} radius={8} />
            ))}
          </div>
        ) : (
          <>
            <TimeGrid
              days={days}
              events={agenda.events}
              colorOf={colorOf}
              canCreate={defaultCalendar !== undefined}
              onCreate={ops.createAt}
              onOpen={ops.edit}
              onDropCard={(cardId, start) => void ops.dropCard(cardId, start)}
            />
            {agenda.events.length === 0 && !failure ? <p className={styles.emptyNote}>Rien de prévu sur cette période. Cliquez sur un créneau pour ajouter un événement.</p> : null}
          </>
        )}
      </div>
      <MyCardsTray onPlan={ops.planCard} canPlan={defaultCalendar !== undefined} />
      <EventEditor
        draft={ops.draft}
        calendars={calendars ?? []}
        busy={ops.busy}
        error={ops.error}
        onSave={(d, original) => void ops.save(d, original)}
        onDelete={(d) => void ops.remove(d)}
        onClose={ops.close}
      />
    </>
  );
}
