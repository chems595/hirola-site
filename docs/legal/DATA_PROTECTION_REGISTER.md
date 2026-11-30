# Registre des activités de traitement (art. 30 RGPD) et analyse AIPD — PROJET FOOTBALL

> **AVERTISSEMENT** — Document rédigé par un assistant d'IA, **qui n'est pas avocat**. Il ne constitue pas un avis juridique. Les bases légales, durées de conservation et conclusions proposées sont des **propositions** à faire valider par **un professionnel du droit compétent et par le DPO s'il est désigné, avant toute mise en production**. Aucun traitement n'est déclaré conforme tant que les preuves listées n'ont pas été produites.

| Champ | Valeur |
|---|---|
| Version | 0.1 (projet) — 29/11/2026 |
| Responsable de traitement | [À COMPLÉTER : raison sociale, adresse, RCS, représentant légal] |
| Représentant dans l'UE (si éditeur hors UE) | [À COMPLÉTER / non applicable] |
| DPO | [À COMPLÉTER : désigné ou non ; si non désigné, documenter pourquoi l'art. 37 RGPD ne l'impose pas et nommer un référent] |
| Contact vie privée | [À COMPLÉTER : adresse e-mail dédiée, ex. privacy@…] |
| Hébergeur | [À COMPLÉTER : non choisi — région UE envisagée] |
| Sources principales | RGPD (règlement (UE) 2016/679) ; loi n° 78-17 (art. 45, 82) ; CNIL — recommandation applications mobiles (24/09/2024, mise à jour 08/04/2025) ; EDPB Guidelines 2/2023 v2.0 ; CNIL listes AIPD ; WP248 rev.01. Détail et mode de consultation : section 7. |

Statuts : `À faire` · `En cours` · `À valider (DPO)` · `À valider (juriste)` · `Non applicable au MVP (à réévaluer)`.

---

## 1. Synthèse des traitements

