# SÉCURITÉ ET PROTECTION DES DONNÉES — PROJET FOOTBALL

> Document de conception (sécurité dès la conception, RGPD art. 25). Les analyses juridiques détaillées sont dans `legal/` ; le modèle de menaces dans `security/THREAT_MODEL.md` ; l'état des contrôles dans `security/SECURITY_AUDIT.md`. **Rien ici ne vaut validation juridique ou certification.**

## 1. Principes

1. **Minimisation** : le MVP n'a **aucun compte**. Favoris, langue, thème, fuseau restent **sur l'appareil**.
2. **Opt-in** : aucune donnée n'est envoyée au serveur tant que l'utilisateur n'active pas les notifications. Alors seulement : identifiant d'installation aléatoire, jeton push Expo, plateforme, langue, fuseau, abonnements, catégories, heures calmes.
3. **Effacement** : bouton « Supprimer mes données serveur » (suppression en cascade de l'installation, des abonnements et de l'historique d'envoi — testée sur PostgreSQL réel) ; purge automatique des installations inactives depuis 395 jours (`worker.ts`).
4. **Aucun traceur, aucune publicité, aucun SDK analytics** dans le MVP ; pas d'identifiant publicitaire (permission `AD_ID` bloquée côté Android, `NSPrivacyTracking=false` côté iOS).
5. **Aucun secret dans l'application** : seule l'URL publique de l'API (`EXPO_PUBLIC_API_URL`) est embarquée. Les clés fournisseurs vivent côté serveur.
6. **Séparation des environnements** : `local` / `staging` / `production`, garde-fous de démarrage (données de démo, CORS, Redis/Postgres obligatoires en production).

## 2. Contrôles techniques implémentés

| Domaine | Contrôle | Référence code |
|---|---|---|
| Entrées | Validation Zod de toutes les requêtes, paramètres, corps et messages WebSocket ; identifiants restreints par regex ; corps ≤ 64 Ko ; messages WS ≤ 16 Ko | `http/server.ts`, `realtime/hub.ts` |
| Injection | Requêtes SQL 100 % paramétrées ; aucun SQL dynamique | `store/postgres.ts` |
| Authentification installation | Secret aléatoire 256 bits remis une seule fois, stocké haché (SHA-256), comparaison à temps constant, stockage Keychain/Keystore côté app | `http/server.ts`, `notifications/installation.ts` |
| Abus | Limitation de débit globale par IP (Redis en prod), 10 enregistrements/min/IP, 60 messages WS / 10 s puis coupure, 400 sujets max, coupure des clients lents | `http/server.ts`, `realtime/hub.ts` |
| En-têtes | Helmet (CSP `default-src 'none'`, `frame-ancestors 'none'`, nosniff, HSTS derrière TLS), CORS en liste blanche | `http/server.ts` |
| Journalisation | Logs JSON structurés, `authorization`, cookies et jetons push masqués ; identifiant de requête dans chaque erreur ; aucune pile d'appel renvoyée au client | `http/server.ts` |
| Résilience | Disjoncteur, retry avec backoff, budget de quota, état fournisseur exposé | `lib/*`, `sync/*` |
| Conteneur | Image Alpine minimale, utilisateur non-root, healthcheck | `apps/api/Dockerfile` |
| Chaîne d'approvisionnement | Lockfile figé en CI, scripts d'installation limités (`onlyBuiltDependencies`), `pnpm audit` en CI, inventaire des licences | `pnpm-workspace.yaml`, `.github/workflows/ci.yml` |
| Mobile | Permissions minimales (notifications seulement), Privacy Manifest iOS, pas de WebView, liens profonds validés côté serveur | `apps/mobile/app.config.ts` |

## 3. À mettre en place avant production (gate G12)

* TLS 1.2+ terminé au load balancer, HSTS, certificats gérés ; WSS uniquement.
* Coffre de secrets (rotation des clés fournisseur et du jeton Expo), accès production nominatif avec MFA, principe du moindre privilège (IAM), bastion ou accès just-in-time, journal d'audit des accès.
* Chiffrement au repos (disques et sauvegardes) — natif chez les hébergeurs managés, à vérifier contractuellement.
* Sauvegardes PITR + test de restauration mensuel documenté.
* WAF / protection DDoS du fournisseur cloud ; limitation des connexions WS par IP au niveau du load balancer.
* Test d'intrusion par un prestataire autorisé (périmètre écrit), revue OWASP MASVS L1 de l'app.
* Procédure de réponse aux incidents et notification de violation (72 h, art. 33 RGPD) — trame dans `legal/DATA_PROTECTION_REGISTER.md`.
* Veille vulnérabilités (Dependabot/Renovate), SBOM (CycloneDX) publié à chaque release.

## 4. RGPD — synthèse

Registre des traitements, bases légales, durées de conservation, analyse de la nécessité d'une AIPD : `legal/DATA_PROTECTION_REGISTER.md` (conclusion provisoire : AIPD non obligatoire pour le MVP tel que construit, à réévaluer avant comptes, Premium, publicité ou affichage de blessures — **validation DPO requise**). Projets de politique de confidentialité et CGU : `legal/PRIVACY_POLICY_DRAFT.md`, `legal/TERMS_OF_USE_DRAFT.md`. Mineurs : aucune publicité ciblée, aucun profilage ; conformité stores : `legal/APP_STORE_COMPLIANCE.md`.
