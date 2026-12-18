# Abricot.co — API back-end (PHP) et front-end (Next.js)

Application **Abricot.co**, SaaS de gestion de projets et de tâches (option PHP + React).
Partie du starter back-end PHP fourni, l'API a été complétée (revue de la PR `feature/tasks-read`
fusionnée le 16/12/2026, puis CRUD des tâches et des commentaires à l'étape 4) et connectée au
front-end React développé à l'étape 5.

Le dépôt héberge désormais les **deux applications** :

| Dossier | Rôle | Techno |
|---|---|---|
| `APP/` (racine) | API REST | PHP 8.2+ natif, PDO / SQLite, JWT, Composer, OpenAPI 3 |
| `frontend/` | Interface utilisateur | Next.js 16 (App Router), React 19, TypeScript |

Les deux applications communiquent **uniquement en HTTP/JSON**, sur deux ports distincts.


---

## 🚀 Installation et démarrage

Prérequis : PHP 8.2 ou plus avec les extensions `pdo_sqlite`, `mbstring` et `openssl`, et [Composer](https://getcomposer.org/).
Vérifiez avec `php -v` et `php -m`.

```bash
# 1. Variables d'environnement : copiez le fichier d'exemple puis changez JWT_SECRET
cp .env.example .env

# 2. Dépendances
composer install

# 3. Base de données : création du schéma et jeu de données de test
composer setup

# 4. Serveur de développement (serveur intégré de PHP)
composer start
```

- API : http://localhost:8000
- Documentation interactive (Swagger) : http://localhost:8000/api-docs
- Santé de l'API : http://localhost:8000/health


| Script             | Rôle                                                  |
| ------------------ | ------------------------------------------------------ |
| `composer start`   | Démarre l'API sur http://localhost:8000               |
| `composer setup`   | Recrée la base (`database/schema.sql`) et la peuple   |
| `composer db:init` | Recrée la base vide (⚠️ supprime les données)      |
| `composer seed`    | Réinitialise les données de test (⚠️ vide la base) |
| `composer lint`    | Vérifie la syntaxe de tous les fichiers PHP           |
| `composer test`    | Lance la suite PHPUnit (19 tests, base `database/test.sqlite`, serveur `composer start` requis) |

Pour explorer la base SQLite (`database/abricot.sqlite`), utilisez par exemple l'extension SQLite de votre IDE ou [DB Browser for SQLite](https://sqlitebrowser.org/).

### Comptes de test

Tous les comptes ont le mot de passe **`P@ssword123`**.


| Utilisateur    | Email                | Rôle notable                                         |
| -------------- | -------------------- | ----------------------------------------------------- |
| Alice Martin   | alice@example.com    | Propriétaire du projet « Application E-commerce »  |
| Bob Dupont     | bob@example.com      | Administrateur du projet « Application E-commerce » |
| Caroline Leroy | caroline@example.com | Contributrice du projet « Application E-commerce »  |
| Emma Rousseau  | emma@example.com     | Propriétaire du projet « Système de Gestion RH »  |

Les autres comptes (david, francois, gabrielle, henri, isabelle, jacques @example.com) sont membres d'autres projets.

### CORS

Le front-end React et l'API PHP tournent sur des ports différents : le navigateur applique donc les règles CORS.
Seules les origines listées dans `CORS_ORIGINS` (fichier `.env`) peuvent appeler l'API.
Par défaut : `http://localhost:3000` (Next.js) et `http://localhost:5173` (Vite). La gestion CORS se trouve dans `public/index.php`.

---

## 🖥️ Front-end (Next.js)

Prérequis : **Node.js 20 ou plus** et npm. Vérifiez avec `node -v` et `npm -v`.

```bash
cd frontend

# 1. Variables d'environnement : URL de l'API consommée par le navigateur
cp .env.example .env.local

# 2. Dépendances
npm install

# 3. Serveur de développement
npm run dev
```

- Interface : http://localhost:3000
- L'API doit tourner en parallèle (`composer start` depuis la racine du dépôt).

| Variable | Rôle | Valeur par défaut |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | URL de base de l'API PHP, sans slash final | `http://localhost:8000` |

| Script | Rôle |
|---|---|
| `npm run dev` | Démarre Next.js sur http://localhost:3000 |
| `npm run build` | Compile l'application pour la production |
| `npm start` | Lance le build de production |
| `npm run lint` | Analyse statique ESLint |

L'application s'ouvre sur `/login` (ou `/dashboard` si une session est active). Le tableau de bord
propose trois vues (liste des tâches assignées, kanban mensuel par statut, projets avec tâches
assignées), et les pages Projets / Mon compte complètent les parcours de l'étape 5.
Le jeton JWT est conservé en `sessionStorage` (`abricot.token`) et envoyé en
`Authorization: Bearer` ; aucun stockage dans `localStorage`, pas de cookie ni de BFF.

La mise en forme repose sur du **CSS natif** (`frontend/src/app/globals.css`), sans framework CSS
ni dépendance npm ajoutée. Détails d'architecture, accessibilité, responsivité et écarts aux
maquettes : [`frontend/README.md`](frontend/README.md).

---

## 🗂️ Structure du projet

```
public/index.php       Point d'entrée unique : CORS, en-têtes de sécurité, routage, gestion des erreurs
config/bootstrap.php   Chargement du .env et connexion à la base
config/routes.php      Table des routes et des middlewares
database/              Schéma SQL, création de la base et jeu de données de test
docs/openapi.yaml      Documentation OpenAPI (affichée par /api-docs)
src/
  Core/                Routeur, requête, réponse JSON, exceptions HTTP, base de données
  Middleware/          Authentification JWT, contrôle d'accès aux projets
  Controllers/         Logique des endpoints
  Repositories/        Requêtes SQL (PDO, requêtes préparées)
  Services/            Validation, JWT, droits d'accès
  Support/             Identifiants, dates, tri des tâches
frontend/
  src/app/             Routes et layouts Next.js (App Router)
  src/components/      Composants React (auth, layout, dashboard, projects, tasks, ui)
  src/hooks/           Hooks (requêtes API, debounce)
  src/lib/             Client HTTP, contexte d'authentification, endpoints et types
```

---

## 🔐 Droits d'accès

Tous les utilisateurs ont le même compte ; leurs droits dépendent de leur rôle **dans chaque projet**.


| Action                                         |   Propriétaire   |  Administrateur  |   Contributeur   | Non-membre |
| ---------------------------------------------- | :---------------: | :---------------: | :---------------: | :--------: |
| Créer un projet (on en devient propriétaire) |        ✅        |        ✅        |        ✅        |     ✅     |
| Consulter le projet et ses tâches             |        ✅        |        ✅        |        ✅        |   ❌ 403   |
| Modifier le projet                             |        ✅        |        ✅        |      ❌ 403      |   ❌ 403   |
| Ajouter / retirer des contributeurs            |        ✅        |        ✅        |      ❌ 403      |   ❌ 403   |
| Supprimer le projet                            |        ✅        |      ❌ 403      |      ❌ 403      |   ❌ 403   |
| Créer / modifier / supprimer une tâche       |        ✅        |        ✅        |        ✅        |   ❌ 403   |
| Commenter une tâche                           |        ✅        |        ✅        |        ✅        |   ❌ 403   |
| Modifier un commentaire                        | auteur uniquement | auteur uniquement | auteur uniquement |     ❌     |
| Supprimer un commentaire                       |        ✅        |        ✅        | auteur uniquement |     ❌     |

Le propriétaire est exposé avec le rôle `ADMIN` dans le champ `userRole` des projets.

---

## 📡 Endpoints

Toutes les routes, sauf `/auth/register`, `/auth/login` et `/health`, nécessitent le header
`Authorization: Bearer <token>`.


|      | Méthode           | Route                                             | Description                                                                 |
| ---- | ------------------ | ------------------------------------------------- | --------------------------------------------------------------------------- |
| ✅   | POST               | `/auth/register`                                  | Inscription                                                                 |
| ✅   | POST               | `/auth/login`                                     | Connexion                                                                   |
| ✅   | GET / PUT          | `/auth/profile`                                   | Lire / modifier son profil                                                  |
| ✅   | PUT                | `/auth/password`                                  | Modifier son mot de passe                                                   |
| ✅   | GET                | `/users/search?query=`                            | Rechercher des utilisateurs (autocomplete)                                  |
| ✅   | GET / POST         | `/projects`                                       | Lister ses projets / créer un projet                                       |
| ✅   | GET / PUT / DELETE | `/projects/:id`                                   | Détail / modification / suppression d'un projet                            |
| ✅   | POST               | `/projects/:id/contributors`                      | Ajouter un contributeur                                                     |
| ✅   | DELETE             | `/projects/:id/contributors/:userId`              | Retirer un contributeur                                                     |
| ✅   | GET                | `/dashboard/assigned-tasks`                       | Tâches assignées (les plus urgentes d'abord)                              |
| ✅   | GET                | `/dashboard/projects-with-tasks`                  | Projets où l'on a des tâches assignées                                   |
| ✅   | GET                | `/dashboard/stats`                                | Statistiques personnelles                                                   |
| ✅   | GET                | `/projects/:id/tasks`                             | Tâches d'un projet (les plus urgentes d'abord)                             |
| ✅   | GET                | `/projects/:id/tasks/:taskId`                     | Détail d'une tâche                                                         |
| ✅   | POST               | `/projects/:id/tasks`                             | Créer une tâche (avec ses assignations)                                    |
| ✅   | PUT / DELETE       | `/projects/:id/tasks/:taskId`                     | Modifier / supprimer une tâche                                             |
| ✅   | GET / POST         | `/projects/:id/tasks/:taskId/comments`            | Lister / ajouter des commentaires                                          |
| ✅   | GET / PUT / DELETE | `/projects/:id/tasks/:taskId/comments/:commentId` | Détail / modifier / supprimer un commentaire                               |

### Format des réponses

```jsonc
// Succès
{ "success": true, "message": "Projet créé avec succès", "data": { "project": { ... } } }

// Erreur
{ "success": false, "message": "Accès refusé au projet", "error": "FORBIDDEN" }

// Erreur de validation (400)
{ "success": false, "message": "Données invalides", "error": "VALIDATION_ERROR",
  "data": { "errors": [{ "field": "title", "message": "Le titre de la tâche est requis" }] } }
```


| Code HTTP | Codes`error` utilisés                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_QUERY`, `INVALID_ASSIGNEES`                                      |
| 401       | `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `INVALID_CURRENT_PASSWORD`                                             |
| 403       | `FORBIDDEN`                                                                                                   |
| 404       | `NOT_FOUND`, `PROJECT_NOT_FOUND`, `TASK_NOT_FOUND`, `COMMENT_NOT_FOUND`, `USER_NOT_FOUND`, `MEMBER_NOT_FOUND` |
| 409       | `EMAIL_ALREADY_EXISTS`, `USER_ALREADY_MEMBER`                                                                 |
| 500       | `INTERNAL_SERVER_ERROR`                                                                                       |

---

## 🧭 Travail en cours sur ce dépôt

### 1. Pull request à reviewer : `feature/tasks-read`

Sami, développeur de l'équipe, a commencé la gestion des tâches sur la branche `feature/tasks-read`.
La pull request #1 `feature/tasks-read` → `main` a été ouverte, revue (voir ci-dessous) puis
fusionnée le 16/12/2026 après correction des points bloquants (merge commit `1798a93`).
Sa description d'origine :

> **feat(tasks) : lecture des tâches d'un projet**
>
> Ajoute les deux routes de lecture des tâches dont le front-end a besoin pour la page projet :
>
> - `GET /projects/:id/tasks` : liste des tâches du projet, les plus urgentes en premier ;
> - `GET /projects/:id/tasks/:taskId` : détail d'une tâche.
>
> Chaque tâche est renvoyée avec son créateur, ses assignations et ses commentaires.
> Les deux routes sont protégées par l'authentification et le contrôle d'accès au projet.
>
> Testé avec Postman sur le jeu de données du seed.

La revue a laissé une trace exploitable (commentaire de PR et note de revue) distinguant
ce qui est bloquant, ce qui est à améliorer et les simples questions.

### 2. Revue de la PR #1 — verdict initial : 🔴 modifications requises

Revue réalisée le 15/12/2026, sans modification du code de la PR : lecture du diff, analyse statique
et tests HTTP contre `origin/feature/tasks-read` exécutée sur la base du seed.
**Note complète : [`docs/reviews/PR-001-feature-tasks-read.md`](docs/reviews/PR-001-feature-tasks-read.md).**

Points bloquants :

- **B1 — IDOR** : `GET /projects/{id}/tasks/{taskId}` ne vérifie pas que la tâche appartient au
  projet `{id}` ; un membre d'un autre projet lit la tâche (vérifié : alice → tâche du projet d'Emma, `200`).
