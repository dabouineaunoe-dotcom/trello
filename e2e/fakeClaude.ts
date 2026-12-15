/**
 * Faux runtime d'artifact (`window.claude.use`) conforme à `src/platform/claude.d.ts`, injecté
 * avant le chargement de la page (`page.addInitScript(installFakeClaude, options)`).
 *
 * - `db` : magasin de documents en mémoire, sauvegardé dans `sessionStorage` pour survivre à un
 *   rechargement (même onglet = même « serveur ») ; instantanés gelés, livrés tard (jamais au
 *   premier tick), `fromCache: false`.
 * - `user` : un lecteur identifié qui peut écrire ; `profiles`/`search` connaissent une collègue.
 * - `ui` : absent (`null`), comme une vue qui ne sert pas cette capacité.
 *
 * Cette fonction est sérialisée et exécutée dans la page : elle ne doit rien capturer.
 */
export interface FakeClaudeOptions {
  storageKey: string;
  userId: string;
  userName: string;
}

export function installFakeClaude(options: FakeClaudeOptions): void {
  type Body = Record<string, unknown>;
  type Listener = () => void;
  const load = (): Record<string, Body> => {
    try {
      return JSON.parse(sessionStorage.getItem(options.storageKey) ?? '{}') as Record<string, Body>;
    } catch {
      return {};
    }
  };
  const docs = load();
  const frozen = new Map<string, Body>();
  const listeners = new Set<Listener>();
  const persist = (): void => sessionStorage.setItem(options.storageKey, JSON.stringify(docs));
  const later = (fn: () => void): void => {
    setTimeout(fn, 5);
  };
  const notify = (): void => later(() => listeners.forEach((l) => l()));
  const segments = (path: string): string[] => path.split('/').filter(Boolean);
  const check = (path: string, even: boolean): void => {
    const n = segments(path).length;
    if (n === 0 || (n % 2 === 0) !== even) throw new TypeError(`Chemin ${even ? 'de document' : 'de collection'} invalide : ${path}`);
  };
  const deepFreeze = <T>(value: T): T => {
    if (value && typeof value === 'object') {
      Object.values(value as object).forEach(deepFreeze);
      Object.freeze(value);
    }
    return value;
  };
  const bodyOf = (path: string): Body | undefined => {
    const raw = docs[path];
    if (!raw) return undefined;
    let body = frozen.get(path);
    if (!body) {
      body = deepFreeze(JSON.parse(JSON.stringify(raw)) as Body);
      frozen.set(path, body);
    }
    return body;
  };
  const metadata = Object.freeze({ fromCache: false, hasPendingWrites: false });
  const snapDoc = (path: string): ClaudeDocumentSnapshot => {
    const body = bodyOf(path);
    return Object.freeze({ id: segments(path).at(-1) ?? '', exists: body !== undefined, data: () => body, metadata });
  };
  /** Le vrai `db` rejette avec un objet `{ code, message }`, pas une Error. */
  const reject = (code: string, message: string): Promise<never> =>
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    Promise.reject({ code, message });
  const write = (path: string, body: Body | null): Promise<void> => {
    check(path, true);
    const json = body ? JSON.stringify(body) : '';
    if (json.length > 256 * 1024) return reject('invalid_argument', 'Document trop volumineux');
    if (body) docs[path] = JSON.parse(json) as Body;
    else delete docs[path];
    frozen.delete(path);
    persist();
    notify();
    return new Promise((resolve) => later(resolve));
  };

  const docRef = (path: string): ClaudeDocumentReference => {
    check(path, true);
    const ref = {
      id: segments(path).at(-1) ?? '',
      path,
      get: () => new Promise<ClaudeDocumentSnapshot>((resolve) => later(() => resolve(snapDoc(path)))),
      set: (data: Body) => write(path, data),
      update: (data: Body) => (docs[path] ? write(path, { ...docs[path], ...data }) : reject('invalid_argument', 'Document absent')),
      delete: () => write(path, null),
      acquire: () => Promise.resolve({ acquired: true }),
      onSnapshot: (next: (snap: ClaudeDocumentSnapshot) => void) => {
        let last: Body | undefined | null = null;
        const listener = (): void => {
          const body = bodyOf(path);
          if (body === last) return;
          last = body;
          next(snapDoc(path));
        };
        listeners.add(listener);
        later(listener);
        return () => listeners.delete(listener);
      },
      collection: (sub: string) => collectionRef(`${path}/${sub}`),
    };
    return ref;
  };

  const collectionRef = (path: string): ClaudeCollectionReference => {
    check(path, false);
    const depth = segments(path).length + 1;
    const members = (): string[] =>
      Object.keys(docs)
        .filter((p) => p.startsWith(`${path}/`) && segments(p).length === depth)
        .sort();
    const snapQuery = (): ClaudeQuerySnapshot => {
      const list = members().map(snapDoc);
      return Object.freeze({ docs: list, size: list.length, empty: list.length === 0, docChanges: () => [], metadata });
    };
    const ref = {
      path,
      doc: (id?: string) => docRef(`${path}/${id ?? Math.random().toString(36).slice(2, 14)}`),
      add: async (data: Body) => {
        const d = docRef(`${path}/${Math.random().toString(36).slice(2, 14)}`);
        await d.set(data);
        return d;
      },
      where: () => ref,
      orderBy: () => ref,
      limit: () => ref,
      get: () => new Promise<ClaudeQuerySnapshot>((resolve) => later(() => resolve(snapQuery()))),
      onSnapshot: (next: (snap: ClaudeQuerySnapshot) => void) => {
        let last = '';
        const listener = (): void => {
          const key = members()
            .map((p) => `${p}:${JSON.stringify(docs[p])}`)
            .join('|');
          if (key === last && last !== '') return;
          last = key || '∅';
          next(snapQuery());
        };
        listeners.add(listener);
        later(listener);
        return () => listeners.delete(listener);
      },
    };
    return ref;
  };

  const db: ClaudeDb = Object.freeze({ doc: docRef, collection: collectionRef });
  const colleague = 'collegueBBBB';
  const profile = (id: string): ClaudeProfile => ({
    id,
    name: id === options.userId ? options.userName : id === colleague ? 'Camille Collègue' : '',
    avatarUrl: '',
    color: id === options.userId ? '#6d5cf0' : '#0ea5e9',
    email: null,
    isMe: id === options.userId,
    guest: false,
    roles: null,
  });
  const user: ClaudeUser = Object.freeze({
    isOwner: () => Promise.resolve(true),
    canEdit: () => Promise.resolve(true),
    can: () => Promise.resolve(true),
    me: () =>
      Promise.resolve({ id: options.userId, name: options.userName, avatarUrl: '', color: '#6d5cf0', email: null, isOwner: true, canEdit: true }),
    id: () => Promise.resolve(options.userId),
    profiles: (ids: readonly string[] | string) => {
      const out: Record<string, ClaudeProfile> = {};
      for (const id of typeof ids === 'string' ? [ids] : ids) out[id] = profile(id);
      return Promise.resolve(out);
    },
    name: () => Promise.resolve(options.userName),
    avatarUrl: () => Promise.resolve(null),
    search: (query: string) => Promise.resolve([profile(colleague)].filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))),
    email: () => Promise.resolve(null),
  });
  const capabilities: Record<string, unknown> = { db, user };
  const runtime = {
    // Se résout tard (jamais au premier tick), comme la plateforme.
    use: (name: string) => new Promise((resolve) => setTimeout(() => resolve(capabilities[name] ?? null), 30)),
  };
  Object.defineProperty(window, 'claude', { value: Object.freeze(runtime), configurable: false, writable: false });
}
