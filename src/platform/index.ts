import { createCalendar, type GoogleProfile } from './calendar';
import { ArtifactIdentity } from './identity/artifactIdentity';
import { LocalIdentity } from './identity/localIdentity';
import { getKeyValueStore } from './kv';
import { ArtifactStorageAdapter } from './storage/artifactStorageAdapter';
import { LocalStorageAdapter } from './storage/localStorageAdapter';
import type { Platform, PlatformKind } from './types';

/** Artifact claude.ai si `window.claude.use` existe, sinon application autonome (SPEC §1). */
export function detectPlatform(): PlatformKind {
  return typeof window !== 'undefined' && typeof window.claude?.use === 'function' ? 'artifact' : 'standalone';
}

/**
 * Taille maximale d'un fichier joint. En artifact un document `db` est plafonné à 256 Kio et un
 * fichier de N octets pèse 4N/3 en base64 : 180 Ko au plus. En autonome : 300 Ko (SPEC §1).
 */
const LIMITS = {
  artifact: { maxAttachmentBytes: 180_000, maxActivityPerBoard: 200 },
  standalone: { maxAttachmentBytes: 300_000, maxActivityPerBoard: 200 },
} as const;

let current: Platform | null = null;

async function createArtifactPlatform(claude: ClaudeRuntime): Promise<Platform> {
  // `use()` se résout tard et peut valoir `null` : l'application est déjà affichée (écran de
  // chargement borné) pendant cette attente.
  // `ui` ne retarde jamais le démarrage : il est résolu à part (voir `platformUi`).
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const local = new LocalStorageAdapter(getKeyValueStore());
  const userId = user ? await user.id() : null;
  return {
    kind: 'artifact',
    // Sans `db` (lecteur déconnecté, capacité non servie) : repli local, signalé par un bandeau.
    storage: db ? new ArtifactStorageAdapter(db, userId, local) : local,
    identity: new ArtifactIdentity(user),
    calendar: createCalendar('artifact'),
    limits: LIMITS.artifact,
  };
}

/** Après connexion Google (autonome) : le profil local « Moi » prend le nom et la photo du compte. */
function adoptGoogleProfile(profile: GoogleProfile): void {
  const platform = current;
  if (!platform) return;
  const { identity } = platform;
  void identity
    .me()
    .then((me) => {
      if (!me.id || !identity.local) return;
      identity.local.update(me.id, { ...(profile.name ? { name: profile.name } : {}), ...(profile.picture ? { avatarUrl: profile.picture } : {}) });
    })
    .catch(() => undefined);
}

function createStandalonePlatform(): Platform {
  const kv = getKeyValueStore();
  return {
    kind: 'standalone',
    storage: new LocalStorageAdapter(kv),
    identity: new LocalIdentity(kv),
    calendar: createCalendar('standalone', adoptGoogleProfile),
    limits: LIMITS.standalone,
  };
}

/** Construit la plateforme (une seule fois). En artifact, peut prendre plusieurs secondes. */
export async function initPlatform(): Promise<Platform> {
  if (current) return current;
  const claude = detectPlatform() === 'artifact' ? window.claude : undefined;
  current = claude ? await createArtifactPlatform(claude) : createStandalonePlatform();
  return current;
}

let uiPromise: Promise<ClaudeUi | null> | null = null;

/**
 * Capacité `ui` de l'artifact (boutons de la plateforme), résolue paresseusement et à part :
 * `null` en autonome, si la capacité n'est pas déclarée, ou si elle ne répond pas.
 */
export function platformUi(): Promise<ClaudeUi | null> {
  if (!uiPromise) {
    const claude = detectPlatform() === 'artifact' ? window.claude : undefined;
    uiPromise = claude ? claude.use('ui').catch(() => null) : Promise.resolve(null);
  }
  return uiPromise;
}

/** La plateforme initialisée. Lève une erreur avant la fin de `initPlatform` (bug d'appelant). */
export function getPlatform(): Platform {
  if (!current) throw new Error('Plateforme non initialisée : attendre initPlatform().');
  return current;
}

/** `true` une fois la plateforme prête (les composants sous `AppShell` peuvent le supposer). */
export function isPlatformReady(): boolean {
  return current !== null;
}

/** Tests uniquement : injecte (ou retire) une plateforme. */
export function setPlatformForTests(platform: Platform | null): void {
  current = platform;
}

export type * from './types';
export { StorageError } from './types';
export * from './calendar/types';
