import { createMockCalendar } from './calendar/mock';
import { LocalIdentity } from './identity/localIdentity';
import { MemoryStore } from './kv';
import { LocalStorageAdapter } from './storage/localStorageAdapter';
import type { Platform } from './types';

/** Plateforme entièrement en mémoire, pour les tests (store, composants). */
export function createTestPlatform(overrides: Partial<Platform> = {}): Platform {
  const kv = new MemoryStore();
  return {
    kind: 'standalone',
    storage: new LocalStorageAdapter(kv),
    identity: new LocalIdentity(kv),
    calendar: createMockCalendar({ connected: true, latency: 0 }),
    limits: { maxAttachmentBytes: 300_000, maxActivityPerBoard: 200 },
    ui: null,
    ...overrides,
  };
}
