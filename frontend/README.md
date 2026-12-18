# Abricot.co — front-end

Interface Next.js 16 (App Router), React 19 et TypeScript strict de l'application Abricot.co.
Elle consomme l'API PHP située à la racine du dépôt (`http://localhost:8000` par défaut).

## Démarrage

Prérequis : Node.js 20+ et npm, et l'API PHP démarrée en parallèle (`composer start` à la racine).

```bash
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev                  # http://localhost:3000
```

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur de développement sur le port 3000 |
| `npm run build` | Build de production |
| `npm start` | Exécute le build de production |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Vérification TypeScript stricte |

### Comptes de test

Mot de passe commun : `P@ssword123`. La page de connexion propose aussi ces comptes en un clic
(section « Comptes de démonstration »).

| Email | Rôle sur « Application E-commerce » |
|---|---|
| `alice@example.com` | Propriétaire (administratrice) |
| `bob@example.com` | Administrateur (non propriétaire) |
| `caroline@example.com` | Contributrice |
| `emma@example.com` | Non-membre (accès refusé au projet) |

## Routes

| Route | Contenu |
|---|---|
| `/` | Redirige vers `/dashboard` ou `/login` selon la session |
| `/login`, `/register` | Connexion / inscription (mise en page partagée avec visuel) |
| `/dashboard` | Tableau de bord : `?vue=liste` (défaut), `?vue=kanban`, `?vue=projets` |
| `/projects` | Liste des projets, recherche, création |
| `/projects/[projectId]` | Détail du projet : contributeurs, filtres, tâches, commentaires, `?task=` pour cibler une tâche |
| `/profile` | Mon compte : nom, email, changement de mot de passe |

