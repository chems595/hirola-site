# ROADMAP — PROJET FOOTBALL

> Priorités (ordre imposé) : fiabilité des données > fonctionnement réel > stabilité > performance > UX > design > animations > fonctionnalités avancées > monétisation.

## Phase 0 — Fondations (✅ livrée dans ce dépôt)
Modèle unifié avec provenance ; backend temps réel (REST + WebSocket) ; synchronisation adaptative ; outbox + notifications dédupliquées ; PostgreSQL/Redis ; adaptateur API-Football (non validé sur clé réelle) ; fournisseur de démonstration fictif ; application Expo iOS/Android/Web (accueil, centre de match, compétitions, équipes, joueurs, favoris, recherche, réglages) ; 7 langues ; thèmes ; tests (unitaires, intégration, E2E) ; CI ; Docker ; documentation de conformité.

## Phase 1 — Données réelles (bloquant, 2–4 semaines après décision)
1. **Décision fournisseur + accord écrit de redistribution** (gate G1) — humain/juriste.
2. Clé API-Football (offre adaptée au budget d'appels, cf. `DATA_PROVIDER_COMPARISON.md` §6) ; configuration `API_FOOTBALL_LEAGUES`.
3. Campagne de validation sur données réelles : statuts, détails VAR, sens `player/assist` des remplacements, `Yellow-Red Card`, buts annulés disparaissant (points « à confirmer » du §4) ; enregistrement de réponses réelles anonymisées comme fixtures de test.
4. Second fournisseur de contrôle (Sportmonks) + `resolveField` branché + table `data_conflicts` alimentée + alerte de monitoring sur conflit de score.
5. Rang éditorial et couverture par compétition configurables (table `competition_settings`).

## Phase 2 — Production (4–6 semaines)
1. Hébergement UE, Postgres HA + PITR, Redis managé, CDN ; IaC (Terraform) ; secrets dans un coffre (Scaleway/OVH Secret Manager, AWS SM…).
2. Observabilité : métriques Prometheus/OpenTelemetry, tableaux de bord (fraîcheur par compétition, quota, latence fournisseur, connexions WS, notifications envoyées/échouées), alertes (fournisseur muet, conflit, budget < 20 %).
3. Crash reporting (après décision G9) ; tests de charge distribués (k6) sur infra cible.
4. Builds EAS (dev/preview/prod), TestFlight + piste interne Google Play ; tests sur appareils réels (démarrage, FPS, batterie, réseau lent).
5. Levée des gates G2–G14 (`legal/LEGAL_COMPLIANCE_REGISTER.md`), revue de sécurité externe (G12), recherche d'antériorité du nom (G10).

## Phase 3 — Différenciation (priorités issues du benchmark)
| Priorité | Fonctionnalité | Intérêt | Coût | Données |
|---|---|---|---|---|
| P1 | Live Activities iOS / notification persistante Android | 5 | L | live existant |
| P1 | Widgets iOS/Android (matchs du jour des favoris) | 5 | M | existant |
| P1 | Indicateur de fraîcheur détaillé + journal des corrections de score | 4 | S | provenance existante |
| P1 | Notifications groupées anti-spam + délai anti-spoiler réglable | 4 | M | existant |
| P2 | Cartes de match partageables (image) + liens profonds web | 4 | M | existant |
| P2 | Résumé automatique factuel (« 2e victoire consécutive », uniquement calculé à partir de données sourcées) | 4 | M | historique |
| P2 | Comparaison joueurs / équipes, graphiques d'évolution | 4 | M | stats saison |
| P2 | Espace mercato global | 3 | S | transferts |
| P3 | Comptes + synchronisation multi-appareils | 3 | M | — |
| P3 | Statistiques historiques avancées (Premium) | 3 | L | licence historique |

## Phase 4 — Monétisation (après AIPD et validations)
* **Premium** (achats intégrés Apple/Google, vérification serveur des reçus, restauration, renouvellement, expiration, droits synchronisés) — via RevenueCat ou StoreKit 2 / Play Billing directs ; prix clairs, résiliation simple (3 clics en France), aucun dark pattern.
* **Publicité** : emplacements fixes non intrusifs (jamais pendant un événement), contextuelle non personnalisée par défaut, aucune publicité ciblée pour les mineurs, CMP certifiée, AIPD obligatoire avant activation (gate G17).
* **Acquisition** : ASO multilingue, SEO des pages Web (rendu statique Expo Router des pages compétitions/équipes), partages, partenariats clubs amateurs ; **fidélisation** : favoris + notifications fiables + widgets ; **KPI** : D1/D7/D30, sessions/jour en période de match, taux d'opt-in notifications, latence perçue, taux de crash, conversion Premium, désabonnement.
