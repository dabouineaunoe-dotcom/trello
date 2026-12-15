/** Sélecteurs : activité, pièces jointes, recherche globale, dérivés de carte. */
import { EMPTY, keyed, memo } from './memo';
import { byTitle, selectBoard } from './selectors';
import type { AppState } from './state';
import { foldText } from '@/lib/filters';
import { isSafeHttpsUrl } from '@/lib/markdown';
import type { Activity, Attachment, Board, Card, ID } from '@/types';

// ------------------------------------------------------------------------------ activité

const activityIndex = memo((activity: AppState['activity']) => {
  const byBoard = new Map<ID, Activity[]>();
  const byCard = new Map<ID, Activity[]>();
  const sorted = Object.values(activity).sort((a, b) => b.at.localeCompare(a.at));
  for (const a of sorted) {
    const board = byBoard.get(a.boardId);
    if (board) board.push(a);
    else byBoard.set(a.boardId, [a]);
    if (!a.cardId) continue;
    const card = byCard.get(a.cardId);
    if (card) card.push(a);
    else byCard.set(a.cardId, [a]);
  }
  return { byBoard, byCard };
});

/** Journal d'un tableau, du plus récent au plus ancien. */
export const selectBoardActivity = keyed(
  (s) => [s.activity],
  (s, boardId) => activityIndex(s.activity).byBoard.get(boardId) ?? EMPTY,
);

/** Journal d'une carte, du plus récent au plus ancien. */
export const selectCardActivity = keyed(
  (s) => [s.activity],
  (s, cardId) => activityIndex(s.activity).byCard.get(cardId) ?? EMPTY,
);

// ------------------------------------------------------------------------- pièces jointes

/**
 * URL affichable d'une pièce jointe : data: URL du fichier (collection `files`) ou lien
 * `https://`. `undefined` si le contenu est absent ou le lien non sûr.
 */
export function selectAttachmentUrl(s: AppState, attachment: Attachment): string | undefined {
  if (attachment.kind === 'file') return s.files[attachment.id]?.dataUrl;
  if (attachment.kind === 'link') return isSafeHttpsUrl(attachment.url) ? attachment.url : undefined;
  return undefined;
}

/** data: URL de l'image de couverture d'une carte, si sa couverture est une image jointe. */
export function selectCoverImageUrl(s: AppState, card: Card | undefined): string | undefined {
  if (card?.cover?.kind !== 'image') return undefined;
  const att = card.attachments.find((a) => a.id === card.cover?.value);
  return att?.mime?.startsWith('image/') ? s.files[att.id]?.dataUrl : undefined;
}

// ----------------------------------------------------------------------------- recherche

export interface SearchResults {
  boards: Board[];
  cards: Card[];
}

/**
 * Recherche globale (SPEC §5.6) : tableaux par titre, cartes par titre puis description.
 * Insensible à la casse et aux accents ; tous les mots doivent être présents.
 */
export function searchAll(s: AppState, query: string, limit = 20): SearchResults {
  const words = foldText(query.trim()).split(/\s+/).filter(Boolean);
  if (words.length === 0) return { boards: [], cards: [] };
  const has = (text: string): boolean => {
    const folded = foldText(text);
    return words.every((w) => folded.includes(w));
  };
  const visible = (boardId: ID): boolean => selectBoard(s, boardId) !== undefined;
  const boards = Object.values(s.boards).filter((b) => visible(b.id) && has(b.title)).sort(byTitle).slice(0, limit);
  const inTitle: Card[] = [];
  const inBody: Card[] = [];
  for (const card of Object.values(s.cards)) {
    if (card.archived || s.lists[card.listId]?.archived || s.boards[card.boardId]?.closed || !visible(card.boardId)) continue;
    if (has(card.title)) inTitle.push(card);
    else if (has(`${card.title}\n${card.description}`)) inBody.push(card);
  }
  const recent = (a: Card, b: Card): number => b.updatedAt.localeCompare(a.updatedAt);
  return { boards, cards: [...inTitle.sort(recent), ...inBody.sort(recent)].slice(0, limit) };
}

// ------------------------------------------------------------------------------- dérivés

/** Progression des checklists d'une carte. */
export function checklistProgress(card: Pick<Card, 'checklists'>): { done: number; total: number; percent: number } {
  let done = 0;
  let total = 0;
  for (const cl of card.checklists) {
    total += cl.items.length;
    done += cl.items.filter((i) => i.done).length;
  }
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}
