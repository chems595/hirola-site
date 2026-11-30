# Conformité App Store (Apple) et Google Play — PROJET FOOTBALL

> **AVERTISSEMENT** — Document rédigé par un assistant d'IA, **qui n'est pas avocat**. Il ne constitue pas un avis juridique ni une garantie d'acceptation par Apple ou Google. Les règles des stores changent fréquemment : **chaque point doit être revérifié sur les pages officielles à la date de chaque soumission**. **Validation par un professionnel du droit compétent (et par le DPO s'il est désigné) requise avant mise en production.**

| Champ | Valeur |
|---|---|
| Version | 0.1 (projet) — 29/11/2026 |
| Périmètre | MVP sans compte, sans publicité, sans analytics, notifications push, Sentry désactivé par défaut |
| Documents liés | `LEGAL_COMPLIANCE_REGISTER.md` (gates G1–G18), `DATA_PROTECTION_REGISTER.md`, `PRIVACY_POLICY_DRAFT.md`, `TERMS_OF_USE_DRAFT.md` |
| Sources | Liste en section 8 (date de consultation : 29/11/2026) |

Statuts : `À faire` · `En cours` · `À valider (juriste)` · `À valider (DPO)` · `À valider (produit)` · `Bloqué (dépendance externe)` · `N/A MVP (à réévaluer)`. **Aucun point n'est marqué « Fait » : aucune preuve n'a encore été produite.**

---

## 1. Prérequis communs aux deux stores (bloquants)

| # | Exigence | Statut | Preuve attendue |
|---|---|---|---|
| C1 | Gates G1 à G5 du registre levés (licences données, logos, photos, valeurs marchandes, données de joueurs) — sinon fonctionnalités/visuels retirés du build | Bloqué (dépendance externe) | Contrats ou PR de retrait + captures |
| C2 | Politique de confidentialité publiée à une URL publique, active, non géorestreinte, en HTML (pas de PDF), accessible aussi dans l'app | À faire | URL + capture in-app |
| C3 | CGU et mentions légales publiées et accessibles dans l'app | À faire | URL + capture |
| C4 | Statut de « trader » au sens de l'art. 30 DSA déclaré dans App Store Connect et Play Console (éditeur commercial → coordonnées publiques : adresse, téléphone, e-mail) | À faire | Capture des consoles |
| C5 | Build de production sans données de démonstration (refus backend vérifié) et sans SDK non déclaré (Sentry absent ou configuré conformément à la décision DPO) | En cours | Test + liste des dépendances natives du build |
| C6 | Aucune cote, aucun lien ou mention d'opérateur de paris (champs « odds/predictions » des API filtrés côté backend) | En cours | Test backend |
| C7 | Nom, icône, captures sans marque, logo ou photo de tiers non licenciés | À faire | Revue des assets |

---

## 2. Checklist Apple (App Store)