- **B2 — code HTTP** : tâche inexistante renvoyée en `200` avec `data.task = null` au lieu de `404 TASK_NOT_FOUND`.
- **B3 — tri** : `ORDER BY t.priority DESC` est alphabétique (`URGENT, MEDIUM, LOW, HIGH`) au lieu de
  l'ordre métier `TaskSorter` (HIGH en dernier dans la réponse).
- **B4 — performance** : N+1 requêtes (1 + 2 par tâche ; 11 requêtes pour 5 tâches) au lieu de
  réutiliser `hydrate()` (3 requêtes).
- **B5 — documentation** : aucune route documentée dans `docs/openapi.yaml` (TODO toujours en place).

Vérifiés conformes : `401` sans jeton, `403 FORBIDDEN` pour un non-membre, `404 PROJECT_NOT_FOUND`
pour un projet inexistant, accès autorisé au propriétaire, à l'administrateur et au contributeur,
enveloppe `{success, message, data}`. Améliorations et questions à l'auteur : voir la note.

Suivi : les cinq points bloquants ont été corrigés dans la PR (`perf(tasks)` `d3244a4`,
`fix(tasks)` `5894fba`, `3ac8e21`, `ef9a650`, `docs(api)` `8688777`), revérifiés (tri
`URGENT → HIGH → MEDIUM → LOW`, `404 TASK_NOT_FOUND` sur tâche absente ou hors projet,
`3` requêtes pour la liste), puis la PR a été fusionnée.

