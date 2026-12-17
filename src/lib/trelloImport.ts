/**
 * Import d'un export JSON Trello (menu du tableau → Imprimer, exporter et partager → Exporter au
 * format JSON) vers des entités Flowboard. Le fichier est une donnée non fiable : tout est
 * vérifié, rien n'est supposé présent. Aucun appel réseau.
 */
import { isFlowboardExport, parseFlowboardExport, remapBundle } from './bundle';
import { importCustomFields, importFieldValue, mapTrelloColor } from './trelloFields';
import { isLabelColor } from './colors';
import { nowISO, parseDate } from './dates';
import { makeBoard, makeCard, makeList } from './factories';
import { newId } from './ids';
import { isSafeHttpsUrl } from './urls';
import { POSITION_STEP } from './positions';
import { linkImportedCards, rewriteTrelloCardLinks, trelloCardShortLink, trelloShortLinkOfUrl, type TrelloCardResolver } from './trelloLinks';
import type {
  Attachment,
  BoardBackground,
  BoardBundle,
  BoardVisibility,
  Card,
  Checklist,
  Comment,
  CustomFieldValue,
  ISO,
  Label,
  List,
  MemberId,
} from '@/types';

export { mapTrelloColor } from './trelloFields';

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export interface ImportContext {
  ownerId: MemberId;
  /**
   * `keep` : les membres des cartes sont conservés sous des ids `imp_<idTrello>` (mode autonome,
   * où ils deviennent des membres locaux). `drop` : cartes sans membres (artifact).
   */
  people?: 'keep' | 'drop';
  /**
   * Cartes déjà dans Flowboard (autres tableaux importés) : résout un shortLink Trello absent de
   * cet export. Les cartes de l'export lui-même sont toujours résolues.
   */
  resolveTrelloCard?: TrelloCardResolver;
}

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObject) : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const iso = (v: unknown): ISO | undefined => (typeof v === 'string' && parseDate(v) ? (parseDate(v) as Date).toISOString() : undefined);
const byPos = (a: Raw, b: Raw): number => num(a.pos, 0) - num(b.pos, 0);

/** Id de personne importée : stable, sûr comme clé, distinct des vrais ids. */
export function importedMemberId(trelloId: string): MemberId {
  return `imp_${trelloId.replace(/[^A-Za-z0-9]/g, '').slice(0, 32)}`;
}

const BACKGROUNDS: Record<string, BoardBackground> = {
  blue: { kind: 'color', value: 'ocean' },
  orange: { kind: 'color', value: 'amber' },
  green: { kind: 'color', value: 'forest' },
  red: { kind: 'gradient', value: 'ember' },
  purple: { kind: 'color', value: 'violet' },
  pink: { kind: 'color', value: 'rose' },
  lime: { kind: 'gradient', value: 'moss' },
  sky: { kind: 'gradient', value: 'abyss' },
  grey: { kind: 'color', value: 'slate' },
};

function mapVisibility(value: unknown): BoardVisibility {
  if (value === 'private') return 'private';
  if (value === 'public') return 'public';
  return 'workspace';
}

/** Les ids Trello commencent par l'horodatage de création (8 chiffres hexadécimaux, secondes). */
function createdAtFromTrelloId(id: string, fallback: ISO): ISO {
  const seconds = parseInt(id.slice(0, 8), 16);
  if (!/^[0-9a-f]{24}$/i.test(id) || !Number.isFinite(seconds)) return fallback;
  return new Date(seconds * 1000).toISOString();
}

