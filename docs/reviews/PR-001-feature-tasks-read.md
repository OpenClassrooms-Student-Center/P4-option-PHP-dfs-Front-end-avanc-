# Revue de la PR #1 — `feature/tasks-read`

| | |
|---|---|
| **PR** | #1 — `feat(tasks): lecture des tâches d'un projet` |
| **Branche** | `feature/tasks-read` → `main` |
| **Commits** | `62ad662` (liste), `c353e0e` (détail) — Sami Haddad, 10/09/2026 |
| **Revue** | 15/12/2026 |
| **Périmètre** | 3 fichiers, +92 lignes : `config/routes.php`, `src/Controllers/TaskController.php`, `src/Repositories/TaskRepository.php` |
| **Verdict** | 🔴 **Modifications requises** — 5 points bloquants, fusion en l'état refusée |
| **Suivi** | 16/12/2026 — 5 bloquants corrigés dans la PR (`d3244a4`, `5894fba`, `3ac8e21`, `ef9a650`, `8688777`), revérifiés, PR #1 fusionnée (`1798a93`) |

Méthode : lecture du diff, revue statique, puis tests HTTP contre la branche exécutée dans un
arbre de travail isolé (`origin/feature/tasks-read`), sur la base du seed, comptes
`alice` (propriétaire), `bob` (administrateur), `caroline` (contributrice), `emma` (autre projet).
Le code de la PR n'a pas été modifié pendant la revue.

---

## 1. Points bloquants

### B1 — Fuite inter-projets sur `GET /projects/{id}/tasks/{taskId}` (IDOR)

- **Où** : `TaskController::show()` l.38 appelle `findById($request->param('taskId'))` sans
  transmettre `id` ; `TaskRepository::findById()` l.78 filtre `WHERE t.id = ?` seul.
- **Pourquoi c'est bloquant** : `ProjectAccessMiddleware` ne vérifie l'appartenance que pour le
  projet `{id}` de l'URL. Un membre du projet A peut donc lire n'importe quelle tâche du projet B
  (titre, description, assignés, commentaires) en connaissant son identifiant.
- **Attendu** : `findById(string $projectId, string $taskId)` avec
  `WHERE t.id = ? AND t.projectId = ?`, et `404 TASK_NOT_FOUND` si aucune ligne.
- **Preuve** : voir §2, cas 2 — alice obtient `200` sur la tâche « Formulaires d'évaluation »
  du projet « Système de Gestion RH » d'Emma.

### B2 — Tâche inexistante renvoyée en `200` avec `data.task = null`

