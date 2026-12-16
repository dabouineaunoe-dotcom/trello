# Flowboard — guide de design

Pour les équipes Tableau, Carte et Vues. Objectif : que trois équipes produisent **une seule
interface**. Tout ce qui est décrit ici existe dans le code ; la démonstration vivante est à
`npm run dev` → `#ui-kit` (développement uniquement, absente du build).

- Jetons : `src/styles/tokens.css` · Primitives : `src/ui` (`import { … } from '@/ui'`)
- Charpente : `src/app` · Référence liste / carte : `src/app/UiKit/specimen.module.css`

## 1. Identité

Flowboard a sa propre identité (ne rien reprendre de Trello : ni nom, ni logo, ni bleu, ni habillage).

- **Logo** : trois cartes en cascade, de plus en plus légères (`<Logo />`). Le même motif sert
  d'illustration aux états vides et d'animation de chargement. Ne pas le redessiner.
- **Couleur** : accent indigo-violet (`--accent`, dégradé `--brand-gradient`). Neutres teintés de
  violet, jamais de gris pur. Les fonds de tableau sont des dégradés profonds ; par-dessus, tout
  est « en verre » (texte clair, surfaces translucides).
- **Typographie** : *Plus Jakarta Sans* pour les titres (`--font-display`, 700–800, interlettrage
  −0,015 em), *Inter* pour tout le reste (`--font-body`, 14 px par défaut). Les `h1`–`h4` prennent
  la police de titre automatiquement.
- **Ton des textes** : français, phrases courtes, casse de phrase (pas de Majuscules À Chaque Mot,
  pas de TOUT-MAJUSCULES). Un bouton dit ce qu'il fait (« Créer le tableau », pas « Valider ») et
  l'action garde le même nom partout (bouton « Archiver » → toast « Carte archivée »). Une erreur
  dit ce qui s'est passé et quoi faire. Un état vide propose toujours la suite.
  Apostrophe typographique « ’ », guillemets « », espace insécable avant `: ; ? !`.

## 2. Jetons (`tokens.css`)

Règle : **aucune valeur en dur** dans vos CSS (couleur, rayon, ombre, durée, z-index). S'il manque
un jeton, demandez-le plutôt que d'improviser.

