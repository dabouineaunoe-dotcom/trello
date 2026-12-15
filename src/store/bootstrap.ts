import { beginLoading, flushWrites, initStore, useStore } from './store';
import { initPlatform } from '@/platform';

let started: Promise<void> | null = null;

/**
 * Démarrage de l'application, à appeler UNE fois au montage (sans l'attendre pour afficher) :
 * 1. lance le chargement borné à 10 s (`sync.status` : `loading` → `unreachable` sans réponse) ;
 * 2. construit la plateforme (en artifact, `claude.use` se résout tard, voire `null`) ;
 * 3. branche le store : identité, un abonnement par collection, file d'écriture.
 * N'écrit jamais rien : une base vide reste vide (écran d'accueil vide).
 */
export function startApp(): Promise<void> {
  if (started) return started;
  beginLoading();
  started = initPlatform()
    .then((platform) => initStore(platform))
    .catch((error: unknown) => {
      useStore.setState((s) => ({
        sync: { ...s.sync, status: 'error', errorMessage: error instanceof Error ? error.message : 'Démarrage impossible' },
      }));
    });
  if (typeof window !== 'undefined') {
    // Les écritures regroupées partent avant que la page ne soit masquée ou fermée.
    window.addEventListener('pagehide', flushWrites);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushWrites();
    });
  }
  return started;
}
