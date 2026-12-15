import type { ID, ISO } from '@/types';

/**
 * Agenda Google (SPEC §5.5). L'interface est figée par la Fondation ; les implémentations
 * réelles sont écrites par l'équipe Vues dans `artifactCalendar.ts` (connecteur `mcp`) et
 * `standaloneCalendar.ts` (OAuth GIS + API REST).
 */

export type CalendarStatus =
  /** Aucun agenda possible dans cette vue (capacité absente, client OAuth non configuré…). */
  | { state: 'unavailable'; reason: string }
  /** Possible, mais l'utilisateur n'a pas encore connecté son agenda. */
  | { state: 'disconnected' }
  | { state: 'connecting' }
  | { state: 'connected'; account?: string }
  /** Connexion refusée ou perdue ; `connect()` permet de réessayer. */
  | { state: 'error'; message: string };

export interface CalendarInfo {
  id: string;
  name: string;
  /** Couleur CSS `#rrggbb`. */
  color: string;
  primary: boolean;
  /** `false` : agenda en lecture seule (pas de création ni de modification). */
  writable: boolean;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  /** Début inclus. Pour `allDay`, minuit local du premier jour. */
  start: ISO;
  /** Fin exclue. Pour `allDay`, minuit local du lendemain du dernier jour. */
  end: ISO;
  allDay: boolean;
  location?: string;
  description?: string;
  /** Lien `https://` vers l'événement dans Google Agenda. */
  htmlLink?: string;
  /** Carte Flowboard liée (extraite de la description, voir `extractCardId`). */
  cardId?: ID;
  updatedAt?: ISO;
}

export interface CalendarEventInput {
  calendarId: string;
  title: string;
  start: ISO;
  end: ISO;
  allDay?: boolean;
  location?: string;
  description?: string;
}

export type CalendarEventPatch = Partial<Omit<CalendarEventInput, 'calendarId'>> & {
  /** Déplacer l'événement vers un autre agenda. */
  calendarId?: string;
};

export interface CalendarRange {
  /** Début inclus. */
  start: ISO;
  /** Fin exclue. */
  end: ISO;
  /** Restreindre à ces agendas ; absent = tous les agendas visibles. */
  calendarIds?: string[];
}

export type CalendarErrorCode =
  | 'unavailable'
  | 'not_connected'
  /** L'utilisateur a refusé le consentement, ou l'agenda est en lecture seule. */
  | 'denied'
  | 'not_found'
  | 'network'
  | 'unknown';

export class CalendarError extends Error {
  readonly code: CalendarErrorCode;
  /** `true` : une nouvelle tentative automatique (lecture seulement) peut réussir. */
  readonly retryable: boolean;
  constructor(code: CalendarErrorCode, message: string, retryable = false) {
    super(message);
    this.name = 'CalendarError';
    this.code = code;
    this.retryable = retryable;
  }
}

/** Livraison d'un abonnement aux événements (`watchEvents`). */
export interface CalendarEventsUpdate {
  /** Derniers événements connus (conservés lors d'une erreur passagère, retirés sur un refus). */
  events: CalendarEvent[];
  /** Date (ms) à laquelle ces données ont été produites par le serveur : fraîcheur affichée. */
  storedAt: number;
  /** Une actualisation est déjà en cours : une livraison plus récente suivra. */
  revalidating?: boolean;
  /** Échec de la dernière actualisation. */
  error?: CalendarError;
}

/**
 * Contrat :
 * - `status()` est synchrone et bon marché ; `subscribe` notifie chaque changement de statut ;
 * - `connect()` n'est appelé que depuis un geste de l'utilisateur (clic) : c'est lui qui
 *   déclenche le consentement. Il ne rejette pas : il renvoie le nouveau statut ;
 * - les autres méthodes rejettent avec une `CalendarError` ;
 * - les textes renvoyés (titres, lieux, descriptions) sont des données non fiables.
 */
export interface CalendarAdapter {
  readonly kind: 'unavailable' | 'mock' | 'artifact' | 'google';
  status(): CalendarStatus;
  subscribe(listener: (status: CalendarStatus) => void): () => void;
  connect(): Promise<CalendarStatus>;
  disconnect(): Promise<void>;
  listCalendars(): Promise<CalendarInfo[]>;
  listEvents(range: CalendarRange): Promise<CalendarEvent[]>;
  createEvent(input: CalendarEventInput): Promise<CalendarEvent>;
  updateEvent(calendarId: string, eventId: string, patch: CalendarEventPatch): Promise<CalendarEvent>;
  deleteEvent(calendarId: string, eventId: string): Promise<void>;
  /**
   * Facultatif : abonnement d'affichage (données gardées à jour par l'adaptateur, cache rejoué
   * puis actualisé). Absent = l'interface appelle `listEvents` elle-même.
   */
  watchEvents?(range: CalendarRange, listener: (update: CalendarEventsUpdate) => void): () => void;
}

const CARD_MARKER = /Flowboard\s*:\s*#c-([A-Za-z0-9]{12})/;

/** Ligne à ajouter à la description d'un événement « temps de travail » lié à une carte. */
export function cardMarker(cardId: ID): string {
  return `Flowboard : #c-${cardId}`;
}

/** Retrouve l'id de carte posé par `cardMarker` dans une description d'événement. */
export function extractCardId(description: string | undefined): ID | undefined {
  return description ? CARD_MARKER.exec(description)?.[1] : undefined;
}
