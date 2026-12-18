# Revue de code — PR #3 : front-end React (Next.js) et qualité étape 6

| | |
|---|---|
| **Branche** | `feature/frontend-react` → `main` |
| **Périmètre** | Étape 5 : interface Next.js 16 / React 19 / TypeScript connectée à l'API PHP (auth, dashboard 3 vues, projets, tâches, commentaires, profil) ; étape 6 : audits accessibilité/responsivité/performance et correctifs |
| **Base** | `cb0241b` (merge backend étape 4) |
| **Date de revue** | 18/12/2026 |
| **Méthode** | Lecture du diff complet (`cb0241b..HEAD`), analyse statique (`tsc` strict, ESLint, build), relecture ciblée de `lib/api.ts`, `lib/auth.tsx`, `hooks/use-api-query.ts`, audit axe-core WCAG 2.1 AA, contrôles clavier scriptés, Lighthouse + Web Vitals (voir `docs/audits/`) |
| **Verdict initial** | 🟠 **Correctifs demandés** — 2 points d'accessibilité (WCAG 2.5.3, retour de focus des modales), corrigés avant fusion |
| **Verdict final** | ✅ **Prête à fusionner** — correctifs `c0184f6`, audits et mesures versionnés (`280f8de`, `ed2592a`) |

## 1. Points bloquants (corrigés pendant la revue)

### B1 — Nom accessible du menu compte ≠ texte visible (WCAG 2.5.3)

- **Constat** : le bouton de menu compte (`app-header.tsx`) portait
  `aria-label="Menu de Alice Martin"` alors que son contenu visible est
  l'avatar « AM ». Un utilisateur en commande vocale qui dit « AM » ne
  trouve pas la cible (règle axe `label-content-name-mismatch`, impact
  « serious » sur les 4 pages protégées).
- **Correction** (`c0184f6`) : libellé aligné en tête du texte visible —
  « AM — Menu de Alice Martin ». Revérifié par axe : 0 violation.

### B2 — Focus perdu après fermeture d'une modale

- **Constat** : après Échap sur la modale « Créer un projet », le focus
  retombait sur `<body>`. Les parents démontent la modale à la fermeture
  (`{createOpen && <ProjectFormModal>}`), donc ni l'événement DOM `close`
  ni un effet React post-fermeture ne peuvent restaurer le focus.
- **Correction** (`c0184f6`) : le déclencheur est capturé à l'ouverture et
  le focus lui est rendu dans le nettoyage du démontage de `Modal`
  (couvre Échap, voile, boutons et démontage). Revérifié au clavier
  scripté : `focusin` sur le bouton « Créer un projet » après Échap.

## 2. Sécurité

