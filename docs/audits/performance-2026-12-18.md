# Mesures de performance — 18/12/2026

Étape 6 de la spec backend : les performances de chargement ont été mesurées
avec Lighthouse, complétées par les Web Vitals navigateur sur les pages
protégées (voir « Limites »).

## Méthode

| Élément | Détail |
|---|---|
| Outil principal | Lighthouse 13.9.0 (Chromium headless), catégories `performance`, `accessibility`, `best-practices`, throttling Lighthouse par défaut |
| Cible | Front de production (`npm run build` + `npm start`) servi en local, API PHP locale |
| Pages publiques (Lighthouse) | `/login` et `/register`, en émulation mobile et en preset desktop |
| Pages protégées (Web Vitals) | `/dashboard`, `/projects`, détail projet, `/profile` — session Alice dans le même onglet, médiane de 3 chargements, viewport 1280×800 |
| Données brutes | [`lighthouse-summary.json`](lighthouse-summary.json), [`vitals-protected-pages.json`](vitals-protected-pages.json) |

## Résultats Lighthouse

| Page | Mode | Perf. | Accessibilité | Bonnes pratiques | FCP | LCP | TBT | CLS |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `/login` | Mobile | **97** | 100 | 100 | 0,8 s | 2,3 s | 120 ms | 0 |
| `/login` | Desktop | **100** | 100 | 100 | 0,2 s | 0,4 s | 0 ms | 0 |
| `/register` | Mobile | **99** | 100 | 100 | 0,8 s | 0,8 s | 100 ms | 0 |
| `/register` | Desktop | **100** | 100 | 100 | 0,2 s | 0,3 s | 0 ms | 0 |

Lecture : en desktop, tout est au vert. En mobile simulé (réseau/CPU
ralentis par Lighthouse), le LCP de `/login` (2,3 s) reste sous le seuil
« bon » de 2,5 s ; le seul levier notable est le JavaScript inutilisé
(~27 Kio, runtime Next.js) signalé par l'audit `unused-javascript`.
Le temps de réponse serveur du document est de 10 ms.

## Web Vitals des pages protégées (médiane de 3 runs)

| Page | FCP | LCP | CLS | Load | Transfert ressources |
|---|---:|---:|---:|---:|---:|
| `/dashboard` | 0,04 s | 0,10 s | 0,011 | 0,04 s | ~11 Ko |
| `/projects` | 0,03 s | 0,12 s | 0 | 0,04 s | ~9 Ko |
| `/projects/<id>` | 0,04 s | 0,12 s | **0,071** | 0,03 s | ~10 Ko |
| `/profile` | 0,03 s | 0,10 s | 0 | 0,04 s | ~8 Ko |

Ces chiffres sont ceux d'un environnement local cache chaud (JS déjà en
cache après le premier chargement) : ils valent comme ordre de grandeur et
comparaison entre pages, pas comme promesse en réseau réel. Le CLS de
0,071 sur le détail projet reste dans la zone « bon » (< 0,1) mais c'est le
point de vigilance relevé : déplacement de contenu au chargement des données.

## Limites

- Lighthouse ne peut pas ouvrir les pages protégées sans session
  (`sessionStorage`, onglet par onglet) : ses scores couvrent donc les pages
  publiques ; les pages protégées sont mesurées par les mêmes métriques
  navigateur (FCP/LCP/CLS) sans le score composite ni le throttling simulé.
- Mesures locales : ni réseau dégradé, ni CPU mobile réel hors simulation
  Lighthouse, ni données volumineuses au-delà du seed.
