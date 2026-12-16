# Flowboard — Architecture

Guide des équipes Tableau, Carte et Vues/Planner. Le contrat fonctionnel est `SPEC.md` ; ce
document dit **comment** s'en servir. Toute la logique métier est dans le store : les composants
lisent par des hooks et écrivent par `actions.*`, rien d'autre.

## 1. Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | serveur Vite (mode autonome, `localStorage`) ; `?mockCalendar` dans l'adresse = agenda factice |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint` | ESLint, zéro avertissement toléré |
| `npm test` | Vitest (jsdom) : `src/**/*.test.ts` |
| `npm run build` | typecheck + build Vite (`base: './'`, chemins relatifs) |
| `npm run e2e` | Playwright (`e2e/`, 1280 px et 390 px) sur le build : `vite preview` (port 4173) et `e2e/static-server.mjs` (même `dist/` sous un sous-chemin, port 4174) ; navigateur préinstallé, **ne jamais** lancer `playwright install` (sinon `PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium…`) |

## 2. Propriété des dossiers

| Dossier | Propriétaire |
|---|---|
| `src/types/**`, `src/lib/**`, `src/platform/**`, `src/store/**`, `src/test/**`, `e2e/**`, configs, `ARCHITECTURE.md` | Fondation (logique) |
| `src/styles/**`, `src/ui/**` (sauf `ui/Toast/toastStore.ts`), `src/app/**`, `src/main.tsx`, `index.html`, `DESIGN.md` | Fondation (design) |
| `src/features/home`, `src/features/board` | Équipe Tableau |
| `src/features/card` | Équipe Carte |
| `src/features/views`, `src/features/planner`, `src/features/search`, `platform/calendar/artifactCalendar.ts`, `platform/calendar/standaloneCalendar.ts` | Équipe Vues |

Besoin d'un changement dans la fondation (type, action, sélecteur manquant) : l'ajouter **de façon
additive** (nouveau champ optionnel, nouvelle action), sans casser une signature, avec son test.

## 3. Conventions

- TypeScript strict, zéro `any`, zéro avertissement ESLint ; fichiers < 300 lignes (composants < 250).
- Alias `@/` = `src/`. Imports du store : `import { actions, useCard, useCan } from '@/store'`.
- Ids : `newId()` (`lib/ids`, 12 caractères `[A-Za-z0-9]`). Dates : ISO UTC (`nowISO()`), affichées
  via `lib/dates` (date-fns `fr`, semaine au lundi). Jamais de `Date` dans l'état.
- Positions flottantes (`lib/positions`) : ne jamais calculer `pos` dans un composant ; passer un
  index ou un voisin à `actions.moveCard` / `moveList` / `createCard`.
- Textes venant des données = texte (React échappe). Markdown : `renderMarkdown()` (marked +
  DOMPurify, liens `https://` et `#b-`/`#c-` seulement, aucune image distante). Fonds : clés de
  `lib/backgrounds` (`backgroundStyle(bg)`), couleurs d'étiquettes : `labelStyle(color, shade)`.
- Personnes : on ne stocke **que des ids**. Les noms se résolvent au rendu avec
  `useMembers(ids)` ; afficher `m.name || 'Quelqu’un'` (`''` = non résolu ; `||`, pas `??`).
- Interface en français ; messages d'erreur affichables tels quels.

## 4. Modèle (`src/types/`, importé via `@/types`)

Entités normalisées, un document par entité : `Board`, `List`, `Card`, `Activity`, `FileBlob`
(contenu des pièces jointes `file`, séparé car un document `db` est plafonné à 256 Kio).
`Board.roles: Record<MemberId, 'admin'|'member'|'observer'>` est la source des droits ;
`memberIds` en est dérivé par le store. `UserPrefs` (thème, favoris, récents, vues, inbox,
Planner…) est privé par utilisateur. `CardFilter` est un état d'interface non persisté.
Couverture image : `cover.value` = **id de la pièce jointe** (→ `useCoverImageUrl(card)`).