/** Convertit un export Trello déjà analysé (`JSON.parse`) en lot Flowboard aux ids neufs. */
export function importTrelloBoard(raw: unknown, context: ImportContext): BoardBundle {
  if (!isObject(raw) || typeof raw.name !== 'string' || !Array.isArray(raw.lists) || !Array.isArray(raw.cards)) {
    throw new ImportError('Ce fichier ne ressemble pas à un export de tableau (il manque le nom, les listes ou les cartes).');
  }
  const now = nowISO();
  const keepPeople = context.people === 'keep';
  const prefs = isObject(raw.prefs) ? raw.prefs : {};

  const labelIds = new Map<string, string>();
  const labels: Label[] = objects(raw.labels).map((l) => {
    const id = newId();
    labelIds.set(str(l.id), id);
    return { id, name: str(l.name), ...mapTrelloColor(l.color) };
  });

  const fields = importCustomFields(raw);
  const people = objects(raw.members)
    .filter((m) => str(m.id))
    .map((m) => ({ id: importedMemberId(str(m.id)), name: str(m.fullName) || str(m.username) || 'Membre importé' }));
  const knownPeople = new Set(people.map((p) => p.id));

  const board = makeBoard({
    title: raw.name.trim() || 'Tableau importé',
    description: str(raw.desc),
    background: BACKGROUNDS[str(prefs.background)] ?? { kind: 'gradient', value: 'aurora' },
    visibility: mapVisibility(prefs.permissionLevel),
    closed: raw.closed === true,
    ownerId: context.ownerId,
    labels,
    customFields: [...fields.values()].map((f) => f.def),
    roles: {
      ...(keepPeople ? Object.fromEntries(people.map((p) => [p.id, 'member' as const])) : {}),
      [context.ownerId]: 'admin',
    },
    memberIds: keepPeople ? [...people.map((p) => p.id), context.ownerId] : [context.ownerId],
  });

  const listIds = new Map<string, string>();
  const lists: List[] = objects(raw.lists)
    .sort(byPos)
    .map((l, i) => {
      const list = makeList({
        boardId: board.id,
        title: str(l.name),
        pos: (i + 1) * POSITION_STEP,
        archived: l.closed === true,
      });
      listIds.set(str(l.id), list.id);
      return list;
    });

  // Ids des cartes attribués d'avance : les liens Trello entre cartes (checklists « Cartes » des
  // cartes Master, pièces jointes) deviennent des liens Flowboard (élément-carte, pièce jointe carte).
  const cardIdByTrello = new Map<string, string>();
  const byShortLink = new Map<string, { id: string; title: string }>();
  for (const c of objects(raw.cards)) {
    if (!listIds.has(str(c.idList)) || !str(c.id) || cardIdByTrello.has(str(c.id))) continue;
    const id = newId();
    cardIdByTrello.set(str(c.id), id);
    const shortLink = trelloCardShortLink(c);
    if (shortLink) byShortLink.set(shortLink, { id, title: str(c.name) || 'Sans titre' });
  }
  const resolve: TrelloCardResolver = (shortLink) => byShortLink.get(shortLink) ?? context.resolveTrelloCard?.(shortLink);

  const checklistsByCard = new Map<string, Checklist[]>();
  for (const cl of objects(raw.checklists).sort(byPos)) {
    const checklist: Checklist = {
      id: newId(),
      title: str(cl.name) || 'Checklist',
      hideCompleted: false,
      items: objects(cl.checkItems)
        .sort(byPos)
        .map((it) => {
          const due = iso(it.due);
          const { text, cardId } = rewriteTrelloCardLinks(str(it.name), resolve);
          return { id: newId(), text, done: it.state === 'complete', ...(due ? { due } : {}), ...(cardId ? { cardId } : {}) };
        }),
    };
    const key = str(cl.idCard);
    checklistsByCard.set(key, [...(checklistsByCard.get(key) ?? []), checklist]);
  }

  const commentsByCard = new Map<string, Comment[]>();
  for (const action of objects(raw.actions)) {
    if (action.type !== 'commentCard' || !isObject(action.data)) continue;
    const cardId = isObject(action.data.card) ? str(action.data.card.id) : '';
    const text = str(action.data.text);
    if (!cardId || !text) continue;
    const authorId = importedMemberId(str(action.idMemberCreator) || 'inconnu');
    if (!knownPeople.has(authorId) && isObject(action.memberCreator)) {
      knownPeople.add(authorId);
      people.push({ id: authorId, name: str(action.memberCreator.fullName) || 'Membre importé' });
    }
    // Sans membres locaux (artifact), l'auteur d'origine ne peut pas être résolu : son nom est
    // conservé dans le texte et le commentaire est attribué à la personne qui importe.
    const authorName = people.find((p) => p.id === authorId)?.name ?? 'Membre importé';
    const comment: Comment = keepPeople
      ? { id: newId(), authorId, text, createdAt: iso(action.date) ?? now }
      : { id: newId(), authorId: context.ownerId, text: `*${authorName} :* ${text}`, createdAt: iso(action.date) ?? now };
    commentsByCard.set(cardId, [...(commentsByCard.get(cardId) ?? []), comment]);
  }

  const cardsPerList = new Map<string, number>();
  const cards: Card[] = [];
  for (const c of objects(raw.cards).sort(byPos)) {
    const listId = listIds.get(str(c.idList));
    const id = cardIdByTrello.get(str(c.id));
    if (!listId || !id) continue;
    const index = (cardsPerList.get(listId) ?? 0) + 1;
    cardsPerList.set(listId, index);
    const trelloId = str(c.id);

    const attachments: Attachment[] = objects(c.attachments)
      .filter((a) => isSafeHttpsUrl(a.url))
      .map((a): Attachment => {
        const common = { id: newId(), addedAt: iso(a.date) ?? now, addedBy: context.ownerId };
        const shortLink = trelloShortLinkOfUrl(str(a.url));
        const target = shortLink ? resolve(shortLink) : undefined;
        if (target && target.id !== id) return { ...common, kind: 'card', name: target.title, refId: target.id };
        return { ...common, kind: 'link', name: str(a.name) || str(a.url), url: str(a.url) };
      })
      .filter((a, i, all) => a.kind !== 'card' || all.findIndex((b) => b.kind === 'card' && b.refId === a.refId) === i);

    const customFieldValues: Record<string, CustomFieldValue> = {};
    for (const item of objects(c.customFieldItems)) {
      const mapping = fields.get(str(item.idCustomField));
      if (!mapping) continue;
      const value = importFieldValue(item, mapping);
      if (value !== null) customFieldValues[mapping.def.id] = value;
    }

    const start = iso(c.start);
    const due = iso(c.due);
    const reminder = typeof c.dueReminder === 'number' && c.dueReminder >= 0 ? c.dueReminder : undefined;
    const coverColor = isObject(c.cover) ? mapTrelloColor(c.cover.color) : null;
    const hasCover = isObject(c.cover) && isLabelColor(str(c.cover.color).split('_')[0]);
    const createdAt = createdAtFromTrelloId(trelloId, now);

    cards.push(
      makeCard({
        id,
        boardId: board.id,
        listId,
        title: str(c.name) || 'Sans titre',
        description: str(c.desc),
        pos: index * POSITION_STEP,
        createdBy: context.ownerId,
        createdAt,
        updatedAt: iso(c.dateLastActivity) ?? createdAt,
        archived: c.closed === true,
        isTemplate: c.isTemplate === true,
        dueComplete: c.dueComplete === true,
        labelIds: (Array.isArray(c.idLabels) ? c.idLabels : [])
          .map((id) => labelIds.get(str(id)))
          .filter((id): id is string => id !== undefined),
        memberIds: keepPeople
          ? (Array.isArray(c.idMembers) ? c.idMembers : []).map((id) => importedMemberId(str(id))).filter((id) => knownPeople.has(id))
          : [],
        checklists: checklistsByCard.get(trelloId) ?? [],
        comments: (commentsByCard.get(trelloId) ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        attachments,
        customFieldValues,
        ...(start ? { start } : {}),
        ...(due ? { due } : {}),
        ...(reminder !== undefined && due ? { reminderMinutes: reminder } : {}),
        ...(hasCover && coverColor
          ? { cover: { kind: 'color' as const, value: coverColor.color, size: isObject(c.cover) && c.cover.size === 'full' ? ('full' as const) : ('normal' as const) } }
          : {}),
      }),
    );
  }

  linkImportedCards(cards);
  return { board, lists, cards, files: [], people };
}

/**
 * Point d'entrée de l'import : texte d'un fichier JSON, export Trello **ou** export Flowboard.
 * Lève `ImportError` (message en français, affichable tel quel) si le contenu est inutilisable.
 */
export function parseImport(text: string, context: ImportContext): BoardBundle {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ImportError('Le fichier n’est pas un JSON valide.');
  }
  if (isFlowboardExport(raw)) {
    const bundle = parseFlowboardExport(raw);
    if (!bundle) throw new ImportError('Cet export Flowboard est incomplet ou abîmé.');
    return remapBundle(bundle, { ownerId: context.ownerId, keepPeople: false });
  }
  return importTrelloBoard(raw, context);
}
