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
import * as attachments from './logic/attachments';
import * as settings from './logic/boardSettings';
import * as boards from './logic/boards';
import * as fields from './logic/cardFields';
import * as cards from './logic/cards';
import * as checklists from './logic/checklists';
import * as comments from './logic/comments';
import * as lists from './logic/lists';
import * as members from './logic/members';
import * as prefs from './logic/prefs';
import type { Ctx, Data } from './state';
import { selectBoard } from './selectors';
import { commit, useStore } from './store';
import { actionsV2 } from './v2/actionsV2';
import { serializeBundle } from '@/lib/bundle';
import { EMPTY_FILTER } from '@/lib/factories';
import { buildExampleBoard } from '@/lib/templates';
import { getPlatform, isPlatformReady } from '@/platform';
import type * as TrelloImport from '@/lib/trelloImport';
import type { CardFilter, ID } from '@/types';

type TrelloImportModule = typeof TrelloImport;
type Logic<A extends unknown[], R> = (d: Data, ctx: Ctx, ...args: A) => R;

/** Lie une fonction métier pure au store. */
function bind<A extends unknown[], R>(fn: Logic<A, R>, undo?: string): (...args: A) => R | undefined {
  return (...args) => commit((d, ctx) => fn(d, ctx, ...args), undo ? { undo } : {});
}

export type ImportResult = { ok: true; boardId: ID } | { ok: false; message: string };

/**
 * Importe un export JSON (Trello ou Flowboard) : crée le tableau complet. Asynchrone : le
 * convertisseur (`lib/trelloImport`) n'est chargé qu'au premier import (découpage du paquet).
 */
async function importFromJson(text: string): Promise<ImportResult> {
  let mod: TrelloImportModule;
  try {
    mod = await import('@/lib/trelloImport');
  } catch {
    return { ok: false, message: 'L’import n’a pas pu être chargé. Vérifiez la connexion et réessayez.' };
  }
  const state = useStore.getState();
  const local = isPlatformReady() ? getPlatform().identity.local : undefined;
  try {
    const bundle = mod.parseImport(text, { ownerId: state.me.id, people: local ? 'keep' : 'drop' });
    if (bundle.people?.length) local?.adopt(bundle.people);
    const boardId = commit((d, ctx) => boards.importBundle(d, ctx, bundle));
    return boardId ? { ok: true, boardId } : { ok: false, message: 'Import impossible : vous n’avez pas les droits d’écriture.' };
  } catch (e) {
    return { ok: false, message: e instanceof mod.ImportError ? e.message : 'Ce fichier n’a pas pu être importé.' };
  }
}

/** Crée le tableau de démonstration (« Charger un exemple »). Renvoie son id. */
function loadExample(): ID | null | undefined {
  const bundle = buildExampleBoard({ ownerId: useStore.getState().me.id });
  return commit((d, ctx) => boards.importBundle(d, ctx, bundle));
}