### 3. Back-end du périmètre obligatoire (étape 4)

La création, la modification et la suppression des tâches (avec leurs assignations) ainsi que le CRUD
des commentaires sont implémentés sur la branche `feature/tasks-comments-crud` :

- `TaskRepository::create/update/delete` : écritures en transaction (tout ou rien), remplacement en bloc
  des assignations, suppression en cascade des assignations et commentaires ;
- `CommentRepository` / `CommentController` : commentaires toujours filtrés par tâche, modification
  réservée à l'auteur, suppression par l'auteur ou un administrateur du projet ;
- règles d'accès : voir la section « Droits d'accès » ; codes d'erreur `VALIDATION_ERROR`,
  `INVALID_ASSIGNEES`, `TASK_NOT_FOUND`, `COMMENT_NOT_FOUND` documentés dans `docs/openapi.yaml`.

### 4. Revue de la PR #2 — verdict final : ✅ prête à fusionner

Revue réalisée le 16/12/2026 sur la branche `feature/tasks-comments-crud` (diff `main...de83f44`) :
lecture du diff, analyse statique, 78 vérifications HTTP sur le jeu de données du seed, tests de
rollback transactionnel, `composer lint` et validation OpenAPI.
**Note complète : [`docs/reviews/PR-002-feature-tasks-comments-crud.md`](docs/reviews/PR-002-feature-tasks-comments-crud.md).**

