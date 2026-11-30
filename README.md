# PROJET FOOTBALL

Application de suivi du football en direct : **iOS, Android et Web** (Expo / React Native) et **backend temps réel** (Node.js / Fastify / PostgreSQL / Redis).

> ⚠️ **État : pré-production.** Le dépôt tourne de bout en bout sur des **données de démonstration fictives** (clubs, joueurs et compétitions inventés, signalés en permanence dans l'interface). Les vraies données s'activent avec une clé API-Football côté serveur (voir « Brancher les vraies données ») ; une diffusion publique exige en plus l'accord écrit du fournisseur. Voir [`FINAL_REPORT.md`](FINAL_REPORT.md).

## Sans ordinateur : version en ligne personnelle (Render, gratuit)

Un seul service Render sert le serveur **et** l'application (`render.yaml`). Tout se fait depuis un téléphone :

1. Jeton gratuit football-data.org (reçu par e-mail) : https://www.football-data.org/client/register
2. Créer un compte Render avec « GitHub » : https://dashboard.render.com/register
3. Nouveau _Blueprint_ : https://dashboard.render.com/select-repo?type=blueprint → dépôt `hirola-site` → branche `claude/football-app-project-j8qldk` → coller le jeton dans `FOOTBALL_DATA_KEY` → _Deploy_.

Pourquoi football-data.org : l'offre gratuite d'API-Football n'ouvre que la veille, le jour même et le lendemain, sans la saison en cours (classements, équipes, joueurs refusés). football-data.org gratuit couvre 12 compétitions (dont Ligue 1, Premier League, Liga, Serie A, Bundesliga, Ligue des champions) sur toute la saison en cours, avec classements, buteurs et effectifs ; scores légèrement différés, 10 requêtes par minute. 4. Ouvrir l'adresse `https://….onrender.com` du service dans Safari ou Chrome → _Partager_ → « Sur l'écran d'accueil ».

Limites de l'offre gratuite : le service s'endort après ~15 min sans visite (≈ 1 min pour se réveiller), pas de notifications. Après une modification de l'application, régénérer la version Web avec `pnpm build:web-host` et pousser : Render redéploie seul.

## Avoir l'application sur mon téléphone (usage personnel, non publié)

Il faut un ordinateur (Windows ou Mac) et un téléphone sur le **même Wi-Fi**.

1. Installer **Node.js 22 ou plus** (version « LTS ») : https://nodejs.org
2. Installer **Expo Go** sur le téléphone : [iPhone](https://apps.apple.com/app/expo-go/id982107779) · [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)
3. (Pour les vraies données) Créer un compte gratuit API-Football et copier la clé : https://dashboard.api-football.com/register
4. Télécharger le code : https://github.com/chems595/hirola-site/archive/refs/heads/claude/football-app-project-j8qldk.zip puis le décompresser.
5. Ouvrir un terminal **dans le dossier décompressé** et taper, une seule fois : `npm install -g pnpm` puis `pnpm install`
6. Lancer : `pnpm app` — au premier lancement, coller la clé API-Football (ou Entrée pour la démo), puis scanner le QR code (iPhone : appareil photo ; Android : Expo Go → « Scan QR code »).

L'application trouve seule le serveur qui tourne sur l'ordinateur ; l'ordinateur doit rester allumé avec `pnpm app` lancé. Changer de clé : supprimer le fichier `.env` et relancer `pnpm app`.

## Structure

```
packages/domain   Modèle de données unifié + règles métier partagées (zéro dépendance)
apps/api          API REST + WebSocket, worker de synchronisation, notifications
apps/mobile       Application Expo (iOS / Android / Web)
e2e               Parcours de bout en bout Playwright
docs              Benchmark, fournisseurs, architecture, sécurité, conformité
```

## Prérequis

Node.js 22, pnpm 10 (`corepack enable`). Optionnel : Docker (PostgreSQL + Redis), Xcode / Android Studio ou l'app **Expo Go**/un _development build_ pour tester sur appareil.

## Démarrer en 2 minutes (mode démonstration, sans base de données)

```bash
pnpm install
pnpm dev:api                                   # API sur http://localhost:4000 (stockage mémoire, données fictives)
EXPO_PUBLIC_API_URL=http://localhost:4000 pnpm dev:mobile   # puis « w » (web), « i » (iOS), « a » (Android)
```

Sur un téléphone physique, remplacez `localhost` par l'IP locale de votre ordinateur.

Options de démonstration : `DEMO_TIME_SCALE=10` (matchs 10× plus rapides), `DEMO_STRESS_MATCHES=400` (journée surchargée).

## Environnement complet (PostgreSQL + Redis + worker séparé)

```bash
docker compose up --build        # postgres, redis, api (port 4000), worker
```

## Vérifications

```bash
pnpm typecheck                    # TypeScript strict, 3 paquets
pnpm lint                         # ESLint (règles strictes + React Compiler)
pnpm test                         # tests unitaires (domaine, API, mobile)
TEST_DATABASE_URL=postgres://… TEST_REDIS_URL=redis://… pnpm test:integration
pnpm --filter @pf/api build       # bundle de production de l'API
EXPO_PUBLIC_API_URL=http://localhost:4010 pnpm --filter @pf/mobile export:web && pnpm --filter @pf/e2e test
pnpm --filter @pf/api exec tsx scripts/bench.ts   # banc de charge (API démarrée)
```

## Utiliser l'application

| Où                                 | Comment                                                                                         | Ce qui fonctionne                                                                                                         |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Navigateur**                     | `pnpm dev:api` puis `EXPO_PUBLIC_API_URL=http://localhost:4000 pnpm dev:mobile` et touche « w » | Tout, sauf notifications natives, publicité et achats (absents du Web par conception)                                     |
| **Téléphone, Expo Go**             | Même commande, scanner le QR code (remplacer `localhost` par l'IP de l'ordinateur)              | Tout l'affichage, partage texte ; la publicité et les achats (modules natifs absents d’Expo Go) se désactivent proprement |
| **Téléphone, _development build_** | `eas build --profile development` (compte Expo requis)                                          | Tout, y compris AdMob (identifiants de test Google) et achats RevenueCat (bac à sable)                                    |

Premier lancement : un parcours d'accueil fait choisir compétitions puis équipes (« Passer » possible). Les onglets : **Matchs**, **Actus**, **Compétitions**, **Favoris** (dont **Mercato** de vos équipes), **Recherche** ; réglages et Premium via l'icône ⚙.

## Brancher les vraies données

L'adaptateur API-Football est prêt et testé ; seule la clé manque.

1. Créer un compte gratuit sur API-Football (API-SPORTS) et copier la clé du tableau de bord. **L'offre gratuite (100 requêtes/jour) peut limiter les saisons accessibles** : vérifier dès le premier lancement que la saison en cours répond ; sinon, une offre payante est nécessaire (décision humaine, aucune souscription n'est faite par le code).
2. Démarrer l'API **côté serveur uniquement** (la clé n'est jamais embarquée dans l'application) :

```bash
DATA_PROVIDER=api-football API_FOOTBALL_KEY=… SYNC_PROFILE=free \
API_FOOTBALL_LEAGUES=61,39,140,135,78,2 pnpm dev:api
```

- `SYNC_PROFILE=free` espace les synchronisations pour tenir dans 100 requêtes/jour et garde une réserve (`COLD_REQUEST_RESERVE`) pour les fiches ouvertes à la demande.
- Dans une session cloud Claude Code : ajouter la clé dans **Network secrets** de l'environnement (hôte `v3.football.api-sports.io`, en-tête `x-apisports-key`) ; le proxy l'injecte, aucune clé dans le dépôt.
- Derrière un proxy HTTP(S) : `NODE_USE_ENV_PROXY=1` pour que Node utilise `HTTPS_PROXY`.
- `SHOW_PROVIDER_IMAGES=true` affiche logos et photos du fournisseur **pour un usage privé** ; refusé en production sans `IMAGE_RIGHTS_CONFIRMED=true` (droits à obtenir). Sinon : écussons et figures de joueurs originaux.
- Actualités : `NEWS_FEEDS` (liste d'URL RSS séparées par des virgules, BBC Sport par défaut). Seuls titre, chapô et lien sont repris ; l'article reste chez l'éditeur.

Voir `docs/DATA_PROVIDER_COMPARISON.md` et `docs/TECHNICAL_ARCHITECTURE.md` §9.

## Publicité et Premium (désactivés par défaut)

| Variable                                                                  | Rôle                                                                                                                                           |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ADS_ENABLED`, `ADS_COMPLIANCE_CONFIRMED`                                 | Annonces non personnalisées ; en production, refusées sans confirmation de conformité (CMP, politique de confidentialité, déclarations stores) |
| `PREMIUM_ENABLED`, `PREMIUM_COMPLIANCE_CONFIRMED`                         | Abonnement 2,49 €/mois, 19,99 €/an, sans pub à vie 9,99 € (prix indicatifs ; le store affiche le prix définitif)                               |
| `ADMOB_IOS_APP_ID`, `ADMOB_ANDROID_APP_ID`, `EXPO_PUBLIC_ADMOB_BANNER_ID` | Identifiants AdMob (à défaut : identifiants **de test** Google)                                                                                |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`    | Clés **publiques** RevenueCat (entitlements `premium` et `no_ads`)                                                                             |

Stratégie, chiffres et garde-fous : `docs/MONETIZATION_STRATEGY.md`.

## Builds mobiles

Voir `FINAL_REPORT.md` §14–16 (EAS Build / EAS Submit, comptes Apple et Google requis).

## Documentation

| Document                                                               | Contenu                                                                                             |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [`FINAL_REPORT.md`](FINAL_REPORT.md)                                   | Bilan complet, résultats de tests, blocages, prochaines étapes                                      |
| [`docs/PRODUCT_REQUIREMENTS.md`](docs/PRODUCT_REQUIREMENTS.md)         | Exigences et statut de chaque fonctionnalité                                                        |
| [`docs/TECHNICAL_ARCHITECTURE.md`](docs/TECHNICAL_ARCHITECTURE.md)     | Architecture, choix techniques, temps réel, API                                                     |
| [`docs/FLASHScore_BENCHMARK.md`](docs/FLASHScore_BENCHMARK.md)         | Analyse concurrentielle et différenciation                                                          |
| [`docs/DATA_PROVIDER_COMPARISON.md`](docs/DATA_PROVIDER_COMPARISON.md) | Fournisseurs, couverture, coûts, questions contractuelles                                           |
| [`docs/ROADMAP.md`](docs/ROADMAP.md)                                   | Phases, priorités, monétisation                                                                     |
| [`docs/MONETIZATION_STRATEGY.md`](docs/MONETIZATION_STRATEGY.md)       | Monétisation et croissance : publicité, Premium, scénarios chiffrés, plan P1/P2/P3                  |
| [`docs/research/`](docs/research) · [`docs/finance/`](docs/finance)    | Études (concurrents, droit de la publicité et des paiements, partenariats) et simulation financière |
| [`docs/SECURITY_AND_PRIVACY.md`](docs/SECURITY_AND_PRIVACY.md)         | Sécurité et RGPD dès la conception                                                                  |
| [`docs/security/`](docs/security)                                      | Modèle de menaces, audit interne                                                                    |
| [`docs/legal/`](docs/legal)                                            | Registre de conformité et gates, registre RGPD, stores, licences, projets de politique et CGU       |
| [`docs/BRAND_NAMING.md`](docs/BRAND_NAMING.md)                         | Propositions de noms (non validées)                                                                 |