| Famille | Jetons | Notes |
|---|---|---|
| Espacement (4 px) | `--space-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 20 · `-6` 24 · `-8` 32 · `-10` 40 · `-12` 48 · `-16` 64 | Tout espacement est un multiple de 4 (6 px toléré dans les composants denses). |
| Texte | `--text-2xs` 11 · `-xs` 12 · `-sm` 13 · `-md` 14 · `-lg` 16 · `-xl` 18 · `-2xl` 22 · `-3xl` 28 · `-4xl` 36 | `--leading-tight/snug/normal`, `--weight-regular…extrabold` |
| Rayons | `--radius-xs` 4 · `-sm` 6 · `-md` 8 · **`-card` 10** · `-lg` 12 · **`-list` 14** · `-xl` 16 · `-2xl` 20 · `-pill` · `-round` (50 %) | Le rayon suit la hiérarchie : contrôle 8, carte 10, popover 12, liste 14, modale 16. `-round` : cercle parfait (avatar, pastille carrée). |
| Surfaces | `--bg` (page) · `--bg-sunken` · `--surface` · `--surface-raised` (popovers) · `--surface-hover` · `--surface-active` · `--surface-muted` | |
| Bordures | `--border` (séparateurs) · `--border-strong` · `--border-control` (champs) | |
| Texte | `--text` · `--text-secondary` · `--text-muted` · `--text-disabled` | `--text-muted` est le plus clair autorisé pour du texte (AA). |
| Accent | `--accent` · `-hover` · `-active` · `--accent-soft` · `--accent-text` · `--on-accent` · `--focus-ring` | Texte accentué sur surface : `--accent-text`, jamais `--accent`. |
| Sur aplat | `--on-solid` · `--on-status-solid` · `--on-warning-solid` | Texte posé sur un aplat coloré : `--on-solid` (bouton danger, coche, avatar), `--on-status-solid` sur `--success`/`--danger`/`--info` pleins, `--on-warning-solid` sur `--warning` plein. |
| Inversé | `--inverse-surface` · `--inverse-text` · `--inverse-text-muted` · `--inverse-hover` · `--inverse-active` · `--inverse-accent` · `--inverse-success` · `--inverse-danger` | Surfaces inversées (toast) : fond sombre dans les deux thèmes. |
| Infobulle | `--tooltip-bg` · `--tooltip-text` · `--tooltip-kbd` | Réservés à `Tooltip` (s'inversent avec le thème). |
| Divers | `--star` (étoile des favoris, la même partout) · `--avatar-veil` (voile d'avatar : blanc AA sur toute couleur de membre) | |
| États | `--success` · `--warning` · `--danger` · `--info`, chacun avec `-soft` (fond) et `-text` (texte sur fond soft) ; `--danger-solid` (fond de bouton) | |
| Tableau | `--list-bg` · `--list-border` · `--card-bg` · `--card-bg-hover` · `--drop-zone` · `--drop-zone-border` | |
| Verre | `--glass` · `--glass-hover` · `--glass-active` · `--glass-chrome` · `--on-glass` · `--on-glass-muted` · `--glass-blur` · `--glass-hairline` · `--glass-tint` · `--glass-tint-hover` | `--glass`, `-hover`, `-active` sont des fonds à deux couches : les utiliser avec `background:`, pas `background-color:`. `--glass-hairline` : filet ; `--glass-tint` : voile clair simple. |
| Verre plein | `--glass-solid` · `--glass-solid-hover` · `--on-glass-solid` · `--shadow-glass-solid` | Élément « plein » posé sur le verre (onglet actif, bouton enfoncé, « Créer ») : fond blanc, encre `--on-glass-solid`. |
| Ombres | `--shadow-xs` · `-card` · `-card-hover` · `-list` · `-pop` · `-modal` · `-drag` · `-accent` · `-glass-solid` | |
| Étiquettes | `--label-<teinte>-<nuance>` et `…-fg` | 10 teintes (`green yellow orange red purple blue sky lime pink black`) × `light base dark`. Mêmes valeurs que `lib/colors.ts`. |
| Fonds | `--board-color-<clé>` · `--board-gradient-<clé>` · `--board-veil` · `--backdrop-veil` · `--backdrop-veil-top` | Mêmes valeurs que `lib/backgrounds.ts` (on ne persiste que la clé). Voiles : voir « Fonds animés ». |
| Dimensions | `--control-sm/md/lg` 28/32/40 (36/40/44 sur mobile) · `--touch-min` 40 · `--topbar-h` · `--tabbar-h` · `--sidebar-w` 264 · `--list-w` 272 · `--modal-card-w` 768 · `--popover-w` 304 | |
| Zones de sécurité | `--safe-top` · `--safe-right` · `--safe-bottom` · `--safe-left` | `env(safe-area-inset-*)`, 0 hors des écrans à encoche ou barre d'accueil : marges des éléments collés aux bords. |
| Mouvement | `--dur-instant` 80 · `-fast` 120 · `-base` 180 · `-slow` 280 ms · `--ease-out` · `--ease-in-out` · `--ease-spring` | Tombent à 0 ms avec `prefers-reduced-motion`. |
| Empilement | `--z-below` −1 (calque de fond d'un conteneur isolé) · `--z-raised` 1 · `--z-raised-2` 2 · `--z-raised-3` 3 · `--z-raised-4` 4 · `--z-sticky` 10 · `--z-topbar` 100 · `--z-drawer` 200 · `--z-overlay` 300 · `--z-drag` 400 · `--z-toast` 500 · `--z-tooltip` 600 | `--z-raised*` : empilement local à un composant (en-têtes collants d'une grille, poignées), jamais au-delà de 4. Modales et popovers partagent `--z-overlay` : le dernier ouvert est au-dessus. N'inventez pas de z-index. |

### Thèmes

`<html data-theme="light|dark">` est posé par `app/theme.ts` (« système » y est résolu et suivi en
direct ; la préférence vit dans `prefs.theme`, modifiée par `actions.setTheme`). Le thème sombre
est un vrai thème (surfaces étagées `--bg` < `--surface` < `--surface-raised`, accent éclairci),
pas une inversion : **n'écrivez jamais `[data-theme='dark']` dans vos modules**, utilisez les
jetons sémantiques et tout suit. Les étiquettes et les fonds de tableau ne changent pas avec le thème.

### Contexte de surface

- Sur un fond de tableau : posez `data-surface="glass"` sur le conteneur (l'AppShell le fait pour
  `<main>` quand un tableau est affiché) → anneau de focus blanc, barres de défilement claires.
- Une surface opaque posée dessus (liste, panneau) : `data-surface="solid"` → retour à l'anneau du thème.
  `Popover` et `Modal` le posent d'eux-mêmes.

## 3. Primitives (`@/ui`)

Toutes ont des props typées et documentées (JSDoc visible au survol dans l'éditeur). Résumé :

| Primitive | Props principales | À savoir |
|---|---|---|
| `Button` | `variant` `primary｜secondary｜subtle｜ghost｜danger｜glass`, `size` `sm｜md｜lg`, `iconLeft`, `iconRight`, `loading`, `fullWidth`, `pressed`, `alignStart` | Une seule `primary` par vue. `subtle` = boutons de la colonne d'actions d'une carte. `glass` = sur fond de tableau. |
| `IconButton` | `label` (obligatoire), `icon`, `variant` `ghost｜subtle｜solid｜glass｜primary`, `size`, `round`, `pressed`, `tooltip`, `shortcut` | `label` sert de nom accessible **et** d'infobulle. |
| `Popover` | `open`, `onClose`, `anchorRef` ou `anchorPoint`, `title`, `onBack`, `placement`, `width`, `padded`, `footer`, `initialFocus` | Feuille basse < 640 px. Voir § 4.1. |
| `usePopover()` | → `{ open, close, toggle, anchorRef, triggerProps }` | `<Button {...pop.triggerProps}>` pose ref, clic et ARIA. `usePopover('menu')` pour un menu. |
| `Menu` | `open`, `onClose`, `anchorRef`/`anchorPoint`, `items: MenuItem[]`, `title`, `header`, `placement`, `width` | Élément : `{ id, label, icon, hint, description, danger, disabled, checked, keepOpen, onSelect }`, `{ type: 'separator' }`, `{ type: 'heading', label }`. Clavier ↑ ↓ Début Fin, lettre. |
| `Modal` | `open`, `onClose`, `title` ou `ariaLabel`, `size` `sm｜md｜lg｜xl`, `align` `center｜top`, `padded`, `footer`, `closeOnBackdrop`, `hideClose`, `initialFocusRef` | Plein écran < 640 px (sauf `sm`). Piège de focus, Échap. |
| `ConfirmDialog` | `open`, `title`, `message`, `confirmLabel`, `cancelLabel`, `tone`, `busy`, `onConfirm`, `onCancel` | Remplace `confirm()` (interdit). Focus initial sur « Annuler » si `danger`. |
| `Tooltip` | `content`, `side`, `shortcut`, `delay`, `describe` | Survol + focus clavier ; absent au tactile → jamais d'info indispensable. |
| `Avatar` / `AvatarStack` | `name`, `color`, `src`, `size` `xs 20｜sm 24｜md 28｜lg 36｜xl 48` / `people`, `max`, `onGlass` | Un `Member` du store se passe tel quel à `AvatarStack` ; `name: ''` → « Quelqu’un ». |
| `Input`, `Textarea`, `Select` | `label`, `hint`, `error`, `size` ; `Input` : `iconLeft`, `trailing` ; `Textarea` : `minRows`, `maxRows`, `bare` ; `Select` : `options` | `Textarea` grandit avec son contenu. `error` passe le champ en invalide et l'annonce. |
| `Field` | `label`, `htmlFor`, `hint`, `error` | Pour habiller un contrôle maison comme les autres. |
| `Checkbox` / `Switch` | `checked`, `onChange(bool)`, `label`, `description`, `shape` `square｜round`, `indeterminate`, `strikeWhenChecked` / `labelFirst` | `shape="round"` = pastille « terminée » d'une carte (verte). `Switch` = réglage à effet immédiat. |
| `InlineEdit` | `value`, `onSubmit`, `ariaLabel`, `multiline`, `placeholder`, `disabled`, `onGlass`, `headingLevel`, `className` | Édition en place. Voir § 4.3. |
| `Toaster` + `toast` | `toast.show/success/error(message)`, `toast.undo(message, annuler)` | Le `Toaster` est déjà monté. Les actions destructrices du store émettent déjà leur toast « Annuler ». |
| `DatePicker` | `value: Date｜null`, `onChange(Date)`, `withTime`, `defaultTime`, `rangeStart`, `min`, `max` | Grille seule, à poser dans un `Popover`. Lundi en premier, heure sur 24 h. |
| `ColorSwatch` | `color` (valeur CSS), `label`, `selected`, `onSelect`, `size`, `shape` `square｜circle｜wide`, `checkColor` | Étiquettes : `color="var(--label-green-base)"`. Fonds : `shape="wide"` dans une grille. |
| `Tabs` | `items`, `value`, `onChange`, `ariaLabel`, `variant` `underline｜segmented｜glass`, `size`, `idBase`, `iconOnlyOnMobile`, `fullWidth` | `glass` = sélecteur de vue du tableau. Vous rendez le panneau (`role="tabpanel"`). |
| `EmptyState` | `title`, `description`, `icon`, `actions`, `tone` `default｜glass`, `compact`, `headingLevel` | Sans `icon` : le motif Flowboard. `compact` dans un popover ou une colonne. |
| `Spinner` / `Skeleton` | `size`, `label` / `width`, `height`, `radius` | Hérite de `currentColor`. |
| `Badge` / `Kbd` | `tone` `neutral｜accent｜success｜warning｜danger｜info`, `variant` `soft｜solid｜plain`, `icon`, `size` `sm｜md` | Échéance : `danger` en retard, `warning` bientôt, `success` terminée, `plain` sinon — toujours avec l'icône horloge. |
| `LabelChip` | `color`, `shade`, `name`, `variant` `full｜pill`, `size` `sm｜md｜lg`, `onClick`, `block` | `pill` = étiquette repliée 40 × 8 px. `labelVars(color, shade)` donne le style seul. |
| `Logo` | `variant` `full｜mark`, `tone` `color｜white｜current`, `size` | |
| Utilitaires | `cx()`, `useIsMobile()`, `useIsDesktop()`, `useMediaQuery()`, `BREAKPOINTS`, `openLayerCount()` | `openLayerCount() > 0` → vos raccourcis clavier globaux doivent s'abstenir. |

Icônes : `lucide-react` uniquement, 16 px dans les boutons et menus, 18 px dans les `IconButton`,
20 px pour les titres de section. Les primitives dimensionnent l'icône : passez `<Tag />` sans taille.

## 4. Patrons

### 4.1 Popover ou feuille basse

Un sélecteur (étiquettes, membres, dates, déplacer, filtres…) est **un contenu**, pas un conteneur :
le composant rend son corps, l'appelant fournit `<Popover title="…">`. C'est le contrat des
fichiers `features/card/pickers/*` (`{ cardId, onClose }`) et de `FilterPopover`.

```tsx
const labels = usePopover();
<Button {...labels.triggerProps} variant="subtle" iconLeft={<Tag />}>Étiquettes</Button>
<Popover open={labels.open} onClose={labels.close} anchorRef={labels.anchorRef} title="Étiquettes">
  <LabelsPicker cardId={cardId} onClose={labels.close} />
</Popover>
```

- ≥ 640 px : panneau de 304 px ancré au déclencheur, qui bascule et se recale aux bords de l'écran.
- < 640 px : **feuille basse** automatique (voile, poignée, 86 % de la hauteur au plus). Rien à coder.
- Fermeture : Échap, clic extérieur, ✕ ; le focus revient au déclencheur. Un popover ouvert depuis
  un autre ne ferme pas son parent ; Échap ferme d'abord celui du dessus.
- Écrans imbriqués (liste d'étiquettes → édition d'une étiquette) : même popover, on change
  `title` et on passe `onBack`. Pas de popover dans un popover pour ça.
- Le premier champ reçoit le focus ; pour en désigner un autre : attribut `data-autofocus`.
- Largeur : 304 px par défaut, 240 pour un menu, 320–360 au plus. Au-delà, c'est une modale.
- Menu contextuel (clic droit, appui long) : `<Menu anchorPoint={{ x, y }} …>`.

### 4.2 Modale

- `sm` (400) confirmation ou formulaire d'un champ · `md` (560) formulaire · `lg` (768) fenêtre de
  carte · `xl` (960) rare.
- Boutons dans `footer`, alignés à droite : l'annulation (`ghost`) puis l'action (`primary` ou
  `danger`). Sur mobile ils se partagent la largeur.
- Contenu long : `align="top"` (le voile défile). Saisie longue : `closeOnBackdrop={false}`.
- Toute suppression définitive passe par `ConfirmDialog` ; tout ce qui est annulable passe par un
  toast « Annuler » **sans** confirmation préalable (archiver, déplacer…).
- Interdits de l'artifact : `alert/confirm/prompt`, `window.open`, `window.print`, `<a download>`.

### 4.3 Formulaires en place

- **Titres** (tableau, liste, carte, checklist) : `InlineEdit`. Clic ou Entrée → champ ; Entrée ou
  perte de focus enregistre ; Échap annule ; une saisie vide est ignorée. Donnez la même classe
  typographique aux deux états via `className` : rien ne doit sauter.
- **Ajout rapide** (carte, liste, item) : le bouton « Ajouter … » est remplacé par le formulaire au
  même endroit : `Textarea` (`minRows={2}`), puis une ligne `Button primary` « Ajouter la carte » +
  `IconButton` ✕. Entrée crée et garde le formulaire ouvert, Échap ferme, le brouillon survit à une
  perte de focus.
- **Champs** : libellé au-dessus (12 px, semi-gras), aide ou erreur en dessous. Jamais de libellé
  seulement en placeholder. Erreur = phrase qui dit quoi corriger.
- Sans droit d'écriture (`useCan`) : masquez les contrôles ou passez `disabled` — pas de faux
  bouton qui déclenche un toast de refus.

### 4.4 États

Toute vue traite ses quatre états : **chargement** (`Skeleton` de la forme du contenu, `Spinner`
seulement pour une action), **vide** (`EmptyState` avec action), **erreur** (`EmptyState` + bouton
« Réessayer »), **lecture seule**. Jamais d'écran blanc.

## 5. Charpente et intégration

```
┌──────────────────────────── barre haute 52 px ────────────────────────────┐
│ ☰  Flowboard  Tableaux ▾        [ recherche ]        Créer  ▦  ◐  (compte) │
├───────────┬───────────────────────────────────────────────┬───────────────┤
│ barre     │ <main>  votre page                             │ Planner       │
│ latérale  │ (HomePage, BoardPage…)                         │ (#planner)    │
│ 264 px    │                                                │ 360–460 px    │
└───────────┴───────────────────────────────────────────────┴───────────────┘
                 < 640 px : barre d'onglets  Tableaux · Recherche · Planner · Compte
```

- **Routes** (`@/app/router`) : `useRoute()`, `navigate({ name: 'board', boardId })`,
  `routeHash(route)` pour les `href`. Uniquement `#home`, `#b-<id>`, `#c-<id>`, `#planner`.
  Préférez un vrai lien `<a href={routeHash(…)}>` à un `onClick` pour naviguer.
- **Votre page est rendue dans `<main>`** (flex colonne, `overflow: hidden`). Sa racine doit être
  `flex: 1; min-height: 0;` et gérer son propre défilement.
- **Fond du tableau** : peint par l'AppShell sur toute la charpente (barre haute et latérale
  passent en verre). `BoardPage`, `TableView` et `CalendarView` restent **transparentes** et
  écrivent en clair (`--on-glass`) ce qui est posé à même le fond.
- **`#c-<id>`** : l'AppShell affiche le tableau de la carte **et** monte `CardModal` ; `onClose`
  ramène à `#b-<id>`. Pour ouvrir une carte : `navigate({ name: 'card', cardId })` ou un lien.
- **Tableau visité** : l'AppShell appelle `actions.visitBoard` ; inutile de le refaire.
- **État partagé du shell** (`@/app/uiStore`) : `appUi.openCreateBoard()`, `appUi.openSearch()`,
  `appUi.openShortcuts()` et leurs `close…` ; lecture par `useAppUi((s) => s.searchOpen)`.
- **Recherche** : `GlobalSearch` est monté dans la barre haute (≥ 640 px) et dans une modale plein
  écran sur mobile. Dans la barre, habillez le champ avec les variables fournies :
  `--search-bg`, `--search-bg-hover`, `--search-fg`, `--search-muted`, `--search-border`
  (elles changent quand la barre est en verre).
- **Planner** : l'AppShell fournit le conteneur (colonne ≥ 1024 px, tiroir 640–1023 px, plein
  écran < 640 px) et un ✕ en haut à droite : gardez 48 px libres à droite de votre en-tête.
- Fichier ajouté hors liste initiale : `features/home/CreateBoardDialog.tsx`
  (`{ open, onClose }`), monté par l'AppShell.

## 6. Responsive et accessibilité

| | < 640 px | 640–1023 px | ≥ 1024 px |
|---|---|---|---|
| Navigation | barre d'onglets basse | tiroir (☰) | barre latérale repliable |
| Listes | ≈ 86 vw, `scroll-snap` | 272 px | 272 px |
| Popover / menu | feuille basse | flottant | flottant |
| Modale | plein écran | centrée, 1 colonne | centrée ; carte en 2 colonnes |
| Contrôles | 36 / 40 / 44 px | 28 / 32 / 40 px | 28 / 32 / 40 px |

- Media queries : `@media (max-width: 639.98px)` et `@media (max-width: 1023.98px)`. En JS :
  `useIsMobile()`, `useIsDesktop()`.
- Conteneur de requêtes **`toolbar`** : la racine de `BoardPage` déclare `container: toolbar /
  inline-size`. Les barres d'outils du tableau (en-tête, onglets de vue `Tabs iconOnlyOnMobile`)
  s'adaptent à la largeur réelle de la page (Planner ouvert, barre latérale dépliée) avec
  `@container toolbar (max-width: …)` plutôt qu'avec une media query.
- Cibles tactiles ≥ 40 px sous 640 px : les primitives s'agrandissent seules (`--control-*`) ; pour
  un élément maison, `min-height: var(--touch-min)`.
- Champs en 16 px sur mobile (sinon iOS zoome) : déjà fait dans `Input`/`Textarea`/`Select`.
- Aucun défilement horizontal de page à 390 px : `min-width: 0` sur les enfants flex,
  `overflow-wrap: anywhere` sur les textes saisis par l'utilisateur.
- **Focus visible** partout (anneau global `:focus-visible`) : ne le supprimez jamais ; pour le
  remplacer, gardez 2 px et un contraste ≥ 3:1.
- **Clavier** : tout ce qui se clique est un `<button>` ou un `<a>`. Ce qui n'apparaît qu'au survol
  doit aussi apparaître au focus (`:focus-within`). Le glisser-déposer a un équivalent clavier et
  des menus « Déplacer ».
- **Contrastes AA** : texte ≥ 4,5:1 (les paires de jetons sont vérifiées) ; ne posez pas
  `--text-muted` sur `--surface-active`, ni de texte sur une couleur d'étiquette sans son `-fg`.
- **La couleur n'est jamais le seul signal** : échéance en retard = rouge + icône + texte ;
  étiquette repliée = nom lu par les lecteurs d'écran.
- **Mouvement** : seulement en réponse à une action (ouvrir, cocher, déposer), 120–280 ms,
  `--ease-out`. `prefers-reduced-motion` est géré globalement ; vos animations doivent rester
  compréhensibles sans mouvement.
- Noms accessibles en français sur chaque bouton-icône ; régions nommées (`aria-label` sur
  `nav`, `aside`, listes) ; un seul `h1` par page.

## 7. Liste, carte et fenêtre de carte

La référence est `src/app/UiKit/specimen.module.css` (visible dans `#ui-kit`, section « Liste, carte
et glisser-déposer »). **Recopiez ces règles** dans vos modules, n'en inventez pas d'autres.

### 7.1 Zone des listes et liste

- Zone : `display: flex; align-items: flex-start; gap: 12px; padding: 12px 16px 16px;`
  défilement horizontal ; les listes ne s'étirent pas en hauteur (`max-height: 100%`).
- En-tête de tableau : 52 px, titre 18 px / 800 en blanc, contrôles `glass`, `Tabs variant="glass"`.
- Liste : largeur `--list-w` (272), rayon `--radius-list` (14), fond `--list-bg` + `backdrop-filter`
  flou 12 px, bordure `--list-border`, ombre `--shadow-list`, padding 8.
  - En-tête 36 px : titre Plus Jakarta Sans 14 / 700 (padding 4 8), compteur 12 px muted, menu `IconButton sm`.
  - Cartes : `gap: 8px`, conteneur `margin: 0 -4px; padding: 2px 4px 4px` (laisse vivre les ombres), défilement vertical interne.
  - Pied : « Ajouter une carte », 32 px, texte secondaire 13 / 500, fond au survol.
  - Couleur de liste : filet de 3 px en haut (`--list-accent: var(--label-<teinte>-base)`).
  - Repliée : 44 px de large, titre vertical.
- « Ajouter une liste » : tuile `--glass` de 272 × 44, rayon 14, texte blanc 13 / 600.
- Mobile : listes de 86 vw, `scroll-snap-type: x mandatory`, `scroll-snap-align: center`.

### 7.2 Carte (recto)

- Fond `--card-bg`, rayon `--radius-card` (10), ombre `--shadow-card`, corps `padding: 10px 12px`
  (12 sur mobile).
- Ordre : couverture (36 px pour une couleur, image ≤ 160 px, coins hauts arrondis) → étiquettes
  (`LabelChip size="sm"`, `gap 4`, marge basse 6 ; repliées : `variant="pill"`) → titre 14 / 1,4,
  `--text` → ligne méta (marge haute 8) : badges à gauche (`Badge size="sm"`, `variant="plain"`
  sauf échéance colorée), `AvatarStack size="sm" max={3}` à droite.
- Carte terminée : titre en `--text-muted`, badge d'échéance `success`.

| État | Rendu |
|---|---|
| Repos | `--shadow-card` |
| Survol | `--card-bg-hover`, `--shadow-card-hover`, `translateY(-1px)`, crayon d'édition rapide en haut à droite (fondu 120 ms) |
| Focus clavier | anneau 2 px `--focus-ring`, décalage 1 px ; le crayon apparaît aussi |
| En main (glisser) | `rotate(3deg) scale(1.02)`, `--shadow-drag`, curseur `grabbing`, sans transition |
| Emplacement (origine / dépôt) | silhouette : fond `--drop-zone`, filet intérieur 1,5 px `--drop-zone-border`, contenu masqué, même hauteur que la carte |
| Liste cible | contour 2 px `--drop-zone-border`, décalage 2 px |
| Liste en main | `rotate(2deg)`, `--shadow-drag` ; son emplacement : tirets blancs translucides |
| Tactile | pas de survol ; appui long = saisir (retour haptique visuel : `scale(1.02)`), édition rapide par appui long / menu |

Dépôt : la carte rejoint sa place en 180 ms `--ease-out`. Coche « terminée » : `Checkbox
shape="round"` (rebond `--ease-spring`). Élément en cours de glisser : `z-index: var(--z-drag)`.

### 7.3 Fenêtre de carte

Structure de référence : `features/card/CardModal.tsx` + `CardModal.module.css` (rendu provisoire
à étoffer, pas à refondre).

- `Modal size="lg" align="top" padded={false}` : 768 px, rayon 16, collée à 48 px du haut, le voile
  défile ; **plein écran** < 640 px. `ariaLabel="Carte : <titre>"`.
- Couverture (facultative) : bandeau bord à bord, 116 px (couleur) à 160 px (image), coins hauts 16.
- Padding 24 (16 sur mobile). En-tête : titre `InlineEdit multiline` 22 / 700 Plus Jakarta Sans,
  puis « dans la liste **X** » en 13 px secondaire (X ouvre `MoveCardPicker`). Laisser 40 px à
  droite pour le ✕.
- ≥ 1024 px : **2 colonnes** — contenu (`minmax(0, 1fr)`) + colonne d'actions de 200 px, `gap 24`.
  En dessous : 1 colonne, les actions passent sous le contenu en grille de 2.
- Sections (Description, Checklists, Pièces jointes, Champs, Activité) : `gap 24` entre elles ;
  titre de section 16 / 700 précédé d'une icône 20 px `--text-muted` (gap 12, marge basse 12).
- Rangée de métadonnées (membres, étiquettes, échéance) sous l'en-tête : groupes espacés de 16,
  chacun avec un libellé 12 / 600 muted au-dessus.
- Colonne d'actions : petit intitulé 12 / 600 muted, puis `Button variant="subtle" alignStart
  fullWidth` avec icône, `gap 8` ; chaque bouton ouvre son sélecteur en `Popover`.
- Zones de texte vides (description) : bloc `--surface-muted`, rayon 8, texte muted, cliquable.

## Fonds animés

SPEC §12 · code : `src/features/backgrounds` (`import { … } from '@/features/backgrounds'`).

**Catalogue** (`ANIMATED_BACKGROUNDS`, `registry.ts`) : `Board.background = { kind: 'animated', value: <id> }`.
Les identifiants sont persistés : on en ajoute, on n'en renomme jamais.

| id | Nom | Technique | Cadence |
|---|---|---|---|
| `borealis` | Aurore boréale | CSS (voiles masqués) | 15 i/s |
| `waves` | Vagues | CSS (SVG en data URI) | 24 i/s |
| `flow` | Dégradé fluide | CSS | 24 i/s |
| `mesh` | Maille | CSS (taches radiales) | 20 i/s |
| `bokeh` | Bokeh | CSS (14 disques) | 15 i/s |
| `starry` | Nuit étoilée | CSS (étoiles en `box-shadow`) | 24 i/s |
| `particles` | Particules lumineuses | canevas 2D | 20 i/s, résolution × 0,6 |
| `constellation` | Constellation | canevas 2D | 12 i/s, résolution × 0,75 |
| `fireflies` | Lucioles | canevas 2D | 15 i/s, résolution × 0,5 |
| `snow` | Neige | canevas 2D | 20 i/s, résolution × 0,6 |

**Règles d'une scène** (à respecter pour en ajouter une) :

- Fond **profond** dans les deux thèmes : le texte posé dessus est toujours `--on-glass`. Les
  couleurs sont propres à la scène (comme les dégradés de `lib/backgrounds`, ce ne sont pas des
  jetons) ; le thème sombre renforce seulement le voile.
- CSS d'abord (`scenes.module.css`) : on n'anime que `transform`, `translate` et `opacity`, jamais
  de `filter: blur()` (la douceur vient de dégradés radiaux et de masques), unités de conteneur
  (`cqw`, `cqh`, `cqmin`) pour que la même scène serve au tableau et aux vignettes. Les images
  clés n'ont pas de `from` : la pose de départ **est** l'image fixe.
- Canevas 2D seulement pour ce que le CSS ne sait pas faire (`canvas/scenes.ts`) : dessin **pur**
  en fonction du temps, nombre d'éléments borné (`densityCount`), halos pré-rendus, résolution
  réduite pour ce qui est flou. Pas de WebGL, aucune ressource externe.
- Cadence ≤ 30 images par seconde pour tout (`canvas/engine.ts`) : `startTicker` dort entre deux
  images, s'arrête quand `document.hidden` ou que le tableau est recouvert (`paused`), et nettoie
  tout au démontage ; `driveCssScene` avance les animations CSS à la même cadence.
  `devicePixelRatio` plafonné à 1,5.
- Chaque scène déclare une image fixe en CSS pur (`still`), utilisée sous le calque avant son
  montage et dans les vignettes de navigation (`stillBackgroundCss(bg)`).

**Mouvement** : préférence privée « Animations des fonds » (`prefs.backgroundMotion`), réglable
dans le menu Compte et dans l'onglet « Animés » du sélecteur (`<BackgroundMotionSetting />`).

| Préférence | Système sans `prefers-reduced-motion` | Avec `prefers-reduced-motion` |
|---|---|---|
| Activées | pleine vitesse | image fixe |
| Réduites | temps × 0,2, 12 images par seconde au plus | image fixe |
| Désactivées | image fixe | image fixe |

`useSceneMotion()` donne le mouvement effectif (`full` · `slow` · `still`).

**Montage** : l'AppShell monte `<BoardBackdrop background paused />` derrière toute la charpente
(`z-index: var(--z-below)` dans le shell isolé) pour un fond animé ou une photo floutée
(`needsBackdrop(bg)`). Les dégradés, couleurs et photos nettes restent peints par le shell comme
avant. Vos pages n'ont rien à faire : elles restent transparentes.

**Lisibilité** : le calque porte un voile (`--backdrop-veil`, plus dense en haut sous l'en-tête :
`--backdrop-veil-top` ; les deux renforcés en thème sombre). Toute nouvelle scène doit garder un
contraste ≥ 4,5:1 avec le blanc sur l'ensemble de sa surface, voile compris, à tout instant.

**Sélecteur** : `<BackgroundPicker value onChange compact? />`, onglets Dégradés · Couleurs ·
Animés · Photo (← → entre onglets, Tab vers les vignettes, Entrée pour choisir). Les vignettes
animées montrent l'image fixe et ne s'animent qu'au survol ou au focus, une seule à la fois.
Photo : JPEG, PNG ou WebP, 300 Ko au plus (180 Ko dans l'artifact, où le document du tableau est
plafonné) ; une image plus lourde est réduite et recompressée automatiquement ; curseur de flou
0–40 px.

## 8. CSS Modules : conventions

Un module par composant, à côté de lui (`Card.tsx` + `Card.module.css`). Noms de classes en
camelCase (`styles.cardTitle`), pas de sélecteur global, pas de `!important`, pas d'`id`.

```css
/* Card.module.css */
.card {
  border-radius: var(--radius-card);
  background: var(--card-bg);
  box-shadow: var(--shadow-card);
  transition:
    box-shadow var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}

.card:hover {
  background: var(--card-bg-hover);
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-1px);
}

.title {
  font-size: var(--text-md);
  line-height: 1.4;
  overflow-wrap: anywhere; /* texte saisi : ne jamais déborder */
}

@media (max-width: 639.98px) {
  .body {
    padding: var(--space-3);
  }
}
```

```tsx
import styles from './Card.module.css';
import { cx } from '@/ui';

<article className={cx(styles.card, done && styles.done, dragging && styles.dragging)}>…</article>
```

- États : une classe par état (`.dragging`), composée avec `cx`. Pas de style en ligne, sauf valeur
  réellement dynamique (couleur d'étiquette via `labelVars`, fond via `backgroundStyle`, position).
- Composants < 250 lignes ; au-delà, découpez.
- Ne surchargez pas l'intérieur d'une primitive depuis l'extérieur : passez par ses props ou
  `className` (qui s'applique à sa racine). S'il manque une variante, demandez-la.
- Vérifiez toujours les deux thèmes et les deux largeurs (1280 et 390 px) avant de livrer.
