import { applyPatches, enablePatches, produceWithPatches, type Patch } from 'immer';
import { create } from 'zustand';
import { INITIAL_STATE, type AppState, type Ctx, type Data } from './state';
import { LOAD_TIMEOUT_MS, SyncEngine } from './sync';
import { runEffects } from './v2/effects';
import { rememberPeople } from './v2/peopleCache';
import { nowISO } from '@/lib/dates';
import { deriveBoardKeys, deriveCardNumbers } from '@/lib/numbering';
import type { Platform, PlatformLimits, StorageError } from '@/platform/types';
import { COLLECTION_NAMES, OPTIONAL_COLLECTIONS } from '@/types';
import { toast } from '@/ui/Toast/toastStore';

enablePatches();

/** Le store Zustand. Lecture : `useStore(selecteur)` ; écriture : uniquement via `actions`. */
export const useStore = create<AppState>(() => INITIAL_STATE);

const DEFAULT_LIMITS: PlatformLimits = { maxAttachmentBytes: 300_000, maxActivityPerBoard: 200 };

let engine: SyncEngine | null = null;
let limits: PlatformLimits = DEFAULT_LIMITS;
let loadTimer: ReturnType<typeof setTimeout> | null = null;
let identity: Platform['identity'] | null = null;

/** Adaptateur d'identité branché par `initStore` (`null` avant) — e-mail pour les abonnements. */
export function getStoreIdentity(): Platform['identity'] | null {
  return identity;
}

const REJECTION_MESSAGES: Record<string, string> = {
  denied: 'Modification refusée : vous n’avez pas les droits d’écriture sur ces données.',
  too_large: 'Modification non enregistrée : cet élément est trop volumineux.',
  quota: 'Modification non enregistrée : l’espace de stockage est plein.',
  unavailable: 'Modification non enregistrée : le stockage ne répond pas.',
  unknown: 'Modification non enregistrée.',
};

/**
 * v2 : complète en mémoire les préfixes de tableaux et numéros de cartes absents des documents
 * (dérivation déterministe, jamais écrite d'elle-même — voir `lib/numbering`).
 */
export function withDerivedFields(patch: Partial<Data>): Partial<Data> {
  let out = patch;
  if (patch.boards) {
    const boards = deriveBoardKeys(patch.boards);
    if (boards !== patch.boards) out = { ...out, boards };
  }
  if (patch.cards) {
    const cards = deriveCardNumbers(patch.cards);
    if (cards !== patch.cards) out = { ...out, cards };
  }
  return out;
}

function patchSync(patch: Partial<AppState['sync']>): void {
  useStore.setState((s) => ({ sync: { ...s.sync, ...patch } }));
}

/**
 * Démarre le chargement borné (10 s) : à appeler dès l'affichage, AVANT que la plateforme soit
 * prête (en artifact `claude.use` se résout tard). Sans réponse à l'échéance, l'état passe à
 * `unreachable` ; il rebasculera seul en `ready` à l'arrivée des données.
 */
export function beginLoading(): void {
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    loadTimer = null;
    if (useStore.getState().sync.status === 'loading') patchSync({ status: 'unreachable' });
  }, LOAD_TIMEOUT_MS);
}

function endLoading(): void {
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = null;
}

/**
 * Branche le store sur la plateforme : identité, abonnements (un par collection), file
 * d'écriture. N'écrit rien : une base vide reste vide tant que l'utilisateur n'agit pas.
 */
export async function initStore(platform: Platform): Promise<void> {
  engine?.stop();
  limits = platform.limits;
  identity = platform.identity;
  const [me, canWrite] = await Promise.all([platform.identity.me(), platform.identity.canWrite()]);
  rememberPeople([me]);
  useStore.setState((s) => ({
    me,
    sync: { ...s.sync, persistence: platform.storage.kind, readOnly: canWrite === false },
  }));
  engine = new SyncEngine(platform.storage, {
    getData: () => useStore.getState(),
    applyRemote: (patch) => useStore.setState(withDerivedFields(patch)),
    onReady: () => {
      endLoading();
      patchSync({ status: 'ready' });
    },
    onConfirmedChange: (confirmed) => patchSync({ confirmed }),
    onPendingChange: (pendingWrites) => patchSync({ pendingWrites }),
    onWriteRejected: (error: StorageError, what) => {
      // v2 : un refus sur une collection facultative (règles anciennes…) reste local et discret,
      // sauf pour l'abonnement e-mail, que la personne vient de demander.
      if (what !== 'prefs' && OPTIONAL_COLLECTIONS.includes(what)) {
        if (what === 'subscriptions') toast.error('Préférence e-mail non enregistrée.');
        return;
      }
      // Un refus sur les données partagées vaut pour le reste de la visite (contrat `db`).
      if (error.code === 'denied' && what !== 'prefs') patchSync({ readOnly: true });
      if (what !== 'prefs') toast.error(REJECTION_MESSAGES[error.code] ?? (REJECTION_MESSAGES.unknown as string));
    },
    onFatal: (error) => {
      endLoading();
      patchSync({ status: 'error', errorMessage: error.message });
    },
  });
  engine.start();
}