Toutes les routes sous `(app)` sont protégées : sans jeton valide, redirection vers
`/login?next=<chemin>` (chemin interne uniquement, jamais d'URL externe).

## Organisation

```
src/app/                     Routes, layouts et pages (App Router)
  (app)/layout.tsx           Coquille protégée + export `instant = false`
  globals.css                Feuille de style unique (jetons CSS, composants, responsive)
src/components/
  auth/                      LoginForm, RegisterForm, AuthLayout
  layout/                    ProtectedShell, AppHeader, AppFooter
  dashboard/                 DashboardTabs, AssignedTaskList, MonthKanban, ProjectsWithTasks
  projects/                  ProjectCard, ProjectFormModal, ProjectEditModal, ContributorBar, UserPicker
  tasks/                     TaskCard, TaskFormModal, TaskFilters, CommentThread
  ui/                        Composants génériques (boutons, champs, modale `<dialog>`, badges, retour)
src/hooks/                   useApiQuery, useDebounce
src/lib/
  api.ts                     Client HTTP, ApiError (fieldErrors), jeton, événement 401
  auth.tsx                   AuthProvider (contexte), permissions UI
  endpoints/                 Un module par domaine : auth, projects, tasks, comments, dashboard, users
  types.ts, errors.ts, format.ts
```

### Client HTTP et session

- JWT conservé dans **`sessionStorage`** sous la clé `abricot.token` (jamais `localStorage`,
  pas de cookie ni de BFF) ; envoyé via `Authorization: Bearer <token>`.
- Un `401` hors routes de vérification d'identifiants (`/auth/login`, `/auth/register`, `/auth/password`)
  efface le jeton et redirige vers `/login?next=…`. Un mot de passe actuel erroné sur `/profile`
  reste donc affiché dans le formulaire sans déconnecter l'utilisateur.
- `apiFetch<T>` normalise l'enveloppe `{ success, message, data, error }`, lève une `ApiError`
  typée (statut, code, `fieldErrors`) et transmet les erreurs de validation aux champs.
- `useApiQuery` gère chargement, erreur, rechargement et annulation (`AbortController`) sans
  mise à jour d'état pendant le rendu.
- Les droits finaux restent ceux de l'API : les écrans 403 (« Accès refusé »), 404
  (« Projet introuvable ») et API injoignable (message + « Réessayer ») sont gérés côté UI.

### Permissions dans l'interface

Calculées depuis `project.ownerId` / `project.userRole` et `user.id`, en cohérence avec le back-end :

- **Propriétaire** : modifier le projet, gérer les contributeurs, supprimer le projet.
- **Administrateur** (non propriétaire) : modifier le projet, gérer les contributeurs ; pas de suppression.
- **Contributeur** : consulter le projet, créer / modifier / supprimer des tâches, commenter ;
  modifier ses propres commentaires et supprimer les siens.
- **Administrateur / propriétaire** : supprimer les commentaires de tout membre (modération).
- Un contributeur ne voit aucun bouton d'édition du projet ni de gestion des contributeurs.

## Choix techniques

- **CSS natif uniquement** : aucun framework CSS, aucune nouvelle dépendance npm
  (`package.json` conserve uniquement `next`, `react`, `react-dom` et l'outillage de développement).
  La mise en forme tient dans `src/app/globals.css` : jetons (couleurs, espacements, rayons, ombres),
  classes de composants préfixées, aucune ressource réseau pour les polices (pile système).
- **Palette et contrastes** : palette restreinte de couleurs sémantiques ; l'orange décoratif
  (`#D3590B`) est réservé aux surfaces, une variante foncée (`#B54A08`) porte liens, boutons et
  focus pour respecter un contraste AA sur fond clair ; les badges utilisent des variantes assombries.
- **Next.js 16 avec `cacheComponents`** : les routes protégées sont rendues côté client après
  validation de session. Les pages sous `(app)` exportent `instant = false` (validation
  « instant navigation » désactivée) et le layout enveloppe la coquille dans `<Suspense>` afin
  que le build de production génère correctement les segments.
- **`_count.doneTasks`** : complément additif de l'API (`GET /projects`, `GET /projects/:id`)
  ajouté pour afficher la progression réelle des projets dans `ProjectCard` (`done / total`).

### Accessibilité (WCAG 2.1 AA)

- Lien d'évitement « Aller au contenu principal », repères `header` / `nav` / `main` / `footer`,
  titres hiérarchisés, `lang="fr"`.
- Formulaires : labels explicites associés, `aria-invalid`, erreurs reliées et annoncées via
  `role="alert"` / `aria-live`, focus visible sur tous les contrôles.
- Modales : élément natif `<dialog>` (focus piégé, fermeture par Échap, retour du focus au
  déclencheur), titre relié par `aria-labelledby`.
- Onglets du tableau de bord : `role="tablist"` / `tab` / `tabpanel`, navigation clavier
  (flèches gauche/droite, Début/Fin).
- Menus et accordéons : `aria-expanded`, fermeture par Échap ou clic extérieur.
- Kanban : régions défilantes focalisables (`tabIndex={0}`) avec libellé ; la colonne
  « Annulées » n'apparaît que si une tâche annulée existe dans le mois affiché.
- Animations atténuées via `prefers-reduced-motion` ; `color-scheme: light` forcé pour éviter
  les contrastes imprévus.

### Responsivité

- Mise en page fluide avec points de rupture à **960 px**, **720 px** et **420 px**.
- En-tête : navigation condensée sur mobile, menu compte accessible.
- Tableau de bord : onglets et kanban à défilement horizontal ; vues empilées.
- Projets : cartes en grille → une colonne ; bandeau contributeurs repliable sur plusieurs lignes ;
  filtres pleine largeur.
- Modales : `<dialog>` centré sur grand écran, plein écran sur mobile.
- Aucun débordement horizontal de page à 375 px (défilement interne contenu pour le kanban).

## Écarts assumés par rapport aux maquettes

- **Priorité** ajoutée dans la modale de tâche (chips 4 niveaux) en plus des maquettes.
- **Statut `CANCELLED`** affiché en 4ᵉ colonne conditionnelle du kanban (uniquement si présente
  dans le mois).
- **Description et échéance optionnelles** pour une tâche.
- **Lien « Mot de passe oublié ? »** non repris (pas d'endpoint de réinitialisation côté API).
- **Profil** : champ unique « Nom » et section « Changer le mot de passe » séparée.
- **Tableau de bord** : 3ᵉ onglet « Projets » (projets avec tâches assignées), en plus de
  la liste et du kanban.
- **Bouton IA** et **vue Calendrier** des maquettes omis (génération IA hors périmètre étape 5).
- **Responsive** conçu et validé par nos soins (les maquettes ne couvrent pas le mobile).
- L'inscription ne demande pas le nom (optionnel côté API, modifiable dans « Mon compte »).

## Vérifications

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Audit automatisé axe-core (WCAG 2.1 AA) et contrôles de responsivité/clavier
du 18/12/2026 : voir
[`../docs/audits/accessibilite-responsivite-2026-12-18.md`](../docs/audits/accessibilite-responsivite-2026-12-18.md)
(0 violation sur les 6 pages, aucun débordement horizontal à 375/768/1280 px).
Performances mesurées le même jour (Lighthouse 97–100 sur les pages publiques,
Web Vitals sur les pages protégées) :
[`../docs/audits/performance-2026-12-18.md`](../docs/audits/performance-2026-12-18.md).
