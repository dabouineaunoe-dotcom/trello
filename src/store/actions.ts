/**
 * API d'écriture du store. Toutes les fonctionnalités passent par `actions.*` : mise à jour
 * optimiste, écriture des seules entités modifiées, journal d'activité, toast « Annuler ».
 *
 * Conventions :
 * - une action sur un id inconnu est sans effet (une suppression distante peut toujours devancer) ;
 * - les créations renvoient le nouvel id, ou `null`/`undefined` si rien n'a été créé
 *   (titre vide, cible absente, lecture seule) ;
 * - `{ undoable: true }` / les actions destructrices affichent un toast avec « Annuler ».
 */
import * as boards from './logic/boards';
import * as cards from './logic/cards';
import * as content from './logic/content';
import * as lists from './logic/lists';
import * as prefs from './logic/prefs';
import type { Ctx, Data } from './state';
import { commit, useStore } from './store';
import { serializeBundle } from '@/lib/bundle';
import { EMPTY_FILTER } from '@/lib/factories';
import { buildExampleBoard } from '@/lib/templates';
import { ImportError, parseImport } from '@/lib/trelloImport';
import { getPlatform, isPlatformReady } from '@/platform';
import type { CardFilter, ID } from '@/types';

type Logic<A extends unknown[], R> = (d: Data, ctx: Ctx, ...args: A) => R;

/** Lie une fonction métier pure au store. */
function bind<A extends unknown[], R>(fn: Logic<A, R>, undo?: string): (...args: A) => R | undefined {
  return (...args) => commit((d, ctx) => fn(d, ctx, ...args), undo ? { undo } : {});
}

export type ImportResult = { ok: true; boardId: ID } | { ok: false; message: string };

/** Importe un export JSON (Trello ou Flowboard) : crée le tableau complet. */
function importFromJson(text: string): ImportResult {
  const state = useStore.getState();
  const local = isPlatformReady() ? getPlatform().identity.local : undefined;
  try {
    const bundle = parseImport(text, { ownerId: state.me.id, people: local ? 'keep' : 'drop' });
    if (bundle.people?.length) local?.adopt(bundle.people);
    const boardId = commit((d, ctx) => boards.importBundle(d, ctx, bundle));
    return boardId ? { ok: true, boardId } : { ok: false, message: 'Import impossible : vous n’avez pas les droits d’écriture.' };
  } catch (e) {
    return { ok: false, message: e instanceof ImportError ? e.message : 'Ce fichier n’a pas pu être importé.' };
  }
}

/** Crée le tableau de démonstration (« Charger un exemple »). Renvoie son id. */
function loadExample(): ID | null | undefined {
  const bundle = buildExampleBoard({ ownerId: useStore.getState().me.id });
  return commit((d, ctx) => boards.importBundle(d, ctx, bundle));
}

/** JSON d'export d'un tableau (fichiers joints embarqués), ou `null` s'il n'existe pas. */
function exportBoard(boardId: ID): string | null {
  const bundle = boards.collectBundle(useStore.getState(), boardId);
  return bundle ? serializeBundle(bundle) : null;
}

function setFilter(boardId: ID, patch: Partial<CardFilter>): void {
  useStore.setState((s) => ({
    filters: { ...s.filters, [boardId]: { ...(s.filters[boardId] ?? EMPTY_FILTER), ...patch } },
  }));
}

function clearFilter(boardId: ID): void {
  useStore.setState((s) => {
    if (!s.filters[boardId]) return s;
    const { [boardId]: _removed, ...rest } = s.filters;
    return { filters: rest };
  });
}

/** Bascule une valeur dans un critère multiple du filtre (`memberIds`, `labelIds`, `due`). */
function toggleFilterValue<K extends 'memberIds' | 'labelIds' | 'due'>(boardId: ID, key: K, value: CardFilter[K][number]): void {
  const current = (useStore.getState().filters[boardId] ?? EMPTY_FILTER)[key] as CardFilter[K][number][];
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  setFilter(boardId, { [key]: next } as Partial<CardFilter>);
}

