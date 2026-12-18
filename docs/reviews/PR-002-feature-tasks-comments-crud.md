# Revue de code — PR #2 : écritures des tâches et commentaires

| | |
|---|---|
| **Branche** | `feature/tasks-comments-crud` → `main` |
| **Périmètre** | Étape 4 : `POST/PUT/DELETE /projects/{id}/tasks`, CRUD `/projects/{id}/tasks/{taskId}/comments`, documentation OpenAPI, README |
| **Date de revue** | 16/12/2026 |
| **Méthode** | Lecture du diff complet (`main...de83f44`), analyse statique, 78 vérifications HTTP sur serveur local (`:8001`, base du seed), tests de rollback transactionnel, `composer lint`, validation YAML/OpenAPI |
| **Verdict initial** | 🟠 **Correctifs demandés** — 2 points bloquants (performance/exigence de la spec) et 1 point de robustesse, tous corrigés depuis |
| **Verdict final** | ✅ **Prête à fusionner** — correctifs `de83f44` et `39d8ef9` intégrés, 78/78 vérifications relancées après correction |

## 1. Points bloquants

### B1 — Requêtes en boucle pour insérer les assignations

- **Constat** : `TaskRepository::insertAssignees` exécutait un `INSERT` par assigné dans une boucle `foreach`.
  La consigne de l'étape 4 demande explicitement d'« éviter les requêtes dans une boucle ».
- **Impact** : N requêtes pour N assignés, alors qu'un seul `INSERT` multi-lignes suffit ; dans une
  transaction, chaque tour de boucle est un aller-retour supplémentaire.
- **Correction** (`de83f44`) : un unique `INSERT ... VALUES (?, ?, ?, ?), ...` construit par placeholders.
- **Vérifié** : création et remplacement d'assignations (0, 1, 2, doublons dédupliqués) toujours conformes ;
  le count d'assignations en base est exact.

### B2 — Hydratation complète de la tâche pour un simple contrôle d'appartenance

- **Constat** : `CommentController::requireTask` appelait `TaskRepository::findById`, qui hydrate la tâche
  avec ses assignations et ses commentaires (3 requêtes) juste pour vérifier qu'elle appartient au projet.
  Chaque route commentaire payait ce coût en plus de ses propres requêtes.
- **Impact** : latence et lectures inutiles sur chaque opération commentaire ; la vérification d'appartenance
  ne dépend pas des relations.
- **Correction** (`de83f44`) : `TaskRepository::existsInProject` fait un `SELECT 1 FROM tasks WHERE id = ? AND projectId = ?`
  (1 requête légère) et `requireTask` l'utilise.
- **Vérifié** : 404 `TASK_NOT_FOUND` sur tâche inconnue et tâche d'un autre projet (listes, création,
  détail, modification, suppression de commentaire) toujours conformes.

## 2. Robustesse (corrigé par anticipation)

### A1 — Liste `assigneeIds` non bornée

- **Constat** : `Validator::checkTaskFields` acceptait un tableau d'IDs de taille arbitraire. Au-delà de la
  limite de variables liées de SQLite, la requête paramétrée échoue et produit un `500 INTERNAL_SERVER_ERROR`.
- **Correction** (`39d8ef9`) : limite `Validator::MAX_ASSIGNEES = 50`, erreur `VALIDATION_ERROR` sur
  `assigneeIds`, `maxItems: 50` documenté dans `docs/openapi.yaml` (`TaskCreate` et `TaskUpdate`).
- **Vérifié** : 51 IDs → `400 VALIDATION_ERROR` ; 50 ID valides de membres restent acceptés.

## 3. Sécurité