| # | Exigence | Référence | Application au produit | Statut |
|---|---|---|---|---|
| A1 | Lien vers la politique de confidentialité dans App Store Connect **et** dans l'app ; la politique décrit les données collectées, leurs usages, les tiers, la conservation/suppression et la façon de révoquer le consentement/demander la suppression | Guideline 5.1.1(i) | Lien dans Paramètres > « Confidentialité » | À faire |
| A2 | Pas de connexion exigée si l'app n'a pas de fonctionnalités significatives liées à un compte ; pas de données personnelles exigées pour fonctionner | 5.1.1(v) | MVP sans compte : conforme par conception — à vérifier sur le build | En cours |
| A3 | **Suppression de compte in-app** dès qu'une création de compte existe (si processus manuel : indiquer le délai et confirmer la fin) | 5.1.1(v) ; page Apple « Offering account deletion » | N/A au MVP ; obligatoire avec les comptes futurs | N/A MVP (à réévaluer) |
| A4 | Connexion tierce (Google) pour le compte principal → offrir un service équivalent répondant aux critères de 4.8 (Sign in with Apple le satisfait) | 4.8 | Prévu : Apple + Google + lien magique e-mail | N/A MVP (à réévaluer) |
| A5 | Notifications push : non requises pour utiliser l'app ; pas d'usage marketing sans consentement explicite et possibilité de désinscription ; aucune donnée sensible dans les notifications | 4.5.4 (texte à relire — non vérifié le 29/11/2026) | Écran explicatif puis permission système ; usage informationnel uniquement | À faire |
| A6 | Achats intégrés obligatoires pour débloquer des fonctionnalités/contenus ; abonnements auto-renouvelables d'au moins 7 jours, disponibles sur tous les appareils de l'utilisateur, apportant une valeur continue | 3.1.1, 3.1.2(a) | Premium futur via StoreKit/RevenueCat | N/A MVP (à réévaluer) |
| A7 | Propriété intellectuelle : pas de marques, œuvres protégées sans autorisation ; contenu de services tiers seulement si les conditions du service le permettent, **autorisation à fournir sur demande** | 5.2.1, 5.2.2 | Contrats de licence (données, logos, photos) à joindre aux notes de revue si demandé | Bloqué (dépendance externe) |
| A8 | Jeux d'argent : aucune fonctionnalité, aucun lien | 5.3 (non relu le 29/11/2026, texte tronqué) ; 1.4.5 | Aucune fonctionnalité de paris | En cours (C6) |
| A9 | Métadonnées : pas de marques de tiers dans le nom, le sous-titre, les mots-clés ; captures adaptées à un classement 4+ ; termes « For Kids » réservés à la catégorie Kids | 2.3.7, 2.3.8, 5.2.1 | Ne pas utiliser noms de ligues/clubs/compétitions en mots-clés sans licence | À valider (juriste) |
| A10 | **Privacy Manifest** (`PrivacyInfo.xcprivacy`) : `NSPrivacyTracking = false`, aucun domaine de tracking, types de données collectées alignés sur l'App Privacy, raisons des *required reason APIs* (dans Expo : `ios.privacyManifests` de la config) ; chaque SDK tiers listé par Apple doit embarquer son propre manifeste signé | Documentation « Describing use of required reason API » (rejet App Store Connect depuis le 01/05/2024) | Catégories probables à vérifier dans le rapport de confidentialité Xcode : UserDefaults (ex. raison CA92.1), FileTimestamp, SystemBootTime, DiskSpace — **à confirmer à partir du build réel**, ne pas recopier sans vérification | À faire |
| A11 | **App Privacy (« étiquettes nutritionnelles »)** remplie conformément au comportement réel | Page « App privacy details » | Voir section 4 | À faire |
| A12 | **Classification d'âge** : répondre au questionnaire actuel (tranches 4+, 9+, 13+, 16+, 18+ depuis 2025 ; questions « réseaux sociaux » obligatoires depuis septembre 2026 ; nouvelles déclarations « Shared Location » et « Dating and Relationships » disponibles depuis le 16/11/2026, **à compléter pour toutes les apps avant le 12/01/2027**) | 2.3.6 ; Developer News 24/07/2025, 09/07/2026, 02/11/2026 | Voir section 5 | À faire |
| A13 | Pas de catégorie Kids (non visée) | 1.3 | Catégorie « Sports » | À valider (produit) |
| A14 | SDK de build : vérifier l'exigence en vigueur à la date de soumission ; **à partir d'avril 2027, SDK iOS 27 requis** | Developer News 09/09/2026 | Vérifier la version d'Expo SDK/Xcode supportée | À faire |
| A15 | Déclaration de chiffrement à l'export (`ITSAppUsesNonExemptEncryption`) : HTTPS du système uniquement → a priori exempté ; à confirmer si une bibliothèque de chiffrement propre est ajoutée | Export compliance App Store Connect | — | À valider (juriste) |
| A16 | Statut de trader DSA (UE) | App Store Connect — Business | Voir C4 | À faire |
| A17 | Accessibilité : labels d'accessibilité (« Accessibility Nutrition Labels ») **facultatifs à ce jour**, Apple annonce qu'ils deviendront obligatoires sans date fixée | App Store Connect Help | Ne déclarer que les fonctionnalités réellement testées (VoiceOver, Larger Text, contraste…) | À faire |
| A18 | Expansion hors UE : lois d'âge américaines relayées par Apple (Texas SB 2420 : *Declared Age Range API*, *Significant Change API*) | Developer News 03/06/2026 | Restreindre les territoires à l'UE/EEE au lancement ; réévaluer avant les États-Unis | N/A MVP (à réévaluer) |
| A19 | Notes pour l'équipe de revue : app sans connexion ; explication des notifications ; source et licence des données ; absence de paris | App Review | Rédiger un texte standard | À faire |

