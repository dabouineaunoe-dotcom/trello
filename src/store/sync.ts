import { applyPatches, type Patch } from 'immer';
import type { Data } from './state';
import { DEFAULT_PREFS } from '@/lib/factories';
import type { StorageAdapter, StorageError, Unsubscribe } from '@/platform/types';
import { isDerivedKey, isDerivedNumber } from '@/lib/numbering';
import { COLLECTION_NAMES, OPTIONAL_COLLECTIONS, type Board, type Card, type CollectionMap, type CollectionName, type UserPrefs } from '@/types';

/** Regroupement des écritures (SPEC §4). */
export const WRITE_DEBOUNCE_MS = 300;
/** Délai de chargement borné (SPEC §1). */
export const LOAD_TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 5_000;
const MAX_ATTEMPTS = 3;
/** Écritures simultanées au plus (la capacité `db` limite les écritures concurrentes). */
export const MAX_INFLIGHT = 8;
const PREFS_KEY = 'prefs';

type Entity = CollectionMap[CollectionName];
type EntityMap = Record<string, Entity>;

export interface SyncHost {
  /** Données courantes du store. */
  getData(): Data;
  /** Applique un changement venu du magasin (sans le réécrire). */
  applyRemote(patch: Partial<Data>): void;
  /** Toutes les collections et les préférences ont livré un premier instantané. */
  onReady(): void;
  onConfirmedChange(confirmed: boolean): void;
  onPendingChange(count: number): void;
  /** Écriture définitivement refusée : l'état local a déjà été ramené à la dernière version connue. */
  onWriteRejected(error: StorageError, what: CollectionName | 'prefs'): void;
  /** Erreur terminale d'un abonnement. */
  onFatal(error: StorageError): void;
}

