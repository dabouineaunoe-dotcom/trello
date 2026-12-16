/**
 * Effets v2 d'une modification, appliqués par `commit` juste après la fonction métier, dans la
 * même mise à jour (une écriture, une annulation) :
 * 1. numéros de cartes / préfixes de tableaux pour les nouvelles entités (`Card.number`,
 *    `Board.key`) et renumérotation d'une carte arrivée d'un autre tableau ;
 * 2. événements (diff avant/après) → automatisations du tableau (SPEC §10) ;
 * 3. suivi automatique de l'acteur, puis notifications des autres personnes (SPEC §9).
 *
 * Les modifications en masse (plus de `MAX_EFFECT_CARDS` cartes : import, copie de tableau,
 * déplacer toute une liste…) ne déclenchent ni automatisation ni notification.
 */
import type { Patch } from 'immer';
import type { Ctx, Data } from '../state';
import { applyAutoWatch, createNotifications } from './notify';
import { runAutomations } from './automationRun';
import { diffEvents } from './events';
import { boardKeyFromTitle, uniqueKey } from '@/lib/numbering';
import type { ID } from '@/types';

export const MAX_EFFECT_CARDS = 25;

/** Ids d'entités touchées par des correctifs immer, par collection. */
export function touchedIds(patches: readonly Patch[], collection: string): ID[] {
  const out = new Set<ID>();
  for (const p of patches) {
    if (p.path[0] === collection && typeof p.path[1] === 'string') out.add(p.path[1]);
  }
  return [...out];
}

/** Préfixe pour les tableaux créés sans préfixe (ou avec un préfixe déjà pris). */
function assignBoardKeys(prev: Data, d: Data, boardIds: readonly ID[]): void {
  const fresh = boardIds.filter((id) => !prev.boards[id] && d.boards[id]);
  if (fresh.length === 0) return;
  const used = new Set<string>();
  for (const b of Object.values(prev.boards)) if (b.key) used.add(b.key);
  for (const id of fresh) {
    const board = d.boards[id];
    if (!board) continue;
    const key = board.key && !used.has(board.key) ? board.key : uniqueKey(boardKeyFromTitle(board.title), used);
    used.add(key);
    if (board.key !== key) board.key = key;
  }
}

/** Numéro pour les cartes créées ou arrivées d'un autre tableau (sans numéro, ou numéro déjà pris). */
function assignCardNumbers(prev: Data, d: Data, cardIds: readonly ID[]): void {
  const todo = cardIds.filter((id) => {
    const card = d.cards[id];
    const before = prev.cards[id];
    return card && (!before || before.boardId !== card.boardId || card.number === undefined);
  });
  if (todo.length === 0) return;
  const boards = new Set(todo.map((id) => d.cards[id]?.boardId));
  const skip = new Set(todo);
  const used = new Map<ID, Set<number>>();
  const max = new Map<ID, number>();
  for (const c of Object.values(prev.cards)) {
    if (!boards.has(c.boardId) || skip.has(c.id) || c.number === undefined) continue;
    let set = used.get(c.boardId);
    if (!set) used.set(c.boardId, (set = new Set()));
    set.add(c.number);
    max.set(c.boardId, Math.max(max.get(c.boardId) ?? 0, c.number));
  }
  for (const id of todo) {
    const card = d.cards[id];
    if (!card) continue;
    let set = used.get(card.boardId);
    if (!set) used.set(card.boardId, (set = new Set()));
    let n = card.number;
    if (n === undefined || set.has(n)) n = (max.get(card.boardId) ?? 0) + 1;
    set.add(n);
    max.set(card.boardId, Math.max(max.get(card.boardId) ?? 0, n));
    if (card.number !== n) card.number = n;
  }
}

/**
 * @param prev état avant la modification
 * @param mid état après la fonction métier (non brouillon : base du diff)
 * @param d brouillon de `mid`, modifié ici
 */
export function runEffects(prev: Data, mid: Data, d: Data, ctx: Ctx, patches: readonly Patch[]): void {
  const cardIds = touchedIds(patches, 'cards');
  assignBoardKeys(prev, d, touchedIds(patches, 'boards'));
  assignCardNumbers(prev, d, cardIds);
  if (cardIds.length === 0 || cardIds.length > MAX_EFFECT_CARDS) return;
  const events = diffEvents(prev, mid, cardIds);
  if (events.length === 0) return;
  const produced = runAutomations(d, ctx, events);
  const all = [...events, ...produced];
  applyAutoWatch(d, ctx, all);
  createNotifications(d, ctx, all);
}
