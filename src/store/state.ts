import { DEFAULT_PREFS } from '@/lib/factories';
import type { PlatformLimits } from '@/platform/types';
import type {
  Activity,
  AppNotification,
  Automation,
  Board,
  Card,
  CardFilter,
  EmailSubscription,
  FileBlob,
  GitHubBoardConfig,
  ID,
  ISO,
  List,
  Member,
  MemberId,
  UserPrefs,
} from '@/types';

/** Données métier : entités normalisées par id + préférences. C'est ce que les actions modifient. */
export interface Data {
  boards: Record<ID, Board>;
  lists: Record<ID, List>;
  cards: Record<ID, Card>;
  activity: Record<ID, Activity>;
  files: Record<ID, FileBlob>;
  /** v2 : notifications (celles de l'utilisateur courant ; celles créées pour d'autres le temps de l'écriture). */
  notifications: Record<ID, AppNotification>;
  /** v2 : règles d'automatisation de tous les tableaux. */
  automations: Record<ID, Automation>;
  /** v2 : réglages GitHub par id de tableau. */
  github: Record<ID, GitHubBoardConfig>;
  /** v2 : abonnement e-mail de l'utilisateur courant (clé = son id). */
  subscriptions: Record<MemberId, EmailSubscription>;
  prefs: UserPrefs;
}

/**
 * Cycle de vie du chargement :
 * - `loading` : plateforme ou premier instantané en attente (≤ 10 s) ;
 * - `ready` : chaque collection a livré un instantané ;
 * - `unreachable` : 10 s sans réponse — les écouteurs restent en place, l'app bascule seule
 *   en `ready` dès que les données arrivent (ne jamais recharger la page) ;
 * - `error` : erreur terminale du magasin.
 */
export type LoadStatus = 'loading' | 'ready' | 'unreachable' | 'error';

export interface SyncState {
  status: LoadStatus;
  /** Données confirmées par le magasin (dernier instantané `fromCache: false` partout). */
  confirmed: boolean;
  /** `shared` | `local` | `memory` — pour le bandeau « non enregistré ». */
  persistence: 'shared' | 'local' | 'memory';
  /** Écritures refusées : l'interface passe en lecture seule pour le reste de la visite. */
  readOnly: boolean;
  /** Nombre de documents en attente d'écriture. */
  pendingWrites: number;
  errorMessage?: string;
}

export interface AppState extends Data {
  sync: SyncState;
  /** Utilisateur courant (résolu au démarrage). `me.id === ''` : pas d'identité. */
  me: Member;
  /** Filtres par tableau (état d'interface, non persisté). */
  filters: Record<ID, CardFilter>;
}

/** Contexte passé à chaque fonction métier. */
export interface Ctx {
  me: MemberId;
  now: ISO;
  limits: PlatformLimits;
  /**
   * Renseigné par une fonction métier quand l'action est refusée faute de droits (SPEC §5.7) :
   * message à afficher. L'action est alors sans effet.
   */
  denied?: string;
}

export const EMPTY_DATA: Data = {
  boards: {},
  lists: {},
  cards: {},
  activity: {},
  files: {},
  notifications: {},
  automations: {},
  github: {},
  subscriptions: {},
  prefs: DEFAULT_PREFS,
};

export const INITIAL_STATE: AppState = {
  ...EMPTY_DATA,
  sync: { status: 'loading', confirmed: false, persistence: 'memory', readOnly: false, pendingWrites: 0 },
  me: { id: '', name: '', color: '#6d5cf0', isMe: true },
  filters: {},
};
