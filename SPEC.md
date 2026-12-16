# Flowboard — Spécification

Application kanban de gestion de projet, équivalente en fonctionnalités standard à Trello,
avec identité visuelle propre (nom, logo, palette : **ne pas copier** le nom, le logo ni
l'habillage de Trello). Interface en **français**. Responsive (mobile → grand écran).

## 1. Cibles de déploiement

Un seul code, deux cibles, choisies à l'exécution par une couche `platform/` :

| | **Artifact claude.ai** (cible principale) | **Autonome** (`npm run dev`, hébergement statique) |
|---|---|---|
| Détection | `window.claude?.use` existe | sinon |
| Persistance | capacité `db` (documents partagés) | `localStorage` |
| Identité | capacité `user` | compte Google (GIS) ou profil local |
| Agenda Google | capacité `mcp` → connecteur « Google Calendar » | OAuth Google Identity Services + API Calendar REST (`VITE_GOOGLE_CLIENT_ID`) |
| Fichiers joints | data: URL (≤ 300 Ko) | idem |

Contraintes de l'artifact (à respecter partout) :
- Build Vite avec `base: './'`, tout est servi en fichiers relatifs. **Aucune ressource externe**
  sauf Google Fonts (fonts.googleapis.com / fonts.gstatic.com). Pas de `fetch` vers d'autres hôtes
  (le client OAuth autonome n'est chargé/appelé qu'en mode autonome).
- Interdits : `alert/confirm/prompt`, `window.open`, `window.print`, téléchargements (`<a download>`),
  lecture du presse-papiers. Dialogues et confirmations sont des composants de la page.
  `navigator.clipboard.writeText` uniquement dans un gestionnaire de clic, avec try/catch.
- Routage : **uniquement** `location.hash` simple (`#nom`, lettres/chiffres/tirets) :
  `#home`, `#b-<boardId>`, `#c-<cardId>` (ouvre la carte sur son tableau), `#planner`.
  Jamais `#/chemin`, query string ni pushState. Noms réservés interdits : settings, sidebar,
  customize, upgrade, downloads, comment-*.
- `claude.use(...)` se résout tard (jamais au premier tick, `null` possible après 60 s) :
  l'app s'affiche tout de suite avec un état de chargement borné (10 s) puis bascule.
- Ne jamais écrire de données de départ au chargement ; gérer une base vide (écran d'accueil vide
  avec bouton « Créer un tableau » et « Charger un exemple »).
- Toute valeur venant de la base ou d'un connecteur est du texte (React l'échappe) ; le Markdown
  passe par `marked` + `DOMPurify`. Liens : seulement `https://`.

## 2. Pile technique

Vite 6 · React 18 · TypeScript strict (`noUncheckedIndexedAccess`) · Zustand (+ immer) ·
@dnd-kit (core, sortable) · date-fns (locale fr) · marked + dompurify · lucide-react (icônes) ·
CSS Modules + variables CSS (pas de framework CSS) · Vitest (store, utilitaires) ·
Playwright (parcours e2e de fumée) · ESLint.

Qualité : zéro `any`, zéro erreur `tsc`/ESLint, composants < 250 lignes, logique métier dans le
store (fonctions pures testées), accessibilité (rôles ARIA, focus visible, navigation clavier,
`prefers-reduced-motion`, contrastes AA), cibles tactiles ≥ 40 px sur mobile.

## 3. Arborescence et propriété des fichiers

