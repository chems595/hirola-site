# FINAL REPORT — PROJET FOOTBALL

> Session du 29/11/2026 · branche `claude/football-app-project-j8qldk` · dépôt parti de zéro (aucun fichier existant).
> Ce rapport distingue strictement ce qui **fonctionne et a été vérifié**, ce qui est **implémenté mais non validé en conditions réelles**, et ce qui est **bloqué** (licences, comptes, décisions humaines).

---

## 1. Présentation de l'application réalisée

Une application de suivi du football **iOS / Android / Web** (une seule base de code Expo) et son **backend temps réel**, fonctionnant de bout en bout :

- **Accueil** : matchs du jour groupés par compétition (favoris d'abord, puis direct, puis rang éditorial), navigation par date (±21 jours + calendrier), filtres Direct / À venir / Terminés / Favoris avec compteurs, recherche texte, repli des compétitions, mode compact, minute de jeu extrapolée (jamais au-delà de la fin de période), scores animés, flash discret sur un but reçu en temps réel.
- **Centre de match** : en-tête de score, chronologie en miroir (buts, passeurs, c.s.c., penaltys, penaltys manqués, cartons, 2e jaune, remplacements, VAR, buts annulés barrés, tirs au but), statistiques comparées (uniquement celles fournies), compositions sur **terrain SVG** (dessiné seulement si la grille est fournie), classement avec les deux équipes mises en évidence, face-à-face.
- **Fiches** compétition (classement avec zones, matchs, buteurs), équipe (matchs, effectif par poste, transferts confirmés, infos), joueur (identité, âge calculé, stats saison, carrière, **valeur marchande affichée « non disponible »** faute de source licenciée).
- **Favoris** (équipes, compétitions, matchs, joueurs) et tableau de bord « Aujourd'hui pour vous », **recherche universelle**, **réglages** (thème système/sombre/clair, 7 langues dont l'arabe en RTL, fuseau horaire, compact, économie de données, notifications opt-in par catégorie + heures calmes, suppression des données serveur).
- **Fiabilité visible** : bandeaux explicites « Données de démonstration », « Hors connexion », « Source de données indisponible », « Mises à jour en retard », « Reconnexion au direct » ; mention de la source et de l'heure de mise à jour.
- **Identité visuelle originale** (« nuit de stade », accent Volt), thèmes sombre et clair conçus séparément, écussons **générés** (aucun logo tiers), pictogrammes sportifs dessinés pour le projet, icône et splash originaux.

Captures (Web, iPhone 15 Pro émulé) vérifiées pendant la session : accueil sombre/clair, centre de match (résumé, stats, compositions), compétition, joueur, réglages, recherche.

## 2. Architecture technique retenue

Monorepo pnpm : `packages/domain` (modèle unifié + règles métier, zéro dépendance) · `apps/api` (API Fastify REST + WebSocket, worker de synchronisation, notifications) · `apps/mobile` (Expo) · `e2e` (Playwright). Détails : `docs/TECHNICAL_ARCHITECTURE.md`.

Flux : **fournisseur → adaptateur → modèle unifié (avec provenance) → moteur de diff déterministe → PostgreSQL (état + outbox dans une même transaction) → Redis Pub/Sub → WebSocket / notifications Expo**. Le téléphone n'appelle jamais un fournisseur ; aucune clé dans l'app. Un seul worker « leader » (verrou Redis) interroge le fournisseur ; les API sont sans état et scalables horizontalement.

## 3. Technologies et justification

| Couche              | Choix                                                                         | Justification courte                                                                      |
| ------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Mobile + Web        | Expo SDK 58, React Native 0.88, React 19.3, Expo Router, TypeScript strict    | 3 plateformes, un code, builds/soumission cloud (EAS), OTA                                |
| Animations / listes | Reanimated 4, FlashList 2                                                     | Thread UI (60 FPS visés), recyclage de cellules                                           |
| Données client      | TanStack Query (cache persisté 24 h), Zustand                                 | Hors-ligne, patchs temps réel ciblés                                                      |
| i18n                | i18next + fichiers TypeScript typés                                           | Clés manquantes refusées à la compilation                                                 |
| Backend             | Node 22, Fastify 5, Zod 4                                                     | Performance, sobriété, validation systématique (NestJS écarté : surcouche non nécessaire) |
| Données             | PostgreSQL 16 (JSONB + colonnes indexées), Redis 7                            | Transactions/outbox/unicité ; Pub/Sub, verrous, quotas                                    |
| Push                | Expo Push (APNs/FCM)                                                          | Pas de clés APNs/FCM sur nos serveurs, tickets de livraison                               |
| Qualité             | Vitest, Jest (jest-expo), Playwright, ESLint strict, Prettier, GitHub Actions | Tests à tous les niveaux, CI reproductible                                                |

