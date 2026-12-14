# Abricot.co — front-end

Interface Next.js (App Router) + React + TypeScript de l'application Abricot.co.
Elle consomme l'API PHP située à la racine du dépôt.

## Démarrage

```bash
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev                  # http://localhost:3000
```

L'API doit tourner en parallèle : `composer start` depuis la racine du dépôt.

## Scripts

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur de développement sur le port 3000 |
| `npm run build` | Build de production |
| `npm start` | Exécute le build de production |
| `npm run lint` | ESLint |

## Organisation

```
src/app/           Routes, layouts et styles globaux (App Router)
src/components/    Composants React réutilisables
src/lib/api.ts     Client HTTP, enveloppe { success, message, data, error }
```

## Choix techniques

- **Framework CSS** : non arrêté. Tailwind ou Bootstrap sera retenu après réception de la maquette Figma ;
  d'ici là, les styles reposent sur `src/app/globals.css` (jetons CSS, thème clair/sombre, focus visible).
- **Accessibilité** : cible WCAG 2.1 AA (lien d'évitement, `lang="fr"`, contrastes, focus visible, `aria-live` sur les statuts).
- **Données** : aucun stockage du token dans `localStorage` ; la stratégie d'authentification sera définie au moment du chantier auth.

Toute librairie ajoutée au `package.json` doit être justifiée (contrainte du projet).