## 5. Store (`src/store`)

Zustand + immer. État : `boards`, `lists`, `cards`, `activity`, `files` (tables par id), `prefs`,
`me` (utilisateur courant, `id === ''` sans identité), `filters` (par tableau), `sync`.

### 5.1 Démarrage

`startApp()` (à appeler une fois au montage de l'App, sans l'attendre) : chargement borné à 10 s,
`initPlatform()`, puis `initStore(platform)`. Lire `useSync()` :
`status` = `loading` → `ready` | `unreachable` (10 s sans réponse : afficher « données
injoignables », l'app repasse seule en `ready`, **ne jamais recharger**) | `error` (terminal) ;
`confirmed` (données confirmées par le serveur), `persistence` (`shared` | `local` | `memory` :
bandeau « non enregistré » si `memory`), `readOnly`, `pendingWrites`.
Base vide = écran d'accueil vide avec « Créer un tableau » et « Charger un exemple »
(`actions.loadExample()`). Rien n'est jamais écrit au chargement.

### 5.2 Droits : `can(boardId, permission)` — point de vérité unique

Permissions : `board.admin` (réglages, membres et rôles, fermer/supprimer), `board.edit` (listes,
étiquettes, champs), `card.edit` (contenu des cartes), `comment` (commenter, suivre).
admin = tout ; member = `board.edit` + `card.edit` + `comment` ; observer = `comment`.

- Interface : `useCan(boardId, 'card.edit')` pour **masquer ou désactiver** ; hors React :
  `can(boardId, …)`. Faux aussi si la page est en lecture seule.
- Actions : chaque action revérifie la même règle (`lib/permissions.boardCan`) ; refus = **aucune
  modification + toast d'erreur**.
- Visibilité : un tableau `private` n'existe pas pour un non-membre (`useBoard`, `useCard`,
  `useList`, listes de tableaux, recherche, « Cartes liées », « Mes cartes », export renvoient
  `undefined`/vide). `workspace`/`public` : visible de tous, modifiable par ses membres seulement.
- Tableau **fermé** : lecture seule pour tous (`can` faux sauf `board.admin`, qui permet de le
  rouvrir ou de le supprimer) ; les actions refusent avec « Ce tableau est fermé… »
  (`lib/permissions.boardAllows`).
- Règles : au moins un admin reste toujours ; chacun peut se retirer lui-même ; assigner à une
  carte une personne extérieure l'ajoute comme `member` (admin requis) ; on ne modifie/supprime
  que ses propres commentaires ; lier deux cartes exige `card.edit` sur la première et la
  visibilité de la seconde (le lien réciproque est maintenu par le store).
- Limite assumée : contrôle applicatif ; le serveur n'impose que lecteur/contributeur.

### 5.3 Actions (`actions.*`)

Optimistes, synchrones ; renvoient l'id créé (ou `null`/`undefined` si rien n'a été fait : titre
vide, cible absente, refus). Les actions marquées ↶ affichent un toast « Annuler ».

- **Tableaux** : `createBoard({ title, background?, visibility?, description?, templateId? })`
  (`kanban`|`bugs`|`team`|`weekly`), `updateBoard(id, { title?, description?, background?, visibility? })`,
  `closeBoard` ↶, `reopenBoard`, `deleteBoard` ↶, `copyBoard(id, { title?, keepCards? })`,
  `importFromJson(text)` → `Promise<{ ok, boardId } | { ok: false, message }>` (export Trello **ou**
  Flowboard ; asynchrone : le convertisseur est chargé au premier import), `importBundle(bundle)`, `loadExample()`, `exportBoard(id)` → JSON (zone de texte +
  « Copier »).
- **Membres** : `setMemberRole(boardId, memberId, role)` (inviter ou changer),
  `removeMember(boardId, memberId)` → `{ ok } | { ok: false, reason: 'missing'|'forbidden'|'last_admin' }`.