## 4. Benchmark Flashscore

`docs/FLASHScore_BENCHMARK.md` (410 lignes, 18 fonctionnalités analysées, avis utilisateurs, concurrents, 25+ idées de différenciation notées). Points clés : force = vitesse, densité, couverture, notifications ; faiblesses = publicité et paris omniprésents (cotes non masquables selon la FAQ), notifications en avance/en retard, traqueurs. Différenciation retenue : fiabilité visible, sans paris ni traqueurs, notifications sans doublon, Live Activities/widgets, design premium.
**Limite** : l'environnement bloquait l'accès direct à flashscore.com et aux pages des stores ; l'analyse repose sur les résultats de recherche (signalé dans le document).

## 5. Comparaison des fournisseurs de données

`docs/DATA_PROVIDER_COMPARISON.md` (668 lignes : matrices fournisseurs et couverture par compétition, mapping technique, résolution de conflits, coûts, questions contractuelles, sources).
**Recommandation** : MVP sur **API-Football v3** (offre adaptée au volume, ≈ 10–11 k requêtes/jour en pic ⇒ « Ultra ») **sous réserve d'un accord écrit de redistribution** (les CGU indiquent ne fournir aucune licence de publication) ; **Sportmonks** en secours/croisement (contradiction FAQ/CGU sur l'usage commercial à lever par écrit) ; football-data.org gratuit en contrôle interne seulement ; montée en gamme par appel d'offres **Sportradar / Stats Perform (Opta)**. **Transfermarkt exclu** (pas d'API officielle, extraction interdite).
**Limite** : sites des fournisseurs bloqués par le réseau de la session ; prix contradictoires relevés (API-Football 16/26/36 vs 19/29/39 USD) — **à revérifier avant décision**.

## 6. Licences restant à obtenir (bloquants de mise en production)

Registre complet et « gates » : `docs/legal/LEGAL_COMPLIANCE_REGISTER.md` (32 risques, 14 gates, **tous ouverts** faute de preuve).

| Gate  | Objet                                                                                                  | Qui                          |
| ----- | ------------------------------------------------------------------------------------------------------ | ---------------------------- |
| G1    | Contrat de données sportives (redistribution B2C mobile + web, territoires, push, cache, conservation) | Juriste + représentant légal |
| G2    | Logos clubs/compétitions (marques) — l'app n'en affiche aucun à ce jour                                | Juriste + PO                 |
| G3    | Photos de joueurs + droit à l'image — aucune affichée                                                  | Juriste + PO                 |
| G4    | Valeurs marchandes / montants de transferts / rumeurs — non affichés                                   | Juriste + PO                 |
| G5    | Données personnelles des joueurs (intérêt légitime, art. 14) ; blessures (donnée de santé)             | DPO                          |
| G6–G7 | Politique de confidentialité, CGU, mentions légales, registre, DPA, hébergeur UE                       | Juriste + DPO                |
| G10   | Recherche d'antériorité du nom de marque                                                               | Juriste                      |
| G13   | Validation des licences logicielles (inventaire fourni)                                                | CTO / juriste                |

Point à vérifier par un juriste : l'agent de conformité mentionne une loi française du 3 août 2026 sur la collecte licite des données de match, consultée uniquement par extraits de recherche.

## 7. Fonctionnalités réellement opérationnelles (vérifiées)

Vérifiées par exécution (tests automatisés et/ou utilisation réelle dans un navigateur) **sur données de démonstration** :

