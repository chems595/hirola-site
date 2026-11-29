# Architecture technique — PROJET FOOTBALL

> Statut : implémentée et testée dans ce dépôt (sauf mention « prévu »). Date : 29/11/2026.

## 1. Vue d'ensemble

```
                    ┌──────────────────────── Fournisseurs sous licence ────────────────────────┐
                    │  API-Football (adaptateur prêt)   Sportmonks (prévu)   Sportradar (prévu) │
                    └───────────────▲───────────────────────────────────────────────────────────┘
                                    │ HTTPS + clé secrète (backend uniquement)
┌───────────────────────────────────┴───────────────────────────────────────────┐
│ WORKER (1 leader via verrou Redis)                                            │
│  Planificateur adaptatif → Adaptateur → Normalisation (modèle unifié)         │
│  → Moteur de diff → PostgreSQL (état + outbox, transaction unique)            │
│  → Bus Redis Pub/Sub (temps réel)    → Dispatcher notifications (Expo Push)   │
└───────────────┬───────────────────────────────────────┬───────────────────────┘
                │ PostgreSQL / Redis                    │ Pub/Sub
┌───────────────┴───────────────────────────────────────┴───────────────────────┐
│ API (N instances sans état derrière un load balancer)                         │
│  Fastify : REST /v1 (cache HTTP) + WebSocket /v1/live (abonnements par sujet) │
│  Lecture : données chaudes depuis PostgreSQL ; données froides en            │
│  read-through (cache TTL + single-flight) pour ne jamais exposer le          │
│  fournisseur à la charge des utilisateurs                                    │
└───────────────▲───────────────────────────────────────────────────────────────┘
                │ HTTPS / WSS (aucun secret côté client)
┌───────────────┴──────────────────────┐
│ Application Expo (iOS, Android, Web) │
└──────────────────────────────────────┘
```

Monorepo pnpm :

| Dossier | Rôle |
|---|---|
| `packages/domain` | Modèle de données unifié, provenance, statuts, moteur de diff, fuseaux, regroupement, fraîcheur, résolution de conflits, contrat API. **Zéro dépendance**, partagé backend + mobile. |
| `apps/api` | Backend Node 22 / TypeScript : API, worker, adaptateurs, stockage, temps réel, notifications. |
| `apps/mobile` | Application Expo SDK 58 (React Native 0.88, React 19.3) : iOS, Android, Web. |
| `e2e` | Parcours de bout en bout Playwright sur la version Web contre l'API réelle. |
| `docs` | Benchmark, fournisseurs, conformité, sécurité, rapport final. |

## 2. Choix technologiques et justification

| Besoin | Choix | Pourquoi (et alternatives écartées) |
|---|---|---|
| Mobile iOS + Android + Web | **Expo SDK 58 + React Native + TypeScript**, Expo Router | Un seul code pour 3 plateformes, nouvelle architecture RN, mises à jour OTA (EAS Update), builds cloud (EAS Build) et soumission (EAS Submit). Flutter écarté : pas de Web aussi mature pour un site indexable et équipe TS unique backend/mobile. Natif pur écarté : coût ×2 pour une app dont l'UI est majoritairement des listes et des fiches. |
| Animations 60 FPS | **Reanimated 4** (worklets sur le thread UI) | Animations hors thread JS ; respect natif de « réduire les animations » (`useReducedMotion`). |
| Listes de centaines de matchs | **FlashList v2** | Recyclage des cellules ; mesuré : regroupement de 1 000 matchs < 50 ms (test). |
| Cache client / hors-ligne | **TanStack Query** + persistance AsyncStorage (24 h) | Cache, revalidation, mode hors-ligne, mises à jour ciblées par le WebSocket. |
| État local | **Zustand** (persisté) | Minimaliste, sélecteurs performants. |
| i18n | **i18next** + fichiers TypeScript typés | Le compilateur refuse une clé manquante ; test de parité des 7 langues ; RTL arabe. |
| Backend HTTP/WS | **Fastify 5** + `@fastify/websocket` | Le framework HTTP Node le plus performant et le plus sobre ; plugins officiels (helmet, rate-limit, cors). **NestJS écarté** : couche d'injection/décorateurs non nécessaire ici ; l'architecture modulaire est obtenue par des ports/adaptateurs explicites (`providers/types.ts`, `store/types.ts`). |
| Validation | **Zod 4** | Validation de toutes les entrées (query, params, body, messages WS, configuration). |
| Base de données | **PostgreSQL 16** | Transactions (outbox), contraintes d'unicité (déduplication), JSONB pour les documents du domaine + colonnes indexées pour les requêtes. |
| Temps réel inter-instances, verrous, quotas | **Redis 7** | Pub/Sub, verrou de leader, état de synchro partagé, rate-limit distribué. |
| File de travail | **Outbox transactionnelle PostgreSQL** (`match_changes`, `FOR UPDATE SKIP LOCKED`) | Aucun changement perdu entre la base et la diffusion ; pas de second système à opérer. BullMQ reste une option si le volume de jobs l'exige (prévu). |
| Push | **Expo Push Service** (relais APNs/FCM) | Aucune clé APNs/FCM sur nos serveurs ; tickets et reçus pour le suivi de livraison. |