| Point contrôle | Résultat | Preuve |
|---|---|---|
| Authentification | ✅ Toutes les routes passent par `AuthMiddleware` | 401 sans token (héritage middlewares) |
| Appartenance au projet | ✅ `ProjectAccessMiddleware` avant tout contrôleur | `emma` (autre projet) → 403 sur POST/PUT/DELETE tâche et commentaires |
| IDOR tâche ↔ projet | ✅ Toute opération est filtrée par `(projectId, taskId)` | PUT/DELETE/commentaires sur une tâche du projet RH via l'URL E-commerce → 404 `TASK_NOT_FOUND` |
| IDOR commentaire ↔ tâche | ✅ Toutes les requêtes `CommentRepository` filtrent par `taskId` | GET/PUT/DELETE d'un commentaire via une autre tâche → 404 `COMMENT_NOT_FOUND` |
| Droits commentaire | ✅ Conformes à la matrice du README | Auteur seul modifie (admin non-auteur → 403) ; auteur ou admin supprime (contributeur non-auteur → 403) |
| Injections SQL | ✅ Aucune interpolation de valeurs | Requêtes préparées PDO ; seuls des noms de colonnes fixes et des placeholders générés sont concaténés |
| Validation / intégrité | ✅ Champs validés et normalisés, IDs d'assignés contrôlés en une requête | `VALIDATION_ERROR`, `INVALID_ASSIGNEES`, échappement JSON via `json_encode` |
| Atomicité | ✅ Transactions avec `rollBack` sur `Throwable` | Test rollback : un assigné inexistant annule bien la création et la mise à jour |
| Données sensibles | ✅ Aucun secret, pas de PII superflue dans les réponses | Réponses limitées aux champs `User` publics |

## 4. Performance

- Liste des tâches d'un projet : tri et hydratation inchangés (3 requêtes, pas de N+1).
- Création d'une tâche : 1 transaction (1 `INSERT` tâche + 1 `INSERT` multi-lignes assignations) puis 3 requêtes d'hydratation.
- Mise à jour : 1 transaction (contrôle `rowCount`, `UPDATE`, éventuel `DELETE` + `INSERT` multi-lignes) puis hydratation.
- Commentaires : liste = 1 requête ; détail = 1 requête + contrôle d'existence en 1 requête (après B2).
- Suppression : 1 requête, cascades gérées par les clés étrangères (`PRAGMA foreign_keys = ON`).
- `ORDER BY c.createdAt, c.rowid` garantit l'ordre chronologique même pour deux commentaires créés dans la même milliseconde.

## 5. Qualité, accessibilité et maintenabilité

- **Contrat d'API** : réponses uniformes `{success, message, data|error}`, codes d'erreur stables et documentés
  (`VALIDATION_ERROR`, `INVALID_ASSIGNEES`, `TASK_NOT_FOUND`, `COMMENT_NOT_FOUND`, `FORBIDDEN`) ; liste `errors[]`
  avec `field` et `message` exploitable pour des messages d'accessibilité côté React (association champ/erreur).
  L'accessibilité visuelle (clavier, contrastes, libellés) relève du front-end : l'API ne fait qu'exposer des messages
  lisibles en français et des statuts HTTP corrects.
- **Structure** : repository pour les données, contrôleur pour les règles HTTP/métier, validations centralisées dans
  `Validator`, pas de duplication de SQL ; commentaires ciblés sur les décisions non évidentes (transaction, cascade, rowid).
- **Documentation** : 16 chemins / 26 opérations dans `docs/openapi.yaml`, schémas réutilisables `TaskCreate`,
  `TaskUpdate`, `CommentInput`, réponses d'erreur cohérentes ; tableau des endpoints et section étape 4 du README à jour.
- **Lisibilité** : futures améliorations possibles hors périmètre (A2–A5 ci-dessous).

## 6. Améliorations non bloquantes

| # | Constat | Suite proposée |
|---|---|---|
| ~~A2~~ | ~~Les 78 vérifications HTTP ont été jouées via un script externe, non versionné~~ | ✅ Résolu : suite PHPUnit versionnée dans `tests/`, `composer test` (18 tests autonomes, base de test isolée) |
| A3 | `ORDER BY c.createdAt, c.rowid` est spécifique à SQLite | À revoir si la base change (compatible `id` de type CUID ou `createdAt` au microseconde) |
| A4 | `PUT` sur tâche inexistante avec un corps invalide renvoie `400 VALIDATION_ERROR` avant le `404 TASK_NOT_FOUND` | Assumé et cohérent avec l'ordre du TODO ; aucune fuite d'information |
| A5 | Pas de pagination sur la liste des commentaires (une tâche du seed en compte quelques-uns au plus) | À ajouter si le volume augmente |

## 7. Questions à l'auteur

