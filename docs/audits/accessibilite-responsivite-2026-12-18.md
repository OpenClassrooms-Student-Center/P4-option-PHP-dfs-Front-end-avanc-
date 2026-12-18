# Audit accessibilité et responsivité — 18/12/2026

Étape 6 de la spec backend (« Sécurisez la qualité, l'accessibilité et le travail
collaboratif ») : preuves versionnées des vérifications d'accessibilité, de
responsivité et de navigation clavier sur le front-end React.

## Méthode

| Élément | Détail |
|---|---|
| Environnement | API PHP locale (seed, compte `alice@example.com`) + front de production (`npm run build` puis `npm start`, port 3000) |
| Navigateur | Chromium headless (binaire Playwright) piloté par `playwright-core` 1.66.1 |
| Moteur d'audit | `axe-core` 4.14.1, règles WCAG 2.0/2.1 niveaux A et AA (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) |
| Pages auditées | `/login`, `/register`, `/dashboard`, `/projects`, `/projects/<id>`, `/profile` |
| Largeurs testées | 375 px (mobile), 768 px (tablette), 1280 px (desktop) |
| Résultats bruts | [`axe-results.json`](axe-results.json) |

Les outils d'audit ont été installés hors du dépôt (`/tmp/opencode/audit`) :
aucune dépendance n'a été ajoutée au projet.

## Résultats axe (WCAG 2.1 AA)

| Page | Règles réussies | Violations | Incomplets |
|---|---:|---:|---:|
| `/login` | 27 | 0 | 0 |
| `/register` | 26 | 0 | 0 |
| `/dashboard` | 28 | 0 | 0 |
| `/projects` | 22 | 0 | 0 |
| `/projects/<id>` | 27 | 0 | 0 |
| `/profile` | 25 | 0 | 0 |

Contrôles de structure relevés sur chaque page : `lang="fr"`, un seul `<h1>`,
lien « Aller au contenu principal » (`#contenu`, cible présente), aucune image
sans attribut `alt`, champs de formulaire avec libellés associés (couvert par
les règles axe `label` / `aria-*`).

Les pages protégées exposent les repères `header` / `nav` / `main` / `footer` ;
les pages d'authentification sont volontairement réduites au repère `main`
(mise en page `AuthLayout`).

## Responsivité

Pour les 6 pages × 3 largeurs (18 combinaisons), `scrollWidth` du document ne
dépasse jamais la largeur du viewport : **aucun débordement horizontal**,
y compris à 375 px. Le kanban défile horizontalement dans sa propre région
focalisable plutôt qu'au niveau de la page.

Captures représentatives dans [`captures/`](captures/) :
`login-desktop-1280`, `login-mobile-375`, `dashboard-mobile-375`,
`projects-desktop-1280`, `projects-mobile-375`, `project-detail-desktop-1280`,
`project-detail-mobile-375`.

## Navigation clavier

- **Onglets du tableau de bord** : focus sur le premier onglet, `ArrowRight`
  sélectionne le deuxième (`aria-selected` bascule `true → false/true/false`).
- **Modale « Créer un projet »** (`<dialog>` natif) : à l'ouverture, le focus
  entre dans la modale ; `Escape` ferme la modale et le focus revient sur le
  bouton déclencheur.

## Corrections apportées pendant l'audit

1. **WCAG 2.5.3 (Label in Name)** — le bouton du menu compte portait pour nom
   accessible « Menu de Alice Martin » alors que son texte visible est
   l'avatar « AM ». Libellé aligné sur le texte visible
   (`AM — Menu de Alice Martin`) dans `app-header.tsx`.
2. **Retour de focus après fermeture de modale** — les parents démontent la
   modale à la fermeture, donc ni l'événement `close` ni l'effet React ne
   peuvent restaurer le focus. Restauration déplacée dans le nettoyage du
   démontage de `Modal` (`modal.tsx`), avec capture du déclencheur à
   l'ouverture.

## Limites

- Audit automatisé uniquement : il ne remplace pas un test avec lecteur
  d'écran (NVDA/VoiceOver) ni une revue manuelle des contrastes au-delà des
  règles axe (`color-contrast` est toutefois couvert par axe).
- Une seule modale a été exercée au clavier (création de projet) ; les autres
  réutilisent le même composant `Modal`.
- Les mesures de performance (Lighthouse) font l'objet d'un audit séparé.
