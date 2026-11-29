# LICENCES DES TIERS — PROJET FOOTBALL

> Inventaire généré le 29/11/2026 par `pnpm licenses list --prod` (fichier brut : `docs/generated/licenses.json`, 739 paquets de production toutes applications confondues). À régénérer à chaque release (`pnpm licenses`). **Analyse non juridique ; validation requise (gate G13).**

## 1. Répartition

| Licence | Paquets | Nature | Obligations principales |
|---|---|---|---|
| MIT | 646 | Permissive | Conserver la notice de copyright et de licence |
| ISC | 35 | Permissive | Idem |
| BSD-3-Clause / BSD-2-Clause | 17 / 11 | Permissive | Notice ; pas d'usage du nom des auteurs pour promotion (BSD-3) |
| BlueOak-1.0.0 | 9 (`glob`, `minimatch`, `lru-cache`…) | Permissive | Notice |
| Apache-2.0 | 7 | Permissive | Notice + fichier NOTICE éventuel ; mention des modifications |
| MPL-2.0 | 3 (`lightningcss*`, outil de build CSS) | Copyleft faible (par fichier) | Publier les modifications **de ces fichiers** si modifiés et distribués ; non modifiés ici ; outil de build, non embarqué dans l'app |
| MIT AND OFL-1.1 | 2 (`@expo-google-fonts/inter`, `barlow-condensed`) | Polices SIL OFL | Polices embarquables dans une app commerciale ; ne pas vendre la police seule ; conserver la licence ; ne pas réutiliser le nom réservé en cas de modification |
| Unlicense / CC0-1.0 / 0BSD | 2 / 1 / 1 | Domaine public / permissive | Aucune |
| Python-2.0 | 1 (`argparse`) | Permissive | Notice |
| CC-BY-4.0 | 1 (`caniuse-lite`, données de build) | Attribution | Attribution si redistribué (outil de build) |
| (BSD-3-Clause OR GPL-2.0) | 1 (`node-forge`, outil Expo) | Double licence | **Choisir BSD-3-Clause** |
| (MIT OR CC0-1.0) | 1 | — | — |

**Aucune licence fortement copyleft (GPL/AGPL) imposée.** Aucune dépendance « non commerciale ».

## 2. Ressources graphiques

| Ressource | Origine | Licence / statut |
|---|---|---|
| Icône d'application, splash, favicon | Créés pour le projet (`apps/mobile/assets/source/*.svg`) | Propriété du projet — vérifier l'absence d'antériorité graphique avec le nom définitif (G10) |
| Pictogrammes sportifs (ballon, cartons, VAR, remplacement, sifflet, étoile, marque) | Dessinés pour le projet (`SportIcons.tsx`) | Propriété du projet |
| Icônes d'interface | Ionicons via `@expo/vector-icons` | MIT |
| Écussons d'équipes et de compétitions | **Générés** (monogramme + couleur) | Aucun logo tiers affiché (G2) |
| Photos de joueurs | **Aucune** | G3 |

## 3. À faire

* Écran « Licences » dans l'application listant les notices (génération automatique à partir de l'inventaire) — requis avant publication.
* Vérification par un juriste des licences des **données** sportives (contrats fournisseurs — G1), distinctes des licences logicielles.