- **Où** : `TaskController::show()` l.40-41.
- **Pourquoi c'est bloquant** : le contrat du starter prévoit `404 TASK_NOT_FOUND`
  (`README.md`, codes d'erreur). Côté front, le client `apiRequest<Task>` ne lève aucune erreur
  et reçoit `null` typé comme une tâche : plantage à l'affichage.
- **Attendu** : `throw HttpException::notFound('Tâche non trouvée', 'TASK_NOT_FOUND')`.
- **Preuve** : voir §2, cas 3 — `HTTP 200 {"success":true,...,"data":{"task":null}}`.

### B3 — Tri inverse de l'ordre métier

- **Où** : `TaskRepository::findByProject()` l.59 : `ORDER BY t.priority DESC, t.dueDate ASC`.
- **Pourquoi c'est bloquant** : `priority` est stocké en texte ; en `DESC` SQLite trie
  `URGENT, MEDIUM, LOW, HIGH` — la priorité **HIGH finit en dernier**. `Support/TaskSorter`
  documente explicitement ce piège et le tableau de bord s'appuie dessus. De plus, `dueDate ASC`
  place les tâches sans échéance en tête, alors que `TaskSorter` les place en fin de liste.
- **Attendu** : `TaskSorter::byUrgency($this->hydrate($rows))`.
- **Preuve** : voir §2, cas 1 — ordre observé `URGENT, MEDIUM, LOW, HIGH, HIGH`.

### B4 — Régression de performance : N+1 requêtes

- **Où** : `TaskRepository::findByProject()` l.63-68 appelle `findAssignees()` et
  `findComments()` dans une boucle sur chaque tâche, au lieu de réutiliser `hydrate()`.
- **Pourquoi c'est bloquant** : l'en-tête de `TaskRepository` promet « 3 requêtes au total,
  quel que soit le nombre de tâches (pas de N+1) » ; `hydrate()` fait exactement ce travail.
  Les deux méthodes privées ajoutées dupliquent en outre le mapping déjà présent dans `hydrate()`.
- **Preuve** : voir §2, cas 8 — 5 tâches ⇒ **11 requêtes** (1 + 2×5) contre 3 pour le starter.

### B5 — Documentation OpenAPI absente

- **Où** : aucun changement dans `docs/openapi.yaml` ; le `# TODO (étudiant)` l.514-515 et
  l'absence des paths `/projects/{id}/tasks` subsistent.
- **Pourquoi c'est bloquant** : règle du dépôt (`README.md:189`, reprise dans la spec étape 3) —
  « chaque route ajoutée ou modifiée doit être documentée ». Sans schéma, le front ne peut pas
  dériver ses types et Swagger reste incomplet.

---

## 2. Tests exécutés

Environnement : `php -S localhost:8001 -t public public/index.php` sur l'arbre de travail
`origin/feature/tasks-read`, copie de la base seedée. Tokens obtenus via `POST /auth/login`
(`P@ssword123`). Projet E-commerce (alice) : `cmxp278v15qp5rmwkad37g307` ;
projet d'Emma : `cmxp278v2sj6owrzxs2na1wh8`.

| # | Cas | Requête | Attendu | Observé |
|---|---|---|---|---|
| 1 | Liste par un membre | `GET /projects/{E-commerce}/tasks` (alice) | 200, URGENT → HIGH → MEDIUM → LOW | 200, 5 tâches, ordre **URGENT, MEDIUM, LOW, HIGH, HIGH** ❌ |
| 2 | **Fuite inter-projets** | `GET /projects/{E-commerce}/tasks/{tâche RH}` (alice) | 404 `TASK_NOT_FOUND` | **200**, tâche « Formulaires d'évaluation » du projet RH, 2 commentaires, 1 assigné ❌ |
| 3 | Tâche inexistante | `GET /projects/{E-commerce}/tasks/inexistant` (alice) | 404 `TASK_NOT_FOUND` | **200** `{"task":null}` ❌ |
| 4 | Non-membre | `GET /projects/{E-commerce}/tasks` (emma) | 403 `FORBIDDEN` | 403 `FORBIDDEN` ✅ |
| 5 | Projet inexistant | `GET /projects/projet-inexistant/tasks` (alice) | 404 `PROJECT_NOT_FOUND` | 404 `PROJECT_NOT_FOUND` ✅ |
| 6 | Sans jeton | `GET /projects/{E-commerce}/tasks` | 401 `UNAUTHORIZED` | 401 `UNAUTHORIZED` ✅ |
| 7 | Admin et contributeur | idem cas 1 avec bob puis caroline | 200 | 200, 5 tâches ✅ |
| 8 | Coût en requêtes | `TaskRepository::findByProject()` instrumenté | 3 requêtes | **11 requêtes** (5 tâches) ❌ ; `findAssignedTo` du starter : 3 requêtes pour 3 tâches |

Ordre réellement renvoyé (cas 1) :

```
URGENT  2026-12-18  Développement de l'API REST
MEDIUM  2026-12-27  Interface utilisateur responsive
LOW     2027-01-14  Tests automatisés
HIGH    2026-11-25  Conception de la base de données
HIGH    2027-01-04  Intégration du paiement
```

Forme d'une tâche renvoyée par `show` : `assignees, comments, createdAt, creator, creatorId,
description, dueDate, id, priority, project, projectId, status, title, updatedAt`.

---

## 3. Améliorations (non bloquantes)

| # | Constat | Référence |
|---|---|---|
| A1 | Deux formes de tâche coexistent : `findByProject`/`findById` incluent `project` (`withProject: true`), `findWithCreatorByProject` non. À trancher et documenter pour que le front ait un type `Task` unique. | `TaskRepository.php:46-51, 216-234` |
| A2 | La liste embarque tous les commentaires de toutes les tâches : charge et volume inutiles si la vue liste ne les affiche pas. | `findByProject()` |
| A3 | `TaskRepository` appelle le mapper statique d'un autre repository (`CommentRepository::mapComment`). Couplage à assumer (déjà présent dans `hydrate`). | l.168 |
| A4 | Aucun test automatisé ni script de vérification livré avec la PR. | |
| A5 | Le docblock « Tâches d'un projet, les plus urgentes en premier » contredit le tri implémenté ; double ligne vide l.169-170. | l.55-58 |
| A6 | Pas de filtre ni de pagination (`?status=`, `?assignee=`) alors que la recherche/filtrage est prévue côté front (optionnel). | |
| A7 | `show()` duplique le chargement assignés/commentaires au lieu de réutiliser un hydrateur unitaire. | l.76-92 |

## 4. Questions à poser à l'auteur

- **Q1** — La liste d'un projet doit-elle embarquer les commentaires de chaque tâche, ou
  seulement les assignés (le détail des commentaires restant sur `show` et `/comments`) ?
- **Q2** — Quel tri fait foi pour la liste d'un projet : urgence (`TaskSorter`) ou échéance ?
  La description de PR annonce « les plus urgentes en premier ».
- **Q3** — `show` doit-il renvoyer `project`, sachant que `GET /projects/{id}` renvoie déjà les
  tâches sans `project` ?
- **Q4** — La PR indique « testé avec Postman » : sur quels cas exactement, et avec quel compte
  pour vérifier les droits ?

## 5. Ce qui fonctionne

- Routes enregistrées avec les middlewares `[$auth, $member]`, sans conflit de motif avec `/projects/{id}`.
- Enveloppe de succès conforme : `{success:true, message, data:{tasks|task}}`.
- 401 / 403 / 404 `PROJECT_NOT_FOUND` correctement hérités des middlewares ; accès autorisé
  pour le propriétaire, l'administrateur et le contributeur.
- `SELECT_TASK` et `mapTask` réutilisés, jointures créateur + projet présentes.

## 6. Conséquences pour l'étape 4

La PR ne peut pas être fusionnée telle quelle. Les correctifs B1 à B5 (et A1/A5) seront traités
dans le chantier de l'étape 4, en même temps que le CRUD des tâches et des commentaires, puis
documentés dans `docs/openapi.yaml` dans le même commit. Le tri `TaskSorter` et l'hydratation
`hydrate()` sont les briques à réutiliser pour toute nouvelle lecture de tâches.
