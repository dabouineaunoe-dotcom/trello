import { addDays } from 'date-fns';
import { makeBoard, makeCard, makeList } from './factories';
import { newId } from './ids';
import { POSITION_STEP } from './positions';
import type { BoardBackground, BoardBundle, Card, Checklist, Label, LabelColor, LabelShade, MemberId } from '@/types';

/** Modèles de tableaux (SPEC §5.1) et tableau d'exemple. Tout est généré : rien n'est écrit au chargement. */

export interface TemplateContext {
  ownerId: MemberId;
  /** Titre choisi par l'utilisateur ; sinon celui du modèle. */
  title?: string;
  background?: BoardBackground;
  now?: Date;
}

interface CardSpec {
  title: string;
  description?: string;
  /** Index dans `labels` du modèle. */
  labels?: number[];
  dueInDays?: number;
  done?: boolean;
  checklist?: { title: string; items: [text: string, done?: boolean][] };
  cover?: LabelColor;
  assignOwner?: boolean;
}

interface BoardSpec {
  title: string;
  description: string;
  background: BoardBackground;
  labels: { name: string; color: LabelColor; shade?: LabelShade }[];
  lists: { title: string; color?: LabelColor; cards: CardSpec[] }[];
}

export interface BoardTemplate {
  id: 'kanban' | 'bugs' | 'team' | 'weekly';
  name: string;
  description: string;
  background: BoardBackground;
  build: (context: TemplateContext) => BoardBundle;
}

function buildFromSpec(spec: BoardSpec, context: TemplateContext): BoardBundle {
  const now = context.now ?? new Date();
  const labels: Label[] = spec.labels.map((l) => ({ id: newId(), name: l.name, color: l.color, shade: l.shade ?? 'base' }));
  const board = makeBoard({
    title: context.title?.trim() || spec.title,
    description: spec.description,
    background: context.background ?? spec.background,
    ownerId: context.ownerId,
    labels,
  });
  const lists = spec.lists.map((l, i) =>
    makeList({ boardId: board.id, title: l.title, pos: (i + 1) * POSITION_STEP, ...(l.color ? { color: l.color } : {}) }),
  );
  const cards: Card[] = [];
  spec.lists.forEach((listSpec, li) => {
    const list = lists[li];
    if (!list) return;
    listSpec.cards.forEach((c, ci) => {
      const checklists: Checklist[] = c.checklist
        ? [
            {
              id: newId(),
              title: c.checklist.title,
              hideCompleted: false,
              items: c.checklist.items.map(([text, done]) => ({ id: newId(), text, done: done ?? false })),
            },
          ]
        : [];
      const due = c.dueInDays === undefined ? undefined : addDays(now, c.dueInDays);
      due?.setHours(17, 0, 0, 0);
      cards.push(
        makeCard({
          boardId: board.id,
          listId: list.id,
          title: c.title,
          description: c.description ?? '',
          pos: (ci + 1) * POSITION_STEP,
          createdBy: context.ownerId,
          labelIds: (c.labels ?? []).map((i) => labels[i]?.id).filter((id): id is string => id !== undefined),
          memberIds: c.assignOwner ? [context.ownerId] : [],
          dueComplete: c.done ?? false,
          checklists,
          ...(due ? { due: due.toISOString() } : {}),
          ...(c.cover ? { cover: { kind: 'color', value: c.cover, size: 'normal' } } : {}),
        }),
      );
    });
  });
  return { board, lists, cards, files: [] };
}

const KANBAN: BoardSpec = {
  title: 'Kanban',
  description: 'Un flux simple : ce qui attend, ce qui avance, ce qui est fait.',
  background: { kind: 'gradient', value: 'aurora' },
  labels: [
    { name: 'Priorité haute', color: 'red' },
    { name: 'Amélioration', color: 'blue' },
    { name: 'Idée', color: 'purple', shade: 'light' },
  ],
  lists: [
    { title: 'À faire', cards: [{ title: 'Décrire la prochaine tâche', description: 'Cliquez sur une carte pour ajouter des détails, une échéance ou une checklist.' }] },
    { title: 'En cours', cards: [] },
    { title: 'En revue', cards: [] },
    { title: 'Terminé', cards: [] },
  ],
};

const BUGS: BoardSpec = {
  title: 'Suivi de correctifs',
  description: 'Triez les anomalies par gravité (P1 bloquant, P2 gênant), corrigez, vérifiez, livrez.',
  background: { kind: 'gradient', value: 'ember' },
  labels: [
    { name: 'P1', color: 'red', shade: 'dark' },
    { name: 'P2', color: 'orange' },
    { name: 'Régression', color: 'purple' },
    { name: 'À reproduire', color: 'yellow', shade: 'light' },
  ],
  lists: [
    {
      title: 'Signalés',
      cards: [
        {
          title: 'Modèle de signalement',
          description: '**Constat**\n\n**Étapes pour reproduire**\n1. …\n\n**Résultat attendu**\n\n**Environnement**',
          labels: [3],
        },
      ],
    },
    { title: 'P1 — Bloquants', color: 'red', cards: [] },
    { title: 'P2 — Gênants', color: 'orange', cards: [] },
    { title: 'Correction en cours', cards: [] },
    { title: 'À vérifier', cards: [] },
    { title: 'Livrés', color: 'green', cards: [] },
  ],
};