```
src/
  types.ts                 modèle de données (§4)                    [Fondation]
  platform/                adaptateurs storage / identity / calendar [Fondation + Agenda]
  store/                   état Zustand, actions, sélecteurs, tests  [Fondation]
  lib/                     ids, positions, dates, markdown, couleurs [Fondation]
  ui/                      primitives : Button, IconButton, Popover, Menu, Modal, Dialog de
                           confirmation, Tooltip, Avatar, Input, Textarea auto-size, Checkbox,
                           Toast, DatePicker, ColorSwatch, Tabs, EmptyState   [Fondation]
  styles/                  tokens.css (thème clair/sombre), reset, global     [Fondation]
  app/                     App, routeur hash, AppShell (barre haute, tiroir latéral) [Fondation]
  features/home/           accueil, grille de tableaux, création     [Équipe Tableau]
  features/board/          vue tableau, listes, cartes, DnD, menu    [Équipe Tableau]
  features/card/           fenêtre de carte et tous ses champs       [Équipe Carte]
  features/views/          vues Table et Calendrier                  [Équipe Vues]
  features/planner/        Planner + agenda Google                   [Équipe Vues]
  features/search/         recherche globale, filtres, raccourcis    [Équipe Vues]
e2e/                       tests Playwright
```
Chaque équipe ne modifie que ses dossiers. Besoin d'un changement dans la fondation
(type, action manquante) : l'ajouter de façon additive, sans casser les signatures existantes.

## 4. Modèle de données