## 3. Modèle de données unifié et traçabilité

* Chaque entité porte `externalIds` (par fournisseur) et une **`Provenance`** : source, identifiant externe, `fetchedAt`, `sourceUpdatedAt`, fiabilité (`official | provider | derived | estimate | unverified`), statut de vérification (`single-source | corroborated | conflict | manual-override`).
* `null` signifie « non fourni » et s'affiche « Non renseigné » : **jamais de 0 ou de valeur par défaut inventée** (score d'un match non commencé, statistiques absentes, grille de composition absente → terrain non dessiné).
* `MonetaryAmount.kind` distingue strictement `market_value_estimate`, `transfer_fee` et `salary`. Valeur marchande = `null` tant qu'aucune source licenciée n'est intégrée.
* `Transfer.status` n'admet que `confirmed` : les rumeurs nécessiteront un type distinct, affiché séparément.
* `CoverageFlags` par compétition **et** saison : l'UI masque les onglets non couverts.
* Statuts normalisés (20) couvrant prolongations, tirs au but, suspension, interruption, report, annulation, abandon, tapis vert, forfait, « en cours sans période ».
* Résolution multi-fournisseurs : `resolveField()` (saisie manuelle > priorité par champ > plus récent ; `conflict` tracé) + table `data_conflicts`.

## 4. Synchronisation et temps réel

**Planificateur adaptatif** (`sync/planner.ts`, fonction pure testée) :

| Donnée | Fréquence nominale |
|---|---|
| Liste des matchs en direct (1 appel pour tous) | 15 s, seulement s'il y a du direct ou un coup d'envoi imminent/dépassé |
| Détails d'un match en direct (lots de 20 par appel) | 30 s, + immédiatement si score/statut/cartons/compos changent |
| Compositions avant match | toutes les 5 min dans l'heure précédant le coup d'envoi |
| Journée en cours / J±1 / J+2..J+6 | 10 min / 30 min / 6 h |
| Après la fin | réconciliation 90 min (toutes les 15 min) puis **arrêt définitif** (finalisation) |

* **Économie de quota** : seau à jetons par minute + budget journalier recalé sur les en-têtes du fournisseur ; si le budget restant est inférieur au prorata de la journée, les intervalles sont multipliés par 2, 4 ou 8.
* **Résilience** : retry avec backoff exponentiel + jitter (erreurs transitoires uniquement), disjoncteur (5 échecs → pause 30 s), erreurs typées (`network | timeout | http | quota | auth | invalid_payload`).
* **Moteur de diff** (`domain/diff.ts`) : changements déterministes avec **clé de déduplication** ; idempotent ; aucun buteur inventé (but sans événement ⇒ notification sans nom) ; buts annulés (VAR ou baisse de score) sans double notification ; régression de statut ignorée.
* **Persistance atomique** : état des matchs + changements dans la même transaction ; l'unicité de `dedupe_key` garantit qu'un changement n'existe qu'une fois.
* **Diffusion** : message `match` (état complet du match) et `change` sur les sujets `match:<id>` et `live`, via Redis Pub/Sub vers toutes les instances API, puis WebSocket. Battement de cœur 25 s, coupure des clients lents (backpressure > 1 Mo), 400 sujets max par connexion.
* **Fraîcheur** : `meta.freshness` (`fresh | delayed | stale`) et `providerHealthy` dans chaque réponse ; l'app affiche un bandeau explicite.
* **Fuseaux** : tout est stocké en UTC ; une « journée » est calculée dans le fuseau de l'utilisateur (`dayRangeUtc`, testé sur changements d'heure, UTC+14, demi-heures).

## 5. Notifications