function sameJson(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Collections dont la livraison conditionne « prêt » / « confirmé » (les v2 sont facultatives). */
const CORE_COLLECTIONS = COLLECTION_NAMES.filter((c) => !OPTIONAL_COLLECTIONS.includes(c));
const REQUIRED_PARTS = CORE_COLLECTIONS.length + 1;

/**
 * Égalité « locale ≡ distante » en ignorant les champs v2 dérivés en mémoire et non écrits
 * (`Card.number`, `Board.key` : voir `lib/numbering`) — sinon chaque instantané recréerait
 * toutes les cartes anciennes.
 */
function sameEntity(collection: CollectionName, mine: Entity, remote: Entity): boolean {
  if (sameJson(mine, remote)) return true;
  if (collection === 'cards' && isDerivedNumber(mine as Card) && (remote as Card).number === undefined) {
    const { number: _n, ...rest } = mine as Card;
    return sameJson(rest, remote);
  }
  if (collection === 'boards' && isDerivedKey(mine as Board) && (remote as Board).key === undefined) {
    const { key: _k, ...rest } = mine as Board;
    return sameJson(rest, remote);
  }
  return false;
}

/**
 * Synchronisation store ↔ `StorageAdapter`.
 *
 * - Écritures : seules les entités marquées modifiées sont écrites, après 300 ms de calme,
 *   UNE écriture à la fois par document (une modification pendant l'envoi repart ensuite).
 *   La valeur écrite est lue dans le store au moment de l'envoi (les rafales se fondent).
 * - Lectures : un abonnement par collection, pour la vie de la page. Un instantané remplace la
 *   collection, sauf les documents ayant une écriture locale en attente ou en cours.
 * - Refus : l'entité locale revient à la dernière version connue du magasin.
 */
export class SyncEngine {
  private readonly pending = new Set<string>();
  private readonly inflight = new Set<string>();
  private readonly attempts = new Map<string, number>();
  /** Dernière version connue du magasin, par clé `collection/id` (pour revenir en arrière). */
  private readonly shadow = new Map<string, Entity>();
  private shadowPrefs: UserPrefs | null = null;
  /**
   * Préférences confirmées par le magasin (instantané `fromCache: false`). Avant cela, aucune
   * écriture des préférences ne part (`set` remplacerait le document entier) : les
   * modifications locales sont gardées sous forme de correctifs et rejouées sur la version
   * confirmée (contrat `db` : ne jamais écrire avant qu'une lecture ait répondu).
   */
  private prefsConfirmed = false;
  /** Préférences illisibles (erreur d'abonnement) : elles restent locales pour cette visite. */
  private prefsBlocked = false;
  private earlyPrefsPatches: Patch[] = [];
  private readonly delivered = new Set<string>();
  private readonly confirmedParts = new Set<string>();
  private readonly unsubscribes: Unsubscribe[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Des écritures attendent une place libre (plafond `MAX_INFLIGHT`). */
  private backlog = false;
  private ready = false;
  private lastPendingCount = 0;

  constructor(
    private readonly storage: StorageAdapter,
    private readonly host: SyncHost,
  ) {}

  /** S'abonne à tout (une seule fois). */
  start(): void {
    for (const collection of COLLECTION_NAMES) {
      this.unsubscribes.push(
        this.storage.subscribe(
          collection,
          (snap) => {
            this.applyCollection(collection, snap.entities);
            this.markDelivered(collection, snap.fromCache);
          },
          (error) => {
            // v2 : une collection facultative illisible reste vide, la page continue.
            if (OPTIONAL_COLLECTIONS.includes(collection)) this.markDelivered(collection, false);
            else this.host.onFatal(error);
          },
        ),
      );
    }
    this.unsubscribes.push(
      this.storage.subscribePrefs(
        (snap) => {
          this.applyPrefs(snap.prefs, snap.fromCache);
          this.markDelivered(PREFS_KEY, snap.fromCache);
        },
        // Préférences illisibles : on continue avec les valeurs locales, sans jamais les écrire.
        () => {
          this.prefsBlocked = true;
          this.pending.delete(PREFS_KEY);
          this.earlyPrefsPatches = [];
          this.reportPending();
          this.markDelivered(PREFS_KEY, false);
        },
      ),
    );
  }

  stop(): void {
    for (const off of this.unsubscribes.splice(0)) off();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private markDelivered(part: string, fromCache: boolean): void {
    this.delivered.add(part);
    const before = this.isConfirmed();
    if (fromCache) this.confirmedParts.delete(part);
    else this.confirmedParts.add(part);
    if (!this.ready && this.countRequired(this.delivered) === REQUIRED_PARTS) {
      this.ready = true;
      this.host.onReady();
    }
    if (before !== this.isConfirmed()) this.host.onConfirmedChange(this.isConfirmed());
  }

  private isConfirmed(): boolean {
    return this.countRequired(this.confirmedParts) === REQUIRED_PARTS;
  }

  private countRequired(parts: ReadonlySet<string>): number {
    let n = 0;
    for (const part of parts) if (!OPTIONAL_COLLECTIONS.includes(part as CollectionName)) n += 1;
    return n;
  }

  private isBusy(key: string): boolean {
    return this.pending.has(key) || this.inflight.has(key);
  }

  private applyCollection(collection: CollectionName, entities: Entity[]): void {
    const local = this.host.getData()[collection] as EntityMap;
    const next: EntityMap = {};
    let changed = false;
    const seen = new Set<string>();
    for (const remote of entities) {
      const key = `${collection}/${remote.id}`;
      seen.add(remote.id);
      this.shadow.set(key, remote);
      const mine = local[remote.id];
      if (this.isBusy(key)) {
        // Une écriture locale est en route : la version locale fait foi (y compris « supprimée »).
        if (mine) next[remote.id] = mine;
        continue;
      }
      if (mine && sameEntity(collection, mine, remote)) next[remote.id] = mine;
      else {
        next[remote.id] = remote;
        changed = true;
      }
    }
    for (const [id, mine] of Object.entries(local)) {
      if (seen.has(id)) continue;
      const key = `${collection}/${id}`;
      this.shadow.delete(key);
      if (this.isBusy(key)) next[id] = mine;
      else changed = true;
    }
    if (changed) this.host.applyRemote({ [collection]: next });
  }

  private applyPrefs(prefs: UserPrefs | null, fromCache: boolean): void {
    this.shadowPrefs = prefs;
    if (!fromCache && !this.prefsConfirmed) {
      this.prefsConfirmed = true;
      if (this.earlyPrefsPatches.length > 0) {
        // Rejoue les modifications faites avant la confirmation sur la version du magasin.
        const base = prefs ?? DEFAULT_PREFS;
        let merged: UserPrefs = base;
        try {
          merged = applyPatches(base, this.earlyPrefsPatches);
        } catch {
          merged = base;
        }
        this.earlyPrefsPatches = [];
        this.host.applyRemote({ prefs: merged });
        if (merged !== base) this.schedule(WRITE_DEBOUNCE_MS);
        else this.pending.delete(PREFS_KEY);
        return;
      }
    }
    if (!prefs || this.isBusy(PREFS_KEY)) return;
    if (!sameJson(this.host.getData().prefs, prefs)) this.host.applyRemote({ prefs });
  }

  /** Marque un document comme modifié localement ; l'écriture partira après le regroupement. */
  markDirty(collection: CollectionName, id: string): void {
    this.pending.add(`${collection}/${id}`);
    this.schedule(WRITE_DEBOUNCE_MS);
  }

  /** @param patches correctifs immer relatifs à `prefs` (rejoués si la lecture n'a pas encore répondu). */
  markPrefsDirty(patches: readonly Patch[] = []): void {
    if (this.prefsBlocked) return;
    if (!this.prefsConfirmed) this.earlyPrefsPatches.push(...patches);
    this.pending.add(PREFS_KEY);
    this.schedule(WRITE_DEBOUNCE_MS);
  }

  private schedule(delay: number): void {
    this.reportPending();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, delay);
  }

  private reportPending(): void {
    const count = this.pending.size + this.inflight.size;
    if (count !== this.lastPendingCount) {
      this.lastPendingCount = count;
      this.host.onPendingChange(count);
    }
  }

  /** Envoie tout ce qui est en attente et n'est pas déjà en cours d'écriture. */
  flush(): void {
    this.backlog = false;
    for (const key of [...this.pending]) {
      if (this.inflight.has(key)) continue;
      if (key === PREFS_KEY && !this.prefsConfirmed) continue;
      if (this.inflight.size >= MAX_INFLIGHT) {
        // Le reste part dès qu'une écriture se termine (suppression d'un gros tableau, import…).
        this.backlog = true;
        break;
      }
      this.pending.delete(key);
      this.inflight.add(key);
      void this.write(key).then(
        () => this.settle(key),
        (error: StorageError) => this.fail(key, error),
      );
    }
    this.reportPending();
  }

  private write(key: string): Promise<void> {
    const data = this.host.getData();
    if (key === PREFS_KEY) return this.storage.savePrefs(data.prefs);
    const [collection, id] = key.split('/') as [CollectionName, string];
    const entity = (data[collection] as EntityMap)[id];
    return entity ? this.storage.put(collection, entity) : this.storage.remove(collection, id);
  }

  private settle(key: string): void {
    this.inflight.delete(key);
    this.attempts.delete(key);
    // Modifié de nouveau pendant l'envoi : repartir.
    if (this.pending.has(key) || this.backlog) this.schedule(0);
    else this.reportPending();
  }

  private fail(key: string, error: StorageError): void {
    this.inflight.delete(key);
    const attempt = (this.attempts.get(key) ?? 0) + 1;
    if (error.code === 'unavailable' && attempt < MAX_ATTEMPTS) {
      this.attempts.set(key, attempt);
      this.pending.add(key);
      this.schedule(RETRY_DELAY_MS);
      return;
    }
    this.attempts.delete(key);
    if (error.code === 'revoked') {
      this.host.onFatal(error);
      return;
    }
    // Refus définitif : revenir à la dernière version connue, sauf si l'utilisateur a remodifié.
    if (!this.pending.has(key)) this.revert(key);
    if (this.backlog) this.schedule(0);
    this.reportPending();
    this.host.onWriteRejected(error, key === PREFS_KEY ? 'prefs' : (key.split('/')[0] as CollectionName));
  }

  private revert(key: string): void {
    if (key === PREFS_KEY) {
      if (this.shadowPrefs) this.host.applyRemote({ prefs: this.shadowPrefs });
      return;
    }
    const [collection, id] = key.split('/') as [CollectionName, string];
    const map = { ...(this.host.getData()[collection] as EntityMap) };
    const known = this.shadow.get(key);
    if (known) map[id] = known;
    else delete map[id];
    this.host.applyRemote({ [collection]: map });
  }

  /** Tests : vrai s'il reste des écritures en attente ou en cours. */
  hasPendingWrites(): boolean {
    return this.pending.size + this.inflight.size > 0;
  }
}