- Accueil complet, navigation par date, filtres, recherche texte, favoris persistés, mode compact, thèmes, 7 langues + RTL, fuseaux horaires.
- Centre de match complet (5 onglets), fiches compétition / équipe / joueur, recherche universelle, face-à-face.
- Temps réel : synchronisation adaptative, diff, outbox, diffusion WebSocket inter-processus (Redis), patch du cache client, reconnexion avec backoff.
- Notifications côté serveur : sélection des destinataires, déduplication garantie, heures calmes, textes en 7 langues, suivi de livraison, purge des jetons invalides (vérifié avec un transport de test ; **envoi réel APNs/FCM non testé**, voir §8).
- Enregistrement d'installation, préférences authentifiées, **suppression complète des données serveur** (vérifiée sur PostgreSQL réel).
- États d'erreur explicites (serveur injoignable, fournisseur en panne, introuvable, hors-ligne).
- Mode quasi-production vérifié : bundle de production + PostgreSQL + Redis + worker séparé + migrations.
- Garde-fous : refus de démarrer en production avec des données de démonstration, sans base/Redis, avec un CORS permissif.

## 8. Fonctionnalités incomplètes ou non validées

| Élément                                                                                                             | État                                                                                    | Raison                                                                                       |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **Données réelles**                                                                                                 | Adaptateur API-Football implémenté et testé sur charges synthétiques conformes à la doc | Aucune clé ni contrat ; points à confirmer en réel listés (`DATA_PROVIDER_COMPARISON.md` §4) |
| Second fournisseur, résolution de conflits branchée                                                                 | Fonction `resolveField` + table prêtes                                                  | Pas de second fournisseur sous contrat                                                       |
| Notifications push sur appareil                                                                                     | Code client (permission opt-in, jeton, liens profonds) + serveur prêts                  | Nécessite un build EAS, un projet Expo et des appareils réels                                |
| Builds iOS / Android                                                                                                | Configuration prête (`app.config.ts`, `eas.json`, icônes, splash, Privacy Manifest)     | Comptes Apple/Google/Expo requis — **aucune publication effectuée**                          |
| Mesures sur appareil (démarrage, FPS, batterie)                                                                     | Non mesurées                                                                            | Pas d'appareil ni de simulateur dans cet environnement                                       |
| Image Docker                                                                                                        | Dockerfile écrit ; étapes équivalentes vérifiées hors Docker                            | Pas de démon Docker dans l'environnement                                                     |
| Espace mercato global, rumeurs, Live Activities, widgets, cartes partageables en image, comptes, Premium, publicité | Planifiés (`ROADMAP.md`)                                                                | Hors MVP / gates juridiques                                                                  |
| Écran « Licences » dans l'app, pages légales accessibles in-app                                                     | À faire                                                                                 | Textes à valider par un juriste                                                              |

## 9. Résultats des tests exécutés (29/11/2026, tous réellement exécutés)