- **Bloquants corrigés** : B1 insertion des assignations en une requête multi-lignes au lieu d'une
  requête par assigné (`de83f44`) ; B2 contrôle d'appartenance de la tâche en une requête légère pour
  les routes commentaires (`de83f44`).
- **Robustesse** : A1 liste `assigneeIds` bornée à 50 (`39d8ef9`), documentée dans OpenAPI.
- **Sécurité** : IDOR tâche/projet et commentaire/tâche couverts (404), droits commentaires conformes
  à la matrice (`403`), requêtes préparées uniquement, transactions avec rollback.
- **Tests** : suite PHPUnit versionnée (`tests/`, 19 tests autonomes, 390 assertions) couvrant la
  création/mise à jour/suppression des tâches, le CRUD et les droits des commentaires, les scopes
  projet → tâche → commentaire, les rollbacks transactionnels, la non-régression lecture et les
  contrôles lint/OpenAPI. Les tests utilisent le serveur lancé par
  `DB_PATH=database/test.sqlite composer start` (http://localhost:8000). `database/test.sqlite` est
  recréée par le seed au début de chaque classe (partagée entre les tests d'une même classe,
  chaque test créant ses propres fixtures dans un projet dédié) puis supprimée en fin de run ;
  `database/abricot.sqlite` n'est jamais modifiée.
- **Accessibilité / contrat front** : messages en français, codes d'erreur stables, `errors[]`
  (`field`, `message`) pour associer les erreurs aux champs côté React.
- **Non bloquants** : A2 résolu par la suite PHPUnit versionnée ; A3 (`rowid` SQLite), A4
  (validation avant 404) et A5 (pas de pagination des commentaires) restent documentés.

### 5. Front-end et qualité (étapes 5 et 6)

Le front-end React (branche `feature/frontend-react`) consomme l'API ci-dessus :
authentification, dashboard trois vues, projets, tâches et commentaires, profil.
La revue de code de cette branche (sécurité, contrat d'API, accessibilité,
performance, maintenabilité) est consignée dans
[`docs/reviews/PR-003-feature-frontend-react.md`](docs/reviews/PR-003-feature-frontend-react.md) —
2 points bloquants d'accessibilité y ont été corrigés avant fusion.

Les preuves de l'étape 6 (audit axe-core WCAG 2.1 AA à 0 violation, responsivité
375–1280 px sans débordement, contrôles clavier, Lighthouse 97–100) sont
versionnées dans [`docs/audits/`](docs/audits/).

### 6. Documentation

Chaque route ajoutée ou modifiée doit être documentée dans `docs/openapi.yaml` (visualisation sur http://localhost:8000/api-docs).

---

## 🤝 Contribution

### Stratégie de branches

```
main  ← branche unique et permanente : état stable, démontrable
  └ feature/... , fix/... , chore/... , docs/...
```

- `main` est la seule branche permanente : toute évolution part d'une branche dédiée créée depuis `main`
  et y revient par une pull request relue.
- Une branche par fonctionnalité ou correction, supprimée après fusion une fois la PR fermée.
- Les messages de commit suivent [Conventional Commits](https://www.conventionalcommits.org/fr/) :
  `type(scope): description`, avec `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`
  et les scopes `auth`, `projects`, `tasks`, `comments`, `dashboard`, `api`, `db`, `front`, `ui`, `docs`, `ci`, `deps`.
  Exemple : `fix(tasks): renvoie 404 quand la tâche n'existe pas`.
- Chaque route ajoutée ou modifiée doit être documentée dans `docs/openapi.yaml` dans le même commit.
- Ne versionnez jamais les fichiers `.env` / `.env.local`, les dossiers `vendor/` et `node_modules/`, ni la base de données locale.

