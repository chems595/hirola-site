# PROJET FOOTBALL

Application de suivi du football en direct : **iOS, Android et Web** (Expo / React Native) et **backend temps réel** (Node.js / Fastify / PostgreSQL / Redis).

> ⚠️ **État : pré-production.** Le dépôt tourne de bout en bout sur des **données de démonstration fictives** (clubs, joueurs et compétitions inventés, signalés en permanence dans l'interface). Aucune donnée réelle ne peut être servie tant qu'un contrat fournisseur n'est pas signé. Voir [`FINAL_REPORT.md`](FINAL_REPORT.md).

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

## Brancher les vraies données (après signature du contrat)

```bash
DATA_PROVIDER=api-football API_FOOTBALL_KEY=… API_FOOTBALL_LEAGUES=61,39,140,135,78,2 pnpm dev:api
```

La clé reste **exclusivement côté serveur**. Voir `docs/DATA_PROVIDER_COMPARISON.md` et `docs/TECHNICAL_ARCHITECTURE.md` §9.

## Builds mobiles

Voir `FINAL_REPORT.md` §14–16 (EAS Build / EAS Submit, comptes Apple et Google requis).

## Documentation

| Document                                                               | Contenu                                                                                       |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`FINAL_REPORT.md`](FINAL_REPORT.md)                                   | Bilan complet, résultats de tests, blocages, prochaines étapes                                |
| [`docs/PRODUCT_REQUIREMENTS.md`](docs/PRODUCT_REQUIREMENTS.md)         | Exigences et statut de chaque fonctionnalité                                                  |
| [`docs/TECHNICAL_ARCHITECTURE.md`](docs/TECHNICAL_ARCHITECTURE.md)     | Architecture, choix techniques, temps réel, API                                               |
| [`docs/FLASHScore_BENCHMARK.md`](docs/FLASHScore_BENCHMARK.md)         | Analyse concurrentielle et différenciation                                                    |
| [`docs/DATA_PROVIDER_COMPARISON.md`](docs/DATA_PROVIDER_COMPARISON.md) | Fournisseurs, couverture, coûts, questions contractuelles                                     |
| [`docs/ROADMAP.md`](docs/ROADMAP.md)                                   | Phases, priorités, monétisation                                                               |
| [`docs/SECURITY_AND_PRIVACY.md`](docs/SECURITY_AND_PRIVACY.md)         | Sécurité et RGPD dès la conception                                                            |
| [`docs/security/`](docs/security)                                      | Modèle de menaces, audit interne                                                              |
| [`docs/legal/`](docs/legal)                                            | Registre de conformité et gates, registre RGPD, stores, licences, projets de politique et CGU |
| [`docs/BRAND_NAMING.md`](docs/BRAND_NAMING.md)                         | Propositions de noms (non validées)                                                           |