| Suite                                                                                                                                                                | Commande                                           | Résultat    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------- |
| Domaine (diff, fuseaux, regroupement, fraîcheur, conflits)                                                                                                           | `pnpm test`                                        | **42 / 42** |
| API unitaires (mapping fournisseur, transport, planificateur, résilience, pipeline, HTTP, WebSocket, config, démo)                                                   | `pnpm test`                                        | **62 / 62** |
| Mobile (parité i18n ×7, client WebSocket, règles d'affichage, cache temps réel)                                                                                      | `pnpm test`                                        | **21 / 21** |
| Intégration **PostgreSQL 16 + Redis réels** (migrations, transactions, rollback, outbox concurrente, cascade RGPD, rétention, bus inter-processus, verrou de leader) | `pnpm test:integration`                            | **7 / 7**   |
| E2E Playwright (10 parcours × mobile sombre + bureau clair, dont pannes serveur/fournisseur)                                                                         | `pnpm --filter @pf/e2e test`                       | **20 / 20** |
| Typecheck strict (3 paquets), ESLint (3 paquets), Prettier                                                                                                           | `pnpm typecheck && pnpm lint && pnpm format:check` | **OK**      |
| Build API, export Web                                                                                                                                                | `pnpm --filter @pf/api build`, `export:web`        | **OK**      |

**Total : 152 tests automatisés verts.**

Performances mesurées (machine de développement, **API + synchronisation dans le même processus sur un cœur**, journée « stress » de 480 matchs, `apps/api/scripts/bench.ts`) :

| Mesure                                                         | Résultat                                                                                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/matches` (journée 480 matchs, compression à la volée) | 181 req/s, p50 281 ms, p95 369 ms, 0 erreur — 580 Ko → **26 Ko** compressé ; 7 ms CPU par requête à vide (contre 130 ms avant optimisation) |
| `GET /v1/matches/live`                                         | 687 req/s, p95 109 ms                                                                                                                       |
| `GET /v1/competitions`                                         | 1 963 req/s, p95 42 ms                                                                                                                      |
| Diffusion WebSocket                                            | **1 000 clients** connectés reçoivent la même mise à jour en 25 ms d'écart                                                                  |
| Regroupement de 1 000 matchs (domaine)                         | < 50 ms (test)                                                                                                                              |

En production, le CDN (cache 5 s) et la séparation API/worker absorbent l'essentiel de la charge ; à confirmer par un test de charge sur l'infrastructure cible.

## 10. Bugs connus

Bugs **trouvés et corrigés** pendant la session (preuve par test) : notifications d'événements historiques au premier chargement des détails et risque d'attribution d'un but au mauvais buteur (**critique pour la fiabilité**) ; migrations introuvables dans le bundle de production ; collision d'identifiants de dégradé SVG (mauvaise couleur d'écusson sur le Web) ; bouton favori imbriqué dans la ligne (accessibilité/clic) ; amplification CPU de la liste du jour ; absence de limite de messages WebSocket.

Connus et **ouverts** :

1. Outbox « au plus une fois » : un crash entre réservation et envoi perd un lot de notifications (jamais de doublon). Reprise prévue.
2. Sur Android/iOS, le passage à l'arabe (RTL) nécessite un redémarrage de l'app (contrainte React Native) ; immédiat sur le Web.
3. Les codes d'équipe API-Football (`code`) ne sont pas mappés dans les listes (monogramme dérivé du nom) — à affiner avec des réponses réelles.
4. Le mode démo génère des noms de joueurs aléatoires pouvant se répéter dans une équipe (sans impact hors démo).
5. 4 vulnérabilités **modérées** dans l'outillage de build/test mobile (`glob`, `minimatch`, via Expo/Jest) — non embarquées ; suivre les mises à jour Expo.

## 11. Failles et risques identifiés

- **Juridiques (majeurs)** : redistribution des données sportives non contractualisée ; marques (logos), droit à l'image (photos) ; valeurs marchandes ; nom de marque non vérifié — tous **bloquants** (gates).
- **Sécurité** : modèle de menaces STRIDE (`docs/security/THREAT_MODEL.md`) et audit interne (`docs/security/SECURITY_AUDIT.md`) ; ouverts : limite de connexions WS par IP (au load balancer), `TRUST_PROXY` à activer derrière le LB, CSP de l'hébergement Web, test d'intrusion externe, coffre de secrets, MFA production.
- **Produit** : dépendance à un fournisseur unique tant que le second n'est pas contractualisé ; qualité réelle des données non mesurée.

## 12. Coûts estimatifs (ordres de grandeur à valider par devis — **non contractuels**)

| Niveau                             | Infrastructure (hébergement UE, indicatif)                                                                                      | Données (relevé public, à revérifier)                                                      | Autres                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| **MVP / bêta ≤ 10 k utilisateurs** | ≈ 100–250 €/mois : 2 petites instances API, 1 worker, Postgres managé modeste, Redis managé, CDN                                | ≈ 26–29 USD (API-Football) + 99 €/mois (Sportmonks Growth)                                 | Apple Developer 99 USD/an, Google Play 25 USD (une fois), EAS (gratuit à ~19–99 USD/mois selon volume de builds), juriste (forfait) |
| **Croissance ≈ 500 k MAU**         | ≈ 1 500–4 000 €/mois : 6–10 instances API (pics WS les jours de match), Postgres HA, Redis HA, CDN (~10–20 To/mois), monitoring | ≈ 36–39 USD + 249 €/mois **si** les CGU self-service l'autorisent ; sinon offre entreprise | Support, astreinte, test d'intrusion annuel                                                                                         |
| **Échelle (millions)**             | ≈ 10 000–40 000 €/mois et plus : multi-zones, autoscaling, CDN mondial, observabilité                                           | **Sur devis** (Sportradar/Opta : pas de prix public)                                       | Équipe SRE/sécurité, conformité multi-pays                                                                                          |

Le coût des données dépend surtout du **nombre de compétitions suivies**, pas du nombre d'utilisateurs (backend centralisé), sauf clauses de licence par audience.

## 13. Lancer le projet

```bash
corepack enable && pnpm install
pnpm dev:api                                               # API démo : http://localhost:4000
EXPO_PUBLIC_API_URL=http://localhost:4000 pnpm dev:mobile  # « w » Web, « i » iOS, « a » Android
# Stack complète : docker compose up --build
# Vérifications : pnpm format:check && pnpm typecheck && pnpm lint && pnpm test
```

## 14. Générer une version iOS

1. Compte **Apple Developer** (99 USD/an) et compte **Expo** ; `npm i -g eas-cli && eas login`.
2. `cd apps/mobile && eas init` (renseigne `EAS_PROJECT_ID`), vérifier `bundleIdentifier` dans `app.config.ts` (nom définitif après G10).
3. Renseigner l'URL d'API de l'environnement dans `eas.json` (profils `preview` / `production`).
4. `eas build --platform ios --profile preview` (installation interne via TestFlight/ad hoc) puis `--profile production`.
5. EAS gère certificats et profils de provisionnement (ou importer les vôtres). Les notifications nécessitent la clé APNs, configurée dans Expo (`eas credentials`), jamais dans le dépôt.

## 15. Générer une version Android

1. Compte **Google Play Console** (25 USD) et compte Expo.
2. Vérifier `android.package` dans `app.config.ts`.
3. `eas build --platform android --profile preview` (APK/AAB interne) puis `--profile production` (AAB).
4. Notifications : fichier FCM (`google-services.json`) et clé de compte de service FCM v1 importés via `eas credentials` — **jamais commités** (`.gitignore`).

## 16. Étapes encore nécessaires pour publier sur les magasins

1. Lever les gates G1–G14 (`docs/legal/LEGAL_COMPLIANCE_REGISTER.md`) — en particulier contrat de données, textes légaux publiés, nom définitif.
2. Brancher les données réelles (Phase 1 de `ROADMAP.md`) et **retirer toute donnée de démonstration** (la config de production le refuse déjà).
3. Héberger l'API (UE), domaine, TLS, URL de politique de confidentialité et de support.
4. Compléter `docs/legal/APP_STORE_COMPLIANCE.md` : App Privacy (Apple) et Data safety (Google) **conformes au fonctionnement réel** (jeton push + préférences uniquement, pas de suivi), classification d'âge, captures d'écran (iPhone 6,9″/6,5″, iPad, téléphones Android), description multilingue, coordonnées.
5. Ajouter l'écran « Licences » et l'accès in-app aux mentions légales ; vérifier la suppression des données (exigence stores) — déjà implémentée côté app.
6. Tests sur appareils réels (démarrage, FPS, batterie, réseau lent, notifications), bêta TestFlight + piste interne Play.
7. `eas submit` vers App Store Connect et Google Play (piste interne puis production), revue des stores. **Aucune soumission n'a été faite.**

## 17. Prochaines améliorations prioritaires

1. **Décision humaine sur le fournisseur + accord de redistribution écrit** (bloquant n°1).
2. Validation de l'adaptateur API-Football sur données réelles ; enregistrement de réponses réelles comme fixtures de test ; second fournisseur pour la détection de conflits.
3. Provisionnement de l'infrastructure UE (IaC), observabilité et alertes (fraîcheur par compétition, quota, conflits), sauvegardes testées.
4. Builds EAS et mesures sur appareils réels (démarrage < 2 s, 60 FPS, batterie).
5. Live Activities iOS / notification persistante Android et widgets (différenciation n°1 du benchmark).
6. Reprise des lots de notifications non terminés (outbox « au moins une fois » + déduplication existante).
7. Pages Web statiques indexables (SEO) pour compétitions et équipes.

---

### Éléments nécessitant votre intervention

- Choisir et contractualiser le(s) fournisseur(s) de données (aucun engagement pris).
- Faire valider par un juriste/DPO : registres, textes légaux, gates, nom de marque (propositions : `docs/BRAND_NAMING.md` — non vérifiées juridiquement).
- Créer les comptes Apple Developer, Google Play Console, Expo ; choisir l'hébergeur UE.
- Décider de la stratégie de crash reporting (gate G9) et de monétisation (après AIPD).