- **Étiquettes** : `createLabel(boardId, { name, color, shade? })`, `updateLabel`, `deleteLabel` ↶.
- **Champs personnalisés** : `createCustomField(boardId, { name, type, options?, showOnFront? })`,
  `updateCustomField(boardId, fieldId, { name?, showOnFront?, options? })`, `deleteCustomField` ↶,
  `moveCustomField`, `setCardCustomField(cardId, fieldId, value | null)`.
- **Listes** : `createList(boardId, title, index?)`, `renameList`, `moveList(listId, { index, boardId? }, { undoable? })`,
  `copyList(listId, title?)`, `archiveList` ↶, `restoreList`, `deleteList` ↶,
  `setListColor(listId, color | null)`, `sortList(listId, 'createdDesc'|'createdAsc'|'due'|'alpha')` ↶,
  `moveAllCards(from, to)` ↶, `archiveAllCards(listId)` ↶.
- **Cartes** : `createCard({ listId, title, position?: 'top'|'bottom'|index, description?, due?, start?, labelIds?, memberIds? })`,
  `createCards(listId, titles[], position?)` (collage multiligne), `updateCard(id, { title?, description? })`,
  `moveCard(id, { listId, index? | beforeCardId? | afterCardId? }, { undoable? })` (même liste, autre
  liste, autre tableau : étiquettes recréées par nom/couleur, champs propres au tableau retirés),
  `copyCard(id, { listId, …position, title?, keep?: { labels, members, checklists, attachments, comments, customFields, dates } })`,
  `archiveCard` ↶, `restoreCard`, `deleteCard` ↶, `setCardDates(id, { start?, due?, reminderMinutes? })`
  (`null` = retirer), `setDueComplete`, `toggleCardLabel(id, labelId, on?)`, `toggleCardMember(id, memberId, on?)`,
  `setCardCover(id, { kind, value, size } | null)`, `toggleWatch(id, on?)`, `setCardTemplate(id, bool)`,
  `createCardFromTemplate(templateId, target)`, `setCardCalendarEvent(id, eventId | null)`.
- **Checklists** : `addChecklist(cardId, title, copyFrom?)`, `updateChecklist(cardId, clId, { title?, hideCompleted? })`,
  `deleteChecklist` ↶, `moveChecklist`, `addCheckItem(cardId, clId, text, index?)`,
  `updateCheckItem(cardId, itemId, { text?, done?, due?, memberId? })`, `deleteCheckItem`,
  `moveCheckItem(cardId, itemId, toChecklistId, index)`, `convertCheckItemToCard`.
- **Pièces jointes et liens** : `addLinkAttachment(cardId, { url, name? })` (un lien `#c-…`/`#b-…`
  devient une pièce jointe carte/tableau), `addFileAttachment(cardId, { name, mime, bytes, dataUrl })`
  (`ATTACHMENT_MIME_TYPES`, plafond `getPlatform().limits.maxAttachmentBytes`), `addCardAttachment`,
  `addBoardAttachment`, `renameAttachment`, `removeAttachment` ↶ → `AttachResult` ;
  `linkCards(a, b)`, `unlinkCards(a, b)` (toujours bidirectionnels).
