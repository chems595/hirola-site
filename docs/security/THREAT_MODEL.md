# MODÈLE DE MENACES — PROJET FOOTBALL (STRIDE)

> Périmètre : application Expo (iOS/Android/Web), API Fastify, worker, PostgreSQL, Redis, fournisseurs de données, Expo Push. Version 0.1 — 29/11/2026. À réviser à chaque nouvelle fonctionnalité (comptes, paiements, publicité).

## 1. Actifs

| Actif | Sensibilité | Remarque |
|---|---|---|
| Clés API fournisseurs, jeton Expo | **Critique** | Perte = facturation abusive, coupure de service, rupture de contrat |
| Intégrité des scores / événements | **Critique** (produit) | Une fausse notification de but détruit la confiance |
| Jetons push + abonnements | Élevée (donnée personnelle) | Permettent d'envoyer des notifications à un appareil |
| Secrets d'installation | Élevée | Permettent de modifier/supprimer les abonnements d'un appareil |
| Disponibilité temps réel | Élevée | Jours de match = pics |
| Base de données (sauvegardes) | Élevée | Contient les données ci-dessus |

## 2. Frontières de confiance

1. Internet ↔ load balancer/API (clients non authentifiés).
2. API/worker ↔ fournisseurs (données externes **non fiables** : validation de schéma, typage défensif).
3. API/worker ↔ PostgreSQL/Redis (réseau privé).
4. Worker ↔ Expo Push (sortant authentifié).
5. Appareil ↔ stockage local (favoris non sensibles ; secret d'installation en Keychain/Keystore).

## 3. Menaces (STRIDE) et mesures

| # | Menace | Catégorie | Mesures en place | Résiduel / à faire |
|---|---|---|---|---|
| T1 | Vol de la clé fournisseur depuis l'app | Information disclosure | Clé **jamais** dans l'app ; appels centralisés backend | Rotation via coffre (G12) |
| T2 | Fuite de secrets via le dépôt ou les logs | ID | `.gitignore` (env, clés), scan dans le rapport d'audit, redaction des logs | Secret scanning GitHub + pre-commit (à activer) |
| T3 | Injection SQL / NoSQL | Tampering | Requêtes paramétrées, validation Zod, IDs regex | — |
| T4 | Usurpation d'une installation (modifier/supprimer ses abonnements) | Spoofing | Secret 256 bits, haché, comparaison constante, UUID non devinable | Rotation du secret à la réinstallation (fait : nouvelle installation) |
| T5 | Inondation d'enregistrements (création massive d'installations, spam de jetons) | DoS | 10/min/IP, validation format jeton Expo | WAF, captcha invisible si abus constaté |
| T6 | DoS HTTP / WebSocket | DoS | Rate-limit global, micro-cache, compression, limites de taille, 60 msg/10 s, 400 sujets, backpressure, heartbeat | Limite de connexions WS par IP au LB, autoscaling, protection DDoS cloud |
| T7 | Réponse fournisseur malformée / empoisonnée | Tampering | Vérification `errors`, schéma minimal, mapping défensif (inconnu ⇒ `unknown`/`null`), scoreAfter annulé si incohérent | Second fournisseur + conflits tracés (Phase 1) |
| T8 | Notification erronée (faux but) suite à correction fournisseur | Tampering (intégrité) | Diff déterministe, régressions de statut ignorées, but annulé notifié une seule fois | Délai de confirmation configurable (anti-faux positif) — option produit |
| T9 | Notifications en double / spam | Repudiation/abus | Clé de déduplication + réservation unique en base | — |
| T10 | Données de démonstration servies en production | Tampering | Refus au démarrage ; bandeau démo ; `[DEMO]` dans les push | — |
| T11 | Exfiltration de la base (sauvegardes) | ID | Données minimales, aucune donnée d'identité | Chiffrement des sauvegardes, accès MFA (G12) |
| T12 | Compromission d'une dépendance (supply chain) | Elevation | Lockfile, `onlyBuiltDependencies`, audit CI | SBOM, Renovate, revue des mises à jour majeures |
| T13 | Clickjacking / XSS sur la version Web | Tampering | Rendu React (échappement), aucune HTML brute ; API en CSP stricte | CSP de l'hébergement Web statique à définir |
| T14 | Lien profond malveillant (`projetfootball://match/<id>`) | Tampering | Paramètres validés côté serveur (404 propre) | — |
| T15 | Abus de l'endpoint de recherche (scraping de notre base) | ID/DoS | Rate-limit, cache, longueur 2–64 | Détection d'anomalies |
| T16 | Prise de contrôle du worker leader (double polling, quota épuisé) | DoS | Verrou Redis atomique (Lua), budget de quota | Alerte sur consommation anormale |

## 4. Hypothèses

TLS terminé par l'infrastructure ; réseau privé entre services ; aucun accès direct Internet à PostgreSQL/Redis ; secrets injectés par variables d'environnement depuis un coffre.
