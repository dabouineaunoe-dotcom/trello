import { StorageError, type CollectionSnapshot, type PrefsSnapshot, type StorageAdapter, type Unsubscribe } from '@/platform/types';
import { COLLECTION_NAMES, type CollectionMap, type CollectionName, type UserPrefs } from '@/types';

interface Deferred {
  resolve: () => void;
  reject: (e: StorageError) => void;
}

export interface WriteCall {
  kind: 'put' | 'remove' | 'prefs';
  collection?: CollectionName;
  id: string;
  body?: unknown;
  done: Deferred;
}

/**
 * Adaptateur de stockage factice et pilotable : les instantanés sont émis à la demande, chaque
 * écriture reste en suspens jusqu'à `resolveAll()` / `rejectNext()` (ou `autoResolve`).
 */
export class FakeStorage implements StorageAdapter {
  readonly kind = 'shared' as const;
  autoResolve = false;
  readonly writes: WriteCall[] = [];
  private readonly open: WriteCall[] = [];
  private readonly listeners = new Map<string, (snap: CollectionSnapshot<CollectionName>) => void>();
  private prefsListener: ((snap: PrefsSnapshot) => void) | null = null;
  private prefsError: ((e: StorageError) => void) | null = null;
  subscribeCount = 0;

  load<C extends CollectionName>(): Promise<CollectionMap[C][]> {
    return Promise.resolve([]);
  }

  private readonly errorListeners = new Map<string, (e: StorageError) => void>();

  subscribe<C extends CollectionName>(
    collection: C,
    onData: (snapshot: CollectionSnapshot<C>) => void,
    onError?: (error: StorageError) => void,
  ): Unsubscribe {
    this.subscribeCount += 1;
    this.listeners.set(collection, onData as unknown as (snap: CollectionSnapshot<CollectionName>) => void);
    if (onError) this.errorListeners.set(collection, onError);
    return () => this.listeners.delete(collection);
  }

  subscribePrefs(onData: (snapshot: PrefsSnapshot) => void, onError: (error: StorageError) => void): Unsubscribe {
    this.prefsListener = onData;
    this.prefsError = onError;
    return () => {
      this.prefsListener = null;
    };
  }

  private record(call: Omit<WriteCall, 'done'>): Promise<void> {
    return new Promise((resolve, reject) => {
      const full: WriteCall = { ...call, done: { resolve, reject } };
      this.writes.push(full);
      if (this.autoResolve) resolve();
      else this.open.push(full);
    });
  }

  put<C extends CollectionName>(collection: C, entity: CollectionMap[C]): Promise<void> {
    return this.record({ kind: 'put', collection, id: entity.id, body: JSON.parse(JSON.stringify(entity)) });
  }

  remove(collection: CollectionName, id: string): Promise<void> {
    return this.record({ kind: 'remove', collection, id });
  }

  savePrefs(prefs: UserPrefs): Promise<void> {
    return this.record({ kind: 'prefs', id: 'prefs', body: JSON.parse(JSON.stringify(prefs)) });
  }

  // ------------------------------------------------------------------- pilotage des tests
  emit<C extends CollectionName>(collection: C, entities: CollectionMap[C][], fromCache = false): void {
    this.listeners.get(collection)?.({ entities, fromCache });
  }

  /** Erreur terminale de l'abonnement d'une collection. */
  failCollection(collection: CollectionName, error = new StorageError('denied', 'x')): void {
    this.errorListeners.get(collection)?.(error);
  }

  emitPrefs(prefs: UserPrefs | null, fromCache = false): void {
    this.prefsListener?.({ prefs, fromCache });
  }

  failPrefs(): void {
    this.prefsError?.(new StorageError('unavailable', 'x'));
  }

  /** Tout livrer vide (base neuve), préférences comprises. */
  emitEmpty(): void {
    for (const c of COLLECTION_NAMES) this.emit(c, []);
    this.emitPrefs(null);
  }

  get pendingCount(): number {
    return this.open.length;
  }

  resolveAll(): void {
    for (const call of this.open.splice(0)) call.done.resolve();
  }

  rejectNext(error: StorageError): void {
    this.open.shift()?.done.reject(error);
  }
}