| Point contrôlé | Résultat | Preuve |
|---|---|---|
| Stockage du JWT | ✅ `sessionStorage` uniquement (onglet courant), jamais `localStorage` ni cookie | `src/lib/api.ts` (`TOKEN_KEY`, `getToken`/`setToken`), choix justifié dans `frontend/README.md` |
| Envoi du jeton | ✅ `Authorization: Bearer` sur les routes authentifiées | `apiFetch` (`auth: true` par défaut) |
| Session expirée | ✅ Tout `401` hors routes d'identifiants efface le jeton et redirige vers `/login?next=…` | événement `UNAUTHORIZED_EVENT`, `AuthProvider` + `ProtectedShell` |
| Mot de passe erroné au profil | ✅ Ne déconnecte pas : les routes `/auth/password` sont exclues du 401 global | `isCredentialCheckRoute` dans `api.ts` |
| Open redirect | ✅ `next` doit être un chemin interne (simple `/`, jamais `//`) | `safeRedirect` dans `login-form.tsx` |
| XSS | ✅ Aucun `dangerouslySetInnerHTML` / `innerHTML` / `eval` ; contenus rendus en text nodes React | grep sur `frontend/src` |
| Secrets côté client | ✅ Une seule variable exposée : `NEXT_PUBLIC_API_URL` (URL de l'API, pas un secret) | grep `process.env` |
| Identifiants dans les URL | ✅ Paramètres encodés (`encodeURIComponent`) sur projets, tâches, commentaires, contributeurs, recherche | `src/lib/endpoints/*` |
| Droits côté UI | ✅ Boutons d'administration/modération masqués selon `ownerId`/`userRole`, droits finaux toujours ceux de l'API (écrans 403 gérés) | `canManageProject` / `isProjectOwner` dans `lib/auth.tsx` |

## 3. Contrat d'API et gestion d'erreurs

- **Enveloppe** `{ success, message, data, error }` normalisée par
  `apiFetch<T>` ; erreurs levées en `ApiError` typée (`status`, `code`,
  `fieldErrors`) alimentant les messages de champs (`aria-describedby`).
- **Erreurs réseau** : un échec `fetch` devient `NETWORK_ERROR` avec un
  message français actionnable et un bouton « Réessayer » côté écrans ;
  les annulations (`AbortController` de `useApiQuery`) ne sont pas
  confondues avec des erreurs.
- **États** : chargement, erreur, vide et accès refusé sont des composants
  partagés (`feedback.tsx`) utilisés par les écrans.
- **Couverture** : les 6 modules `endpoints/` couvrent les 26 opérations
  documentées dans `docs/openapi.yaml`, y compris le complément additif
  `_count.doneTasks` (corrigé côté API dans `f1803a6`, consommé avec
  repli `?? 0` dans `project-card.tsx`).
- **CORS / URL** : `NEXT_PUBLIC_API_URL` documentée (`.env.example`),
  origines `CORS_ORIGINS` pour les ports 3000/5173 — configuration déjà
  en place côté PHP.

## 4. Accessibilité

- Audit axe-core WCAG 2.1 AA : **0 violation** sur les 6 pages (détail :
  [`docs/audits/accessibilite-responsivite-2026-12-18.md`](../audits/accessibilite-responsivite-2026-12-18.md)).
- Repères, skip-link, un seul `<h1>`/page, labels et erreurs reliés aux
  champs, modales `<dialog>` natives, onglets navigables au clavier
  (flèches/Début/Fin vérifiés), `prefers-reduced-motion` respecté.
- Limite assumée : audit automatisé + contrôles clavier scriptés, pas de
  test lecteur d'écran formalisé.

## 5. Performance

- Lighthouse 13.9.0 : **97–99 en mobile simulé, 100 en desktop** sur
  `/login` et `/register` (accessibilité et bonnes pratiques à 100) ;
  Web Vitals navigateur sur les pages protégées
  ([`docs/audits/performance-2026-12-18.md`](../audits/performance-2026-12-18.md)).
- Requêtes API annulées proprement (`AbortController`), pas de double
  chargement au montage (`useApiQuery` à clé de requête).
- Point de vigilance : CLS 0,071 sur le détail projet (chargement des
  données), dans la zone « bon » mais le plus élevé des pages mesurées.

## 6. Qualité et maintenabilité

- TypeScript strict (`tsconfig` : `strict`, `noEmit`), aucun `TODO`/`FIXME`/
  `console.*` résiduel dans `frontend/src`.
- Organisation par domaine (`app/`, `components/{auth,layout,dashboard,
  projects,tasks,ui}`, `hooks/`, `lib/endpoints/`) documentée dans
  `frontend/README.md`, avec écarts assumés aux maquettes et justification
  de l'absence de dépendance CSS/npm ajoutée.
- Aucune nouvelle dépendance npm au-delà de Next/React et de l'outillage
  de développement ; CSS natif dans une feuille unique (arbitrage assumé :
  ~2 100 lignes concentrées dans `globals.css`, voir A4).

## 7. Améliorations non bloquantes

| # | Constat | Suite proposée |
|---|---|---|
| A1 | Aucun test front automatisé (ni unitaires ni e2e) : scripts limités à `dev`/`build`/`start`/`lint`, complétés par `tsc` strict et les audits ci-dessus | Ajouter une courte suite e2e (parcours de connexion + CRUD) si le temps le permet |
| A2 | `apiRequest` (client historique de santé) duplique `apiFetch` sans `fieldErrors` ni enveloppe réseau | Supprimer ce doublon quand le composant de santé sera retiré ou migré |
| A3 | Aucun en-tête de sécurité Next (CSP) dans `next.config.ts` — l'API PHP en pose, le front non | Ajouter des `headers()` Next minimaux (CSP adaptée, `X-Content-Type-Options`…) |
| A4 | `globals.css` unique (~2 100 lignes) : lisible par sections, mais point de concentration pour tout nouvel écran | Découper par composants si l'interface grandit |
| A5 | CLS 0,071 sur le détail projet au chargement des données | Réserver la hauteur des zones variables (squelette/conteneur) si un second passage l'exige |
| A6 | ~27 Kio de JS « inutilisé » signalé par Lighthouse (runtime Next.js) | Accepté : aucun levier local raisonnable sans sortir du framework |

## 8. Questions à l'auteur

- **Q1** — Le choix `sessionStorage` (vs cookie `httpOnly`) est documenté
  et conforme à la consigne « pas de localStorage » : confirmé assumé
  pour la soutenance ?
- **Q2** — La liste des commentaires reste complète sans pagination
  (déjà noté A5 de la revue PR #2) : plafond acceptable pour la démo ?
- **Q3** — Faut-il versionner un test e2e minimal (A1) avant la
  démonstration, ou les audits étape 6 suffisent-ils comme preuves ?

## 9. Tests et vérifications exécutés

| Vérification | Résultat |
|---|---|
| `npx tsc --noEmit` (strict), `npm run lint`, `npm run build` | ✅ |
| Suite PHPUnit complète (API consommée par le front) | ✅ 19 tests, 390 assertions |
| Audit axe-core WCAG 2.1 AA (6 pages, compte Alice) | ✅ 0 violation, 0 incomplet |
| Responsivité 375/768/1280 px (6 pages) | ✅ aucun débordement horizontal, captures versionnées |
| Clavier : onglets dashboard, modale (focus, Échap, retour du focus) | ✅ |
| Lighthouse `/login`, `/register` (mobile + desktop) | ✅ 97–100, a11y/BP à 100 |
| Web Vitals pages protégées (3 runs, médiane) | ✅ FCP ≤ 0,04 s, LCP ≤ 0,12 s (local, cache chaud) |

## 10. Description de PR proposée (pour la fusion)

> **feat(web) : front-end React complet + qualité étape 6**
>
> Contexte : l'API de l'étape 4 est fusionnée dans `main` (`cb0241b`) ;
> cette PR livre l'interface Next.js 16/TypeScript qui la consomme, plus
> les preuves de qualité de l'étape 6.
>
> Changements : auth (JWT `sessionStorage`, 401 global, `safeRedirect`),
> dashboard 3 vues, projets/contributeurs, détail projet (tâches filtrées,
> commentaires, droits selon rôle), profil/mot de passe, client API typé
> (`ApiError`, `fieldErrors`, annulation), CSS natif sans dépendance ajoutée,
> complément API `_count.doneTasks`.
>
> Impacts : aucune route API modifiée hors l'ajout additif `_count.doneTasks` ;
> aucun secret côté client (`NEXT_PUBLIC_API_URL` seule).
>
> Vérifications : `tsc` strict, ESLint, build de production, PHPUnit
> 19/390, axe 0 violation WCAG 2.1 AA, responsivité 375–1280 px,
> Lighthouse 97–100 — détails dans `docs/audits/` et la note de revue
> `docs/reviews/PR-003-feature-frontend-react.md`.

## 11. Suivi

- `c0184f6` — `fix(web)` : B1 (nom accessible du menu compte) et B2
  (retour de focus des modales démontées).
- `280f8de` — audits accessibilité/responsivité versionnés.
- `ed2592a` — mesures de performance versionnées.
- Reste à faire avant fusion : push de la branche et ouverture de la PR
  sur GitHub (étape C.5), puis fusion dans `main` après relecture.
