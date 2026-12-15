/** Magasin clé → chaîne : `localStorage` quand il est utilisable, sinon mémoire vive. */
export interface KeyValueStore {
  readonly persistent: boolean;
  get(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
  keys(prefix: string): string[];
}

export class MemoryStore implements KeyValueStore {
  readonly persistent = false;
  private readonly map = new Map<string, string>();
  get(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  set(key: string, value: string): void {
    this.map.set(key, value);
  }
  delete(key: string): void {
    this.map.delete(key);
  }
  keys(prefix: string): string[] {
    return [...this.map.keys()].filter((k) => k.startsWith(prefix));
  }
}

class BrowserStore implements KeyValueStore {
  readonly persistent = true;
  constructor(private readonly storage: Storage) {}
  get(key: string): string | null {
    return this.storage.getItem(key);
  }
  set(key: string, value: string): void {
    this.storage.setItem(key, value);
  }
  delete(key: string): void {
    this.storage.removeItem(key);
  }
  keys(prefix: string): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.storage.length; i += 1) {
      const k = this.storage.key(i);
      if (k?.startsWith(prefix)) out.push(k);
    }
    return out;
  }
}

let cached: KeyValueStore | null = null;

/** `localStorage` s'il répond (il peut être bloqué dans un cadre isolé), sinon la mémoire. */
export function getKeyValueStore(): KeyValueStore {
  if (cached) return cached;
  try {
    const probe = 'flowboard:probe';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    cached = new BrowserStore(window.localStorage);
  } catch {
    cached = new MemoryStore();
  }
  return cached;
}

export const KEY_PREFIX = 'flowboard:v1:';
