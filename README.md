# Flowboard

Flowboard est une application kanban de gestion de projet, en français. Le travail s'organise en
**tableaux**, **listes** et **cartes** qu'on déplace par glisser-déposer. Chaque tableau se
consulte aussi en **table** ou en **calendrier**, et un **Planner** relié à Google Agenda sert à
réserver du temps de travail pour ses cartes.

Le même code tourne dans deux environnements, choisis au démarrage :

- **artifact claude.ai** (cible principale) : données partagées dans la capacité `db`, identité
  par la capacité `user`, agenda par le connecteur Google Calendar ;
- **autonome** (`npm run dev` ou n'importe quel hébergement statique) : données dans le
  `localStorage` du navigateur, profil local, agenda Google par OAuth.

## Fonctionnalités

- **Accueil** : favoris, récemment consultés, tous les tableaux, tableaux fermés ; création avec
  fond, visibilité et modèles (Kanban, Suivi de correctifs, Projet d'équipe, Hebdo) ; exemple
  prêt à l'emploi ; import d'un export JSON Trello ou Flowboard.
- **Tableau** : titre modifiable sur place, favoris, visibilité, membres ; listes réordonnables,
  repliables (préférence personnelle), colorées, triables, copiables, déplaçables, archivables ;
  ajout rapide de cartes, en saisie multiple ou par collage de plusieurs lignes.
- **Glisser-déposer** des cartes et des listes à la souris, au toucher (appui long) et au clavier
  (Espace, flèches, Espace).
- **Édition rapide** d'une carte (crayon, clic droit, appui long, raccourcis).
- **Fenêtre de carte** avec adresse partageable `#c-<id>` : couverture, étiquettes, membres,
  dates de début et d'échéance avec rappel, description Markdown, checklists, pièces jointes
  (liens, fichiers ≤ 300 Ko, cartes et tableaux liés), champs personnalisés, commentaires et
  activité. Actions : déplacer, copier, modèle, archiver, partager, planifier dans l'agenda.
- **Liens entre cartes** bidirectionnels ; un lien Flowboard collé devient une vignette.
- **Filtres** : mot-clé, membres, étiquettes, échéance, état, avec compteur.
- **Vues** Table (tri, édition en ligne) et Calendrier (mois ou semaine ; glisser une carte
  change son échéance ; superposition de l'agenda).
- **Planner** : agenda jour, 3 jours ou semaine ; créer, modifier et supprimer des événements ;
  planifier ses cartes en créneaux de travail.
- **Droits par tableau** : administrateur, membre, observateur ; tableaux privés invisibles des
  non-membres ; tableau fermé en lecture seule.
- **Transverse** : recherche globale (`/`), mes cartes (`q`), raccourcis clavier (`?` pour
  l'aide), « Annuler » après archivage, suppression ou déplacement, thème clair, sombre ou
  système, interface responsive du mobile au grand écran.

## Démarrage

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5173 (mode autonome, données dans le navigateur)
```

Ajoutez `?mockCalendar` à l'adresse (par exemple `http://localhost:5173/?mockCalendar`) pour
essayer le Planner avec un agenda factice, sans compte Google.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | serveur de développement Vite |
| `npm run build` | vérification des types puis build de production dans `dist/` |
| `npm run preview` | sert `dist/` localement |
| `npm run typecheck` | TypeScript strict, sans émission |
| `npm run lint` | ESLint, aucun avertissement toléré |
| `npm test` | tests unitaires et de composants (Vitest, jsdom) |
| `npm run e2e` | parcours Playwright à 1280 px et 390 px sur le build (construit et servi automatiquement), dont un passage en mode artifact simulé servi depuis un sous-chemin |

Le build utilise des chemins relatifs (`base: './'`) : le dossier `dist/` fonctionne depuis
n'importe quel sous-chemin d'un hébergement statique.

## Modes artifact et autonome

La couche `src/platform/` détecte l'environnement : si `window.claude.use` existe, c'est un
artifact, sinon l'application est autonome.

| | Artifact claude.ai | Autonome |
|---|---|---|
| Données | capacité `db` (documents partagés, un par entité) | `localStorage` (une clé par entité, synchronisé entre onglets) |
| Préférences | `data/users/<id>/prefs` (privé) | `localStorage` |
| Identité | capacité `user` (personnes de l'organisation) | profil local « Moi » et membres locaux (nom et couleur) |
| Agenda Google | capacité `mcp`, connecteur « Google Calendar » | Google Identity Services et API Calendar (`VITE_GOOGLE_CLIENT_ID`) |
| Pièces jointes | 180 Ko au plus | 300 Ko au plus |

En artifact, l'application s'affiche tout de suite et attend la plateforme 10 secondes au plus.
Elle n'écrit jamais rien au chargement : une base vide affiche l'accueil vide. Aucune ressource
externe n'est chargée hormis Google Fonts. Il n'y a ni `alert`, ni `window.open`, ni
téléchargement, et la navigation se fait uniquement par `location.hash` (`#home`, `#b-<id>`,
`#c-<id>`, `#planner`).

Déclaration de capacités attendue pour la publication en artifact :

```json
{
  "db": {},
  "user": { "scopes": ["profile"] },
  "mcp": { "servers": [{ "server": "Google Calendar",
    "tools": ["list_calendars", "list_events", "get_event", "create_event", "update_event", "delete_event"] }] }
}
```

## Agenda Google en mode autonome

1. Dans la [Google Cloud Console](https://console.cloud.google.com/), créez un projet ou
   choisissez-en un existant.
2. Dans « API et services », puis « Bibliothèque », activez l'**API Google Calendar**.
3. Dans « Écran de consentement OAuth », configurez l'application (type « Externe » en général)
   et ajoutez vos comptes de test tant qu'elle n'est pas publiée. Portées utilisées :
   `https://www.googleapis.com/auth/calendar.events`, `openid`, `profile`, `email`.
4. Dans « Identifiants », choisissez « Créer des identifiants », puis « ID client OAuth », de
   type **Application Web**.
5. Sous **Origines JavaScript autorisées**, ajoutez chaque origine qui servira l'application,
   sans chemin ni barre finale : `http://localhost:5173` pour le développement,
   `http://localhost:4173` pour `npm run preview`, et l'origine de votre hébergement (par
   exemple `https://flowboard.exemple.fr`). Aucune URI de redirection n'est nécessaire : le jeton
   est obtenu par une fenêtre Google Identity Services.
6. Copiez l'identifiant client (`…apps.googleusercontent.com`) dans un fichier `.env.local` à la
   racine du projet, en partant de `.env.example` :

   ```bash
   VITE_GOOGLE_CLIENT_ID=1234567890-abcdef.apps.googleusercontent.com
   ```

7. Relancez `npm run dev` (ou reconstruisez avec `npm run build`), ouvrez le Planner et cliquez
   sur « Se connecter avec Google ».

Le script Google n'est chargé qu'au clic de connexion, jamais en mode artifact. Le jeton reste en
mémoire : il faut se reconnecter après un rechargement. Sans identifiant client, le Planner
indique que l'agenda n'est pas configuré. Plus de détails dans
[`src/platform/calendar/README.md`](src/platform/calendar/README.md).

## Structure du projet

```
src/
  app/            racine, routeur par hash, charpente (barre haute, barre latérale, onglets mobiles)
  features/
    home/         accueil, création de tableau, import
    board/        vue tableau : listes, cartes, glisser-déposer, édition rapide, menu du tableau
    card/         fenêtre de carte et tous ses champs
    views/        vues Table et Calendrier
    planner/      Planner et agenda
    search/       recherche globale, filtres, aide des raccourcis
  store/          état Zustand + immer : actions, sélecteurs, droits, synchronisation
  platform/       adaptateurs stockage, identité et agenda (artifact ou autonome)
  lib/            utilitaires purs : dates, positions, Markdown sûr, filtres, import Trello…
  ui/             primitives d'interface (boutons, popovers, modales, toasts…)
  styles/         jetons de design (thèmes clair et sombre), base
  types/          modèle de données
e2e/              tests Playwright (fumée, parcours complet, mode artifact simulé)
```

Documents de référence : [`SPEC.md`](SPEC.md) (contrat fonctionnel),
[`ARCHITECTURE.md`](ARCHITECTURE.md) (store, actions, plateforme, conventions) et
[`DESIGN.md`](DESIGN.md) (identité visuelle et composants).