/** JSON d'export d'un tableau (fichiers joints embarqués), ou `null` s'il n'existe pas. */
function exportBoard(boardId: ID): string | null {
  const state = useStore.getState();
  // Un tableau privé n'existe pas pour un non-membre (SPEC §5.7) : rien à exporter.
  if (!selectBoard(state, boardId)) return null;
  const bundle = boards.collectBundle(state, boardId);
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
  setFilter(boardId, { [key]: next });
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
  setMemberRole: bind(members.setMemberRole),
  /** Retire une personne du tableau (`board.admin`, ou soi-même pour le quitter). */
  removeMember: bind(members.removeMember),
  importBundle: bind(boards.importBundle),
  importFromJson,
  loadExample,
  exportBoard,

  // -------------------------------------------------------------------------- étiquettes
  createLabel: bind(settings.createLabel),
  updateLabel: bind(settings.updateLabel),
  deleteLabel: bind(settings.deleteLabel, 'Étiquette supprimée'),

  // ---------------------------------------------------------------- champs personnalisés
  createCustomField: bind(settings.createCustomField),
  updateCustomField: bind(settings.updateCustomField),
  deleteCustomField: bind(settings.deleteCustomField, 'Champ supprimé'),
  moveCustomField: bind(settings.moveCustomField),
  setCardCustomField: bind(comments.setCardCustomField),

  // ------------------------------------------------------------------------------ listes
  createList: bind(lists.createList),
  renameList: bind(lists.renameList),
  /** `undoable` : toast « Liste déplacée · Annuler » (menus) ; à omettre pour le glisser-déposer. */
  moveList: (listId: ID, target: { index: number; boardId?: ID }, options: { undoable?: boolean } = {}) =>
    commit((d, ctx) => lists.moveList(d, ctx, listId, target), options.undoable ? { undo: 'Liste déplacée' } : {}),
  copyList: bind(lists.copyList),
  archiveList: (listId: ID) => commit((d, ctx) => lists.setListArchived(d, ctx, listId, true), { undo: 'Liste archivée' }),
  restoreList: (listId: ID) => commit((d, ctx) => lists.setListArchived(d, ctx, listId, false)),
  deleteList: bind(lists.deleteList, 'Liste supprimée'),
  /** Repli d'une liste : préférence d'affichage privée (voir `useListCollapsed`). */
  setListCollapsed: bind(prefs.setListCollapsed),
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
  setCardDates: bind(fields.setCardDates),
  setDueComplete: bind(fields.setDueComplete),
  toggleCardLabel: bind(fields.toggleCardLabel),
  toggleCardMember: bind(fields.toggleCardMember),
  setCardCover: bind(fields.setCardCover),
  toggleWatch: bind(fields.toggleWatch),
  setCardTemplate: bind(fields.setCardTemplate),
  /** Crée une carte à partir d'une carte modèle (copie complète, non modèle). */
  createCardFromTemplate: (templateCardId: ID, options: cards.CopyCardOptions) =>
    commit((d, ctx) => cards.copyCard(d, ctx, templateCardId, options)),
  setCardCalendarEvent: bind(fields.setCardCalendarEvent),

  // -------------------------------------------------------------------------- checklists
  addChecklist: bind(checklists.addChecklist),
  updateChecklist: bind(checklists.updateChecklist),
  deleteChecklist: bind(checklists.deleteChecklist, 'Checklist supprimée'),
  moveChecklist: bind(checklists.moveChecklist),
  addCheckItem: bind(checklists.addCheckItem),
  /** Ajoute un élément-carte (« Lier une carte » dans une checklist) + lien bidirectionnel. */
  addCardCheckItem: bind(checklists.addCardCheckItem),
  updateCheckItem: bind(checklists.updateCheckItem),
  deleteCheckItem: bind(checklists.deleteCheckItem),
  moveCheckItem: bind(checklists.moveCheckItem),
  convertCheckItemToCard: bind(checklists.convertCheckItemToCard),

  // ---------------------------------------------------------- pièces jointes et liens
  addLinkAttachment: bind(attachments.addLinkAttachment),
  addFileAttachment: bind(attachments.addFileAttachment),
  addCardAttachment: bind(attachments.addCardAttachment),
  addBoardAttachment: bind(attachments.addBoardAttachment),
  renameAttachment: bind(attachments.renameAttachment),
  removeAttachment: bind(attachments.removeAttachment, 'Pièce jointe supprimée'),
  linkCards: bind(attachments.linkCards),
  unlinkCards: bind(attachments.unlinkCards),

  // ------------------------------------------------------------------------ commentaires
  addComment: bind(comments.addComment),
  editComment: bind(comments.editComment),
  deleteComment: bind(comments.deleteComment, 'Commentaire supprimé'),

  // ------------------------------------------------------------------------- préférences
  setTheme: bind(prefs.setTheme),
  setSidebarOpen: bind(prefs.setSidebarOpen),
  toggleStar: bind(prefs.toggleStar),
  visitBoard: bind(prefs.visitBoard),
  setBoardView: bind(prefs.setBoardView),
  setLabelsExpanded: bind(prefs.setLabelsExpanded),
  updatePlannerPrefs: bind(prefs.updatePlannerPrefs),
  setCalendarOverlay: bind(prefs.setCalendarOverlay),
  /** Animations des fonds (SPEC §12) : `'on' | 'reduced' | 'off'`. */
  setBackgroundMotion: bind(prefs.setBackgroundMotion),
  addInboxItem: bind(prefs.addInboxItem),
  updateInboxItem: bind(prefs.updateInboxItem),
  removeInboxItem: bind(prefs.removeInboxItem, 'Note supprimée'),
  moveInboxItemToList: bind(prefs.moveInboxItemToList),

  // ----------------------------------------------------------------------------- filtres
  setFilter,
  clearFilter,
  toggleFilterValue,

  // ------------------------------------------------------------------------------- v2
  ...actionsV2,
} as const;

export type Actions = typeof actions;
export type { BoardPatch, CreateBoardInput } from './logic/boards';
export type { CustomFieldInput, CustomFieldPatch } from './logic/boardSettings';
export type { MemberChangeResult } from './logic/members';
export type { CardPosition, CardTarget, CopyCardOptions, CreateCardInput } from './logic/cards';
export type { CardDatesPatch } from './logic/cardFields';
export type { CheckItemPatch } from './logic/checklists';
export type { AttachResult, FileInput } from './logic/attachments';
export { ATTACHMENT_MIME_TYPES } from './logic/attachments';
export type { ListSort } from './logic/lists';
export type * from './v2/actionsV2';