---

## 3. Checklist Google Play

| # | Exigence | Référence | Application au produit | Statut |
|---|---|---|---|---|
| G1 | **Target API level** : les nouvelles apps et mises à jour doivent cibler **Android 16 (API 36)** depuis le 31/08/2026 ; règle récurrente « dans l'année suivant la dernière version majeure » → vérifier si une échéance API 37 a été publiée | Target API level requirements | Vérifier `targetSdkVersion` généré par Expo | À faire |
| G2 | Politique de confidentialité : lien dans la Play Console **et** dans l'app, URL active, publique, non géorestreinte, pas de PDF ; décrit accès, collecte, usage, partage, conservation et suppression | User Data policy | Voir C2 | À faire |
| G3 | **Formulaire Data safety** rempli même si peu de données ; cohérent avec la politique de confidentialité | Data safety | Voir section 4 | À faire |
| G4 | **Suppression de compte** (in-app + **ressource web** permettant de demander la suppression sans réinstaller l'app, déclarée dans Data safety) dès que l'app permet de créer un compte ; gel du compte non accepté comme alternative ; conservation résiduelle à divulguer | Account deletion requirements | N/A au MVP ; prévoir la page web dès la conception des comptes | N/A MVP (à réévaluer) |
| G5 | **Public cible et contenu** : déclarer les tranches d'âge visées ; si des enfants (moins de 13 ans) sont visés → politique Families applicable (SDK, publicité, données) | Families policy | Proposition : **13–15, 16–17, 18+** (pas de tranche < 13). Vérifier que l'app ne « s'adresse » pas principalement aux enfants (visuels, ton). | À valider (produit + juriste) |
| G6 | Déclaration **publicité** : « Ne contient pas d'annonces » | Ads declaration | Exact au MVP | À faire |
| G7 | **Classification du contenu (IARC)** | Questionnaire de classification | Voir section 5 | À faire |
| G8 | **Accès à l'app** : aucune connexion requise → toutes les fonctionnalités accessibles aux examinateurs | App access | — | À faire |
| G9 | Permissions minimales : `POST_NOTIFICATIONS` (demande à l'exécution sur Android 13+) et accès réseau ; **aucune** localisation, contacts, stockage étendu ; vérifier les permissions ajoutées automatiquement par les dépendances | Permissions policy | Revue du `AndroidManifest.xml` fusionné | À faire |
| G10 | Abonnements (futur) : Google Play Billing ; information claire sur prix, durée, renouvellement, essai gratuit et moyen de résilier/gérer l'abonnement | Subscriptions policy ; Payments policy | Premium futur | N/A MVP (à réévaluer) |
| G11 | Jeux d'argent : aucun contenu ou lien | Real-Money Gambling policy | C6 | En cours |
| G12 | Propriété intellectuelle et usurpation d'identité : pas de logos/marques de clubs ou ligues suggérant une affiliation officielle | Intellectual Property ; Impersonation | C1, C7 | Bloqué (dépendance externe) |
| G13 | Statut de trader DSA et vérification d'identité du compte développeur (organisation : D-U-N-S) | Play Console | C4 | À faire |
| G14 | Exigences techniques : prise en charge des pages mémoire 16 Ko pour les apps ciblant Android 15+ (exigence annoncée par Google — **non vérifiée le 29/11/2026**) ; affichage edge-to-edge | Android developers | Vérifier compatibilité Expo/React Native | À faire |
| G15 | Catégorie « Sports » ; si l'app est déclarée comme app d'actualités, respecter la politique News | News policy (non vérifiée) | Ne pas se déclarer « News » si pas d'articles | À valider (produit) |
| G16 | API *Play Age Signals* (juillet 2026) : facultative ; à évaluer pour les marchés imposant une vérification d'âge | Android Developers Blog | — | N/A MVP (à réévaluer) |

---

## 4. Réponses proposées — App Privacy (Apple) et Data safety (Google)

**Hypothèses strictes** (si l'une change, les réponses changent) : pas de compte ; favoris/langue/thème/fuseau stockés localement ; à l'activation des notifications, envoi au serveur de : jeton push, identifiant d'installation aléatoire, équipes/compétitions/matchs suivis, préférences de notification, langue, fuseau ; journaux serveur avec IP ; aucun SDK publicitaire ou analytics ; **Sentry absent ou désactivé dans le build** (variante en 4.3).

### 4.1 Apple — App Privacy (proposition)

« Collectez-vous des données depuis cette app ? » → **Oui**.

| Type de donnée Apple | Collecté ? | Données concrètes | Finalité | Lié à l'utilisateur ? | Tracking ? |
|---|---|---|---|---|---|
| Identifiers > **Device ID** | Oui | Identifiant d'installation aléatoire ; jeton push (identifiant de niveau appareil) | App Functionality | **Oui** (proposition prudente : Apple considère comme « liées » les données personnelles au sens des lois de protection des données) | Non |
| **Other Data** (Other Data Types) | Oui | Équipes/compétitions/matchs suivis ; préférences de notification ; langue ; fuseau horaire | App Functionality | Oui (associées à l'identifiant d'installation) | Non |
| Diagnostics > **Other Diagnostic Data** | Oui | Adresse IP et métadonnées techniques conservées dans les journaux serveur (Apple indique de déclarer l'IP selon son usage lorsqu'elle est conservée ; non requis si elle n'est pas conservée) | App Functionality (sécurité, disponibilité) | Oui (proposition prudente) | Non |
| Diagnostics > Crash Data / Performance Data | **Non** (MVP, Sentry absent/désactivé) | — | — | — | — |
| Contact Info, Location, User Content, Browsing/Search History, Purchases, Financial, Health, Contacts, Sensitive Info, Usage Data | Non | Favoris locaux **non** collectés (restent sur l'appareil) | — | — | — |

Points à valider : classement des favoris suivis en « Other Data » plutôt que « Usage Data > Product Interaction » (les deux sont défendables ; « Other Data » retenu car il s'agit de choix explicites de l'utilisateur et non de mesure d'usage) ; caractère « lié » ou non. Réponse « Tracking » : **Non** partout → pas d'invite App Tracking Transparency. **Statut : À valider (DPO).**

### 4.2 Google — Data safety (proposition)

| Question | Réponse proposée |
|---|---|
| Votre app collecte-t-elle ou partage-t-elle des types de données utilisateur requis ? | **Oui** |
| Toutes les données collectées sont-elles chiffrées en transit ? | **Oui** (HTTPS/TLS partout — à prouver par revue de configuration) |
| Méthode de création de compte | **Mon app ne permet pas de créer un compte** (MVP) |
| Proposez-vous un moyen de demander la suppression des données ? | **Oui** — bouton in-app « Supprimer mes données serveur » ; prévoir aussi une page web décrivant la procédure et un contact e-mail |
| Partage avec des tiers | **Aucun partage** au sens de Google : les transferts vers des prestataires agissant pour le compte de l'éditeur (hébergeur, service push) ne constituent pas un partage selon les définitions de Google — **définition à relire sur la page officielle (non consultée le 29/11/2026)** |

| Catégorie Google | Type | Collecté | Partagé | Traitement éphémère | Obligatoire/facultatif | Finalité |
|---|---|---|---|---|---|---|
| Device or other IDs | Identifiant d'installation, jeton push | Oui | Non | Non | **Facultatif** (uniquement si l'utilisateur active les notifications) | Fonctionnalité de l'app |
| App activity > **Other actions** | Équipes/compétitions/matchs suivis, préférences de notification | Oui | Non | Non | Facultatif | Fonctionnalité de l'app |
| Langue, fuseau horaire | Pas de catégorie dédiée identifiée ; proposition : inclure dans la description de « Other actions » ou ne pas déclarer séparément — **à valider** | — | — | — | — | — |
| Adresse IP (journaux serveur) | Google ne prévoit pas de type « adresse IP » en tant que tel ; à déclarer en « Approximate location » **uniquement** si l'IP sert à déduire une localisation (ce n'est pas le cas) — **à valider** | — | — | — | — | Sécurité |
| App info and performance > Crash logs / Diagnostics | **Non** au MVP (Sentry absent/désactivé) | — | — | — | — | — |
| Personal info, Financial info, Location, Messages, Photos, Contacts, Web browsing, Health | Non | — | — | — | — | — |

**Statut : À valider (DPO).**

### 4.3 Variante si Sentry est activé (opt-in validé)
- **Apple** : ajouter Diagnostics > **Crash Data** (et Performance Data si collectées) ; finalité App Functionality ; « Lié » : **Non** uniquement si aucun identifiant (installation, IP) n'est associé et que la désidentification est effective ; sinon Oui. Mettre à jour le Privacy Manifest (le SDK Sentry fournit son propre manifeste — à vérifier).
- **Google** : ajouter App info and performance > **Crash logs** et **Diagnostics**, facultatif, finalité « Fonctionnalité de l'app » (ou « Analyse » si utilisé pour des statistiques de stabilité) ; non partagé (prestataire).

### 4.4 Variantes futures (ne pas déclarer avant implémentation)
- Comptes : Contact Info > Email ; Identifiers > User ID ; Google : Personal info > Email, Account management ; URL web de suppression de compte.
- Abonnements : Purchases > Purchase History ; Google : Financial info > Purchase history.
- Publicité : refonte complète + ATT + CMP + AIPD (gate G17).

---

## 5. Classification d'âge proposée

| Store | Réponses clés proposées | Résultat attendu (non garanti) |
|---|---|---|
| Apple (questionnaire 2025–2026) | Violence, contenu sexuel, langage, drogues/alcool/tabac, horreur, thèmes médicaux : **Aucun** ; jeux d'argent réels et simulés : **Non** ; concours : **Non** ; accès Web non restreint : **Non** (ne pas intégrer de navigateur généraliste ; liens externes ouverts dans le navigateur système — à vérifier) ; contenu généré par les utilisateurs / messagerie / fonctionnalités de réseau social : **Non** ; publicité : **Non** ; Shared Location : **Non** ; Dating and Relationships : **Non** | **4+** — sous réserve que les photos/logos sous licence n'affichent pas de contenu sensible (ex. publicité pour l'alcool sur des maillots — à considérer) |
| Google (IARC) | Catégorie : app de référence/actualités/sport ; aucune violence, aucun jeu d'argent, aucune interaction entre utilisateurs, aucun partage de localisation, aucun achat numérique au MVP | Classification « Tout public » attendue (PEGI 3 / USK 0 / ESRB Everyone) — attribuée par l'IARC, non garantie |

Rappel : la **classification d'âge** du store est distincte du **public cible** déclaré (Google) ; le produit vise « tout public » avec des mineurs de 13–17 ans possibles et ne vise pas spécifiquement les moins de 13 ans. **Statut : À valider (produit + juriste).**

---

## 6. Éléments de fiche store à préparer

| Élément | Exigences / points d'attention | Responsable | Statut |
|---|---|---|---|
| Nom de l'app (Apple ≤ 30 caractères) / titre (Google ≤ 30 caractères) | Nom définitif après recherche d'antériorités (gate G10) ; « PROJET FOOTBALL » est un nom de code ; pas de marque de tiers | Direction + juriste | À faire |
| Sous-titre (Apple) / description courte (Google ≤ 80 caractères) | Pas de « officiel », pas de nom de ligue/club non licencié | PO | À faire |
| Description longue (FR, EN…) | Fidèle aux fonctionnalités réelles ; mentionner la source des données (« fournies par des tiers »), l'absence de paris ; ne pas promettre du « temps réel » si latence | PO + juriste | À faire |
| Mots-clés (Apple, 100 caractères) | Aucune marque de tiers sans autorisation | PO | À faire |
| Icône (Apple 1024×1024 ; Google 512×512) | Création originale, sans ballon/logo protégé de tiers, droits cédés par le graphiste (contrat de cession) | Design + juriste | À faire |
| Captures d'écran et vidéos | Données **fictives** ou sous licence clairement marquées si nécessaire ; **aucun logo, photo ou marque non licenciés** ; formats en vigueur (Apple annonce de nouveaux formats, dont iPhone Duo à partir d'avril 2027 — à vérifier) | Design | À faire |
| Image de présentation (Google 1024×500) | Mêmes règles | Design | À faire |
| URL de support | Page web publique avec moyen de contact | PO | À faire |
| URL politique de confidentialité | C2 | Juriste | À faire |
| URL marketing (facultative) | — | PO | À faire |
| Contact développeur / trader | E-mail, téléphone, adresse (affichés publiquement dans l'UE) | Direction | À faire |
| Catégorie | Sports | PO | À valider (produit) |
| Pays/territoires | UE/EEE au lancement (cf. R31) | Direction | À valider (juriste) |
| Prix | Gratuit (MVP) | Direction | À faire |
| Notes de revue | Voir A19 | PO | À faire |
| Mentions de droits d'auteur (Apple « Copyright ») | « © [année] [À COMPLÉTER : éditeur] » — ne pas revendiquer les données de tiers | Juriste | À faire |

---

## 7. À revérifier à la date de chaque soumission

1. **Apple** : texte en vigueur des App Review Guidelines (dernière mise à jour connue : 16/10/2026) et page « Upcoming requirements » ; version minimale de SDK/Xcode ; questionnaire d'âge (nouvelles déclarations dues au 12/01/2027) ; liste des SDK tiers exigeant un manifeste signé ; catégories de *required reason APIs* ; règles UE (DMA, ATT dans l'UE — mise à jour du 16/09/2026 non analysée) ; statut des labels d'accessibilité.
2. **Google** : niveau d'API cible exigé ; politiques « Upcoming new policies » ; formulaire Data safety (catégories/définitions) ; Families et public cible ; politique abonnements ; exigences techniques (16 Ko, edge-to-edge).
3. **Cohérence produit ↔ déclarations** : liste des SDK natifs réellement présents dans le build (ex. `npx expo config --type introspect`, rapport de dépendances), permissions Android fusionnées, rapport de confidentialité Xcode, absence de Sentry ou configuration conforme, absence de données démo, absence de logos/photos non licenciés.
4. **Juridique** : statut du DPF (pourvoi Latombe devant la CJUE) ; textes français sur les mineurs (loi du 24/08/2026 et décisions/décrets associés) ; loi n° 2026-725 du 3/08/2026 (données de match) ; avancement de la proposition de *Digital Fairness Act* ; doctrine CNIL (applications mobiles, traceurs).
5. **Documents** : politique de confidentialité et CGU à jour (version, date) et liens fonctionnels.

---

## 8. Sources (consultées le 29/11/2026)

| Source | URL | Mode |
|---|---|---|
| Apple — App Review Guidelines | https://developer.apple.com/app-store/review/guidelines/ | Page lue (texte tronqué après 5.2.5 : 5.3 et suivantes non lues) |
| Apple — Developer News (mises à jour âge 09/07/2026 et 02/11/2026 ; guidelines 16/10/2026 ; SDK iOS 27 en avril 2027 ; Texas 03/06/2026 ; ATT UE 16/09/2026) | https://developer.apple.com/news/ | Page lue (partiellement) |
| Apple — App privacy details | https://developer.apple.com/app-store/app-privacy-details/ | Page lue |
| Apple — Offering account deletion in your app ; guideline 5.1.1(v) | https://developer.apple.com/support/offering-account-deletion-in-your-app ; https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion | Résultats de recherche |
| Apple — Age Rating Updates (24/07/2025) | https://developer.apple.com/news/upcoming-requirements?id=07242025a | Résultats de recherche |
| Apple — Required reason API | https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api | Résultats de recherche |
| Apple — Accessibility Nutrition Labels | https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels | Résultats de recherche |
| Google — Target API level | https://developer.android.com/google/play/requirements/target-sdk ; https://support.google.com/googleplay/android-developer/answer/11926878 | Résultats de recherche (support.google.com inaccessible) |
| Google Play — Account deletion | https://support.google.com/googleplay/android-developer/answer/13327111 | Résultats de recherche (page inaccessible) |
| Google Play — Data safety | https://support.google.com/googleplay/android-developer/answer/10787469 | **Non consultée** (domaine inaccessible) |
| Google Play — Families | https://support.google.com/googleplay/android-developer/answer/9893335 | Résultats de recherche |
| Google Play — Subscriptions | https://support.google.com/googleplay/android-developer/answer/9900533 | Résultats de recherche |
| Google Play — User Data | https://support.google.com/googleplay/android-developer/answer/10144311 | Résultats de recherche |
| Google — Play Age Signals API (07/2026) | https://android-developers.googleblog.com/2026/07/google-play-age-signals-api-safer-experiences.html | Résultats de recherche |
| Expo — GDPR, sous-traitants | https://docs.expo.dev/regulatory-compliance/gdpr/ ; https://expo.dev/privacy/subprocessors | Résultats de recherche |

---

## Addendum — état au 30/11/2026

> Les réponses du §4 restent valables **tant que la publicité et Premium sont désactivés** (réglage par défaut). Dès qu'ils sont activés dans un build soumis, appliquer ce qui suit (à revérifier sur la documentation des stores à la date de soumission).

**Si la publicité est activée (AdMob, non personnalisée)**

- Google Play — déclaration publicité : **« Contient des annonces »** (G6 change). Data safety : déclarer les données collectées et partagées par le SDK Google Mobile Ads (identifiants d'appareil, données d'interaction avec les annonces, diagnostics) pour publicité et prévention de la fraude, selon la documentation Google en vigueur.
- Apple — App Privacy : déclarer les catégories collectées par le SDK (identifiants, données d'usage, diagnostics) **sans** « suivi » (tracking) puisque les annonces ne sont pas personnalisées et que l'IDFA n'est pas demandé. **Ne pas** afficher l'invite ATT tant qu'il n'y a pas de suivi. Inclure le manifeste de confidentialité fourni par le SDK.
- Classification d'âge : répondre **« Oui »** à la question publicité (Apple) ; contenu publicitaire limité à `PG` dans le code et catégories sensibles bloquées dans la console AdMob.
- Identifiants AdMob réels requis (`ADMOB_IOS_APP_ID`, `ADMOB_ANDROID_APP_ID`, `EXPO_PUBLIC_ADMOB_BANNER_ID`) ; à défaut, le build utilise les identifiants **de test** Google, à ne jamais publier.

**Si Premium est activé (A6, G10)**

- Produits à créer dans App Store Connect et Google Play Console (mensuel, annuel, achat unique « sans pub à vie »), reliés à RevenueCat (entitlements `premium` et `no_ads`).
- Présents dans l'app : bouton « Restaurer mes achats », lien « Gérer mon abonnement », texte de renouvellement automatique, lien vers les conditions. Manquent : CGV validées et URL publique des conditions et de la politique de confidentialité.
- Fournir à la revue Apple un compte bac à sable et des notes expliquant où se trouve l'offre (Réglages → Premium).