| N° | Traitement | État | Statut de validation |
|---|---|---|---|
| T1 | Notifications push (enregistrement d'installation) | MVP — construit | À valider (DPO) |
| T2 | Préférences locales sur l'appareil (favoris, langue, thème, fuseau) | MVP — construit | À valider (DPO) |
| T3 | Journaux serveur, adresses IP, sécurité et anti-abus | MVP — construit (paramétrage à définir) | À faire |
| T4 | Crash reporting (Sentry) | Envisagé — **désactivé par défaut** | À valider (DPO) |
| T5 | Support utilisateurs et exercice des droits | MVP — canal à définir | À faire |
| T6 | Affichage de données relatives aux joueurs, entraîneurs, arbitres | MVP — dépend du fournisseur | À valider (DPO) |
| T7 | Comptes utilisateurs | Futur | Non applicable au MVP (à réévaluer) |
| T8 | Abonnements Premium (achats intégrés) | Futur | Non applicable au MVP (à réévaluer) |

---

## 2. Fiches de traitement

### T1 — Notifications push

| Rubrique | Contenu |
|---|---|
| Finalité | Envoyer à l'utilisateur, à sa demande, des notifications sur les équipes, compétitions et matchs qu'il suit (début de match, buts, résultats, etc.) selon ses préférences. |
| Base légale proposée | **Option recommandée : art. 6.1.b** (exécution des CGU — fourniture du service de notification expressément demandé). **Alternative : art. 6.1.f** (intérêt légitime, avec test de mise en balance documenté). Le consentement (6.1.a) n'est **pas** recommandé comme base du traitement serveur car il déclencherait l'art. 8 RGPD / art. 45 loi I&L (consentement conjoint du titulaire de l'autorité parentale pour les moins de 15 ans en France) alors que la permission système et l'activation volontaire suffisent à garantir le choix de l'utilisateur. Point sensible pour les mineurs (capacité contractuelle) → **À valider (juriste)**. |
| Art. 82 loi I&L (accès au terminal) | L'écriture de l'identifiant d'installation et la lecture du jeton push sont proposées comme **strictement nécessaires** au service expressément demandé (exemption de consentement art. 82, cf. EDPB Guidelines 2/2023 et CNIL). Condition : l'identifiant n'est créé **qu'à l'activation des notifications** et n'est utilisé pour aucune autre finalité. **À valider (juriste)**. |
| Catégories de données | Jeton push (Expo push token et/ou jeton APNs/FCM) ; identifiant d'installation aléatoire ; liste des équipes/compétitions/matchs suivis ; préférences de notification ; langue ; fuseau horaire ; horodatages techniques (création, dernière mise à jour, dernier envoi) ; plateforme (iOS/Android) si stockée. **Pas** d'e-mail, de nom, de géolocalisation, d'identifiant publicitaire. |
| Personnes concernées | Utilisateurs de l'app ayant activé les notifications, y compris mineurs (13–17 ans possibles). |
| Destinataires | Équipe technique habilitée de l'éditeur ; sous-traitants : hébergeur [À COMPLÉTER] ; service d'envoi push : **Expo** (si Expo Push Service) [À CONFIRMER] ; **Apple (APNs)** et **Google (FCM)** pour l'acheminement final. Le rôle exact d'Apple/Google (sous-traitant ou responsable distinct au titre de leurs services OS) est **à qualifier**. |
| Transferts hors UE | Probables : Expo (États-Unis, se déclare conforme au DPF selon sa documentation), Apple et Google (États-Unis). Encadrement : DPF (valide mais contesté devant la CJUE — pourvoi Latombe) ou CCT + TIA. **À faire** : vérifier la certification DPF de chaque destinataire. Minimisation : n'envoyer au service push que le jeton et le contenu de la notification, jamais la liste des favoris. |
| Durée de conservation proposée | Tant que l'installation est active. Suppression immédiate : (a) bouton « Supprimer mes données serveur » ; (b) désactivation de toutes les notifications (proposition : suppression de l'enregistrement, ou conservation des seules préférences sans jeton — à trancher) ; (c) jeton signalé invalide par APNs/FCM/Expo (ex. `DeviceNotRegistered`) → suppression sous 7 jours ; (d) **inactivité** : aucune ouverture/ré-enregistrement depuis **12 mois** → suppression (durée à valider). Sauvegardes : écrasement sous **30 jours** maximum. |
| Mesures de sécurité | TLS 1.2+ ; identifiant d'installation traité comme un secret (stocké **haché** côté serveur, comparé en temps constant) ; authentification des appels de mise à jour/suppression par cet identifiant ; rate limiting par IP et par installation (Redis) ; validation stricte des schémas (Fastify) ; chiffrement au repos (PostgreSQL/volumes) ; accès nominatif et journalisé aux bases ; contenu des notifications sans donnée personnelle ; clés APNs/FCM/Expo en coffre de secrets. |
| Droits | Suppression : bouton in-app (effet immédiat côté serveur, purge des sauvegardes sous 30 jours). Accès/portabilité : proposition d'un écran « Mes données serveur » affichant ce qui est stocké (à faire). Opposition : désactivation des notifications. |
| Preuves à produire | Test E2E de suppression ; job de purge des jetons invalides et des installations inactives ; DPA Expo/hébergeur ; preuves DPF ; captures de l'écran explicatif avant la permission système. |

### T2 — Préférences stockées localement sur l'appareil

| Rubrique | Contenu |
|---|---|
| Finalité | Mémoriser favoris, langue, thème et fuseau horaire pour personnaliser l'interface à la demande de l'utilisateur. |
| Nature | Les données restent **sur l'appareil** (stockage local natif / `localStorage` sur le web) et **ne sont pas transmises** à l'éditeur, sauf la partie nécessaire aux notifications (T1). L'éditeur n'y a pas accès. |
| Base légale / art. 82 | Stockage relevant des traceurs **exemptés** de consentement (conservation des choix de l'utilisateur / personnalisation de l'interface demandée) — à confirmer à la lumière des lignes directrices CNIL cookies et traceurs. Pas de bandeau de consentement nécessaire sur le web tant qu'aucun traceur non essentiel n'est déposé. **À valider (juriste)**. |
| Catégories de données | Identifiants d'équipes/compétitions favorites ; code langue ; thème ; fuseau horaire. |
| Personnes | Utilisateurs de l'app et du site web. |
| Destinataires | Aucun (pas de transmission). Attention : les **sauvegardes système** (iCloud/Google backup) peuvent copier ces données — décision à prendre sur l'exclusion de sauvegarde (non requis juridiquement, à documenter). |
| Transferts hors UE | Aucun du fait de l'éditeur. |
| Durée | Jusqu'à suppression par l'utilisateur (réinitialisation dans les paramètres, effacement des données de l'app, désinstallation, vidage du stockage du navigateur). |
| Sécurité | Aucune donnée sensible stockée ; pas de secret en clair hors stockage sécurisé (l'identifiant d'installation T1 doit être dans le stockage sécurisé : Keychain/Keystore via `expo-secure-store` ou équivalent, à vérifier). |
| Preuves | Revue de code des clés stockées ; vérification qu'aucune requête réseau ne transmet les favoris hors T1. |

### T3 — Journaux serveur, adresses IP, sécurité et anti-abus

| Rubrique | Contenu |
|---|---|
| Finalité | Assurer le fonctionnement, la sécurité et la disponibilité de l'API (diagnostic d'erreurs, détection d'abus, limitation de débit, investigation d'incidents). |
| Base légale proposée | Art. 6.1.f (intérêt légitime : sécurité du service) ; art. 32 RGPD. |
| Catégories de données | Adresse IP ; horodatage ; méthode et route appelée ; code de réponse ; durée ; user-agent ; version de l'app ; compteurs de rate limiting (Redis, clés dérivées de l'IP). **Proscrit dans les logs** : jeton push, identifiant d'installation en clair, corps des requêtes. |
| Personnes | Tout appareil appelant l'API ou le site web. |
| Destinataires | Équipe technique habilitée ; hébergeur ; éventuel CDN/WAF [À COMPLÉTER]. |
| Transferts hors UE | Dépend de l'hébergeur et du CDN ; objectif : traitement en UE. [À COMPLÉTER] |
| Durée proposée | Logs applicatifs/accès contenant l'IP : **30 jours** puis suppression ou anonymisation (troncature IP) ; journaux de sécurité nécessaires à l'investigation d'incidents : **6 mois** (fourchette CNIL 6 mois–1 an pour la journalisation, délib. 2021-122) ; compteurs Redis : durée de la fenêtre de limitation (minutes/heures). **À valider (DPO)**. |
| Sécurité | Accès restreint et journalisé aux logs ; stockage chiffré ; pas de donnée personnelle superflue ; pseudonymisation de l'IP dans les métriques. |
| Remarque | L'éditeur ne fournit pas de service d'hébergement de contenus de tiers : les obligations de conservation des données d'identification propres aux hébergeurs (LCEN) ne paraissent pas applicables — **À valider (juriste)**. |