Entités normalisées, un document par entité (clé = id). Positions = nombres flottants
(insertion au milieu = moyenne ; renumérotation si l'écart < 1e-6).

```ts
type ID = string;                       // nanoid 12 caractères [A-Za-z0-9]
type ISO = string;                      // date-heure ISO 8601 UTC
type LabelColor = 'green'|'yellow'|'orange'|'red'|'purple'|'blue'|'sky'|'lime'|'pink'|'black'; // × nuances 'light'|'base'|'dark'

interface Board { id; title; description; background: {kind:'color'|'gradient'|'image', value:string};
  visibility:'private'|'workspace'|'public'; closed:boolean; createdAt; updatedAt;
  labels: Label[]; customFields: CustomFieldDef[]; memberIds: ID[]; ownerId: ID; }
interface Label { id; name; color: LabelColor; shade:'light'|'base'|'dark' }
interface CustomFieldDef { id; name; type:'text'|'number'|'date'|'checkbox'|'list'; options?: {id;label;color?}[]; showOnFront:boolean }
interface List { id; boardId; title; pos:number; archived:boolean; collapsed:boolean; color?:string }
interface Card { id; boardId; listId; pos:number; title; description; // Markdown
  labelIds: ID[]; memberIds: ID[]; start?:ISO; due?:ISO; dueComplete:boolean; reminderMinutes?:number;
  cover?: {kind:'color'|'image', value:string, size:'normal'|'full'};
  checklists: Checklist[]; attachments: Attachment[]; comments: Comment[];
  customFieldValues: Record<ID, string|number|boolean|null>;
  linkedCardIds: ID[];                   // liens entre cartes (bidirectionnels, maintenus par le store)
  calendarEventId?: string;              // événement Google lié (Planner)
  archived:boolean; isTemplate:boolean; watchers: ID[]; createdAt; updatedAt; createdBy: ID }
interface Checklist { id; title; items: CheckItem[]; hideCompleted:boolean }
interface CheckItem { id; text; done:boolean; due?:ISO; memberId?:ID }
interface Attachment { id; kind:'link'|'file'|'card'|'board'; name; url?:string; dataUrl?:string;
  mime?:string; bytes?:number; refId?:ID; addedAt; addedBy }
interface Comment { id; authorId; text; createdAt; editedAt?:ISO }
interface Activity { id; boardId; cardId?:ID; actorId; type:string; data:Record<string,string>; at:ISO }
interface UserPrefs { theme:'light'|'dark'|'system'; starredBoardIds:ID[]; recentBoardIds:ID[]; sidebarOpen:boolean; inbox: ... }
```

Persistance `db` : collections plates `boards/{id}`, `lists/{id}`, `cards/{id}`, `activity/{id}`
(partagées) ; préférences dans `data/users/<userId>` (privé). Le store garde tout en mémoire,
s'abonne une fois par collection (`onSnapshot`) et écrit **uniquement les entités modifiées**
(file d'écriture : une écriture à la fois par document, regroupement 300 ms, mise à jour
optimiste, toast en cas de refus). L'adaptateur `localStorage` expose la même interface.

## 5. Fonctionnalités

### 5.1 Accueil et navigation
- Barre haute : logo, sélecteur de tableaux (récents, favoris), recherche globale, bouton
  « Créer », thème clair/sombre/système, avatar/compte.
- Accueil : sections Favoris, Récemment consultés, Tous les tableaux, Tableaux fermés.
  Tuiles avec fond du tableau, étoile au survol.
- Création de tableau : titre (obligatoire), fond (couleurs, dégradés), visibilité, aperçu
  miniature en direct ; option « à partir d'un modèle » (Kanban, Suivi de correctifs P1/P2,
  Projet d'équipe, Hebdo).
- Import d'un export JSON Trello (fichier déposé ou choisi) → crée le tableau complet.
- Export JSON d'un tableau : affiché dans une zone de texte avec bouton « Copier ».

### 5.2 Tableau
- En-tête : titre éditable en place, étoile, visibilité, membres (avatars), filtre, sélecteur
  de vue (Tableau · Table · Calendrier), menu latéral.
- Listes en défilement horizontal ; ajout de liste en bout ; réordonnancement par glisser-déposer.
- Menu de liste : renommer, ajouter une carte, copier la liste, déplacer la liste, trier
  (date de création, échéance, alphabétique), déplacer toutes les cartes, archiver toutes
  les cartes, archiver la liste, replier/déplier, couleur de liste.
- Cartes : ajout rapide en bas (et en haut) de liste, saisie multiple (Entrée crée et garde
  le formulaire ouvert, coller plusieurs lignes propose « créer N cartes »).
- Glisser-déposer des cartes dans et entre les listes (souris, tactile avec appui long,
  clavier), aperçu incliné, zone de dépôt, défilement automatique au bord.
- Recto de carte : couverture, étiquettes (clic = bascule pastilles/libellés), titre,
  case « terminée » au survol, badges (suivi, échéance colorée : en retard / bientôt /
  terminée, description, commentaires, pièces jointes, progression des checklists,
  champs personnalisés, cartes liées), avatars des membres.
- Édition rapide (crayon au survol / clic droit / appui long) : titre, ouvrir, étiquettes,
  membres, couverture, dates, déplacer, copier, archiver.
- Menu du tableau (panneau latéral) : À propos (description), changer le fond, étiquettes
  (CRUD), champs personnalisés (CRUD), activité, éléments archivés (cartes et listes :
  restaurer / supprimer), copier le tableau, exporter, fermer / rouvrir / supprimer
  définitivement le tableau (confirmation).
- Filtres : mot-clé, membres (dont « sans membre », « moi »), étiquettes, échéance
  (sans date, en retard, aujourd'hui, semaine, mois), terminées / non terminées ; compteur
  de résultats ; les cartes non concernées sont masquées.

### 5.3 Fenêtre de carte (tous les champs)
Modale centrée sur ordinateur, plein écran sur mobile, adresse partageable `#c-<id>`.
- Couverture (couleur ou image jointe, taille), titre éditable, « dans la liste X » (clic = déplacer).
- Case « terminée », suivi (œil), étiquettes (recherche, création, édition couleur/nom),
  membres, dates (début, échéance avec heure, rappel, sélecteur de calendrier maison).
- Description Markdown (aperçu rendu, éditeur avec barre d'outils minimale, Enregistrer/Annuler,
  brouillon conservé).
- Checklists multiples : progression en %, items cochables, édition en place, réordonnancement
  par glisser-déposer, masquer les items cochés, échéance et membre par item, convertir un
  item en carte, supprimer.
- Pièces jointes : lien (URL + libellé), fichier (image/pdf ≤ 300 Ko, aperçu des images,
  « définir comme couverture »), **carte liée** et **tableau lié** (sélecteur avec recherche ;
  coller un lien `#c-…`/`#b-…` de Flowboard est reconnu et affiché comme vignette riche :
  titre, liste, étiquettes, échéance ; clic = ouvre la carte). Les liens entre cartes sont
  bidirectionnels (« Cartes liées » visible des deux côtés).
- Champs personnalisés : texte, nombre, date, case, liste déroulante.
- Commentaires (Markdown, modifier/supprimer les siens) et journal d'activité mêlés,
  bascule « Afficher les détails ».
- Actions : déplacer (tableau/liste/position), copier (choix de ce qui est conservé),
  créer un modèle, archiver → restaurer / supprimer, partager (copier le lien),
  planifier dans l'agenda (§5.5).

### 5.4 Vues
- **Table** : une ligne par carte (titre, liste, étiquettes, membres, échéance, champs
  personnalisés), tri par colonne, édition en ligne de la liste/échéance, mêmes filtres.
- **Calendrier** : mois / semaine, cartes placées sur leur échéance, glisser une carte change
  sa date, clic sur un jour = nouvelle carte datée ; superposition facultative des événements
  de l'agenda Google.

### 5.5 Planner et agenda Google
- Panneau « Planner » (tiroir à droite sur ordinateur, onglet plein écran sur mobile, `#planner`) :
  agenda jour / 3 jours / semaine avec grille horaire, événements Google réels.
- Connexion : en artifact, via le connecteur Google Calendar de l'utilisateur (bouton
  « Connecter mon agenda » → premier appel, gestion du consentement et des refus) ; en autonome,
  bouton « Se connecter avec Google » (GIS, portée `calendar.events` + profil).
- CRUD d'événements : créer (clic/glisser sur un créneau), modifier (titre, horaires, lieu,
  description, agenda cible), supprimer (confirmation), choix des agendas affichés.