- **Commentaires** : `addComment`, `editComment`, `deleteComment` ↶ (les siens uniquement).
- **Préférences** (jamais soumises aux droits) : `setTheme`, `setSidebarOpen`, `toggleStar`,
  `visitBoard` (à appeler à l'ouverture d'un tableau), `setBoardView`, `setLabelsExpanded`,
  `updatePlannerPrefs`, `setCalendarOverlay`, `setListCollapsed(listId, bool)` (repli d'une liste :
  préférence d'affichage **privée** `prefs.collapsedListIds`, possible pour un observateur ;
  `List.collapsed` est hérité et n'est plus lu ni écrit).
- **Inbox** : `addInboxItem({ title, note?, due? })`, `updateInboxItem`, `removeInboxItem` ↶,
  `moveInboxItemToList(itemId, listId, index?)`.
- **Filtres** (non persistés) : `setFilter(boardId, patch)`, `toggleFilterValue(boardId, 'memberIds'|'labelIds'|'due', v)`,
  `clearFilter(boardId)`. « Moi » = `useMe().id`.

### 5.4 Lecture : hooks et sélecteurs

Hooks (références stables, ne re-rendent que si leur résultat change) : `useBoard`, `useOpenBoards`,
`useClosedBoards`, `useStarredBoards`, `useRecentBoards`, `useIsStarred`, `useBoardView`,
`useCanCreateBoard`, `useList`, `useListCollapsed`, `useBoardLists`, `useArchivedLists`, `useCard`,
`useListCards(listId, filtered = true)`, `useBoardCards(boardId, filtered = true)`,
`useArchivedCards`, `useTemplateCards`, `useLinkedCards`, `useMyCards`, `useAttachmentUrl`,
`useCoverImageUrl`, `useFilter`, `useFilterCount` (`{ matching, total }`), `useBoardActivity`,
`useCardActivity`, `useSearch(query)` (`{ boards, cards }`), `useMe`, `usePrefs`, `useSync`,
`useReadOnly`, `useCan`, `useMyRole`, `useMembers(ids)`, et `searchPeople(query)` (sélecteur de
membres : appeler `searchPeople('')` au focus).

Sélecteurs purs (`selectX(state, …)`, mêmes noms) utilisables avec `useStore((s) => selectX(s, id))`
ou `useStore.getState()`. Dérivés : `checklistProgress(card)`, `dueStatus(card)` (`lib/dates`),
`cardMatchesFilter` (`lib/filters`). Ne jamais passer à `useStore` une fonction qui construit un
nouvel objet à chaque appel (boucle de rendu) : ajouter un sélecteur mémoïsé (`store/memo.ts`).

### 5.5 Synchronisation (`store/sync.ts`)

Mise à jour optimiste immédiate ; seules les entités dont la référence a changé sont écrites,
après 300 ms de calme, **une écriture à la fois par document** (8 au plus en parallèle). Un
instantané distant remplace la collection sauf les documents ayant une écriture locale en attente
ou en cours. Refus définitif : l'entité revient à la dernière version connue + toast ; un refus
de droits fait passer la page en lecture seule. Préférences : aucune écriture avant une lecture
confirmée (`fromCache: false`), les changements faits avant sont rejoués dessus. Journal
d'activité : 200 entrées par tableau au plus (les plus anciennes sont supprimées).

### 5.6 Toasts et annulation

`toast` (`ui/Toast/toastStore.ts`, sans rendu) : `toast.show/success/error(message)`,
`toast.undo(message, onUndo)`. Le composant visuel est fourni par le design.

## 6. Plateforme (`src/platform`)

`detectPlatform()` : `artifact` si `window.claude?.use` existe, sinon `standalone`.
`initPlatform()` / `getPlatform()` → `{ kind, storage, identity, calendar, limits }`.
`platformUi()` résout à part la capacité `ui` (boutons de la plateforme), `null` hors artifact.

- **StorageAdapter** : `ArtifactStorageAdapter` (capacité `db` : `boards|lists|cards|activity|files/{id}`
  partagés, préférences dans `data/users/<userId>/prefs`) et `LocalStorageAdapter` (une clé
  `flowboard:v1:<collection>:<id>` par entité, autres onglets suivis par l'événement `storage`).
  Sans `db` (déconnecté), repli local. Tout document lu passe par `lib/normalize` (donnée non fiable).
- **IdentityAdapter** : `ArtifactIdentity` (capacité `user`) ou `LocalIdentity` (profil « Moi »
  + membres locaux nom/couleur via `identity.local`). Ne rejette jamais.
- **CalendarAdapter** (`platform/calendar/types.ts`) : `status/subscribe/connect/disconnect/
  listCalendars/listEvents/createEvent/updateEvent/deleteEvent`, erreurs `CalendarError`,
  `cardMarker(cardId)` / `extractCardId(description)` pour les événements « temps de travail ».
  Implémentations : `unavailable` (défaut), `mock` (dev/test : `?mockCalendar` ou
  `VITE_MOCK_CALENDAR=1`, éliminé du build de production).
  **Point d'injection (équipe Vues)** : remplacer le corps de `createArtifactCalendar()`
  (`calendar/artifactCalendar.ts`, capacité `mcp` → connecteur Google Calendar ; résoudre
  `claude.use('mcp')` dans `connect()`, jamais au démarrage ; étendre `ClaudeCapabilityMap` par
  fusion de déclarations) et de `createStandaloneCalendar()` (`calendar/standaloneCalendar.ts`,
  GIS + API REST, `VITE_GOOGLE_CLIENT_ID`, script chargé seulement dans `connect()`). Le choix
  est fait par `createCalendar(kind)` ; l'interface ne change pas.
- Tests : `createTestPlatform(overrides)` (`platform/testing.ts`), `FakeStorage` (`src/test`).

## 7. Règles de l'artifact (SPEC §1, contrat 0.2.110)

- `claude.use(nom)` se résout tard (jamais au premier tick), peut valoir `null` (jusqu'à 60 s) ;
  l'app s'affiche tout de suite. Espaces de noms et instantanés `db` sont **gelés** : copier
  avant de modifier (`snap.data()`), ne jamais réassigner un membre.
- Un abonnement par collection pour la vie de la page, jamais dans un rendu ; ne jamais se
  réabonner ni recharger pour « réparer ». Erreur `revoked` = terminal (mode dégradé).
- Ne jamais écrire de données de départ, ni écrire avant qu'une lecture ait répondu ; une base
  vide est un état normal. `set` remplace tout le document : un document par entité.
- Documents ≤ 256 Kio (fichiers joints ≤ 180 Ko en artifact, 300 Ko en autonome), 25 000
  documents par artifact.
- Aucune ressource externe hors Google Fonts ; pas de `fetch` ailleurs (OAuth autonome seulement
  en mode autonome). Interdits : `alert/confirm/prompt`, `window.open`, `window.print`,
  `<a download>`, lecture du presse-papiers. `navigator.clipboard.writeText` seulement dans un
  clic, avec try/catch.
- Routage : `location.hash` simple uniquement : `#home`, `#b-<id>`, `#c-<id>`, `#planner`
  (`lib/links` : `boardHash`, `cardHash`, `parseFlowboardLink`, `shareUrl`). Jamais `#/…`, query
  string, `pushState` ; noms réservés interdits (settings, sidebar, customize, upgrade,
  downloads, comment-*).
- Liens sortants : `https://` uniquement (`isSafeHttpsUrl`, `lib/urls` : sans dépendance, pour
  que le store n'embarque pas marked/DOMPurify).
- Déclaration attendue : `capabilities: { db: {}, user: { scopes: ['profile'] } }` (+ `mcp` pour
  l'agenda, + `ui` si l'App utilise les boutons de la plateforme).

## 8. Tests

Vitest : `src/lib/*.test.ts` (positions, dates, markdown, filtres, droits, import Trello, lots,
assainissement), `src/store/*.test.ts` (cartes et listes, liens, droits, sélecteurs,
synchronisation avec `FakeStorage`), `src/platform/adapters.test.ts` (faux `db`/`user`). Pour un
test de store : `resetAs(ME)` puis `boardWithLists()` (`src/test/setup.ts`).
e2e (`npm run e2e`, projets `bureau` 1280 px et `mobile` 390 px) :
- `e2e/smoke.spec.ts` : démarrage sans erreur console, aucun hôte externe, routage par hash ;
- `e2e/journey.spec.ts` : parcours complet SPEC §7 (tableau → 3 listes → cartes → glisser
  (souris ; clavier à 390 px) → chaque champ de la carte → lier deux cartes → filtrer → Table →
  Calendrier → archiver/restaurer → recharger), sans erreur console ni défilement horizontal ;
- `e2e/artifact.spec.ts` : chemin artifact sur le build servi depuis un sous-chemin quelconque,
  avec un faux `window.claude` (`e2e/fakeClaude.ts` : `db` + `user` en mémoire conformes à
  `claude.d.ts`, conservés au rechargement) : base vide, création, écritures dans `db`,
  rechargement, lien `#c-…` direct.

## 9. Découpage du paquet

Paquet initial : application + `vendor-react` (React, Zustand, immer) + `vendor-dnd-kit` +
`vendor-date-fns` (`manualChunks`, `vite.config.ts`). Chargés à la demande (`React.lazy` +
`Suspense`) : `CardModal` et `PlannerPanel` (AppShell), `TableView`, `CalendarView` et
`BoardMenu` (BoardPage), `vendor-markdown` (marked + DOMPurify, demandé par la fenêtre de carte et
« À propos »), `lib/trelloImport` (`actions.importFromJson`). Un module chargé à la demande ne doit
pas porter d'effet de bord nécessaire au démarrage : `features/planner/plannerStore`
(enregistrement de « Planifier dans l'agenda ») est importé explicitement par l'AppShell.

## 10. UI et design

Voir DESIGN.md.

## 11. Version 2 — API du socle (SPEC §8 à §12)

Règle de compatibilité : tous les nouveaux champs sont **facultatifs** dans les documents ; la
normalisation (`lib/normalize*`) remplit les défauts **en mémoire**, rien n'est réécrit au
chargement. Une entité n'est écrite que si une action la modifie.

### 11.1 Fonds animés et photo (SPEC §12) — pour `features/backgrounds`

- `BoardBackground.kind` : `'color' | 'gradient' | 'image' | 'animated'`.
  - `animated` : `value` = identifiant d'animation, forme `[a-z][a-z0-9-]{0,39}`
    (`ANIMATED_ID`, `isAnimatedBackgroundId(v)`). Le **catalogue** (aurore, vagues…) appartient à
    `features/backgrounds` ; un identifiant bien formé mais inconnu doit s'afficher avec un repli
    fixe. `backgroundCss(bg)` / `backgroundStyle(bg)` renvoient pour `animated` un dégradé fixe
    commun (`ANIMATED_FALLBACK_CSS`) : à poser sous le calque animé.
  - `image` (fond photo, data URL ≤ 300 Ko) : `blur?: number` facultatif, entier 1..40 px
    (`clampBlur`, `MAX_BACKGROUND_BLUR`) ; `backgroundFilter(bg)` → `'blur(Npx)'` ou `undefined`
    (à appliquer sur un calque dédié).
- Écriture : `actions.updateBoard(boardId, { background })` / `createBoard({ …, background })` ;
  `updateBoard` ignore un fond invalide (forme validée par `isKnownBackground`).
- Préférence privée `prefs.backgroundMotion: 'on' | 'reduced' | 'off'` (`BackgroundMotion`,
  `BACKGROUND_MOTIONS`, défaut `'on'`) ; écriture `actions.setBackgroundMotion(mode)` ; lecture
  `useBackgroundMotion()`. Mode effectif : `effectiveBackgroundMotion(pref, systemReduced)`
  (`lib/backgrounds`) → `prefers-reduced-motion` force `'off'` (image fixe).
- Limite connue : une version **ancienne** de la page (avant v2) qui lit un fond `animated`
  l'affiche avec le fond par défaut ; elle ne le réécrit que si quelqu'un modifie ce tableau
  avec elle.
