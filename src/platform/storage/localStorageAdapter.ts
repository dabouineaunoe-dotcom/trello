import { KEY_PREFIX, type KeyValueStore } from '../kv';
import { StorageError, type CollectionSnapshot, type PrefsSnapshot, type StorageAdapter, type Unsubscribe } from '../types';
import { normalizeEntity, normalizePrefs } from '@/lib/normalize';
import type { CollectionMap, CollectionName, UserPrefs } from '@/types';

const PREFS_KEY = `${KEY_PREFIX}prefs`;
const collectionPrefix = (c: CollectionName): string => `${KEY_PREFIX}${c}:`;

interface CacheEntry {
  raw: string;
  entity: unknown;
}

/**
 * Persistance autonome : une clé `flowboard:v1:<collection>:<id>` par entité, pour n'écrire que
 * ce qui change. Les autres onglets sont suivis par l'événement `storage`.
 */
export class LocalStorageAdapter implements StorageAdapter {
  readonly kind: 'local' | 'memory';
  /** Chaîne brute → entité assainie : une entité inchangée garde sa référence. */
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly kv: KeyValueStore) {
    this.kind = kv.persistent ? 'local' : 'memory';
  }

  private read<C extends CollectionName>(collection: C): CollectionMap[C][] {
    const out: CollectionMap[C][] = [];
    for (const key of this.kv.keys(collectionPrefix(collection))) {
      const raw = this.kv.get(key);
      if (raw === null) continue;
      const hit = this.cache.get(key);
      if (hit?.raw === raw) {
        if (hit.entity) out.push(hit.entity as CollectionMap[C]);
        continue;
      }
      let entity: CollectionMap[C] | null = null;
      try {
        entity = normalizeEntity(collection, JSON.parse(raw));
      } catch {
        entity = null;
      }
      this.cache.set(key, { raw, entity });
      if (entity) out.push(entity);
    }
    return out;
  }

  load<C extends CollectionName>(collection: C): Promise<CollectionMap[C][]> {
    return Promise.resolve(this.read(collection));
  }

  subscribe<C extends CollectionName>(
    collection: C,
    onData: (snapshot: CollectionSnapshot<C>) => void,
    onError: (error: StorageError) => void,
  ): Unsubscribe {
    let active = true;
    const emit = (): void => {
      if (!active) return;
      try {
        onData({ entities: this.read(collection), fromCache: false });
      } catch (e) {
        onError(new StorageError('unknown', e instanceof Error ? e.message : 'Lecture impossible'));
      }
    };
    queueMicrotask(emit);
    const prefix = collectionPrefix(collection);
    const onStorage = (event: StorageEvent): void => {
      if (event.key === null || event.key.startsWith(prefix)) emit();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }

  private write(key: string, value: string): Promise<void> {
    try {
      this.kv.set(key, value);
      return Promise.resolve();
    } catch {
      return Promise.reject(new StorageError('quota', 'Le stockage local de ce navigateur est plein.'));
    }
  }

  put<C extends CollectionName>(collection: C, entity: CollectionMap[C]): Promise<void> {
    const key = `${collectionPrefix(collection)}${entity.id}`;
    const raw = JSON.stringify(entity);
    this.cache.set(key, { raw, entity });
    return this.write(key, raw);
  }

  remove(collection: CollectionName, id: string): Promise<void> {
    const key = `${collectionPrefix(collection)}${id}`;
    this.cache.delete(key);
    this.kv.delete(key);
    return Promise.resolve();
  }

  private readPrefs(): UserPrefs | null {
    const raw = this.kv.get(PREFS_KEY);
    if (raw === null) return null;
    try {
      return normalizePrefs(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  subscribePrefs(onData: (snapshot: PrefsSnapshot) => void, _onError: (error: StorageError) => void): Unsubscribe {
    let active = true;
    const emit = (): void => {
      if (active) onData({ prefs: this.readPrefs(), fromCache: false });
    };
    queueMicrotask(emit);
    const onStorage = (event: StorageEvent): void => {
      if (event.key === null || event.key === PREFS_KEY) emit();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }

  savePrefs(prefs: UserPrefs): Promise<void> {
    return this.write(PREFS_KEY, JSON.stringify(prefs));
  }
}