### T4 — Crash reporting (Sentry) — désactivé par défaut

| Rubrique | Contenu |
|---|---|
| Finalité | Détecter et corriger les plantages et erreurs de l'application et du backend. |
| État | **Envisagé, désactivé par défaut** tant que la base légale n'est pas validée. Pour le backend (erreurs serveur), le SDK n'accède pas au terminal de l'utilisateur : l'art. 82 ne s'applique pas, l'art. 6.1.f peut suffire — à valider. |
| Base légale proposée (app) | **Option prudente recommandée** : consentement explicite (interrupteur « Envoyer les rapports de plantage » désactivé par défaut) pour l'accès au terminal (art. 82) ; traitement ultérieur sur la base de l'intérêt légitime. **Option alternative** : exemption art. 82 si la configuration est strictement limitée au diagnostic technique, sans transmission de données non anonymes à des tiers ni réutilisation par le fournisseur (conditions inspirées de la doctrine CNIL sur la mesure d'audience exemptée, **non transposable automatiquement** au crash reporting). **À valider (juriste + DPO)**. Si consentement : pour un utilisateur de moins de 15 ans, l'art. 45 loi I&L doit être analysé ; l'option exemption ou un désactivé-par-défaut sans sollicitation des mineurs serait à arbitrer. |
| Catégories de données | Trace d'appels ; type d'erreur ; modèle d'appareil ; version d'OS ; version de l'app ; langue ; horodatage ; identifiant d'événement. **Désactivés** : IP (stockage), `sendDefaultPii`, session replay, captures d'écran, breadcrumbs de saisie, identifiant d'installation. |
| Personnes | Utilisateurs ayant activé l'option (ou tous, si exemption validée). |
| Destinataires | Sentry (Functional Software, Inc.) [À CONFIRMER] — sous-traitant ; région de données UE à choisir si disponible. |
| Transferts hors UE | Possibles (société américaine, support) : DPF/CCT à vérifier ; DPA à signer. |
| Durée proposée | **90 jours** maximum pour les événements. |
| Sécurité | Scrubbing côté SDK et côté serveur ; accès SSO + MFA ; rôles limités. |

### T5 — Support utilisateurs et exercice des droits

| Rubrique | Contenu |
|---|---|
| Finalité | Répondre aux demandes d'assistance, aux signalements d'erreurs de données et aux demandes d'exercice des droits RGPD ; conserver la preuve du traitement des demandes de droits. |
| Base légale proposée | Support : art. 6.1.f (intérêt légitime à répondre). Demandes de droits : art. 6.1.c (obligation légale — art. 12 à 22 RGPD). |
| Catégories de données | Adresse e-mail ; nom si fourni ; contenu du message ; pièces jointes éventuelles ; identifiant d'installation si l'utilisateur le communique ; version de l'app/OS si fournie. |
| Personnes | Utilisateurs et non-utilisateurs qui contactent l'éditeur ; personnes concernées par T6 (joueurs, etc.). |
| Destinataires | Équipe support ; prestataire de messagerie/ticketing [À COMPLÉTER]. |
| Transferts hors UE | Selon le prestataire [À COMPLÉTER] — privilégier un prestataire UE. |
| Durée proposée | Support : clôture du ticket + **2 ans** ; demandes d'exercice des droits : **5 ans** après clôture (preuve, durée de prescription de droit commun). **À valider (DPO)**. |
| Sécurité | Boîte dédiée, accès restreint, MFA ; pas de demande de pièce d'identité systématique (uniquement en cas de doute raisonnable, art. 12.6). |

### T6 — Données relatives aux joueurs, entraîneurs, arbitres

| Rubrique | Contenu |
|---|---|
| Finalité | Fournir une information sportive (compositions, statistiques, carrières, transferts officiels). |
| Base légale proposée | Art. 6.1.f (intérêt légitime d'information du public sur l'activité professionnelle publique de sportifs) ; examen de l'applicabilité de l'exemption journalistique (art. 85 RGPD, art. 80 loi I&L) — **À valider (juriste)**. |
| Catégories de données | Nom, prénom, date de naissance/âge, nationalité, poste, club, numéro, statistiques sportives, historique de carrière ; selon fournisseur et licence : photo, valeur marchande, **blessures/indisponibilités (données potentiellement de santé — art. 9)**, suspensions/sanctions disciplinaires. |
| Point de vigilance | **Recommandation : ne pas afficher la nature médicale d'une blessure** (afficher au plus « indisponible »), tant qu'une base de l'art. 9.2 (ex. 9.2.e, données manifestement rendues publiques par la personne concernée — rarement le cas quand l'information vient du club) et une AIPD n'ont pas été validées. |
| Personnes | Joueurs, entraîneurs, arbitres (majeurs et **mineurs** : joueurs de moins de 18 ans dans certaines compétitions). |
| Source | Fournisseurs de données sous licence (collecte indirecte → information art. 14 ; exemption 14.5.b pour effort disproportionné à documenter, avec information publique dans la politique de confidentialité). |
| Destinataires | Utilisateurs de l'app (public) ; hébergeur. |
| Transferts hors UE | Les données sont publiées et accessibles mondialement (diffusion publique) ; flux fournisseur → éditeur à cartographier (fournisseur hors UE possible). |
| Durée proposée | Durée de la licence fournisseur ; données historiques conservées tant qu'elles ont un intérêt statistique, sous réserve des droits d'opposition/rectification. |
| Droits | Procédure d'opposition/rectification (relais vers le fournisseur source). |
| Preuves | LIA signée ; décision documentée sur les blessures ; clause contractuelle du fournisseur sur la licéité de la collecte et le traitement des demandes de rectification. |