export const actions = {
  // ---------------------------------------------------------------------------- tableaux
  createBoard: bind(boards.createBoard),
  updateBoard: bind(boards.updateBoard),
  closeBoard: (boardId: ID) => commit((d, ctx) => boards.setBoardClosed(d, ctx, boardId, true), { undo: 'Tableau fermé' }),
  reopenBoard: (boardId: ID) => commit((d, ctx) => boards.setBoardClosed(d, ctx, boardId, false)),
  deleteBoard: bind(boards.deleteBoard, 'Tableau supprimé'),
  copyBoard: bind(boards.copyBoard),
  /** Invite une personne ou change son rôle (`board.admin`). Au moins un admin doit rester. */
  setMemberRole: bind(boards.setMemberRole),
  /** Retire une personne du tableau (`board.admin`, ou soi-même pour le quitter). */
  removeMember: bind(boards.removeMember),
  importBundle: bind(boards.importBundle),
  importFromJson,
  loadExample,
  exportBoard,

  // -------------------------------------------------------------------------- étiquettes
  createLabel: bind(boards.createLabel),
  updateLabel: bind(boards.updateLabel),
  deleteLabel: bind(boards.deleteLabel, 'Étiquette supprimée'),

  // ---------------------------------------------------------------- champs personnalisés
  createCustomField: bind(boards.createCustomField),
  updateCustomField: bind(boards.updateCustomField),
  deleteCustomField: bind(boards.deleteCustomField, 'Champ supprimé'),
  moveCustomField: bind(boards.moveCustomField),
  setCardCustomField: bind(content.setCardCustomField),

  // ------------------------------------------------------------------------------ listes
  createList: bind(lists.createList),
  renameList: bind(lists.renameList),
  moveList: bind(lists.moveList),
  copyList: bind(lists.copyList),
  archiveList: (listId: ID) => commit((d, ctx) => lists.setListArchived(d, ctx, listId, true), { undo: 'Liste archivée' }),
  restoreList: (listId: ID) => commit((d, ctx) => lists.setListArchived(d, ctx, listId, false)),
  deleteList: bind(lists.deleteList, 'Liste supprimée'),
  setListCollapsed: bind(lists.setListCollapsed),
  setListColor: bind(lists.setListColor),
  sortList: bind(lists.sortList, 'Liste triée'),
  moveAllCards: bind(lists.moveAllCards, 'Cartes déplacées'),
  archiveAllCards: bind(lists.archiveAllCards, 'Cartes archivées'),

  // ------------------------------------------------------------------------------ cartes
  createCard: bind(cards.createCard),
  createCards: bind(cards.createCards),
  updateCard: bind(cards.updateCard),
  /** `undoable` : toast « Carte déplacée · Annuler » (menus) ; à omettre pour le glisser-déposer. */
  moveCard: (cardId: ID, target: cards.CardTarget, options: { undoable?: boolean } = {}) =>
    commit((d, ctx) => cards.moveCard(d, ctx, cardId, target), options.undoable ? { undo: 'Carte déplacée' } : {}),
  copyCard: bind(cards.copyCard),
  archiveCard: (cardId: ID) => commit((d, ctx) => cards.setCardArchived(d, ctx, cardId, true), { undo: 'Carte archivée' }),
  restoreCard: (cardId: ID) => commit((d, ctx) => cards.setCardArchived(d, ctx, cardId, false)),
  deleteCard: bind(cards.deleteCard, 'Carte supprimée'),
  setCardDates: bind(cards.setCardDates),
  setDueComplete: bind(cards.setDueComplete),
  toggleCardLabel: bind(cards.toggleCardLabel),
  toggleCardMember: bind(cards.toggleCardMember),
  setCardCover: bind(cards.setCardCover),
  toggleWatch: bind(cards.toggleWatch),
  setCardTemplate: bind(cards.setCardTemplate),
  /** Crée une carte à partir d'une carte modèle (copie complète, non modèle). */
  createCardFromTemplate: (templateCardId: ID, options: cards.CopyCardOptions) =>
    commit((d, ctx) => cards.copyCard(d, ctx, templateCardId, options)),
  setCardCalendarEvent: bind(cards.setCardCalendarEvent),

  // -------------------------------------------------------------------------- checklists
  addChecklist: bind(content.addChecklist),
  updateChecklist: bind(content.updateChecklist),
  deleteChecklist: bind(content.deleteChecklist, 'Checklist supprimée'),
  moveChecklist: bind(content.moveChecklist),
  addCheckItem: bind(content.addCheckItem),
  updateCheckItem: bind(content.updateCheckItem),
  deleteCheckItem: bind(content.deleteCheckItem),
  moveCheckItem: bind(content.moveCheckItem),
  convertCheckItemToCard: bind(content.convertCheckItemToCard),

  // ---------------------------------------------------------- pièces jointes et liens
  addLinkAttachment: bind(content.addLinkAttachment),
  addFileAttachment: bind(content.addFileAttachment),
  addCardAttachment: bind(content.addCardAttachment),
  addBoardAttachment: bind(content.addBoardAttachment),
  renameAttachment: bind(content.renameAttachment),
  removeAttachment: bind(content.removeAttachment, 'Pièce jointe supprimée'),
  linkCards: bind(content.linkCards),
  unlinkCards: bind(content.unlinkCards),

  // ------------------------------------------------------------------------ commentaires
  addComment: bind(content.addComment),
  editComment: bind(content.editComment),
  deleteComment: bind(content.deleteComment, 'Commentaire supprimé'),

  // ------------------------------------------------------------------------- préférences
  setTheme: bind(prefs.setTheme),
  setSidebarOpen: bind(prefs.setSidebarOpen),
  toggleStar: bind(prefs.toggleStar),
  visitBoard: bind(prefs.visitBoard),
  setBoardView: bind(prefs.setBoardView),
  setLabelsExpanded: bind(prefs.setLabelsExpanded),
  updatePlannerPrefs: bind(prefs.updatePlannerPrefs),
  setCalendarOverlay: bind(prefs.setCalendarOverlay),
  addInboxItem: bind(prefs.addInboxItem),
  updateInboxItem: bind(prefs.updateInboxItem),
  removeInboxItem: bind(prefs.removeInboxItem, 'Note supprimée'),
  moveInboxItemToList: bind(prefs.moveInboxItemToList),

  // ----------------------------------------------------------------------------- filtres
  setFilter,
  clearFilter,
  toggleFilterValue,
} as const;

export type Actions = typeof actions;
export type { BoardPatch, CreateBoardInput, CustomFieldInput, CustomFieldPatch, MemberChangeResult } from './logic/boards';
export type { CardDatesPatch, CardPosition, CardTarget, CopyCardOptions, CreateCardInput } from './logic/cards';
export type { AttachResult, CheckItemPatch, FileInput } from './logic/content';
export { ATTACHMENT_MIME_TYPES } from './logic/content';
export type { ListSort } from './logic/lists';
