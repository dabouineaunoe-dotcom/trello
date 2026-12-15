import { useCallback, useState } from 'react';
import type { EventDraft } from './EventEditor';
import { nextFreeSlot } from './plannerModel';
import { calendarAdapter, toCalendarError } from './useCalendar';
import { cardMarker, type CalendarEvent, type CalendarInfo } from '@/platform';
import { actions, useStore } from '@/store';
import type { Card } from '@/types';
import { toast } from '@/ui';

/** Description d'un événement « temps de travail » : titre de la carte + lien `#c-<id>`. */
export function workDescription(card: Pick<Card, 'id' | 'title'>, existing = ''): string {
  const marker = cardMarker(card.id);
  if (existing.includes(marker)) return existing;
  const intro = existing.trim() || `Temps de travail : ${card.title}`;
  return `${intro}\n\n${marker}`;
}

function linkedCardOf(eventId: string): Card | undefined {
  return Object.values(useStore.getState().cards).find((c) => c.calendarEventId === eventId);
}

/**
 * Éditeur et opérations d'agenda du Planner : création (clic, glisser, carte déposée), édition,
 * suppression ; lien carte ↔ événement (`calendarEventId`) maintenu dans le store.
 */
export function usePlannerActions(options: { defaultCalendar: CalendarInfo | undefined; events: readonly CalendarEvent[]; reload: () => void }) {
  const { defaultCalendar, events, reload } = options;
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = useCallback((next: EventDraft) => {
    setError(null);
    setDraft(next);
  }, []);
  const close = useCallback(() => {
    if (!busy) setDraft(null);
  }, [busy]);

  const createAt = (start: Date, end: Date, allDay = false) => {
    if (!defaultCalendar) return;
    open({ calendarId: defaultCalendar.id, title: '', start, end, allDay, location: '', description: '' });
  };
  const edit = (event: CalendarEvent) =>
    open({
      id: event.id,
      calendarId: event.calendarId,
      title: event.title,
      start: new Date(event.start),
      end: new Date(event.end),
      allDay: event.allDay,
      location: event.location ?? '',
      description: event.description ?? '',
      ...(event.cardId ? { cardId: event.cardId } : {}),
    });
  /** Éditeur pré-rempli pour une carte, au prochain créneau libre. */
  const planCard = (card: Card) => {
    if (!defaultCalendar) return;
    const slot = nextFreeSlot(events, new Date());
    open({ calendarId: defaultCalendar.id, title: card.title, start: slot.start, end: slot.end, allDay: false, location: '', description: workDescription(card), cardId: card.id });
  };

  const save = async (next: EventDraft, originalCalendarId?: string) => {
    const adapter = calendarAdapter();
    const card = next.cardId ? useStore.getState().cards[next.cardId] : undefined;
    const description = card ? workDescription(card, next.description) : next.description;
    const fields = { title: next.title, start: next.start.toISOString(), end: next.end.toISOString(), allDay: next.allDay, location: next.location, description };
    setBusy(true);
    setError(null);
    try {
      if (!next.id) {
        const created = await adapter.createEvent({ calendarId: next.calendarId, ...fields });
        if (card) actions.setCardCalendarEvent(card.id, created.id);
        actions.updatePlannerPrefs({ defaultCalendarId: next.calendarId });
        toast.success(card ? `Créneau planifié pour « ${card.title} »` : 'Événement créé');
      } else {
        const updated = await adapter.updateEvent(originalCalendarId ?? next.calendarId, next.id, { ...fields, calendarId: next.calendarId });
        const linked = linkedCardOf(next.id);
        if (linked && updated.id !== next.id) actions.setCardCalendarEvent(linked.id, updated.id);
        toast.success('Événement enregistré');
      }
      setDraft(null);
      reload();
    } catch (e) {
      setError(toCalendarError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (target: EventDraft) => {
    if (!target.id) return;
    setBusy(true);
    try {
      await calendarAdapter().deleteEvent(target.calendarId, target.id);
      const linked = linkedCardOf(target.id);
      if (linked) actions.setCardCalendarEvent(linked.id, null);
      toast.success('Événement supprimé');
      setDraft(null);
      reload();
    } catch (e) {
      setError(toCalendarError(e).message);
    } finally {
      setBusy(false);
    }
  };

  /** Carte déposée sur un créneau : événement d'une heure créé tout de suite. */
  const dropCard = async (cardId: string, start: Date) => {
    const card = useStore.getState().cards[cardId];
    if (!card) {
      toast.error('Cette carte est introuvable.');
      return;
    }
    if (!defaultCalendar) {
      toast.error('Aucun agenda modifiable : impossible de planifier ici.');
      return;
    }
    const end = new Date(start.getTime() + 60 * 60_000);
    try {
      const created = await calendarAdapter().createEvent({
        calendarId: defaultCalendar.id,
        title: card.title,
        start: start.toISOString(),
        end: end.toISOString(),
        description: workDescription(card),
      });
      actions.setCardCalendarEvent(card.id, created.id);
      toast.success(`Créneau planifié pour « ${card.title} »`);
      reload();
    } catch (e) {
      toast.error(toCalendarError(e).message);
    }
  };

  return { draft, busy, error, createAt, edit, planCard, save, remove, dropCard, close };
}
