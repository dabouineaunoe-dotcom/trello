/**
 * Liens entre cartes Trello (cartes « Master » / « Micro ») : Trello affiche une URL de carte
 * `https://trello.com/c/<shortLink>` comme une carte liée, dans une checklist ou en pièce jointe.
 * À l'import, ces URL deviennent des liens Flowboard : élément-carte (`cardId`, texte `#c-<id>`),
 * pièce jointe `card` (`refId`) et lien bidirectionnel `linkedCardIds`. Sans dépendance.
 */
import { cardHash } from './links';
import type { Card, ID } from '@/types';

/** Carte Flowboard cible d'un lien Trello résolu. */
export interface ResolvedCard {
  id: ID;
  title: string;
}

/** Résout un shortLink Trello (8 caractères) ; `undefined` si la carte n'est pas importée. */
export type TrelloCardResolver = (shortLink: string) => ResolvedCard | undefined;

const CARD_URL = /https?:\/\/(?:www\.)?trello\.com\/c\/([A-Za-z0-9]{8})(?:\/[^\s)\]>"'`]*)?/g;
const CARD_URL_ONLY = /^https?:\/\/(?:www\.)?trello\.com\/c\/([A-Za-z0-9]{8})(?:\/[^\s]*)?$/;

/** shortLink d'une URL qui n'est qu'une adresse de carte Trello (`/c/<shortLink>/<slug>`), sinon `null`. */
export function trelloShortLinkOfUrl(url: string): string | null {
  return CARD_URL_ONLY.exec(url.trim())?.[1] ?? null;
}

/** shortLink d'une carte d'export Trello : champ `shortLink`, sinon tiré de `shortUrl` / `url`. */
export function trelloCardShortLink(card: Record<string, unknown>): string | null {
  if (typeof card.shortLink === 'string' && /^[A-Za-z0-9]{8}$/.test(card.shortLink)) return card.shortLink;
  for (const field of ['shortUrl', 'url', '_url']) {
    const value = card[field];
    if (typeof value === 'string') {
      const found = trelloShortLinkOfUrl(value);
      if (found) return found;
    }
  }
  return null;
}

export interface RewrittenItem {
  text: string;
  /** Première carte résolue du texte (élément-carte). */
  cardId?: ID;
  /** shortLinks restés tels quels (carte non importée, archivée ou supprimée). */
  unresolved: string[];
}

/**
 * Remplace dans un texte d'élément de checklist chaque URL de carte Trello résolue par le lien
 * Flowboard `#c-<id>` (le texte autour est gardé) ; les autres restent telles quelles.
 */
export function rewriteTrelloCardLinks(text: string, resolve: TrelloCardResolver): RewrittenItem {
  let cardId: ID | undefined;
  const unresolved: string[] = [];
  const next = text.replace(CARD_URL, (url: string, shortLink: string) => {
    const target = resolve(shortLink);
    if (!target) {
      unresolved.push(shortLink);
      return url;
    }
    cardId ??= target.id;
    return cardHash(target.id);
  });
  return cardId ? { text: next, cardId, unresolved } : { text: next, unresolved };
}

/** Liens bidirectionnels entre les cartes du lot que relient un élément-carte ou une pièce jointe carte. */
export function linkImportedCards(cards: Card[]): void {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const link = (a: Card, otherId: string) => {
    const b = byId.get(otherId);
    if (!b || b.id === a.id) return;
    if (!a.linkedCardIds.includes(b.id)) a.linkedCardIds.push(b.id);
    if (!b.linkedCardIds.includes(a.id)) b.linkedCardIds.push(a.id);
  };
  for (const card of cards) {
    for (const cl of card.checklists) for (const it of cl.items) if (it.cardId) link(card, it.cardId);
    for (const att of card.attachments) if (att.kind === 'card' && att.refId) link(card, att.refId);
  }
}
