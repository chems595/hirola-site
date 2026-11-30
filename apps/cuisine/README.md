# Mijoté (nom de travail) — recettes avec ce que vous avez

Application iOS / Android / Web (Expo, React Native), **entièrement locale** : aucun serveur, aucune clé, aucun compte, aucune publicité, aucun traceur.

- **Cuisiner** : cochez vos ingrédients ; les recettes sont classées selon ce que vous avez, avec ce qu'il manque.
- **Recettes** : 20 recettes (française, italienne, indienne, marocaine, tunisienne, mexicaine, tex-mex, chinoise, japonaise, espagnole, libanaise, grecque), filtres temps, végétarien, sans porc.
- **Fiche recette** : portions ajustables, allergènes et porc signalés, étapes avec minuteurs, ajout des manquants aux courses, « J'ai cuisiné ce plat ».
- **Favoris** avec compteur de repas faits maison, **liste de courses**.
- **5 langues** : français, anglais, espagnol, italien, arabe (de droite à gauche).

## Utiliser

- **Sur téléphone, sans ordinateur** : site statique Render `mijote` (créé par `render.yaml`) ; Safari → Partager → « Sur l'écran d'accueil ».
- **Avec un ordinateur (Expo Go)** : `pnpm --filter @pf/cuisine start`, scanner le QR code.

## Mettre à jour la version en ligne

`pnpm --filter @pf/cuisine export:host` puis commit et push : Render redéploie seul.

## Vérifications

`pnpm --filter @pf/cuisine typecheck && pnpm --filter @pf/cuisine lint && pnpm --filter @pf/cuisine test`
(contenu complet dans les 5 langues, ingrédients existants, porc et végétarien cohérents, calcul des quantités).

## Avant une publication sur les stores

Nom à vérifier (antériorité de marque), compte Apple Developer (99 USD/an), politique de confidentialité et page de support en ligne, icône originale. Les recettes sont des classiques rédigés pour l'application ; quantités et temps indicatifs.
