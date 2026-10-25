# Le Dépôt profond

Portfolio WebGL de valthvn : galerie brutaliste, monolithes interactifs et exploration à pied en première personne. Vite, TypeScript et Three.js.

## Développement

Node.js 24 LTS et npm.

```sh
npm ci
npm run dev
```

Le serveur écoute sur http://127.0.0.1:5174. Pour utiliser un autre port : `npm run dev -- --port 5180`.

## Commandes

Cliquer pour verrouiller la souris, ZQSD/WASD ou flèches pour marcher, souris pour regarder, Maj pour courir. Viser un monolithe avec le point blanc puis cliquer pour l'ouvrir. Échap libère la souris ; une fiche ouverte la libère également pour accéder aux liens. Tab et E permettent de sélectionner au clavier, T ouvre l'index texte. Sur mobile : joystick et glissement pour regarder.

Les animations de marche respectent la préférence système de réduction du mouvement. L'index texte reste disponible sans WebGL.

## Vérification et publication

```sh
npm run check
npm run build
```

Vercel utilise `vercel.json` : installation par `npm ci`, compilation par `npm run build`, dossier publié `dist`. Aucun secret ni variable d'environnement n'est nécessaire. La branche de production du dépôt GitHub déclenche les publications après connexion du projet à Vercel.

Les modèles et textures sont servis depuis `public/assets/`. Les textures photographiques sont sous licence CC0 ; crédits et sources dans [SOURCES.md](public/assets/materials/SOURCES.md). Le kit architectural est généré par `tools/build_depot.py` avec Blender ; Blender n'est pas nécessaire pour lancer ou publier le site.
