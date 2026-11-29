# AUDIT DE SÉCURITÉ INTERNE — PROJET FOOTBALL

> Auto-évaluation technique réalisée dans le cadre du développement (29/11/2026). **Ce n'est ni un test d'intrusion ni un audit certifié** : un audit externe autorisé reste requis (gate G12).

## 1. Méthode

1. Revue manuelle du code backend et mobile (entrées, authentification, SQL, journalisation, secrets, WebSocket).
2. Recherche de secrets dans le dépôt (`git grep` sur motifs de clés, hors documentation) — **aucun résultat**.
3. Audit des dépendances : `pnpm audit --prod` (résultat brut : `docs/generated/audit.json`).
4. Tests automatisés de sécurité fonctionnelle (exécutés, verts) :
   * validation stricte (dates, fuseaux, identifiants avec tentative d'injection `' OR 1=1`, jetons push, catégories) — `apps/api/test/unit/http.test.ts` ;
   * authentification des installations (absence de secret, secret erroné, secret après suppression) ;
   * suppression complète des données serveur (mémoire **et** PostgreSQL réel, cascade vérifiée) — `test/integration/postgres-redis.test.ts` ;
   * garde-fous de configuration de production — `test/unit/env.test.ts` ;
   * flood WebSocket ⇒ coupure 1008 ; message WS invalide ⇒ erreur sans crash ;
   * aucune donnée de paris ne traverse le mapping fournisseur (gate G14) — `test/unit/api-football-mapping.test.ts`.

## 2. Résultats

### 2.1 Dépendances (`pnpm audit --prod`, 29/11/2026)

| Sévérité | Paquet | Chemin | Impact | Décision |
|---|---|---|---|---|
| Modérée ×2 | `glob` 9–14.0.1 | `expo-router > @testing-library/react-native > jest > …` | Outillage de test, non embarqué dans le bundle applicatif ni dans l'API | Accepté temporairement ; suivre la mise à jour d'Expo |
| Modérée ×2 | `minimatch` 7–11.0.0 | `expo > @expo/fingerprint > minimatch` | Outil de build (empreinte native), non exécuté à l'exécution de l'app | Accepté temporairement ; suivre Expo SDK 58.x |

Aucune vulnérabilité haute ou critique. **Backend (`apps/api`) : aucune vulnérabilité connue.**

### 2.2 Constats de la revue manuelle

| Id | Constat | Sévérité | Statut |
|---|---|---|---|
| A1 | Pas de limite de messages par connexion WebSocket | Moyenne | **Corrigé** (60 msg/10 s, test) |
| A2 | Lecture de la liste du jour coûteuse (copies profondes) ⇒ amplification DoS | Moyenne | **Corrigé** (lecture sans copie, micro-cache 1 s, compression ; 130 ms → 7 ms CPU) |
| A3 | Bouton imbriqué (étoile dans une ligne cliquable) sur le Web : accessibilité et clics ambigus | Faible | **Corrigé** (test E2E) |
| A4 | Réservation « au plus une fois » des changements de l'outbox : un crash entre réservation et envoi perd ce lot de notifications | Faible (fiabilité) | Ouvert — reprise des lots non terminés prévue |
| A5 | Aucune limite de connexions WS par IP au niveau applicatif | Moyenne | Ouvert — à traiter au load balancer (G12) |
| A6 | `trustProxy` désactivé par défaut : derrière un LB, la limitation par IP verrait l'IP du LB | Moyenne (config) | Documenté — `TRUST_PROXY=true` en production derrière un LB de confiance |
| A7 | Recherche : pas de protection anti-scraping avancée | Faible | Ouvert (surveillance) |
| A8 | Sentry / crash reporting absent | — | Volontaire (gate G9) |
| A9 | CSP de l'hébergement Web statique non définie (dépend de l'hébergeur) | Faible | Ouvert (déploiement) |

## 3. Conformité OWASP (synthèse)

* **OWASP ASVS (API)** : V5 validation ✅, V7 journalisation ✅ (masquage), V8 protection des données ✅ (minimisation), V13 API ✅ (schémas, erreurs normalisées), V2/V3 authentification : périmètre limité (pas de comptes), secret d'installation conforme.
* **OWASP MASVS (mobile)** : STORAGE ✅ (secret en Keychain/Keystore, pas de données sensibles en clair), CRYPTO ✅ (aucune crypto maison), AUTH n/a, NETWORK ⏳ (TLS imposé par la configuration de production ; *certificate pinning* non retenu à ce stade pour éviter les pannes lors des rotations), PLATFORM ✅ (permissions minimales, pas de WebView), CODE ✅ (dépendances auditées), RESILIENCE ⏳ (pas d'obfuscation : non nécessaire, aucun secret embarqué), PRIVACY ✅ (aucun traceur).
