import { useSyncExternalStore } from 'react';

/**
 * Routeur par hash simple (SPEC §1) : `#home`, `#b-<id>`, `#c-<id>`, `#planner` (+ `#ui-kit` en
 * développement). Jamais de `#/chemin`, de query string ni de `pushState`.
 */
export type Route =
  | { name: 'home' }
  | { name: 'board'; boardId: string }
  | { name: 'card'; cardId: string }
  | { name: 'planner' }
  | { name: 'ui-kit' };

const ID = /^[A-Za-z0-9]+$/;

/** Interprète un hash. Tout ce qui n'est pas reconnu mène à l'accueil. */
export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h === 'planner') return { name: 'planner' };
  if (h === 'ui-kit') return { name: 'ui-kit' };
  if (h.startsWith('b-') && ID.test(h.slice(2))) return { name: 'board', boardId: h.slice(2) };
  if (h.startsWith('c-') && ID.test(h.slice(2))) return { name: 'card', cardId: h.slice(2) };
  return { name: 'home' };
}

/** Hash d'une route (à utiliser aussi comme `href` : `<a href={routeHash(route)}>`). */
export function routeHash(route: Route): string {
  switch (route.name) {
    case 'board':
      return `#b-${route.boardId}`;
    case 'card':
      return `#c-${route.cardId}`;
    case 'planner':
      return '#planner';
    case 'ui-kit':
      return '#ui-kit';
    default:
      return '#home';
  }
}

/**
 * Change de page. `replace: true` n'ajoute pas d'entrée d'historique (redirections).
 * @example navigate({ name: 'board', boardId })
 */
export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const hash = routeHash(route);
  if (window.location.hash === hash) return;
  if (options.replace) window.location.replace(hash);
  else window.location.hash = hash;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const getHash = (): string => window.location.hash;

/** La route courante ; le composant se met à jour à chaque changement de hash. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  return parseHash(hash);
}
