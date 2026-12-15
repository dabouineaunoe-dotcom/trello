import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { addMonths, addWeeks, endOfWeek, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { useMemo, useState } from 'react';
import { CalendarDay } from './CalendarDay';
import { CardChip } from './CalendarChips';
import { CalendarToolbar } from './CalendarToolbar';
import styles from './CalendarView.module.css';
import { cardsByDay, dueOnDay, eventsByDay, dayKey, parseDayKey } from './calendarModel';
import { DayCreatePopover } from './DayCreatePopover';
import { markDragEnd } from './dragGuard';
import { useCalendarEvents, useCalendars, useCalendarStatus } from '@/features/planner/useCalendar';
import type { CalendarEvent } from '@/platform';
import { monthGrid, weekDays, weekdayLabels, WEEK_OPTIONS } from '@/lib/dates';
import { actions, useBoard, useBoardCards, useBoardLists, useCan, usePrefs } from '@/store';
import { cx, useIsMobile } from '@/ui';

export type CalendarMode = 'month' | 'week';

/**
 * Vue Calendrier (SPEC §5.4) : mois / semaine, cartes sur leur échéance, glisser une carte change
 * sa date (souris, tactile par appui long, clavier : Espace pour saisir, flèches, Espace pour
 * déposer), clic sur un jour = nouvelle carte datée, superposition facultative de l'agenda Google.
 */
export function CalendarView({ boardId }: { boardId: string }) {
  const board = useBoard(boardId);
  const lists = useBoardLists(boardId);
  const cards = useBoardCards(boardId);
  const editable = useCan(boardId, 'card.edit');
  const prefs = usePrefs();
  const mobile = useIsMobile();
  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [creating, setCreating] = useState<{ day: Date; anchor: { x: number; y: number } } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const days = useMemo(() => (mode === 'month' ? monthGrid(cursor) : weekDays(cursor)), [mode, cursor]);
  const range = useMemo(() => {
    const first = days[0] ?? startOfWeek(cursor, WEEK_OPTIONS);
    const last = days[days.length - 1] ?? endOfWeek(cursor, WEEK_OPTIONS);
    return { start: first.toISOString(), end: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).toISOString() };
  }, [days, cursor]);

  const status = useCalendarStatus();
  const overlay = prefs.calendarOverlay && status.state === 'connected';
  const { calendars } = useCalendars(overlay);
  const visibleIds = useMemo(() => calendars?.filter((c) => !prefs.planner.hiddenCalendarIds.includes(c.id)).map((c) => c.id), [calendars, prefs.planner.hiddenCalendarIds]);
  const agenda = useCalendarEvents({ ...range, ...(visibleIds ? { calendarIds: visibleIds } : {}) }, overlay && visibleIds !== undefined);

  const byDay = useMemo(() => cardsByDay(cards), [cards]);
  const eventDays = useMemo(() => (overlay ? eventsByDay(agenda.events.filter((e) => !e.cardId)) : new Map<string, CalendarEvent[]>()), [overlay, agenda.events]);
  const colorOf = (id: string) => calendars?.find((c) => c.id === id)?.color ?? 'var(--accent)';
  const undated = useMemo(() => cards.filter((c) => !c.due).length, [cards]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );
  const onDragStart = (event: DragStartEvent) => setDragging(String(event.active.data.current?.cardId ?? ''));
  const onDragEnd = (event: DragEndEvent) => {
    markDragEnd();
    setDragging(null);
    const cardId: unknown = event.active.data.current?.cardId;
    const day = event.over ? parseDayKey(String(event.over.id)) : null;
    const card = cards.find((c) => c.id === cardId);
    if (!card || !day || (card.due && dayKey(new Date(card.due)) === dayKey(day))) return;
    actions.setCardDates(card.id, { due: dueOnDay(card.due, day) });
  };
  const draggedCard = dragging ? cards.find((c) => c.id === dragging) : undefined;

  if (!board) return null;
  const step = (delta: number) => setCursor((c) => (mode === 'month' ? addMonths(c, delta) : addWeeks(c, delta)));
  const monthStart = startOfMonth(cursor);

  return (
    <div className={styles.root}>
      <CalendarToolbar
        mode={mode}
        cursor={cursor}
        onMode={setMode}
        onStep={step}
        onToday={() => setCursor(new Date())}
        overlay={prefs.calendarOverlay}
        status={status}
        agendaError={overlay ? agenda.error : null}
        agendaLoading={overlay && (agenda.loading || agenda.refreshing)}
        undated={undated}
      />
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className={styles.panel} data-surface="solid">
          <div role="grid" aria-label={mode === 'month' ? 'Cartes du mois' : 'Cartes de la semaine'} aria-readonly={!editable} className={cx(styles.grid, mode === 'week' && styles.gridWeek)}>
            {mode === 'month' ? (
              <div role="row" className={styles.weekdays}>
                {weekdayLabels(mobile ? 'EEEEEE' : 'EEE').map((d) => (
                  <span key={d} role="columnheader" className={styles.weekdayHead}>
                    {d}
                  </span>
                ))}
              </div>
            ) : null}
            <div role="row" className={cx(styles.cells, mode === 'month' ? styles.cellsMonth : styles.cellsWeek)}>
              {days.map((day) => {
                const key = dayKey(day);
                return (
                  <CalendarDay
                    key={key}
                    day={day}
                    mode={mode}
                    outside={mode === 'month' && !isSameMonth(day, monthStart)}
                    cards={byDay.get(key) ?? []}
                    events={eventDays.get(key) ?? []}
                    labels={board.labels}
                    colorOf={colorOf}
                    editable={editable}
                    limit={mode === 'week' ? 99 : mobile ? 2 : 3}
                    compact={mode === 'month' && mobile}
                    onCreate={(d, anchor) => setCreating({ day: d, anchor })}
                  />
                );
              })}
            </div>
          </div>
        </div>
        <DragOverlay dropAnimation={null}>{draggedCard ? <CardChip card={draggedCard} draggable={false} overlay /> : null}</DragOverlay>
      </DndContext>
      <DayCreatePopover target={creating} lists={lists} onClose={() => setCreating(null)} />
    </div>
  );
}