const TEAM: BoardSpec = {
  title: 'Projet d’équipe',
  description: 'Du cadrage à la livraison : objectifs, jalons, répartition et points ouverts.',
  background: { kind: 'gradient', value: 'lagoon' },
  labels: [
    { name: 'Jalon', color: 'purple', shade: 'dark' },
    { name: 'Design', color: 'pink' },
    { name: 'Technique', color: 'blue' },
    { name: 'Contenu', color: 'lime' },
    { name: 'Bloqué', color: 'red' },
  ],
  lists: [
    {
      title: 'Ressources',
      cards: [
        { title: 'Objectifs et périmètre', description: 'Résumez ici ce que le projet doit accomplir, pour qui, et ce qui est hors périmètre.' },
        { title: 'Contacts et rituels', checklist: { title: 'Rituels', items: [['Point hebdomadaire'], ['Démonstration de fin de cycle'], ['Rétrospective']] } },
      ],
    },
    { title: 'À planifier', cards: [{ title: 'Jalon 1 — Cadrage validé', labels: [0], dueInDays: 14 }] },
    { title: 'À faire', cards: [] },
    { title: 'En cours', cards: [] },
    { title: 'En attente', cards: [] },
    { title: 'Terminé', cards: [] },
  ],
};

const WEEKLY: BoardSpec = {
  title: 'Hebdo',
  description: 'Votre semaine en un coup d’œil : une liste par jour, et un bac pour le reste.',
  background: { kind: 'gradient', value: 'nebula' },
  labels: [
    { name: 'Important', color: 'red' },
    { name: 'Réunion', color: 'sky' },
    { name: 'Perso', color: 'lime' },
  ],
  lists: [
    { title: 'À caser', cards: [{ title: 'Préparer la semaine', checklist: { title: 'Revue', items: [['Relire les échéances'], ['Choisir trois priorités'], ['Bloquer du temps au calme']] } }] },
    { title: 'Lundi', cards: [] },
    { title: 'Mardi', cards: [] },
    { title: 'Mercredi', cards: [] },
    { title: 'Jeudi', cards: [] },
    { title: 'Vendredi', cards: [] },
    { title: 'Fait cette semaine', color: 'green', cards: [] },
  ],
};

function template(id: BoardTemplate['id'], spec: BoardSpec): BoardTemplate {
  return {
    id,
    name: spec.title,
    description: spec.description,
    background: spec.background,
    build: (context) => buildFromSpec(spec, context),
  };
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  template('kanban', KANBAN),
  template('bugs', BUGS),
  template('team', TEAM),
  template('weekly', WEEKLY),
];

export function getTemplate(id: string): BoardTemplate | undefined {
  return BOARD_TEMPLATES.find((t) => t.id === id);
}

const EXAMPLE: BoardSpec = {
  title: 'Lancement du site',
  description: 'Tableau d’exemple : refonte du site vitrine, de la maquette à la mise en ligne. Modifiez-le librement ou supprimez-le.',
  background: { kind: 'gradient', value: 'aurora' },
  labels: [
    { name: 'Design', color: 'pink' },
    { name: 'Développement', color: 'blue' },
    { name: 'Contenu', color: 'lime' },
    { name: 'Urgent', color: 'red', shade: 'dark' },
    { name: 'Jalon', color: 'purple' },
  ],
  lists: [
    {
      title: 'Idées',
      cards: [
        { title: 'Page « Notre histoire » avec frise chronologique', labels: [0, 2] },
        { title: 'Mode sombre', labels: [0, 1] },
        { title: 'Témoignages clients en page d’accueil', labels: [2] },
      ],
    },
    {
      title: 'À faire',
      cards: [
        {
          title: 'Rédiger les textes de la page d’accueil',
          description: 'Ton **direct et chaleureux**. Trois blocs :\n\n- accroche\n- bénéfices\n- appel à l’action',
          labels: [2],
          dueInDays: 3,
          assignOwner: true,
          checklist: { title: 'Sections', items: [['Accroche', true], ['Bénéfices'], ['Appel à l’action']] },
        },
        { title: 'Formulaire de contact', labels: [1], dueInDays: 6 },
        { title: 'Choisir les photos', labels: [0], dueInDays: -1 },
      ],
    },
    {
      title: 'En cours',
      cards: [
        {
          title: 'Intégrer la maquette de l’accueil',
          labels: [1],
          dueInDays: 1,
          cover: 'purple',
          assignOwner: true,
          checklist: { title: 'Étapes', items: [['En-tête', true], ['Bloc héros', true], ['Grille des offres'], ['Pied de page']] },
        },
        { title: 'Optimiser les images', labels: [1] },
      ],
    },
    { title: 'En revue', cards: [{ title: 'Charte graphique v2', labels: [0, 4], dueInDays: 0 }] },
    {
      title: 'Terminé',
      color: 'green',
      cards: [
        { title: 'Arborescence validée', labels: [4], dueInDays: -5, done: true },
        { title: 'Nom de domaine réservé', dueInDays: -9, done: true },
      ],
    },
  ],
};

/** Tableau de démonstration (« Charger un exemple »), avec deux cartes liées entre elles. */
export function buildExampleBoard(context: TemplateContext): BoardBundle {
  const bundle = buildFromSpec(EXAMPLE, context);
  const a = bundle.cards.find((c) => c.title.startsWith('Intégrer la maquette'));
  const b = bundle.cards.find((c) => c.title.startsWith('Charte graphique'));
  if (a && b) {
    a.linkedCardIds.push(b.id);
    b.linkedCardIds.push(a.id);
  }
  return bundle;
}