- Glisser une carte sur un créneau = crée un événement « temps de travail » lié à la carte
  (`calendarEventId`, lien vers la carte dans la description) ; la carte affiche son créneau.
- États : non connecté, chargement, vide, erreur avec « Réessayer », fraîcheur des données.

### 5.6 Transverse
- Recherche globale (cartes, tableaux ; `/` pour focaliser), résultats groupés.
- Raccourcis clavier : `n` nouvelle carte, `f` filtre, `q` mes cartes, `c` archiver la carte
  survolée, `e` édition rapide, `l` étiquettes, `d` dates, `m` membres, `Échap`, `?` aide.
- Annulation : toast « Annuler » après archivage / suppression / déplacement.
- Thème clair et sombre, préférence mémorisée ; animations sobres.
- Membres : en artifact, personnes de l'organisation (`user.search`) ; en autonome, membres
  locaux (nom + couleur).

### 5.7 Droits par tableau
- `Board.roles: Record<ID, 'admin'|'member'|'observer'>` (le créateur est admin ; `memberIds` en découle).
- admin : tout (réglages, membres et rôles, fermeture/suppression). member : listes, cartes,
  commentaires. observer : lecture seule + commentaires + suivi.
- Tableau `private` : visible seulement de ses membres ; `workspace`/`public` : visible de tous
  les utilisateurs de la page, modifiable par ses membres seulement.
- Un seul point de vérité : `can(boardId, permission)` dans le store (permissions :
  `board.admin`, `board.edit`, `card.edit`, `comment`), utilisé par les actions (refus = no-op +
  toast) ET par l'interface (contrôles masqués ou désactivés). Écran « Membres » dans le menu
  du tableau : inviter, changer le rôle, retirer (au moins un admin doit rester).
- Limite assumée : contrôle appliqué par l'application ; le serveur n'impose que les niveaux
  de la page (lecteur / contributeur).

## 6. Design

Identité propre « Flowboard » : typographie *Plus Jakarta Sans* (titres) + *Inter* (texte),
fonds de tableau en dégradés profonds, surfaces de liste translucides, cartes à coins 10 px
avec ombres douces, accent indigo-violet, micro-interactions (survol, dépôt, coche).
Échelle d'espacement 4 px, tokens sémantiques en variables CSS, thème sombre réel (pas une inversion).

