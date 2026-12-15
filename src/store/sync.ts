import type { Data } from './state';
import type { StorageAdapter, StorageError, Unsubscribe } from '@/platform/types';
import { COLLECTION_NAMES, type CollectionMap, type CollectionName, type UserPrefs } from '@/types';

/** Regroupement des écritures (SPEC §4). */
export const WRITE_DEBOUNCE_MS = 300;
/** Délai de chargement borné (SPEC §1). */
export const LOAD_TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 5_000;
const MAX_ATTEMPTS = 3;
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
  private readonly delivered = new Set<string>();
  private readonly confirmedParts = new Set<string>();
  private readonly unsubscribes: Unsubscribe[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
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
            this.applyCollection(collection, snap.entities as Entity[]);
            this.markDelivered(collection, snap.fromCache);
          },
          (error) => this.host.onFatal(error),
        ),
      );
    }
    this.unsubscribes.push(
      this.storage.subscribePrefs(
        (snap) => {
          this.applyPrefs(snap.prefs);
          this.markDelivered(PREFS_KEY, snap.fromCache);
        },
        // Préférences illisibles : on continue avec les valeurs par défaut.
        () => this.markDelivered(PREFS_KEY, false),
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
    if (!this.ready && this.delivered.size === COLLECTION_NAMES.length + 1) {
      this.ready = true;
      this.host.onReady();
    }
    if (before !== this.isConfirmed()) this.host.onConfirmedChange(this.isConfirmed());
  }

  private isConfirmed(): boolean {
    return this.confirmedParts.size === COLLECTION_NAMES.length + 1;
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
      if (mine && sameJson(mine, remote)) next[remote.id] = mine;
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
    if (changed) this.host.applyRemote({ [collection]: next } as Partial<Data>);
  }

  private applyPrefs(prefs: UserPrefs | null): void {
    this.shadowPrefs = prefs;
    if (!prefs || this.isBusy(PREFS_KEY)) return;
    if (!sameJson(this.host.getData().prefs, prefs)) this.host.applyRemote({ prefs });
  }

  /** Marque un document comme modifié localement ; l'écriture partira après le regroupement. */
  markDirty(collection: CollectionName, id: string): void {
    this.pending.add(`${collection}/${id}`);
    this.schedule(WRITE_DEBOUNCE_MS);
  }

  markPrefsDirty(): void {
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
    for (const key of [...this.pending]) {
      if (this.inflight.has(key)) continue;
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
    if (this.pending.has(key)) this.schedule(0);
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
    this.host.applyRemote({ [collection]: map } as Partial<Data>);
  }

  /** Tests : vrai s'il reste des écritures en attente ou en cours. */
  hasPendingWrites(): boolean {
    return this.pending.size + this.inflight.size > 0;
  }
}
