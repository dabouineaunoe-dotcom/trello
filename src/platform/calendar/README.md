# Agenda Google (`platform/calendar`)

Interface unique `CalendarAdapter` (`types.ts`), choisie par `createCalendar(kind)` :

| Mode | Fichier | Accès |
|---|---|---|
| Artifact claude.ai | `artifactCalendar.ts` | capacité `mcp` → connecteur « Google Calendar » de l'utilisateur |
| Autonome | `standaloneCalendar.ts` | Google Identity Services (OAuth) + API REST Calendar v3 |
| Développement | `mock.ts` | `?mockCalendar` dans l'adresse ou `VITE_MOCK_CALENDAR=1` |
| Aucun | `unavailable.ts` | statut « non disponible » |

Les réponses Google sont normalisées défensivement par `googleNormalize.ts` (formes variables,
descriptions HTML ramenées à du texte, liens `https://` seulement, carte liée extraite de la ligne
`Flowboard : #c-<id>`).

## Artifact

`claude.use('mcp')` n'est résolu que dans `connect()` (clic sur « Connecter mon agenda ») ; le
premier appel (`list_calendars`) déclenche le consentement. Affichage : `watchTool`
(`watchEvents`, fraîcheur tirée de `cache.storedAt`) ; actions : `callTool` une fois, sans cache,
jamais retentées automatiquement. Erreurs traduites code par code (`mcpErrors.ts`).

Déclaration de capacité à publier avec la page :

```json
{ "mcp": { "servers": [{ "server": "Google Calendar",
  "tools": ["list_calendars", "list_events", "get_event", "create_event", "update_event", "delete_event"] }] } }
```

## Autonome

1. Console Google Cloud → API « Google Calendar » activée → écran de consentement OAuth →
   identifiant client de type **Application Web**, avec l'origine JavaScript autorisée de votre
   hébergement (ex. `http://localhost:5173`).
2. Copier `.env.example` en `.env.local` et renseigner `VITE_GOOGLE_CLIENT_ID`.
3. `npm run dev` → Planner → « Se connecter avec Google ».

Portées : `calendar.events`, `openid profile email`. Le script GIS
(`accounts.google.com/gsi/client`) n'est chargé qu'au clic de connexion, jamais en artifact. Le
jeton reste en mémoire (reconnexion après rechargement). Sans identifiant client, l'agenda
affiche « non configuré ». Si la liste des agendas est refusée par la portée, l'agenda principal
seul est proposé.