Responsive :
- ≥ 1024 px : barre latérale repliable, listes de 272 px, modale 2 colonnes (768 px).
- 640–1023 px : barre latérale en tiroir, modale 1 colonne.
- < 640 px : une liste ≈ 86 vw avec `scroll-snap`, barre d'onglets basse
  (Tableaux · Recherche · Planner · Compte), modale plein écran, menus en feuilles basses.

## 7. Critères d'acceptation

1. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` passent sans erreur ni avertissement.
2. Parcours e2e (Playwright, 1280 px et 390 px) : créer un tableau → 3 listes → cartes →
   glisser une carte → ouvrir la carte → remplir chaque champ → lier deux cartes → filtrer →
   vue Table → vue Calendrier → archiver/restaurer → recharger : tout est conservé.
3. Aucune erreur console ; aucun défilement horizontal parasite à 390 px.
4. Le build `dist/` fonctionne ouvert depuis un sous-chemin quelconque (chemins relatifs).

---

# Version 2 — fonctionnalités avancées

Règle absolue de compatibilité : la base de l'artifact publiée contient déjà des données réelles
(tableaux importés de Trello). Tout nouveau champ est **facultatif** et la normalisation remplit
une valeur par défaut ; aucun document existant ne doit devenir invalide ; pas de migration
destructive. Nouvelles collections autorisées : `notifications/{id}`, `automations/{id}`,
`github/{id}`, `subscriptions/{userId}` (voir plus bas).

## 8. Vues avancées (équivalent des vues Premium)

Sélecteur de vue du tableau : Tableau · Table · Calendrier · **Chronologie** · **Tableau de bord**.
Nouvelle page **Espace de travail** (`#workspace`, entrée dans la barre latérale) avec onglets
**Table** et **Calendrier** couvrant **tous les tableaux visibles** :
- Calendrier multi-tableaux : mois / semaine / jour, chaque carte colorée selon son tableau
  (légende cliquable pour afficher/masquer un tableau), filtres membres / étiquettes / « mes
  cartes » / terminées, glisser = changer l'échéance, superposition facultative de l'agenda
  Google, panneau « sans date » à glisser sur un jour.
- Table multi-tableaux : colonnes tableau, liste, carte, membres, étiquettes, échéance,
  statut ; tri, regroupement (par tableau, liste, membre, échéance), filtres, édition en ligne.
- Chronologie (Gantt) d'un tableau : barres début→échéance, regroupement par liste / membre /
  étiquette, zoom jour / semaine / mois, glisser pour déplacer, poignées pour redimensionner,
  ligne « aujourd'hui », cartes sans dates dans une colonne à part.
- Tableau de bord d'un tableau : tuiles graphiques (cartes par liste, par membre, par
  étiquette, par statut d'échéance, terminées dans le temps) en SVG maison, accessibles,
  conformes au skill dataviz si disponible.
- Vue Carte géographique : **non réalisable** (les tuiles de carte sont des ressources
  externes interdites dans l'artifact) — ne pas la proposer.

## 9. Assignation, suivi, notifications

- Assignation : membres de carte (existant) + « M'assigner » en un clic, filtre « mes cartes »
  partout, page **Mes cartes** (`#my-cards`) groupée par échéance (en retard, aujourd'hui,
  cette semaine, plus tard, sans date).
- Suivi : œil sur carte / liste / tableau (watchers). On suit automatiquement les cartes
  qu'on crée, auxquelles on est assigné ou qu'on commente (préférence désactivable).
- Mentions `@nom` dans commentaires et descriptions (autocomplétion via les membres).
- **Notifications** : collection `notifications/{id}` = { id, userId (destinataire), boardId,
  cardId?, type ('assigned'|'mention'|'comment'|'moved'|'due_soon'|'overdue'|'completed'|
  'checklist'|'github'), actorId, data, createdAt, read:boolean, emailedAt? }. Créées par le
  store lors des actions qui concernent une carte suivie ou assignée à quelqu'un **d'autre que
  l'acteur**. Cloche dans la barre haute avec compteur non lu, panneau (tout / non lues,
  marquer lu, aller à la carte), regroupement par carte.
  Règles db : chacun lit et met à jour ses propres notifications ; tout contributeur peut en créer.
