import { StorageError, type CollectionSnapshot, type PrefsSnapshot, type StorageAdapter, type StorageErrorCode, type Unsubscribe } from '../types';
import { isSafeKey } from '@/lib/ids';
import { normalizeEntity, normalizePrefs } from '@/lib/normalize';
import type { CollectionMap, CollectionName, UserPrefs } from '@/types';

/** Collections lues seulement pour l'utilisateur courant (v2). */
const PERSONAL_COLLECTIONS: readonly CollectionName[] = ['notifications', 'subscriptions'];

/** Plafond d'un document `db` (256 Kio), avec une marge pour l'enveloppe. */
export const MAX_DOCUMENT_BYTES = 250 * 1024;

function toStorageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  const e = (typeof error === 'object' && error !== null ? error : {}) as Partial<ClaudeDbError>;
  const message = typeof e.message === 'string' ? e.message : 'Erreur de stockage';
  const codes: Record<string, StorageErrorCode> = {
    invalid_argument: 'denied',
    transform_error: 'denied',
    quota_exceeded: 'quota',
    resource_exhausted: 'unavailable',
    unavailable: 'unavailable',
    revoked: 'revoked',
    not_granted: 'revoked',
    capability_disabled: 'revoked',
    capability_removed: 'revoked',
  };
  // Code inconnu = `unavailable` (contrat de la capacité).
  return new StorageError(codes[String(e.code)] ?? 'unavailable', message);
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** `unavailable` sur un verbe : réessayer UNE fois après un court délai aléatoire. */
async function withRetry(run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (first) {
    const error = toStorageError(first);
    if (error.code !== 'unavailable') throw error;
    await wait(400 + Math.random() * 800);
    try {
      await run();
    } catch (second) {
      throw toStorageError(second);
    }
  }
}

/** Copie JSON pure : retire les `undefined` et détache des objets gelés du store. */
function toPlainJson(value: object): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

/**
 * Persistance partagée sur la capacité `db` de l'artifact.
 * Collections plates `boards|lists|cards|activity|files/{id}` et, en v2,
 * `notifications|automations|github|subscriptions/{id}` ; préférences privées dans
 * `data/users/<userId>/prefs` (chemin de DOCUMENT : `data/users/<id>` seul est une collection).
 */
export class ArtifactStorageAdapter implements StorageAdapter {
  readonly kind = 'shared' as const;
  /** Corps brut gelé → entité assainie. Un document inchangé est le même objet d'une livraison à l'autre. */
  private readonly normalized = new WeakMap<object, unknown>();

  /**
   * @param db espace de noms `db` résolu.
   * @param userId valeur attendue de `user.id()` ; `null` = pas de sous-arbre privé.
   * @param fallbackPrefs préférences de repli quand il n'y a pas d'identité.
   */
  constructor(
    private readonly db: ClaudeDb,
    private readonly userId: string | null,
    private readonly fallbackPrefs: Pick<StorageAdapter, 'subscribePrefs' | 'savePrefs'>,
  ) {}

  private convert<C extends CollectionName>(collection: C, docs: ClaudeDocumentSnapshot[]): CollectionMap[C][] {
    const out: CollectionMap[C][] = [];
    for (const doc of docs) {
      const body = doc.exists ? doc.data() : undefined;
      if (!body) continue;
      let entity = this.normalized.get(body) as CollectionMap[C] | null | undefined;
      if (entity === undefined) {
        // L'id du document fait foi, quel que soit le champ `id` du corps.
        entity = normalizeEntity(collection, { ...body, id: doc.id });
        this.normalized.set(body, entity);
      }
      if (entity) out.push(entity);
    }
    return out;
  }

  /**
   * v2 : les notifications et l'abonnement e-mail sont personnels — abonnement filtré au
   * destinataire courant (`where('userId', '==', id)`, opérateur de la capacité `db`). Sans
   * identité : `null` (collection vide). Le filtrage est refait côté client par les sélecteurs.
   */
  private query(collection: CollectionName): ClaudeQuery | null {
    if (!PERSONAL_COLLECTIONS.includes(collection)) return this.db.collection(collection);
    if (!this.userId || !isSafeKey(this.userId)) return null;
    return this.db.collection(collection).where('userId', '==', this.userId);
  }

  async load<C extends CollectionName>(collection: C): Promise<CollectionMap[C][]> {
    try {
      const query = this.query(collection);
      if (!query) return [];
      const snap = await query.get();
      return this.convert(collection, snap.docs);
    } catch (e) {
      throw toStorageError(e);
    }
  }

  subscribe<C extends CollectionName>(
    collection: C,
    onData: (snapshot: CollectionSnapshot<C>) => void,
    onError: (error: StorageError) => void,
  ): Unsubscribe {
    try {
      const query = this.query(collection);
      if (!query) {
        queueMicrotask(() => onData({ entities: [], fromCache: false }));
        return () => undefined;
      }
      return query.onSnapshot(
        (snap) => onData({ entities: this.convert(collection, snap.docs), fromCache: snap.metadata.fromCache }),
        (e) => onError(toStorageError(e)),
      );
    } catch (e) {
      queueMicrotask(() => onError(toStorageError(e)));
      return () => undefined;
    }
  }

  put<C extends CollectionName>(collection: C, entity: CollectionMap[C]): Promise<void> {
    if (!isSafeKey(entity.id)) return Promise.reject(new StorageError('denied', 'Identifiant invalide'));
    const body = toPlainJson(entity);
    if (JSON.stringify(body).length > MAX_DOCUMENT_BYTES) {
      return Promise.reject(new StorageError('too_large', 'Cet élément est trop volumineux pour être enregistré.'));
    }
    return withRetry(() => this.db.doc(`${collection}/${entity.id}`).set(body));
  }

  remove(collection: CollectionName, id: string): Promise<void> {
    if (!isSafeKey(id)) return Promise.resolve();
    return withRetry(() => this.db.doc(`${collection}/${id}`).delete());
  }

  private prefsRef(): ClaudeDocumentReference | null {
    if (!this.userId || !isSafeKey(this.userId)) return null;
    try {
      return this.db.doc(`data/users/${this.userId}/prefs`);
    } catch {
      return null;
    }
  }

  subscribePrefs(onData: (snapshot: PrefsSnapshot) => void, onError: (error: StorageError) => void): Unsubscribe {
    const ref = this.prefsRef();
    if (!ref) return this.fallbackPrefs.subscribePrefs(onData, onError);
    return ref.onSnapshot(
      (snap) => {
        const body = snap.exists ? snap.data() : undefined;
        onData({ prefs: body ? normalizePrefs(body) : null, fromCache: snap.metadata.fromCache });
      },
      (e) => onError(toStorageError(e)),
    );
  }

  savePrefs(prefs: UserPrefs): Promise<void> {
    const ref = this.prefsRef();
    if (!ref) return this.fallbackPrefs.savePrefs(prefs);
    return withRetry(() => ref.set(toPlainJson(prefs)));
  }
}