function makeCtx(): Ctx {
  return { me: useStore.getState().me.id, now: nowISO(), limits };
}

/** Compare deux états et marque « à écrire » les seuls documents dont la référence a changé. */
function enqueueChanges(prev: Data, next: Data, patches: readonly Patch[]): boolean {
  let entitiesChanged = false;
  for (const collection of COLLECTION_NAMES) {
    const a = prev[collection] as Record<string, unknown>;
    const b = next[collection] as Record<string, unknown>;
    if (a === b) continue;
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (a[id] !== b[id]) {
        entitiesChanged = true;
        engine?.markDirty(collection, id);
      }
    }
  }
  if (prev.prefs !== next.prefs) engine?.markPrefsDirty(prefsPatches(patches));
  return entitiesChanged;
}

/** Correctifs immer portant sur les préférences, chemins relatifs à `prefs`. */
function prefsPatches(patches: readonly Patch[]): Patch[] {
  return patches.filter((p) => p.path[0] === 'prefs').map((p) => ({ ...p, path: p.path.slice(1) }));
}

function touchesEntities(patches: Patch[]): boolean {
  return patches.some((p) => (COLLECTION_NAMES as readonly unknown[]).includes(p.path[0]));
}

export interface CommitOptions {
  /** Si défini et que l'action a changé quelque chose : toast avec « Annuler ». */
  undo?: string;
  /** v2 : ne pas appliquer les effets (notifications, automatisations) — lecture/marquage de notifications. */
  skipEffects?: boolean;
}

/**
 * Applique une modification métier : mise à jour optimiste immédiate, puis écriture des seules
 * entités modifiées. En lecture seule, les modifications de données partagées sont ignorées
 * (les préférences restent modifiables). Renvoie le résultat de la recette, ou `undefined` si
 * la modification a été refusée.
 */
export function commit<R>(recipe: (d: Data, ctx: Ctx) => R, options: CommitOptions = {}): R | undefined {
  const prev = useStore.getState();
  const ctx = makeCtx();
  let result: R | undefined;
  const [mid, mainPatches, mainInverse] = produceWithPatches(prev, (draft) => {
    result = recipe(draft, ctx);
  });
  if (ctx.denied) {
    // Droits insuffisants (SPEC §5.7) : rien n'est appliqué, l'utilisateur est prévenu.
    toast.error(ctx.denied);
    return result;
  }
  if (mainPatches.length === 0) return result;
  // v2 : numéros, automatisations, suivi automatique, notifications (même modification).
  const [next, effectPatches, effectInverse] = options.skipEffects
    ? [mid, [], []]
    : produceWithPatches(mid, (draft) => runEffects(prev, mid, draft, ctx, mainPatches));
  const patches = [...mainPatches, ...effectPatches];
  const inverse = [...effectInverse, ...mainInverse];
  if (prev.sync.readOnly && touchesEntities(patches)) {
    toast.error('Lecture seule : vous ne pouvez pas modifier ces données.');
    return undefined;
  }
  useStore.setState(next, true);
  enqueueChanges(prev, next, patches);
  if (options.undo) toast.undo(options.undo, () => revert(inverse));
  return result;
}

/** Annule une modification en rejouant ses correctifs inverses (toast « Annuler »). */
function revert(inverse: Patch[]): void {
  const prev = useStore.getState();
  try {
    const next = applyPatches(prev, inverse);
    useStore.setState(next, true);
    enqueueChanges(prev, next, inverse);
  } catch {
    toast.error('Impossible d’annuler : les données ont changé entre-temps.');
  }
}

/** Écrit immédiatement tout ce qui est en attente (avant fermeture, tests). */
export function flushWrites(): void {
  engine?.flush();
}

/** Tests : remet le store à zéro et détache la synchronisation. */
export function resetStoreForTests(overrides: Partial<AppState> = {}): void {
  engine?.stop();
  engine = null;
  identity = null;
  limits = DEFAULT_LIMITS;
  endLoading();
  toast.clear();
  useStore.setState({ ...INITIAL_STATE, sync: { ...INITIAL_STATE.sync, status: 'ready', confirmed: true }, ...overrides }, true);
}

/** Tests : le moteur de synchronisation courant. */
export function getSyncEngineForTests(): SyncEngine | null {
  return engine;
}
