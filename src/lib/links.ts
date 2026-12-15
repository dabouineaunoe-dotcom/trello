import type { ID } from '@/types';

/** Liens internes (SPEC §1 Routage) : `#b-<id>` tableau, `#c-<id>` carte. */
export const boardHash = (boardId: ID): string => `#b-${boardId}`;
export const cardHash = (cardId: ID): string => `#c-${cardId}`;

const LINK = /#(b|c)-([A-Za-z0-9]{12})(?![A-Za-z0-9-])/;

/** Reconnaît un lien Flowboard dans un texte collé (adresse complète ou simple `#c-…`). */
export function parseFlowboardLink(text: string): { kind: 'card' | 'board'; id: ID } | null {
  const match = LINK.exec(text.trim());
  if (!match) return null;
  return { kind: match[1] === 'c' ? 'card' : 'board', id: match[2] as string };
}

/** Adresse partageable de la page courante pour ce hash (« Partager → copier le lien »). */
export function shareUrl(hash: string): string {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}${hash}`;
}