- **Alertes par e-mail** : préférences dans le profil (activer, immédiat-horaire / résumé
  quotidien, types). Un membre qui active les e-mails consent à enregistrer son adresse dans
  `subscriptions/{userId}` = { userId, email, mode:'hourly'|'daily', types[], enabled }.
  L'envoi est fait **hors de la page** par une tâche planifiée Claude (une fois par heure) qui
  lit les notifications non envoyées, envoie un e-mail récapitulatif par abonné via Gmail et
  marque `emailedAt`. La page affiche honnêtement : « envoyé par la tâche planifiée, au plus
  une fois par heure ». Rappels d'échéance (`due_soon` 24 h avant, `overdue`) générés aussi
  par la tâche.

## 10. Automatisations (équivalent Butler, simplifié)

Collection `automations/{id}` = { id, boardId, enabled, name, trigger, conditions[], actions[] }.
Déclencheurs : carte créée dans une liste, carte déplacée vers une liste, carte marquée terminée,
checklist complétée, étiquette ajoutée, membre ajouté, PR GitHub ouverte / fusionnée / fermée.
Actions : déplacer vers une liste, marquer terminée / non terminée, ajouter / retirer une
étiquette, assigner / retirer un membre, définir l'échéance (+N jours), ajouter une checklist,
archiver, commenter. Moteur pur et testé dans le store (pas de boucle infinie : profondeur
max 3, une règle ne se redéclenche pas sur son propre effet). Éditeur de règles en phrases
(« Quand une carte est déplacée vers [Terminé], alors [marquer terminée] et [archiver] »)
dans le menu du tableau. Droit : `board.admin`.

## 11. Intégration GitHub

Pas de connecteur GitHub accessible à la page : la synchronisation passe par la **tâche
planifiée** (même tâche horaire que les e-mails), qui a accès à GitHub.
- Numéro de carte court par tableau (`#12`, champ `Card.number`, attribué à la création ;
  rétro-attribué aux cartes existantes à la normalisation sans écrire tant qu'on n'édite pas) et
  préfixe de tableau (`Board.key`, ex. `K4L`) → référence `K4L-12`.
- Réglages du tableau « GitHub » (admin) : dépôts liés (`owner/repo`), règles :
  PR ouverte → liste X, PR fusionnée → liste Y (+ terminée), PR fermée sans fusion → liste Z.
  Document `github/{boardId}` = { boardId, repos[], rules, lastSyncAt, lastError? }.
- Sur la carte : section GitHub — lier une PR / issue / branche / commit en collant son URL,
  ou automatiquement quand la PR / la branche / le commit mentionne `K4L-12` ou le lien de la
  carte. Affichage : état (ouverte, brouillon, fusionnée, fermée), auteur, revues, checks CI,
  date. Données écrites par la tâche dans `Card.github` = { links:[{ kind, url, title, state,
  number, repo, checks?, updatedAt }] } (champ facultatif).
- Bouton « Synchroniser maintenant » : déclenche la tâche planifiée si la page a accès au
  connecteur Claude Code Remote (`fire_trigger`), sinon masqué ; afficher `lastSyncAt`.
- Le prompt de la tâche planifiée est versionné dans `ops/scheduled-task.md`.

## 12. Fonds de tableau animés

Nouveaux fonds `background.kind = 'animated'` (valeur = identifiant) : au moins 8 animations
originales et sobres (aurore, vagues, dégradé fluide, particules lumineuses, constellation,
bokeh, maille, nuit étoilée…), en CSS et/ou `<canvas>` léger (≤ 2 % CPU au repos visé :
30 fps max, pause quand l'onglet est caché, `prefers-reduced-motion` → image fixe),
lisibilité du texte garantie (voile), aperçu animé dans le sélecteur de fond.
Préférence utilisateur « Animations des fonds : activées / réduites / désactivées ».
Fonds photo : image importée par l'utilisateur (≤ 300 Ko, data URL) avec flou optionnel.