### T7 — Comptes utilisateurs (futur)

| Rubrique | Contenu |
|---|---|
| Finalité | Créer et gérer un compte ; synchroniser favoris et préférences entre appareils ; sécuriser l'accès. |
| Base légale proposée | Art. 6.1.b (contrat). Mineurs : capacité et éventuelle exigence d'accord parental à analyser avant lancement. |
| Catégories de données | Identifiant de compte interne ; e-mail (ou adresse relais « Masquer mon adresse e-mail » d'Apple) ; identifiant fournisseur (Apple `sub`, Google `sub`) ; jetons de session ; favoris et préférences synchronisés ; horodatages de connexion. |
| Destinataires | Hébergeur ; Apple (Sign in with Apple), Google (Google Sign-In) ; prestataire d'envoi d'e-mails (lien magique) [À COMPLÉTER]. |
| Transferts hors UE | Apple, Google, éventuel prestataire e-mail — à encadrer. |
| Durée proposée | Durée de vie du compte ; suppression **in-app** (Apple 5.1.1(v)) et via **lien web** (Google Play) ; effacement effectif sous **30 jours** (sauvegardes incluses) ; comptes inactifs **3 ans** → notification puis suppression ; révocation des jetons Sign in with Apple lors de la suppression. |
| Sécurité | Liens magiques à usage unique et courte durée ; sessions révocables ; MFA administrateurs ; protection anti-énumération. |
| Statut | Non applicable au MVP (à réévaluer) — **AIPD légère recommandée** avant lancement. |

### T8 — Abonnements Premium (futur)

| Rubrique | Contenu |
|---|---|
| Finalité | Gérer les droits d'accès Premium achetés via Apple/Google ; service client ; obligations comptables. |
| Base légale proposée | Art. 6.1.b (contrat) ; art. 6.1.c (obligations comptables et fiscales). |
| Catégories de données | Identifiant d'utilisateur applicatif ; identifiants de transaction des stores ; produit ; dates d'achat/renouvellement/expiration ; statut ; pays/devise. **Aucune donnée de carte bancaire** (traitée par Apple/Google). |
| Destinataires | Apple, Google (vendeurs/agents de vente selon leurs conditions) ; **RevenueCat** si retenu (sous-traitant ; DPA 2026-06 identifié, à examiner) ; expert-comptable. |
| Transferts hors UE | RevenueCat (États-Unis) — DPF/CCT à vérifier. |
| Durée proposée | Données de droits : durée de l'abonnement + **5 ans** (preuve, prescription) ; pièces comptables : **10 ans** (C. com. L123-22) sous forme agrégée lorsque possible. **À valider (juriste)**. |
| Statut | Non applicable au MVP (à réévaluer). |

---

## 3. Analyse de la nécessité d'une AIPD (art. 35 RGPD)

### 3.1 Méthode
- Liste CNIL des types d'opérations pour lesquels une AIPD est **requise** (délibération n° 2018-327, 14 types) et liste des traitements pour lesquels elle n'est **pas requise**.
- Neuf critères des lignes directrices du G29 WP248 rev.01 (reprises par l'EDPB) : en règle générale, un traitement remplissant **au moins deux critères** nécessite une AIPD ; un seul critère peut suffire dans certains cas.

### 3.2 Grille appliquée au MVP (T1 à T6)

| Critère WP248 | T1 Push | T2 Local | T3 Logs | T4 Crash | T5 Support | T6 Joueurs |
|---|---|---|---|---|---|---|
| 1. Évaluation / scoring / profilage | Non (abonnements choisis explicitement, pas d'inférence) | Non | Non | Non | Non | Non (sauf « valeurs marchandes » : évaluation économique, mais sans décision vis-à-vis de la personne — à apprécier) |
| 2. Décision automatisée à effet juridique | Non | Non | Non | Non | Non | Non |
| 3. Surveillance systématique | Non | Non | Non (journalisation de sécurité standard) | Non | Non | Non |
| 4. Données sensibles / hautement personnelles | Non | Non | Non | Non | Non (sauf contenu libre) | **Oui si blessures/santé affichées** |
| 5. Grande échelle | **Possible** selon l'audience | N/A (pas de traitement serveur) | Possible | Possible | Non | **Possible** (diffusion publique, nombre de joueurs) |
| 6. Croisement de jeux de données | Non | Non | Non | Non | Non | Non (une source par fournisseur ; à revoir si plusieurs) |
| 7. Personnes vulnérables | **Oui** (mineurs possibles) | Oui | Oui | Oui | Oui | **Oui** (joueurs mineurs possibles) |
| 8. Usage innovant / nouvelle technologie | Non | Non | Non | Non | Non | Non |
| 9. Traitement empêchant d'exercer un droit / bénéficier d'un service | Non | Non | Non | Non | Non | Non |

### 3.3 Conclusion argumentée
1. **T1 à T5 (traitements des utilisateurs du MVP)** : ils réunissent au plus **un critère certain** (personnes vulnérables, car des mineurs peuvent utiliser l'app) et **un critère hypothétique** (grande échelle, qui dépendra de l'audience réelle). Les données sont minimales (pas de nom, pas d'e-mail, pas de localisation, pas d'identifiant publicitaire), sans profilage, sans publicité, sans croisement. **Aucun des 14 types de la liste CNIL ne correspond** (pas de profilage, pas de suivi de localisation, pas de données sensibles, pas de surveillance). **Conclusion proposée : AIPD non obligatoire pour le MVP**, sous réserve de validation par le DPO/juriste. **Recommandation** : documenter cette analyse de seuil (ce tableau signé), et réaliser une **AIPD simplifiée volontaire** dès que l'audience atteint une échelle significative (seuil à fixer par le DPO, ex. 100 000 installations actives) compte tenu de la présence de mineurs.
2. **T6 (données de joueurs)** : si l'app affiche des **blessures ou informations de santé** à grande échelle, deux critères (données sensibles + grande échelle, voire personnes vulnérables pour les joueurs mineurs) sont réunis → **AIPD requise** avant mise en production de cet affichage. Si l'app n'affiche que des données sportives non sensibles, **AIPD non requise** mais LIA obligatoire.
3. **Réévaluation obligatoire** (nouvelle analyse de seuil, et AIPD probablement requise) avant : publicité (même contextuelle si des mineurs sont concernés), SDK analytics, comptes avec synchronisation multi-appareils, abonnements, toute fonctionnalité communautaire, géolocalisation, ou tout ciblage/recommandation personnalisée.

Statut de la conclusion : **À valider (DPO)**.

---

## 4. Procédure d'exercice des droits des personnes

| Étape | Description | Responsable |
|---|---|---|
| 1. Canaux | (a) In-app : bouton « Supprimer mes données serveur » (T1) ; (b) e-mail [À COMPLÉTER] mentionné dans la politique ; (c) futur : suppression de compte in-app et page web. | PO |
| 2. Enregistrement | Toute demande hors in-app est consignée dans un registre des demandes (date, droit, canal, réponse, date de clôture). | Support |
| 3. Identification | Sans compte, la seule donnée de rattachement est l'identifiant d'installation. Pour une demande par e-mail, proposer à l'utilisateur d'utiliser le bouton in-app ou de communiquer l'identifiant affiché dans « Paramètres > Mes données ». Si l'éditeur ne peut pas identifier la personne, l'en informer (art. 11.2 et 12.2). Pas de demande de pièce d'identité sauf doute raisonnable (art. 12.6). | Support + DPO |
| 4. Délai | Réponse **sans retard injustifié et au plus tard dans un délai d'un mois**, prolongeable de deux mois compte tenu de la complexité ou du nombre de demandes, avec information de la personne dans le premier mois (art. 12.3). | Support |
| 5. Droits couverts | Accès (art. 15), rectification (16), effacement (17), limitation (18), portabilité (20, si 6.1.b), opposition (21, si 6.1.f), droit de définir des directives post mortem (loi I&L art. 85), réclamation auprès de la CNIL. | DPO |
| 6. Exécution | Effacement : suppression en base, invalidation des caches Redis, purge des sauvegardes au terme du cycle (30 jours), notification aux sous-traitants concernés (ex. Expo si stockage de jetons). | CTO |
| 7. Joueurs (T6) | Transmission de la demande au fournisseur de données sous 5 jours ouvrés ; masquage temporaire possible pendant l'instruction. | DPO |
| 8. Preuve | Conservation de la trace de la demande et de la réponse 5 ans (T5). | Support |

Statut : **À faire** (registre des demandes, écran « Mes données », modèles de réponse).

---

## 5. Procédure de gestion des violations de données (art. 33 et 34 RGPD)

1. **Détection et alerte (H0)** : toute personne détectant un incident (fuite de base, accès non autorisé, perte de clés APNs/FCM/Expo, exposition de logs, compromission d'un sous-traitant) alerte immédiatement le référent sécurité [À COMPLÉTER] et le DPO [À COMPLÉTER].
2. **Confinement (H0–H4)** : révocation des secrets compromis (clés push, secrets de base, jetons d'API), isolation des systèmes, conservation des preuves (logs).
3. **Qualification (≤ H24)** : nature, catégories et volume approximatif de personnes et de données, conséquences probables, présence de mineurs, mesures prises.
4. **Notification à la CNIL (≤ 72 h après en avoir pris connaissance)** sauf si la violation n'est pas susceptible d'engendrer un risque pour les droits et libertés (art. 33.1) ; notification par étapes si toutes les informations ne sont pas disponibles (art. 33.4) ; justification du retard si dépassement. Téléservice CNIL de notification de violation.
5. **Communication aux personnes** sans retard injustifié en cas de **risque élevé** (art. 34) — sans compte ni e-mail, la communication passera par une notification in-app, une notification push générique et/ou une communication publique (art. 34.3.c).
6. **Sous-traitants** : obligation contractuelle (art. 28.3.f et 33.2) de notifier l'éditeur sans délai ; vérifier les délais dans chaque DPA.
7. **Documentation** : registre interne des violations (art. 33.5), y compris celles non notifiées, avec faits, effets et mesures.
8. **Articulation CRA** : si la violation résulte d'une vulnérabilité activement exploitée dans l'app, analyser l'obligation de signalement au titre du règlement (UE) 2024/2847 (applicable depuis le 11/09/2026), en parallèle de la notification CNIL.
9. **Retour d'expérience** sous 30 jours.

Statut : **À faire** (nommer les responsables, tester la procédure par un exercice).

---

## 6. Sous-traitants et destinataires (à tenir à jour)

| Prestataire | Rôle | Données | Localisation | Encadrement | Statut |
|---|---|---|---|---|---|
| Hébergeur cloud [À COMPLÉTER] | Sous-traitant | Toutes données serveur | UE (objectif) | DPA art. 28 | À faire |
| Expo (650 Industries) [À CONFIRMER] | Sous-traitant (push) | Jeton push, contenu des notifications | États-Unis | DPA + DPF/CCT | À faire |
| Apple (APNs) / Google (FCM) | À qualifier | Jeton, contenu des notifications | États-Unis | Conditions des plateformes | À valider (DPO) |
| Sentry [si activé] | Sous-traitant | Données de plantage | UE (région à choisir) / États-Unis | DPA + DPF/CCT | À valider (DPO) |
| Messagerie / ticketing support [À COMPLÉTER] | Sous-traitant | E-mails | [À COMPLÉTER] | DPA | À faire |
| RevenueCat [futur] | Sous-traitant | Transactions | États-Unis | DPA (version 2026-06 identifiée) + DPF/CCT | Non applicable au MVP |
| Fournisseur de données sportives [À COMPLÉTER] | Source (responsable distinct pour sa collecte) | Données de joueurs | [À COMPLÉTER] | Contrat de licence + clauses RGPD | Bloqué (dépendance externe) |

---

## 7. Sources (consultées le 29/11/2026)

- RGPD — https://eur-lex.europa.eu/eli/reg/2016/679/oj — **non consultée directement** (référence connue).
- Loi Informatique et Libertés (art. 45, 80, 82, 85) — https://www.legifrance.gouv.fr/loda/id/JORFTEXT000000886460 — **non consultée directement**.
- CNIL, recommandation applications mobiles (24/09/2024 ; mise à jour indiquée au 08/04/2025) — https://www.cnil.fr/fr/recommandations-applications-mobiles — via résultats de recherche.
- CNIL, intégration des SDK — https://cnil.fr/fr/applications-mobiles-comment-integrer-des-sdk-et-respecter-la-vie-privee-des-utilisateurs — via résultats de recherche.
- CNIL, mesure d'audience exemptée — https://www.cnil.fr/fr/cookies-solutions-pour-les-outils-de-mesure-daudience — via résultats de recherche (aucune doctrine CNIL spécifique au crash reporting trouvée).
- EDPB, Guidelines 2/2023 v2.0 (07/10/2024) — https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf — via résultats de recherche (le traitement des jetons push dans ce texte n'a pas été vérifié).
- CNIL, listes AIPD requise / non requise — https://www.cnil.fr/fr/liste-traitements-aipd-requise ; https://www.cnil.fr/fr/liste-traitements-aipd-non-requise — via résultats de recherche.
- CNIL, recommandation journalisation (délib. 2021-122) — https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation — via résultats de recherche.
- DPF / pourvoi Latombe — https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework — via résultats de recherche.
- Expo, GDPR et sous-traitants — https://docs.expo.dev/regulatory-compliance/gdpr/ ; https://expo.dev/privacy/subprocessors — via résultats de recherche.
- Apple, App privacy details — https://developer.apple.com/app-store/app-privacy-details/ — **page consultée**.
- Cyber Resilience Act — https://commission.europa.eu/news-and-media/news/safer-and-more-secure-digital-products-2026-09-11_bg — via résultats de recherche.
- Liste complète et limites : `LEGAL_COMPLIANCE_REGISTER.md`, section 5.

---

## Addendum — état au 30/11/2026

> Complète le registre ; rien n'est retiré. À valider par le DPO.

| N° | Traitement | Statut |
| --- | --- | --- |
| T1 | Notifications push : nouvelle catégorie « résumé du matin » (`daily_digest`). Mêmes données (suivis, langue, fuseau, heures calmes), aucune donnée supplémentaire. Désactivable dans les réglages. | Implémenté |
| T2 | Préférences locales : ajout de l'état du parcours d'accueil, du thème de club Premium et de la date de la dernière proposition Premium. Restent sur l'appareil. | Implémenté |
| T8 | Abonnements Premium : **code présent, désactivé par défaut**, activation en production bloquée sans confirmation de conformité. RevenueCat reçoit un identifiant d'achat anonyme et les reçus du store. DPA à signer, transfert États-Unis à encadrer. | Bloqué par gate G15 |
| **T9** | **Publicité (AdMob)** — **code présent, désactivé par défaut**. Annonces non personnalisées ; même non personnalisées, le SDK accède au terminal (identifiants, adresse IP, données de diffusion, prévention de la fraude, plafonnement) : **consentement préalable requis dans l'UE (art. 82 loi I&L)**, recueilli par la CMP UMP de Google, avec lien « Choix publicitaires » dans les réglages. Google : rôle (sous-traitant ou responsable conjoint/indépendant) à qualifier. | Bloqué par gate G17 — **AIPD à réaliser avant activation** |

Conclusion §3.3 inchangée pour le périmètre actuel **sans** publicité ni Premium actifs. L'activation de T8 ou T9 déclenche la réévaluation prévue au point 3 (nouvelle analyse de seuil ; AIPD probable pour T9, des mineurs pouvant utiliser l'app).