1. Le worker réserve les changements de l'outbox (`claimPendingChanges`, `SKIP LOCKED`).
2. Destinataires = installations qui suivent le match, l'une des équipes, la compétition ou le joueur, avec la catégorie activée.
3. **Déduplication** : réservation unique `(installation, dedupe_key)` en base — une notification ne peut pas partir deux fois, même avec plusieurs dispatchers.
4. Heures calmes évaluées dans le fuseau de l'utilisateur ; statut `skipped_quiet_hours` tracé.
5. Envoi par lots de 100 via Expo ; tickets enregistrés ; jeton invalide (`DeviceNotRegistered`) ⇒ jeton supprimé.
6. Textes localisés (7 langues) ; notifications de démonstration préfixées `[DEMO]`.

Limite connue : la réservation d'un changement est « au plus une fois » ; un crash entre réservation et envoi perd l'envoi de ce changement (la réservation par destinataire empêche les doublons). Évolution prévue : reprise des réservations non terminées après 5 min.

## 6. API (v1)

| Route | Description | Cache HTTP |
|---|---|---|
| `GET /v1/matches?date=AAAA-MM-JJ&tz=Zone/IANA` | Matchs de la journée locale | 5 s (passé : 60 s) |
| `GET /v1/matches/live` | Matchs en cours | 3 s |
| `GET /v1/matches/:id` | Centre de match (événements, stats, compositions, couverture) | 3 s |
| `GET /v1/matches/:id/h2h` | Confrontations précédentes | 10 min |
| `GET /v1/competitions`, `/v1/competitions/:id` | Référentiel, classement, matchs, buteurs | 5 min / 1 min |
| `GET /v1/teams/:id`, `/v1/players/:id`, `/v1/search?q=` | Fiches et recherche | 2–5 min |
| `POST /v1/installations` | Enregistrement push (renvoie un secret à usage unique) | — |
| `PUT /v1/installations/:id`, `PUT|GET …/preferences`, `DELETE …` | Authentifiées par `Bearer <secret>` (haché SHA-256 en base, comparaison à temps constant) | — |
| `WS /v1/live` | `subscribe` / `unsubscribe` / `ping` | — |
| `GET /health/live`, `/health/ready`, `/v1/status` | Sondes et état de synchro (quota, santé fournisseur, connexions) | — |

Chaque réponse : `{ data, meta: { environment, generatedAt, sources, lastSyncedAt, freshness, providerHealthy } }`. Erreurs : `{ error: { code, message, requestId } }` avec codes distincts (`provider_unavailable` ≠ `internal`).

## 7. Environnements et garde-fous

| | local | staging | production |
|---|---|---|---|
| Données | démo (fictives) ou clé de test | fournisseur réel (clé de test) | fournisseur réel |
| Stockage | mémoire ou Postgres local | Postgres + Redis managés | Postgres HA + Redis managés |
| Push | journal | Expo (projet staging) | Expo (projet prod) |

La configuration (`config/env.ts`) **refuse de démarrer** en production si : fournisseur `demo`, base ou Redis absents, push non réel, CORS contenant `localhost` ou `*`.

## 8. Déploiement cible (prévu, non provisionné)

* Conteneur unique (`apps/api/Dockerfile`, utilisateur non-root) exécuté en deux rôles : `api` (N répliques, autoscaling sur CPU/connexions WS) et `worker` (2 répliques, un seul leader actif).
* Hébergement UE (ex. Scaleway, OVHcloud, AWS eu-west-3, GCP europe-west9) — **choix à valider** (voir `legal/DATA_PROTECTION_REGISTER.md`).
* PostgreSQL managé avec sauvegardes PITR (rétention 14 j) + export logique quotidien chiffré ; test de restauration mensuel.
* CDN devant l'API pour les routes cacheables ; WebSocket en connexion directe (sticky non requis : l'état des abonnements est par connexion).
* Observabilité : logs JSON (pino, secrets masqués), métriques (`/v1/status` → Prometheus, prévu), traces OpenTelemetry (prévu), Sentry (désactivé tant que la base légale n'est pas validée — gate G9).

## 9. Ajouter un fournisseur

1. Créer `apps/api/src/providers/<fournisseur>/` implémentant `FootballDataProvider`.
2. Mapper vers le modèle unifié (fonctions pures + tests sur charges synthétiques documentées).
3. Enregistrer les correspondances d'identifiants (`external_ids`) ; configurer la priorité par champ pour `resolveField`.
4. Ajouter le cas dans `createProvider()` et la configuration. Aucune modification de l'app mobile n'est nécessaire.