- **Q1** — `assigneeIds` déduplique silencieusement les doublons (`[alice, alice]` → 1 assignée) : le front-end
  doit-il être informé ou peut-il simplement dédupliquer de son côté ?
- **Q2** — Faut-il exposer les IDs invalides dans `data` de la réponse `INVALID_ASSIGNEES` pour un retour visuel précis ?
- **Q3** — La liste des commentaires doit-elle rester complète dans la tâche, ou le front utilisera-t-il uniquement
  `GET .../comments` ?

## 8. Tests exécutés

Base initiale : seed (`5 projets, 17 tâches, 34 commentaires`), serveur PHP local sur `:8001`, comptes
`alice` (propriétaire), `bob` (admin), `caroline` (contributrice), `emma` (autre projet). Base re-seedée après tests.

| Thème | Cas couverts | Résultat |
|---|---|---|
| Création tâche | minimale (défauts `TODO`/`MEDIUM`, créateur, projet, tableaux vides) ; complète (description, statut, priorité, échéance normalisée `...T00:00:00.000Z`, assignés multi + doublon dédupliqué) ; 8 cas `VALIDATION_ERROR` ; corps vide ; assigné non membre ou mixte `INVALID_ASSIGNEES` ; non-membre 403 ; 51 assignés 400 | ✅ |
| Mise à jour tâche | partielle sans toucher au reste ; `description: null` et `dueDate: null` effacés ; remplacement d'assignations (`[caroline]`, `[bob, alice]`, `[]`) ; conservation sans `assigneeIds` ; assigné non membre 400 ; titre vide 400 ; corps `{}` sans effet ; tâche d'un autre projet → 404 ; tâche inconnue → 404 ; non-membre → 403 | ✅ |
| Suppression tâche | inconnue 404 ; tâche d'un autre projet 404 sans rien supprimer ; non-membre 403 ; suppression 200 sans `data` ; re-suppression 404 ; cascade vérifiée en base (assignations et commentaires supprimés) | ✅ |
| Commentaires | liste vide ; ajout 201 avec contenu trimé et auteur ; 5 cas `VALIDATION_ERROR` ; ordre chronologique sur 2 puis 2 commentaires restants ; détail ; modification par auteur 200, par admin non-auteur 403, par contributeur non-auteur 403 ; validation auteur 400 ; suppression par admin 200, par auteur 200, par contributeur non-auteur 403 ; déjà supprimé 404 | ✅ |
| Chaîne projet → tâche → commentaire | tâche d'un autre projet ou inconnue → 404 `TASK_NOT_FOUND` ; commentaire consulté/modifié/supprimé via une autre tâche → 404 `COMMENT_NOT_FOUND` | ✅ |
| Transactions | rollback création (assigné inexistant → exception, 0 tâche et 0 assignation ajoutées) ; rollback mise à jour (titre et `updatedAt` inchangés) ; mise à jour tâche inexistante → `null` | ✅ |
| Outillage | `composer lint` OK ; OpenAPI YAML valide, `16` chemins, `26` opérations, `$ref` tous résolus, `maxItems: 50` | ✅ |
| Total | **78 vérifications automatiques, 0 échec** | ✅ |

## 9. Suivi

- `de83f44` — `perf(api): évite les requêtes en boucle et l'hydratation inutile` (B1, B2)
- `39d8ef9` — `fix(tasks): borne à 50 le nombre d'assignés` (A1)
- Re-exécution complète après correctifs : `78/78` vérifications OK, `composer lint` OK, base re-seedée.
- Suite PHPUnit versionnée (`tests/`, `phpunit.xml.dist`, `composer test`) : **18 tests,
  377 assertions, OK** (serveur `DB_PATH=database/test.sqlite composer start`, base recréée par
  classe et partagée entre les tests d'une même classe, aucun état statique partagé) ;
  `database/abricot.sqlite` inchangée (hash vérifié) et `database/test.sqlite` supprimée en fin de run.
- Mise à jour ultérieure (`f1803a6`) : l'ajout de `_count.doneTasks` a porté la suite à
  **19 tests, 390 assertions** (vérifié le 18/12/2026) ; les chiffres ci-dessus restent ceux
  constatés à la date de cette revue.
