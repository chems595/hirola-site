# PROJET FOOTBALL — Publicité, paiements, consentement et cadre légal

- **Date de rédaction** : 29 novembre 2026
- **Périmètre** : app Expo SDK 58 / React Native 0.88 (iOS, Android) + Web (react-native-web), backend Node ; audience FR/UE puis international ; mineurs possibles (13-17 ans) ; pas de compte utilisateur ; aucun SDK pub/analytics intégré aujourd'hui ; paris et cotes exclus définitivement.
- **Statut** : document de recherche, **pas un avis juridique**. Les points marqués « à valider » doivent être revus par un juriste (droit de la consommation, RGPD) avant lancement.

## Légende

| Marque | Signification |
|---|---|
| **[F]** | Fait sourcé (référence `[Sn]` vers la liste de sources en fin de document) |
| **[A]** | Analyse / recommandation de l'auteur, déduite des faits |
| **[NV]** | Non vérifié : chiffre ou affirmation trouvé uniquement dans une source secondaire peu fiable, ou non confirmé sur la page officielle pendant cette session |

**Méthode et limites.** Les pages officielles ont été lues directement quand le réseau de la session le permettait (developer.apple.com, platform.claude.com, registre npm). Beaucoup d'autres domaines (support.google.com, cnil.fr, eur-lex, revenuecat.com, appodeal.com, docs.expo.dev, android-developers.googleblog.com) étaient **bloqués par le réseau de la session** : leurs informations proviennent d'extraits de moteur de recherche (« via recherche ») et sont à reconfirmer sur la page avant toute décision engageante. La liste complète figure en section 7.

---

## Synthèse exécutive

1. **Réseau pub mobile recommandé : Google AdMob seul au lancement**, via `react-native-google-mobile-ads` 17.4.0 (config plugin Expo, UMP intégré, réglage d'âge `TEEN`), puis **médiation AdMob en bidding** (AppLovin, Unity, Meta…) une fois le volume établi. [A]
2. **Web** : AdSense (ou Ad Manager) avec le message RGPD certifié TCF de Google « Confidentialité et messages » ; le SDK mobile **ne fonctionne pas sur le web**. [F][A]
3. **Consentement obligatoire avant toute pub dans l'EEE/UK/Suisse** : CMP certifiée Google / IAB TCF v2.2 (UMP sur mobile), refus aussi simple qu'accepter (CNIL), prompt ATT sur iOS si suivi, aucune pub personnalisée pour les mineurs identifiés, catégories paris/jeux d'argent et alcool bloquées. **AIPD avant lancement.** [F][A]
4. **eCPM** : les chiffres publics sont épars, souvent issus du jeu mobile et non datés ; retenir des **fourchettes larges** (section 2) et recaler dès les premières semaines sur les rapports réels. [A]
5. **Paiements** : Apple 30 % / 15 % (Small Business Program et abonnements après 1 an), **UE depuis le 1er oct. 2026 : 26 % / 15 %** ; Google Play (US/UK/EEE depuis le 30 juin 2026) : **10 % de service + 5 % de facturation Play**, soit environ 15 % en pratique. [F]
6. **RevenueCat** : gratuit jusqu'à 2 500 $ de MTR par mois, puis 1 % du MTR. [F via recherche]
7. **Coûts fixes minimaux** : Apple 99 $/an + Google 25 $ une fois ; EAS, Sentry, PostHog, UMP disponibles en offres gratuites ; IA « résumé » : quelques dollars par mois si les résumés sont générés une fois par match puis mis en cache. [F][A]

---

## 1. Réseaux publicitaires

### 1.1 Google AdMob (mobile) — recommandé

**Ouverture de compte et prérequis**
- L'app doit être publiée et liée à sa fiche Google Play / App Store. AdMob s'appuie sur le site web « développeur » de la fiche store pour vérifier `app-ads.txt` ; le robot n'utilise que le nom d'hôte. [F, S7]
- Une nouvelle app ou un compte réactivé peut passer par un **examen « app readiness »** avec **diffusion limitée** pendant l'examen (souvent 2-3 jours selon Google). Des développeurs signalent que l'association au store n'est possible qu'une fois l'app en piste « Production ». [F, S7 ; témoignage forum = NV]
- **Analyse** : comme les nouveaux comptes Play personnels doivent faire un test fermé avec au moins 12 testeurs pendant 14 jours avant la production (S46), prévoir ce délai **avant** que la pub ne génère du revenu. [A]

**Seuils de paiement et frais**
- Seuil de paiement **100 $ USD** pour un compte en USD ; paiement vers le 21 du mois ; seuils calculés sur la page « historique des paiements », pas sur les revenus estimés ; report au mois suivant sous le seuil. [F, S4]
- Euro : AdSense publie **70 €** (vérification 10 €). La ligne EUR de la page AdMob n'a pas pu être lue : très probablement identique (même système de paiement Google), **[NV]** pour AdMob. [F pour AdSense, S5]
- Aucun frais d'inscription. Google **ne publie pas** de partage de revenus AdMob officiel (pas de pourcentage AdMob trouvé). Pour AdSense, Google a scindé en 2023 le partage en part « acheteur » et part « vendeur », sans changement de revenus attendu selon lui. [F, S20]

**Contraintes**
- **Trafic invalide** : cliquer sur ses propres annonces, encourager les clics ou placer les annonces de façon à provoquer des clics accidentels est interdit. Google peut désactiver un compte et **retenir tous les revenus non versés** en cas de trafic invalide. Utiliser exclusivement les **annonces de test** en développement. [F, S6]
- **Placement (iOS, guideline 2.5.18)** : pub uniquement dans le binaire principal (pas dans widgets, notifications, extensions, watchOS) ; annonces adaptées à la classification d'âge ; **interstitiels clairement identifiés avec un bouton de fermeture facile à trouver** ; l'utilisateur doit pouvoir **signaler une annonce inappropriée** ; pas de ciblage fondé sur des données sensibles. [F, S38]
- **Analyse produit** : pour une app de scores en direct, éviter les interstitiels pendant le suivi d'un match ou à l'ouverture d'une notification de but : risque de clics accidentels et de mauvaise expérience. Préférer bannière ancrée et natif dans les listes de matchs ; interstitiel au plus à une transition calme (ex. sortie d'une fiche match), avec plafond de fréquence ; rewarded seulement pour une contrepartie explicite (ex. « une journée sans pub »). [A]

**Compatibilité Expo / React Native (vérifiée sur le registre npm le 29/11/2026)**
- `react-native-google-mobile-ads` **17.4.0**, publiée le **21 octobre 2026**. Elle embarque Google Mobile Ads SDK iOS 13.10.0 et Android 25.5.0, ainsi que UMP iOS 3.1.0 et Android 4.0.0. [F, S1]
- Prérequis v17 : **React Native ≥ 0.86 et Nouvelle Architecture** ; iOS 15.1+ ; Android API 24+. Expo SDK 58 embarque RN **0.88.1** (et le projet est en 0.88.1), donc c'est compatible. [F, S1, S2]
- **Config plugin Expo intégré** (`app.plugin.js`) : clés `androidAppId`, `iosAppId`, `delayAppMeasurementInit`, `optimizeInitialization`, `optimizeAdLoading`, `skAdNetworkItems`, `userTrackingUsageDescription`, `androidSdk`. [F, S1]
- **Nécessite un development build** (`npx expo install react-native-google-mobile-ads expo-dev-client`), car le README indique « the module does not run in Expo Go ». [F, S1]
- **Pas de support web** : le paquet enveloppe les SDK natifs iOS/Android et ne contient aucune implémentation `.web`. Il faut une implémentation web séparée (balise AdSense/GPT dans un composant `*.web.tsx`). [F pour le contenu du paquet, S1 ; A pour la solution]
- API utiles : `AdsConsent.gatherConsent()`, `showPrivacyOptionsForm()`, `getTCString()` (UMP) ; `RequestConfiguration.ageRestrictedTreatment` = `CHILD` / `TEEN` / `UNSPECIFIED`, qui remplace les options dépréciées `tagForChildDirectedTreatment` et `tagForUnderAgeOfConsent` ; `maxAdContentRating` (G, PG, T, MA). [F, S1, S10]
- Médiation : adaptateurs publiés sous `@react-native-google-mobile-ads/*`, par exemple `@react-native-google-mobile-ads/facebook` 17.4.0 pour Meta. [F, S3]

### 1.2 AppLovin MAX
- Plugin officiel `react-native-applovin-max` **9.6.0** (juin 2026), Android et iOS. [F, S3]
- Paiement mensuel dès **100 $** cumulés, en **NET 15** (vers le 15 du mois suivant), via Tipalti (virement, ACH, chèque, PayPal ; certains moyens ont des frais ou minimums propres). [F, S14]
- **Analyse** : MAX est un médiateur concurrent d'AdMob. Utiliser les deux comme médiateurs serait redondant. Pour une app non-jeu, démarrer avec AdMob et ajouter AppLovin **comme source de bidding dans la médiation AdMob** est plus simple. MAX ne fournit pas non plus de pub web. [A]

### 1.3 Unity LevelPlay (ex-ironSource)
- Plugin React Native `ironsource-mediation` **3.2.0** (déc. 2025). [F, S3]
- Les conditions Unity Advertising ont été mises à jour le **30 juin 2026** pour refléter **l'arrêt d'ironSource Ads** ; Unity peut fixer un seuil minimal de paiement par compte. [F, S15]
- Paiement en **NET 60**, minimum de 100 $ dans l'exemple du support Unity (une ancienne doc Unity Ads mentionne 10 000 $ : incohérence, **[NV]**). Retards de paiement LevelPlay signalés sur le forum en octobre 2026 (anecdotique, [NV]). [F, S15]
- **Analyse** : orienté jeux, cycle de paiement long. Pas prioritaire pour une app de scores. [A]

### 1.4 Meta Audience Network
- Remplissage **uniquement par bidding** (pas de CPM manuel ni de waterfall) ; disponible seulement pour les apps distribuées sur App Store / Google Play ; paiements soumis à la double authentification et à un « finance admin » configuré. [F, S16]
- Seuil de paiement de 100 $ : une seule source tierce, **[NV]**. [S16]
- **Analyse** : à ajouter seulement via l'adaptateur de médiation AdMob. Sa valeur dépend fortement de la personnalisation, donc elle sera faible en UE sans consentement et nulle pour les mineurs. [A]

### 1.5 Amazon Publisher Services (APS / UAM / TAM)
- APS est décrit par la documentation Unity LevelPlay comme un **programme sur invitation** ; UAM (Amazon gère la demande) et TAM (contrats SSP du publisher) nécessitent une intégration SDK ou balise. [F, S17]
- Amazon a annoncé en mai 2026 un « Mobile SDK bridge » ouvert à des enchérisseurs tiers. [F, S17]
- **Analyse** : hors de portée au lancement (invitation, volume). [A]

### 1.6 Prebid / ventes directes
- **Analyse** : Prebid Mobile / Prebid.js sont open source mais demandent un serveur Prebid (hébergé ou opéré), un ad server (en général Google Ad Manager) et des contrats SSP. Les ventes directes (sponsoring d'un club, d'un média, d'une marque d'équipement) passent par Ad Manager. Ces deux options ne sont pertinentes qu'avec une audience établie. Aucun tarif public n'a été relevé. [A]
- **Garde-fou** : dans le sponsoring direct, **refuser tout annonceur de paris ou d'alcool** (voir section 3.7). [A]

### 1.7 Web : AdSense, Ad Manager et alternatives
- **AdSense** : seuil de paiement 70 € / 100 $ (S5) ; message RGPD intégré dans l'onglet « Confidentialité et messages », **certifié TCF** (S11, S70). L'éligibilité AdSense (site propre avec contenu, titulaire majeur) relève de la connaissance générale, **[NV]** cette session.
- **Google Ad Manager** : version gratuite pour petits éditeurs (Ad Manager 360 sur contrat). Plafonds d'impressions de la version gratuite contradictoires selon les sources (ex. 150 M/mois hors vidéo), **[NV]**. Selon des sources tierces, un compte AdSense est requis. [S18]
- **Alternatives (sites à fort trafic)** : Raptive à partir de 25 000 pages vues/mois ; Mediavine Journey à partir de 1 000 sessions/mois (depuis le 15/01/2026) ; Mediavine principal autour de 50 000 sessions ; Ezoic contradictoire (« plus de limite » contre 250 000). Toutes ces données sont secondaires, **[NV]**. [S19]
- **Analyse** : ces régies sont conçues pour des sites éditoriaux (WordPress) plus que pour une SPA react-native-web. Pour le web, commencer avec AdSense via un composant web dédié, puis Ad Manager + Prebid si le trafic web devient significatif. [A]

### 1.8 Tableau comparatif

| Réseau | Plugin RN / Expo | Web | Seuil de paiement | Délai | Remarques |
|---|---|---|---|---|---|
| AdMob | `react-native-google-mobile-ads` 17.4.0, config plugin, dev build | Non | 100 $ (USD) [F] ; 70 € [F AdSense / NV AdMob] | vers le 21 du mois [F] | UMP intégré ; contrôle des catégories ; médiation |
| AppLovin MAX | `react-native-applovin-max` 9.6.0 | Non | 100 $ [F] | NET 15 [F] | Médiateur concurrent |
| Unity LevelPlay | `ironsource-mediation` 3.2.0 | Non | 100 $ (exemple) [F] / incohérences [NV] | NET 60 [F] | Orienté jeux |
| Meta AN | via adaptateur AdMob 17.4.0 | Non | 100 $ [NV] | n.d. | Bidding seul |
| Amazon APS | via adaptateurs | Oui (TAM/UAM web) | n.d. | n.d. | Sur invitation [F] |
| AdSense | — | Oui | 70 € / 100 $ [F] | mensuel | Message TCF Google |
| Ad Manager | — | Oui (+ apps) | n.d. | n.d. | Gratuit petits éditeurs [NV] |

---

## 2. eCPM / CPM indicatifs publics

> **Avertissement** : ce sont des **moyennes indicatives publiques**, pour la plupart (a) issues du **jeu mobile**, (b) agrégées par des intermédiaires (blogs de médiation, calculateurs), (c) parfois non datées. Une source note qu'au 20/10/2026 elle n'a trouvé **aucun tableau public complet par pays pour 2026**, le plus récent datant de septembre 2024 (S21/S24). Les eCPM réels d'une app de scores (sessions courtes, audience jeune, part importante de trafic UE sans consentement) peuvent être nettement différents. **Recaler sur les rapports AdMob dès le premier mois.** [A]

### 2.1 Données relevées (avec source et date)

| Source | Période | Zone / OS | Bannière | Natif | Interstitiel | Rewarded |
|---|---|---|---|---|---|---|
| Business of Apps (via Liftoff) [S25] | 2024, global | tous OS | 2,80 $ | 3,30 $ | 4,80 $ | 10,50 $ |
| MonetizeMore [S26] | janv. 2026 | iOS (global) | 0,50–2,50 $ | 2,50–3,80 $ (global) | 3–8 $ | — |
| Choicely [S27] | 2026 | global | 0,50–1,50 $ | — | 5–8 $ | 10–20 $+ |
| appadrevenue.com [S21] | 2026 | Tier 1 (US, UK, CA, AU), AdMob | 0,75 $ | — | 9,00 $ | ≈ 2× interstitiel |
| Tenjin 2026 (via progamespoint) [S31] | 2026 | US Android / iOS | 1,22 $ / 1,30 $ | — | 10,11 $ / 9,64 $ | 16,49 $ / 19,63 $ |
| dipakbadaila.com.np [S22] | **non daté** [NV] | US iOS / Android | 0,40 $ / 0,60 $ | — | 13,00 $ / 12,30 $ | 17,30 $ / 13,20 $ |
| Appodeal (Q4 2024) [S23, via recherche] | oct.-déc. 2024 | US iOS | — | — | — | 24,39 $ |
| Playwire [S28] | 2026 | Tier 1 (France incluse) | 0,50–1,50 $ | — | 5–8 $ | 15–30 $ |
| Autre classement (cité via S28) | 2026 | France en Tier 2 : indice 0,35–0,60× US | — | — | — | — |
| Appodeal sept. 2024 (via Moonetix) [S24] | sept. 2024 | Allemagne / France (colonne non identifiée) | — | — | — | 11,42 $ / 10,19 $ [NV] |
| Appodeal juil.-sept. 2024 (via relaydle) [S24] | T3 2024 | Allemagne / France, tous formats | moyenne 7,02 $ / 5,17 $ [NV] | | | |
| MAF.ad [S29] | ancien, non daté [NV] | EAU, iOS + Android | 0,12 $ | — | 3,95 $ | 14,55 $ |
| dipakbadaila [S22] | non daté [NV] | EAU iOS | — | — | ≈ 5,00 $ | ≈ 23,50 $ |
| Arabie saoudite, Égypte, Maroc, Algérie, Tunisie | — | — | **aucune donnée publique fiable trouvée** | | | |

Tendances qualitatives :
- **Ordre des formats** : rewarded > interstitiel > natif > bannière, confirmé par TopOn H1 2025, Appodeal et la plupart des sources. [F, S23, S32]
- **iOS vs Android** : iOS est plus élevé en Amérique du Nord et en Europe ; Android se comporte bien en APAC/LATAM (Appodeal). Écart iOS/Android sur le rewarded dans le Golfe : 3,2× selon MAF.ad (**[NV]**). [F, S23, S29]
- **T2 2026** : les interstitiels et rewarded iOS ont le plus progressé (Bidlogic, en % uniquement, pas de valeur en $). [F, S30]

### 2.2 Fourchettes retenues pour la modélisation (hypothèses de travail)

Ces fourchettes sont **bornées par les valeurs sourcées ci-dessus**. Le choix des bornes est une analyse [A] : on prend la borne basse des sources « Tier 1 » pour la France/UE, car le trafic UE comprend une part sans consentement et la France est parfois classée Tier 2.

| Zone | Bannière | Natif | Interstitiel | Rewarded | Base |
|---|---|---|---|---|---|
| **US** iOS | 0,40–1,30 $ | 2,50–3,80 $ (global) | 9,6–13 $ | 17–19,6 $ | S22, S26, S31 |
| **US** Android | 0,60–1,22 $ | idem | 10,1–12,3 $ | 13,2–16,5 $ | S22, S31 |
| **France / UE** (consentement) | 0,50–1,50 $ | ≈ 2,50–3,30 $ (global) | 5–8 $ | 10–15 $ (borne haute Tier 1 de 30 $ jugée optimiste) | S25, S26, S27, S28 |
| **France / UE sans consentement** | très inférieur, voire **aucune annonce** si pas de consentement « stockage/accès » (voir 2.4) | | | | S12 |
| **Moyen-Orient (Golfe)** | ≈ 0,12 $ (EAU) | — | ≈ 4–5 $ (EAU) | ≈ 14,5 $ (EAU, tous OS) à 23,5 $ (EAU iOS) | S22, S29, **[NV]** |
| **Afrique du Nord** | aucune valeur publique fiable : **ne pas modéliser de chiffre** avant d'avoir des données réelles | | | | — |

**Analyse** : pour un plan financier prudent, utiliser la **borne basse** (bannière et natif surtout) et un taux de remplissage inférieur à 100 %. Le rewarded n'a de sens que si une contrepartie claire existe ; sinon son volume sera marginal. [A]

### 2.3 Effet de l'ATT sur iOS
- Taux d'opt-in ATT moyen (Adjust) : **38 % au T1 2026**, contre 35 % au T1 2025. [F, S33]
- AppsFlyer : **40 %** parmi les utilisateurs qui voient la demande, **30 %** si l'on compte ceux qui ont bloqué le suivi au niveau système. [F, S34]
- Singular indique 9,99 % au T2 2026 avec une méthode différente (base clients Singular), donc pas comparable. [F, S35]
- La sous-catégorie « Sports » à 50 % (T2 2025, Adjust) est une catégorie de **jeux**, pas d'apps de scores. [F, S33]
- **Analyse** : sans opt-in, l'IDFA est indisponible. Les annonces restent servies (contextuelles ou à signaux limités) mais à eCPM réduit. Pour les mineurs, **ne pas afficher le prompt ATT** est cohérent avec l'absence de personnalisation (section 3.4) et évite une demande inutile. [A]

### 2.4 Effet de l'absence de consentement dans l'UE
- Google : sans CMP certifiée, seul le trafic passant par une CMP certifiée est éligible aux **annonces personnalisées** ; sinon, éventuellement **annonces non personnalisées ou « limitées »** quand c'est pris en charge. [F, S11]
- Google (AdSense) : si le consentement au stockage / accès aux informations de l'appareil (finalité 1 du TCF) manque, **la requête est abandonnée et aucune annonce n'est servie**, sauf mode « annonces limitées ». [F, S12]
- Chiffrages publics de l'impact : uniquement des sources intéressées (Usercentrics : utilisateurs consentants environ 50 % plus rentables **aux US** ; Adnimation : −43 % de CPM sans CMP). **[NV]**, à ne pas utiliser comme hypothèse. [S36]
- **Analyse** : modéliser l'UE avec un **taux de consentement inconnu** (scénarios, par exemple 40 / 60 / 80 %, purement hypothétiques) et des eCPM « sans consentement » fortement réduits. Mesurer ensuite le consentement réel via UMP. [A]

---

## 3. Consentement et droit

### 3.1 Google UMP / CMP certifiée IAB TCF v2.2 (EEE, UK, Suisse)
- Depuis le **16 janvier 2024** (EEE, UK) et le **31 juillet 2024** (Suisse), les éditeurs AdMob, AdSense et Ad Manager doivent utiliser une **CMP certifiée Google intégrée au TCF** pour diffuser des annonces personnalisées. Google prend en charge le **TCF v2.2**. [F, S11]
- Les messages « Confidentialité et messages » de Google (AdMob, AdSense, Ad Manager) sont **certifiés**. Toute CMP certifiée de la liste Google, mise à jour chaque semaine, est aussi acceptée. [F, S11, S70]
- Google ne vérifie pas la conformité complète de la CMP au droit applicable : **la responsabilité RGPD reste celle de l'éditeur**. [F, S11]
- **Mise en œuvre [A]** :
  1. Au démarrage : `AdsConsent.gatherConsent()` (UMP) **avant** `mobileAds().initialize()` et avant toute requête pub.
  2. Afficher un accès permanent « Gérer mes choix pub » (`showPrivacyOptionsForm()`) dans Réglages.
  3. Configurer le message UMP avec un bouton « Refuser » au premier niveau (voir 3.5).
  4. Sur iOS, Google recommande de chaîner UMP puis ATT (comportement UMP à confirmer en console AdMob, **[NV]**).

### 3.2 ATT iOS
- Guideline 5.1.2(i) : « You must receive explicit permission from users via the App Tracking Transparency APIs to track their activity. » L'app ne peut pas conditionner une fonctionnalité ou une contrepartie à l'activation du suivi. [F, S38]
- La clé `NSUserTrackingUsageDescription` (Info.plist) est obligatoire pour appeler `requestTrackingAuthorization`. Le plugin AdMob expose `userTrackingUsageDescription`, et `expo-tracking-transparency` 58.1.0 existe pour Expo 58. [F, S1, S3 ; contenu de la doc Apple ATT non lisible dans la session, S42]
- **Analyse** : si l'app ne fait **aucun suivi** au sens d'Apple (pas d'IDFA, annonces non personnalisées uniquement), on peut ne pas afficher le prompt ATT. C'est la configuration la plus simple pour une audience incluant des mineurs. Si le prompt est affiché, il doit être cohérent avec l'App Privacy (« Data Used to Track You »). [A]

### 3.3 Google Play Families / « Designed for Families » et mineurs
- Si l'audience cible déclarée dans la Play Console **ne comprend que des enfants**, il faut n'utiliser que des **SDK pub autocertifiés Families**, et AdMob sert alors automatiquement des annonces conformes. [F, S13]
- **Audience mixte (enfants + plus âgés)** : il faut un **écran neutre de vérification d'âge**, et les annonces montrées aux enfants doivent venir exclusivement de SDK autocertifiés, en mode non personnalisé. Pour les requêtes enfants ou d'âge inconnu, AdMob demande `setTagForChildDirectedTreatment(true)` et `max_ad_content_rating = G`. [F, S13]
- Le programme d'autocertification des SDK était indiqué « fermé aux nouveaux candidats » sur une version de la page. [F, S13, statut 2026 non confirmé : NV]
- **Analyse** : la politique Families vise les **enfants (moins de 13 ans)**. Si la cible déclarée est **13+** (13-15, 16-17, 18+), la politique Families ne s'applique pas en tant que telle, mais restent applicables les protections ados de Google (3.4), le RGPD et le DSA. **Ne pas cocher de tranche de moins de 13 ans** sauf décision produit explicite : cela imposerait Families et COPPA. [A]

### 3.4 Protections ados de Google et réglages SDK
- Politique Google « Ad-serving protections for teens » : pour les comptes Google âgés de moins de 18 ans, **pas de personnalisation** et catégories sensibles restreintes. Selon la page AdMob d'août 2022, jeux d'argent / casino, alcool, tabac et drogues sont restreints mondialement pour les ados. [F, S9]
- SDK : `ageRestrictedTreatment` (`CHILD` / `TEEN` / `UNSPECIFIED`) ; `TagForUnderAgeOfConsent` désactive la pub personnalisée, y compris le remarketing ; `maxAdContentRating` borne la classification des annonces et prime sur le réglage de l'interface AdMob. [F, S1, S10]
- **Âge du consentement numérique en France : 15 ans.** En dessous, le consentement doit être donné conjointement par le mineur et un titulaire de l'autorité parentale. [F, S62]
- **Analyse / recommandation** : sans compte, l'âge est inconnu. Option prudente : (a) un **écran d'âge neutre** au premier lancement (« année de naissance », sans valeur par défaut) ; (b) si l'utilisateur a moins de 18 ans : `ageRestrictedTreatment = TEEN`, `maxAdContentRating = T` (voire PG), pas de prompt ATT, pas de demande de consentement personnalisé ; (c) si moins de 15 ans en France : ne pas solliciter le consentement « pub personnalisée » (le double consentement parental n'est pas réaliste sans compte) ; (d) défaut si l'âge n'est pas renseigné : traiter comme mineur. Avec `maxAdContentRating = T` pour **tout le monde**, l'eCPM baisse un peu mais la conformité est simplifiée : arbitrage à chiffrer. [A]

### 3.5 RGPD / CNIL (cookies, SDK, refus)
- La CNIL a publié le **24/09/2024** ses recommandations « applications mobiles », mises à jour le 08/04/2025. Consentement requis pour les traitements non nécessaires (ex. ciblage publicitaire) ; l'éditeur doit choisir et configurer les SDK avec vigilance et s'assurer qu'ils respectent les finalités consenties ; le fournisseur de SDK peut être **responsable conjoint**. Une campagne de contrôle des apps mobiles a été annoncée à partir du printemps 2025. [F, S59]
- **Refuser doit être aussi simple qu'accepter** : si un bouton « Tout accepter » existe, un « Tout refuser » équivalent doit exister au même niveau (fondement : décision du Conseil d'État de juin 2020 ; campagnes de mises en demeure depuis mai 2021 ; sanctions possibles). [F, S60]
- L'article 82 de la loi Informatique et Libertés (traceurs) s'applique aussi aux SDK mobiles lisant ou écrivant sur le terminal : connaissance établie, cohérente avec S59, texte non relu dans la session. [A]
- **Exigences pratiques [A]** :
  - Aucun SDK pub ou analytics ne doit **s'initialiser avant le choix** : `delayAppMeasurementInit: true` dans le plugin AdMob ; PostHog/Sentry en mode « opt-in » ou configurés en exemption (mesure d'audience strictement nécessaire selon les critères CNIL, à valider).
  - Boutons « Accepter » / « Refuser » de même niveau et même poids visuel au premier écran du message UMP.
  - Retrait du consentement aussi facile que son octroi (entrée Réglages).
  - Registre des traitements et politique de confidentialité mis à jour (cf. `docs/legal/`).

### 3.6 DSA article 28 (mineurs) et applicabilité
- Art. 28(2) : interdiction pour les **plateformes en ligne** de présenter de la **publicité fondée sur le profilage** lorsqu'elles savent avec une certitude raisonnable que l'utilisateur est mineur. Elles ne sont pas tenues de collecter des données supplémentaires pour le savoir. [F, S55]
- Lignes directrices de la Commission (art. 28(4)) publiées le **14 juillet 2025** : approche par les risques, lecture large de « accessible aux mineurs », non contraignantes mais référence d'évaluation ; **non applicables aux micro et petites entreprises**. [F, S55]
- Définition (art. 3(i)) : une plateforme en ligne est un **service d'hébergement** qui, à la demande d'un destinataire, **stocke et diffuse au public** des informations, sauf fonctionnalité mineure et accessoire. La Commission considère qu'un service sans contenu généré par les utilisateurs peut ne pas être une plateforme. [F, S56]
- **Analyse d'applicabilité** : l'app actuelle (scores fournis par un fournisseur de données, aucun compte, aucun contenu utilisateur publié) **n'est vraisemblablement pas une plateforme en ligne** au sens du DSA. L'art. 28 ne s'appliquerait donc pas en tant que tel. En outre, la structure serait probablement une micro ou petite entreprise, exclue de la section 3 du DSA (art. 19). **Cela change** si l'on ajoute des commentaires publics, un chat de match, des pronostics publics ou des profils. Même hors DSA, ne pas faire de pub profilée pour les mineurs reste l'approche alignée sur le RGPD, la CNIL et la politique ados de Google. À valider par un juriste. [A]
- L'EDPB a publié en 2026 la v2 de ses lignes directrices 3/2025 sur l'articulation DSA / RGPD (non lue, S57).

### 3.7 Paris, jeux d'argent, alcool
- **Jeux d'argent** : l'art. L. 320-12 du code de la sécurité intérieure interdit les communications commerciales en faveur des jeux d'argent **à destination des mineurs**. L'ANJ a précisé le cadre dans ses lignes directrices (communication n° 2022-C-001, février 2022) et ses lignes directrices « partenariats sportifs » (mai 2023). [F, S63]
- **Alcool (loi Évin)** : la loi Évin n'est pas pertinente pour les paris, mais elle l'est **pour les annonces d'alcool**. L'art. L. 3323-2 du code de la santé publique liste limitativement les supports autorisés ; la publicité en ligne est exclue des services principalement destinés à la jeunesse et, selon Santé publique France, des sites liés au sport (les versions consultées divergent sur ce point : vérifier la version consolidée sur Légifrance). Pour une app de football à audience jeune, **bloquer l'alcool** est la seule option prudente. [F, S64 ; A]
- **Contrôles AdMob** : les catégories sensibles se bloquent dans « Commandes de blocage », **au niveau du compte**. Les catégories « restreintes » (dont **Jeux d'argent et paris (18+)**) sont **bloquées par défaut** ; « Alcool » figure parmi les catégories sensibles d'AdSense et du réseau Google. Le blocage est un « meilleur effort » et dépend des langues prises en charge. [F, S8]
- Une étude de cas (AppHarbr, 2026) décrit des **publicités de casino déguisées en jeux** malgré le blocage des catégories Jeux d'argent et Social casino. C'est un cas isolé, mais significatif. [F, S73]
- **Recommandation [A]** :
  1. Vérifier que **Jeux d'argent et paris (18+)** reste bloqué ; bloquer aussi **Jeux de casino social**, **Alcool**, **Rencontres**, **Contenus sexuellement suggestifs**, et tout ce qui est pertinent pour un public jeune.
  2. `maxAdContentRating = T` (ou PG).
  3. Appliquer les mêmes blocages dans chaque réseau de médiation (chaque SDK a ses propres contrôles).
  4. Bloquer manuellement les domaines et apps d'opérateurs de paris (bloqueur d'annonceurs AdMob).
  5. Bouton « Signaler cette annonce » (exigé par Apple 2.5.18) et revue hebdomadaire de l'Ad Review Center.
  6. Envisager un outil de qualité publicitaire si des fuites sont constatées.

### 3.8 COPPA (si diffusion aux États-Unis)
- La règle COPPA amendée est en vigueur depuis le 23/06/2025, avec **mise en conformité au 22/04/2026** (sauf quelques dispositions). Elle crée la notion de service « **mixed audience** » : un service destiné aux enfants sans que ceux-ci soient le public principal doit déterminer l'âge avant toute collecte. Elle impose aussi un **consentement parental distinct** pour divulguer des données d'enfants à des tiers à des fins de publicité ciblée. [F, S58]
- **Analyse** : une app de football grand public n'est pas « dirigée vers les enfants » par défaut, mais l'appréciation repose sur des facteurs (visuels, mascottes, contenus). Avec une cible déclarée 13+, l'écran d'âge (3.4) et le traitement non personnalisé et « child-directed » de toute personne déclarant moins de 13 ans, le risque COPPA est maîtrisé. À valider avant le lancement US. [A]

### 3.9 AIPD (analyse d'impact) avant lancement
- La CNIL a adopté en octobre 2018 (délibération n° 2018-327) une liste de 14 types de traitements pour lesquels l'AIPD est obligatoire. Plus généralement, deux des neuf critères du CEPD (WP248) suffisent en principe : évaluation / **profilage**, données à grande échelle, **personnes vulnérables (enfants)**, croisement de données, usage innovant… [F, S61]
- **Analyse** : publicité programmatique (profilage possible via les SDK, croisement par des tiers) + audience incluant des mineurs + échelle potentielle font au moins deux critères. **L'AIPD est donc à réaliser avant le lancement de la publicité**, idéalement avec l'outil PIA de la CNIL, et à mettre à jour à chaque ajout de SDK. [A]

### 3.10 App Privacy (Apple) et Data safety (Google Play)
- Apple 5.1.1(i) : politique de confidentialité liée dans App Store Connect **et** dans l'app, avec données collectées, usages et moyens de retirer le consentement ou de demander la suppression. [F, S38]
- **À mettre à jour [A]** :
  - Les étiquettes App Privacy et le formulaire Data safety doivent refléter les SDK ajoutés : AdMob (identifiants d'appareil et publicitaires, interactions, diagnostics, localisation approximative via l'IP) ; Sentry (diagnostics, crash) ; PostHog (usage) ; RevenueCat (achats, identifiant d'app utilisateur). Google publie les informations Data safety du SDK Mobile Ads (page non consultée, **[NV]**).
  - Vérifier que les manifestes de confidentialité iOS (`PrivacyInfo.xcprivacy`) des SDK sont présents dans le build EAS (**[NV]** pour chaque SDK).
  - Déclarer « Contient des annonces » sur Google Play.
  - Fournir `app-ads.txt` sur le domaine du site développeur.
  - Renseigner les `skAdNetworkItems` (plugin AdMob).

---

## 4. Paiements (offre Premium)

### 4.1 Règle de base : achat intégré pour les contenus numériques
- Apple 3.1.1 : « If you want to unlock features or functionality within your app (… subscriptions … access to premium content …), you must use in-app purchase. » [F, S38]
- Apple 3.1.1(a) : hors storefronts couverts par l'entitlement de lien externe, pas de bouton ni de lien vers un autre mode d'achat, **sauf storefront des États-Unis**, où cette interdiction ne s'applique pas et où l'entitlement n'est pas requis. [F, S38]
- Google Play Billing ne concerne que les biens numériques (doc Android). [F, S43b]

### 4.2 Commissions Apple (hors UE)
- Standard : **30 %** la première année d'un abonnement, puis **15 %** après un an de service payé (les essais gratuits ne comptent pas ; le compteur est par groupe d'abonnement ; reprise si réabonnement sous 60 jours). [F, S39]
- **Small Business Program** : **15 %** (achats intégrés et apps payantes) pour moins de 1 M$ de proceeds l'année civile précédente, ou pour un nouveau développeur ; inscription requise. [F, S40]

### 4.3 Apple dans l'UE (DMA) — état au 29/11/2026
- Mise à jour de la licence le **18/08/2026** ; **conditions unifiées UE en vigueur depuis le 01/10/2026** (Attachment 14 de la licence, qui remplace l'Alternative Terms Addendum et l'addendum StoreKit External Purchase Link). [F, S37]

| Mode (apps distribuées sur l'App Store UE) | Taux standard | Taux réduit (Small Business, abonnements après 1 an, etc.) |
|---|---|---|
| Achat intégré Apple | **26 %** | **15 %** |
| Prestataire de paiement alternatif dans l'app | **20 %** | **10 %** |
| Lien vers une offre externe (« store services commission »), ventes dans les **7 jours** suivant le clic | **15 %** | **10 %** |

- Distribution **hors App Store** (marketplace alternative, distribution web) : **Core Technology Commission de 5 %**, qui remplace la Core Technology Fee par installation ; l'Initial Acquisition Fee et la Store Services Fee sont supprimées. [F, S37]
- Taux appliqués au prix payé par le client. Les paiements alternatifs doivent être déclarés mensuellement, sous 15 jours. [F, S37]
- La page Small Business Program mentionne encore un « 10 % » pour les « alternative terms » UE : texte antérieur à l'unification, la page DMA fait foi. [F, S40 ; A]

### 4.4 Commissions Google Play
- **Depuis le 30/06/2026 (US, EEE, UK)** : frais de service de **10 %** sur le premier million de dollars de revenus annuels, et **10 % sur tous les abonnements à renouvellement automatique**, quel que soit le mode de paiement (Play Billing, facturation alternative, lien web externe). S'y ajoutent **5 % de frais de facturation** uniquement si l'on utilise Google Play Billing. Abonnement vendu via Play Billing : environ **15 %**. [F via recherche, S43 ; recoupé S44]
- Au-delà de 1 M$ (achats ponctuels) : 20-25 % selon des sources secondaires **[NV]**. Déploiement pour le reste du monde : Australie au 30/09, reste du monde au 30/09/2027 selon des sources secondaires **[NV]**. [S44]
- **Marchés non encore migrés (modèle historique)** : 15 % sur le premier million annuel (30 % au-delà) et **15 % sur les abonnements dès le premier jour**. [F secondaire, S47]
  - **Correction du cahier des charges** : le « 15 % abonnements après 1 an » est une règle **Apple**. Chez Google, les abonnements sont à 15 % dès le départ depuis 2022 (connaissance établie, recoupée par S47), et désormais à 10 % + 5 % sur les marchés migrés.
- **EEE, programme « external offers »** : nouveaux frais au **04/06/2026**. Sources secondaires : 10 % sur les abonnements, 20 % (15 % sous programmes) sur les autres biens numériques, **1,20 € par installation** issue d'un lien externe, **[NV]**. Une app inscrite ne peut pas proposer Play Billing ni User Choice Billing dans l'EEE. [F partiel, S45]

### 4.5 Web : Stripe
- Tarifs France (via recherche) : **1,5 % + 0,25 €** par carte standard de l'EEE ; **2,5 % + 0,25 €** pour les cartes britanniques ; **3,15 % + 0,25 €** pour les cartes internationales (+2 % en cas de conversion de devises) ; cartes premium ou professionnelles 2,8 % + 0,25 €. [F via recherche, S48 ; à reconfirmer sur stripe.com/fr/pricing]
- Stripe Billing (abonnements) ajoute un surcoût dont le taux n'a pas été vérifié **[NV]**.
- **Analyse** : avec Stripe, l'éditeur est **vendeur** : il gère TVA (OSS UE), facturation, résiliation 3 clics, rétractation et bouton de rétractation. Avec l'IAP, Apple et Google encaissent la TVA et gèrent la résiliation dans les réglages du store. Le web n'a de sens que pour les utilisateurs web ou, sur mobile, via les liens externes autorisés (US ; UE avec 15/10 % Apple ou 10 % Google). [A]

### 4.6 RevenueCat et alternatives

| Outil | Tarif | SDK React Native / Expo | Source |
|---|---|---|---|
| **RevenueCat** | **Gratuit jusqu'à 2 500 $ de MTR/mois, puis 1 % du MTR** (repasse gratuit les mois sous le seuil ; exemple : 2 500 $ de MTR = 25 $). Anciennes grilles 1 000 $ / 0,8 %, 10 000 $ : obsolètes | `react-native-purchases` **12.0.0** (27/11/2026), peer RN ≥ 0.88 et `react-native-web` (Web Billing via Stripe) | F via recherche, S49 ; S3 |
| Adapty | Gratuit sous 5 000 $ de MTR/mois, puis 1 % ; minimum de 99 $/mois supprimé en février 2026 | `react-native-adapty` 4.4.1 | F via recherche, S50 |
| Qonversion | Gratuit jusqu'à 10 000 $ de MTR ; Starter 0,6 %, Growth 0,8 %, Enterprise sur devis | `react-native-qonversion` 9.0.3 (oct. 2025) | F via recherche, S51 |
| StoreKit 2 / Play Billing en direct | Gratuit (hors commissions store) | Bibliothèques communautaires (ex. `react-native-iap`, non vérifié) + backend Node de validation (App Store Server API, Play Developer API, RTDN Pub/Sub) | S43b ; A |

**Analyse** : RevenueCat est le choix pragmatique (support web, Expo, entitlements multi-plateformes sans compte : app user ID anonyme). Le coût est nul tant que le MTR reste sous 2 500 $, puis 1 %. Le « direct » n'économise que ce 1 % au prix d'un backend de validation et de notifications à maintenir. [A]

### 4.7 Obligations consommateur FR/UE pour les abonnements
- **Information précontractuelle** (art. L. 221-5 et s. du code de la consommation) : prix TTC, durée, reconduction, conditions de résiliation, existence du droit de rétractation et de ses exceptions. Connaissance établie, à valider par un juriste.
- **Résiliation « en 3 clics »** : art. L. 215-1-1 du code de la consommation, issu de la loi n° 2022-1158 ; décret n° 2023-417 du 31/05/2023 (JO du 01/06/2023). Fonction « **résilier votre contrat** » (ou équivalent non ambigu), lisible, accessible ; parcours en trois « clics » depuis cette fonction ; mise en conformité au 01/09/2023 ; amende administrative jusqu'à **15 000 €** (personne physique) / **75 000 €** (personne morale). [F, S52]
- **Droit de rétractation de 14 jours** et exception pour le **contenu numérique sans support matériel** (art. L. 221-28, 13°) : il faut cumulativement l'accord **préalable et exprès** du consommateur, la reconnaissance de la perte du droit, et une confirmation sur **support durable**. Pour un **service** dont l'exécution commence pendant le délai : demande expresse (L. 221-25) et paiement au prorata en cas de rétractation. [F via recherche, S53 ; qualification de l'offre Premium (contenu ou service numérique) **à valider par un juriste**]
- **Bouton de rétractation** (directive (UE) 2023/2673, transposée en France par l'**ordonnance n° 2026-2 du 05/01/2026**) : applicable depuis le **19/06/2026** ; fonction dédiée, clairement libellée et accessible en permanence, avec étape de confirmation. Libellé exact à vérifier dans le décret. [F via recherche, S54]
- **Analyse** :
  - Pour les ventes **Stripe/web**, l'éditeur porte toutes ces obligations : fonction de résiliation, bouton de rétractation, e-mail de confirmation sur support durable, case de renonciation au droit de rétractation.
  - Pour les ventes **IAP**, Apple et Google opèrent l'achat et la gestion des abonnements, mais l'app doit afficher les informations requises et un lien vers la gestion de l'abonnement. La répartition exacte des obligations éditeur / store est **à valider par un juriste**. [A]

### 4.8 Règles Apple/Google de présentation des abonnements
- Apple (page Subscriptions) :
  - l'écran de souscription doit indiquer le nom, la durée, le contenu fourni et le **prix de renouvellement complet, clair et en évidence**, localisé ;
  - permettre de se connecter ou de **restaurer les achats** ;
  - lier les CGU et la politique de confidentialité ;
  - le **montant facturé doit être l'élément de prix le plus visible** (les équivalences « soit X €/mois » doivent être visuellement secondaires) ;
  - pour un **essai gratuit**, indiquer la durée et le prix facturé à la fin ;
  - une offre de lancement par groupe d'abonnement.

  [F, S39]
- Apple 3.1.2 : valeur continue, durée minimale de **7 jours**, disponible sur tous les appareils de l'utilisateur ; essais gratuits via App Store Connect ; pas de tactiques trompeuses. 3.1.2(c) : décrire clairement ce que l'utilisateur obtient pour le prix. [F, S38]
- Google Play : la politique abonnements (transparence de l'offre, essais) n'a pas pu être lue (support.google.com bloqué), **[NV]**. Mêmes principes à appliquer par prudence. [A]

---

## 5. Coûts

### 5.1 Coûts fixes et outils

| Poste | Offre / prix | Source |
|---|---|---|
| Apple Developer Program | **99 $ / an** (exonération possible pour associations, établissements d'enseignement, administrations) | F, S41 |
| Google Play Console | **25 $ une fois** ; pièce d'identité possible ; test fermé de 12 testeurs × 14 jours pour les comptes personnels créés après le 13/11/2023 | F via recherche, S46 |
| EAS (Expo) | **Free 0 $** (selon des guides tiers : 15 builds Android + 15 iOS/mois en file basse priorité) ; **Starter 19 $/mois** (45 $ de crédit build) ; **Production 199 $/mois** (225 $ de crédit) ; dépassements à l'usage ; crédits non reportables | F via recherche (expo.dev/pricing), S65 ; détails de quotas [NV] |
| Sentry | **Developer gratuit** : 1 utilisateur, 5 000 erreurs/mois ; Team environ 26 $/mois (annuel) ; Business environ 80 $/mois | F via recherche, S66 ; montants Team/Business [NV] |
| PostHog | **Gratuit chaque mois** : 1 M d'événements analytics, 5 000 replays (2 500 replays mobiles) ; cloud UE (Francfort) disponible ; tarifs au-delà contradictoires | F via recherche, S67 |
| CMP mobile (Google UMP) | Incluse dans AdMob, certifiée TCF ; aucun frais trouvé | F, S11, S70 ; « gratuit » = A |
| CMP web (message Google) | Incluse dans AdSense / Ad Manager, certifiée TCF | F, S70 |
| Axeptio (web) | Environ 7 à 118 €/mois selon le trafic (TCF à partir de l'offre « Small » ≈ 27 €/mois) ; Capterra indique 25 €/mois ou 250 €/an | **NV**, S68 |
| Didomi (web) | Sur devis ; « à partir de 250 €/mois » selon Slashdot/SourceForge ; pas d'essai gratuit | **NV**, S69 |
| RevenueCat | 0 $ sous 2 500 $ de MTR, puis 1 % | F via recherche, S49 |
| Réseaux pub | Aucun frais d'inscription (AdMob, AppLovin, Unity) ; frais éventuels de moyen de paiement (Tipalti) | F, S14 ; A |

### 5.2 IA pour un Premium « résumé de match »
- **Anthropic Claude Haiku 5.5** (page officielle lue le 29/11/2026) : **0,10 $ / M tokens en entrée, 0,50 $ / M tokens en sortie** pour les prompts jusqu'à 100 000 tokens. Au-delà : 0,50 $ / 2,50 $. Cache en lecture 0,01 $/M. **Batch -50 %** : 0,05 $ / 0,25 $. [F, S71]
- Pour comparaison (sources secondaires, **[NV]**) : Gemini 2.5 Flash-Lite 0,10 $ / 0,40 $ ; Gemini 3.1 Flash-Lite 0,125 $ / 0,75 $ ; GPT-5 nano 0,05 $ / 0,40 $. [S72]
- **Exemple de calcul [A]** (hypothèses : 3 000 tokens d'entrée par match — feuille de match et événements — et 300 tokens de résumé en sortie) :
  - coût par résumé ≈ 3 000 × 0,10/10⁶ + 300 × 0,50/10⁶ = **0,00045 $** ;
  - pour 300 matchs/jour, environ 0,135 $/jour, soit **environ 4 $/mois** ; via Batch API pour les résumés non urgents, environ 2 $/mois.
  - **Générer une fois par match côté backend Node et mettre en cache**, jamais par utilisateur : le coût IA devient alors négligeable devant les commissions store.
  - Ajouter un contrôle humain ou des règles anti-hallucination (scores, buteurs) en validant le résumé contre les données structurées.

### 5.3 Ordre de grandeur des commissions sur un abonnement (exemple illustratif) [A]
Prix illustratif : 2,99 €/mois TTC. La TVA (20 % en France) est retirée avant l'application de la commission chez Apple (« minus applicable taxes », S39).
- **Apple UE, IAP**, Small Business ou après 1 an : 15 % du prix HT. Standard première année : 26 %.
- **Google Play EEE, Play Billing** : 10 % + 5 % ≈ 15 %.
- **Web Stripe**, carte EEE : 1,5 % + 0,25 €, soit environ 9,9 % sur 2,99 € (frais fixes lourds sur un petit montant), plus la gestion TVA et conso à charge de l'éditeur.
- **RevenueCat** : +1 % du MTR au-delà de 2 500 $/mois.

---

## 6. Recommandations opérationnelles (checklist avant lancement pub et Premium) [A]

1. **AIPD** rédigée et validée (pub + mineurs) ; registre des traitements mis à jour.
2. **Écran d'âge neutre** au premier lancement ; mineur par défaut ; `ageRestrictedTreatment` et `maxAdContentRating` réglés en conséquence ; pas de pub personnalisée ni de prompt ATT pour les moins de 18 ans.
3. **UMP** : message GDPR avec « Accepter » et « Refuser » au même niveau ; entrée « Gérer mes choix » permanente ; aucun SDK initialisé avant le choix (`delayAppMeasurementInit`).
4. **Blocages AdMob** : Jeux d'argent et paris, Casino social, Alcool, Rencontres, Sexuellement suggestif ; blocage manuel des annonceurs de paris ; même configuration sur chaque réseau de médiation ; bouton « Signaler l'annonce ».
5. **Placements** : bannière ancrée + natif ; interstitiels plafonnés, jamais en plein suivi live ; annonces de test en développement (risque de trafic invalide).
6. `app-ads.txt`, SKAdNetwork, App Privacy, Data safety, mention « Contient des annonces ».
7. **Premium** :
   - RevenueCat (IAP iOS/Android + Web Billing) ;
   - écran d'abonnement conforme Apple (prix de renouvellement en évidence, durée et prix après l'essai, restaurer, CGU/confidentialité) ;
   - pour le web : fonction « résilier votre contrat », bouton de rétractation, confirmation sur support durable, renonciation expresse si l'exception L. 221-28 13° est retenue.
8. **Web** : composant pub `*.web.tsx` (AdSense) + message de consentement Google TCF ; aucune dépendance au SDK mobile.
9. **Revue juridique** : qualification Premium (contenu ou service numérique), répartition des obligations conso en IAP, COPPA avant ouverture US, statut DSA si une fonctionnalité communautaire est ajoutée.

---

## 7. Sources

Toutes consultées le **29/11/2026**. Mode d'accès : **(lue)** = page ouverte directement ; **(recherche)** = contenu connu par extraits de moteur de recherche, la page n'ayant pas pu être ouverte (réseau bloqué) ; **(npm)** = registre npm interrogé en ligne de commande.

**SDK / paquets**
- [S1] react-native-google-mobile-ads 17.4.0 (publiée le 2026-10-21) — README, `package.json` (`sdkVersions`), plugin Expo et types, extraits du tarball npm — https://www.npmjs.com/package/react-native-google-mobile-ads (npm ; page web en 403) ; doc https://docs.page/invertase/react-native-google-mobile-ads
- [S2] expo 58.1.0 — `bundledNativeModules.json` (react-native 0.88.1, expo-tracking-transparency ~58.1.0) — https://www.npmjs.com/package/expo (npm)
- [S3] Versions npm : react-native-applovin-max 9.6.0 (2026-06-03), ironsource-mediation 3.2.0 (2025-12-01), @react-native-google-mobile-ads/facebook 17.4.0, react-native-purchases 12.0.0 (2026-11-27), react-native-adapty 4.4.1 (2026-11-25), react-native-qonversion 9.0.3 (2025-10-07), expo-tracking-transparency 58.1.0 — https://www.npmjs.com (npm)

**Google AdMob / AdSense / Ad Manager / Play**
- [S4] AdMob — Payment thresholds — https://support.google.com/admob/answer/2772208 (recherche)
- [S5] AdSense — Payment thresholds (EUR 70 €) — https://support.google.com/adsense/answer/1709871 (recherche)
- [S6] AdMob — Invalid traffic / suspensions — https://support.google.com/admob/answer/3342054 ; https://support.google.com/admob/answer/6213019 ; https://www.blog.google/products/admob/understanding-account-suspensions-due-invalid-traffic (recherche)
- [S7] AdMob — App readiness, app-ads.txt — https://support.google.com/admob/answer/10564477 ; https://support.google.com/admob/answer/9363762 ; https://support.google.com/admob/answer/9776740 (recherche)
- [S8] AdMob — Sensitive categories / blocking controls — https://support.google.com/admob/answer/3150953 ; https://support.google.com/admob/answer/3150235 ; AdSense https://support.google.com/adsense/answer/164131 (recherche)
- [S9] Ad-serving protections for teens — https://support.google.com/admob/answer/12171027 ; https://support.google.com/adspolicy/answer/12205906 (recherche)
- [S10] AdMob targeting (age treatment, TFUA, maxAdContentRating) — https://developers.google.com/admob/android/next-gen/targeting ; https://developers.google.com/admob/ios/targeting ; https://support.google.com/admob/answer/10477886 (recherche)
- [S11] Google consent management requirements (EEA/UK/CH) — https://support.google.com/admob/answer/13554116 ; https://support.google.com/admanager/answer/13554116 ; https://blog.google/products/admanager/new-cmp-requirement/ (recherche)
- [S12] AdSense — annonces non personnalisées / consentement — https://support.google.com/adsense/answer/9804260 (recherche)
- [S13] Google Play Families / AdMob Families — https://support.google.com/googleplay/android-developer/answer/9893335 ; https://support.google.com/admob/answer/6223431 ; https://support.google.com/googleplay/android-developer/answer/12918983 (recherche)
- [S18] Ad Manager vs 360 — https://support.google.com/admanager/answer/6022000 ; https://www.monetizemore.com/blog/google-ad-manager-small-business-vs-360/ (recherche)
- [S20] AdSense revenue share — https://support.google.com/adsense/answer/180195 ; https://blog.google/products/adsense/evolving-how-publishers-monetize-with-adsense/ (recherche)
- [S43] Android Developers Blog — « Expanded billing choice and lower fees on Google Play » (juin 2026) — https://android-developers.googleblog.com/2026/06/play-expanded-billing.html (recherche ; ouverture bloquée)
- [S43b] Google Play's billing system (doc) — https://developer.android.com/google/play/billing (lue)
- [S44] Adapty — Google Play subscription fees 10 %/15 % — https://adapty.io/blog/google-play-billing-changes-subscriptions-fees/ ; https://pricepush.app/blog/google-play-subscription-fees-2026-real-math (recherche)
- [S45] Play external offers (EEE) — https://support.google.com/googleplay/android-developer/answer/14372887 ; https://www.strataigize.com/insights/google-play-external-payments-fee-changes-2026/ (recherche)
- [S46] Play Console — frais d'inscription 25 $ ; exigences de test — https://support.google.com/googleplay/android-developer/answer/6112435 ; https://support.google.com/googleplay/android-developer/answer/14151465 (recherche)
- [S47] Frais Play historiques (15 % / 30 %, abonnements 15 %) — https://sqmagazine.co.uk/google-play-store-statistics/ ; https://launchshots.app/blog/google-play-15-percent-service-fee-2026 (recherche, secondaire)
- [S70] AdMob/AdSense — Privacy & messaging (message GDPR) — https://support.google.com/admob/answer/10114014 ; https://support.google.com/adsense/answer/13554116 (recherche)

**Autres réseaux**
- [S14] AppLovin — Payments / Monetization payment FAQ — https://support.applovin.com/en/max/max-dashboard/account/payments ; https://support.applovin.com/en/max/faq/faq-applovin-monetization-payment (recherche)
- [S15] Unity — Advertising Additional Terms (MAJ 30/06/2026) ; paiements — https://unity.com/legal/monetization-services-terms-of-service ; https://support.unity.com/hc/en-us/articles/6192555249940-When-will-my-payment-be-processed (recherche)
- [S16] Meta Audience Network — Bidding overview ; Policy ; seuil tiers — https://developers.facebook.com/documentation/audience-network/bidding/overview ; https://developers.facebook.com/documentation/audience-network/optimization/best-practices/an-policy ; https://www.webtonic.io/blog/facebook-audience-network (recherche)
- [S17] Amazon APS — https://www.playwire.com/blog/amazon-publisher-services-aps-explained-tam-uam-and-eligibility ; https://docs.unity.com/ja-jp/grow/levelplay/sdk/android/networks/guides/aps-v9 ; https://publishers.advertising.a2z.com/resource/amazon-publisher-services-unveils-new-capabilities-at-annual-summit/index.html (recherche)
- [S19] Régies web — https://www.searchenginejournal.com/raptive-drops-traffic-requirement-by-75-to-25000-views/558780/ ; https://www.mediavine.com/?p=19304 ; https://ppc.land/is-your-site-finally-ready-the-new-math-behind-premium-ad-network-approvals/ (recherche)
- [S73] AppHarbr — cas d'échec du blocage de catégories — https://appharbr.com/admob-category-blocking-gambling-ads/ (recherche)

**eCPM, ATT, consentement**
- [S21] Ad Revenue Calculator — Mobile Ad eCPM Benchmarks 2026 — https://www.appadrevenue.com/guides/mobile-ad-ecpm-benchmarks (recherche)
- [S22] dipakbadaila — AdMob rates by country (non daté) — https://dipakbadaila.com.np/google-admob-rates/ (recherche)
- [S23] Appodeal — The Latest eCPM Report 2025 (données oct.-déc. 2024) — https://appodeal.com/wp-content/uploads/2025/03/Appodeal-The-Latest-eCPM-Report-2025.pdf ; https://appodeal.com/the-mobile-ecpm-report-updated-q4-2024-view (recherche ; ouverture bloquée)
- [S24] Moonetix / Relaydle (reprises d'Appodeal 2024) — https://moonetix.com/academy/monetization/highest-cpm-countries ; https://relaydle.com/blog/ecpm-by-country (recherche)
- [S25] Liftoff (résumé du rapport Business of Apps 2025) ; Business of Apps — https://www.liftoff.ai/?p=35706 ; https://businessofapps.com/ads/research/mobile-app-advertising-cpm-rates (recherche)
- [S26] MonetizeMore (janv. 2026) — https://www.monetizemore.com/blog/how-much-ad-revenue-can-apps-generate/ (recherche)
- [S27] Choicely (2026) — https://www.choicely.com/blog/in-app-ad-revenue-how-to-forecast-and-maximize-your-apps-return (recherche)
- [S28] Playwire — AdMob eCPM benchmarks — https://www.playwire.com/blog/admob-ecpm-benchmarks-what-publishers-should-expect (recherche)
- [S29] MAF.ad — Mobile ads eCPM — https://maf.ad/en/blog/mobile-ads-ecpm/ (recherche)
- [S30] Bidlogic — Q2 2026 eCPM growth — https://bidlogic.io/2026/07/31/q2-2026-ecpm-growth-interstitial-rewarded-video-and-banner-trends/ (recherche)
- [S31] Progamespoint (chiffres Tenjin 2026) — https://www.progamespoint.com/blog/rewarded-ads-vs-interstitials-ecpm-2026 (recherche)
- [S32] TopOn — Global Mobile Games Monetization Report H1 2025 — https://mores.toponad.com/reports/TopOn%20Global%20Mobile%20Games%20Monetization%20Report%20_%202025%20H1.pdf (recherche)
- [S33] Adjust — ATT opt-in rates — https://www.adjust.com/blog/att-opt-in-rates-2025 (recherche)
- [S34] AppsFlyer — ATT opt-in measurement — https://www.appsflyer.com/blog/measurement-analytics/att-opt-in-measurement (recherche)
- [S35] Singular — Quarterly report 2026 — https://www.singular.net/quarterly-report-2026-q3/ (recherche)
- [S36] Usercentrics / Adnimation (sources intéressées) — https://usercentrics.com/ad-revenue-loss-calculator/ ; https://www.adnimation.com/?p=15127 (recherche)

**Apple**
- [S37] Apple — Changes for apps in the European Union (DMA) — https://developer.apple.com/support/dma-and-apps-in-the-eu/ (lue)
- [S38] Apple — App Review Guidelines (3.1.1, 3.1.1(a), 3.1.2, 1.3, 2.5.18, 5.1.1, 5.1.2) — https://developer.apple.com/app-store/review/guidelines/ (lue, 100 000 premiers caractères)
- [S39] Apple — Auto-renewable subscriptions — https://developer.apple.com/app-store/subscriptions/ (lue)
- [S40] Apple — App Store Small Business Program — https://developer.apple.com/app-store/small-business-program/ (lue)
- [S41] Apple — Developer Program, what's included (99 $/an) — https://developer.apple.com/programs/whats-included/ (lue)
- [S42] Apple — App Tracking Transparency (doc) — https://developer.apple.com/documentation/apptrackingtransparency (ouverte, contenu non rendu par l'outil)

**Paiements / outils**
- [S48] Stripe — Tarifs France — https://stripe.com/fr/pricing ; https://sellfy.com/fr/outils/calculateur-de-frais-stripe/ (recherche)
- [S49] RevenueCat — Pricing ; Account management — https://www.revenuecat.com/pricing ; https://www.revenuecat.com/docs/welcome/set-up-revenuecat/account-management ; https://www.revenuecat.com/jp/pricing.md (recherche ; ouverture bloquée)
- [S50] Adapty — Pricing ; New pricing 2026 — https://adapty.io/pricing/ ; https://adapty.io/blog/adapty-new-pricing-2026/ (recherche)
- [S51] Qonversion — Pricing — https://www.qonversion.io/pricing (recherche)
- [S65] Expo — Pricing ; revues tierces — https://expo.dev/pricing ; https://docs.expo.dev/billing/plans/ (bloquée) ; https://vibecoding.app/blog/expo-eas-review ; https://pricingsaas.com/companies/expo/diffs/2026W43 (recherche)
- [S66] Sentry — Pricing — https://sentry.io/pricing ; https://www.activepieces.com/blog/sentry-pricing-2026-developer-team-business-plans (recherche)
- [S67] PostHog — Pricing ; EU — https://posthog.com/pricing ; https://posthog.com/eu (recherche)
- [S68] Axeptio (tiers) — https://www.capterra.fr/software/173892/axeptio ; https://www.dixmilleheures.fr/avis/axeptio (recherche)
- [S69] Didomi (tiers) — https://slashdot.org/software/p/Didomi ; https://www.enzuzo.com/blog/didomi-pricing (recherche)
- [S71] Anthropic — Pricing (Claude Haiku 5.5) — https://platform.claude.com/docs/en/about-claude/pricing (lue)
- [S72] Prix LLM tiers (Gemini Flash-Lite, GPT nano) — https://anotherwrapper.com/tools/llm-pricing/gemini-2.5-flash-lite/gpt-5-nano-2025-08-07 ; https://pricepertoken.com/pricing-page/model/google-gemini-3.1-flash-lite (recherche, secondaire)

**Droit**
- [S52] Décret n° 2023-417 (résiliation en ligne) — https://www.dalloz-actualite.fr/document/decr-n-2023-417-31-mai-2023-jo-1er-juin ; https://www.economie.gouv.fr/node/3220785 ; https://blog.avocats.deloitte.fr/la-resiliation-en-3-clics-nouvel-outil-au-service-des-consommateurs/ (recherche)
- [S53] Code de la consommation L. 221-28 / L. 221-25 — https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000044133347 ; https://www.legalplace.fr/guides/renoncement-expres-droit-retractation (recherche)
- [S54] Bouton de rétractation (dir. 2023/2673 ; ordonnance n° 2026-2) — https://www.hoganlovells.com/en/publications/transposition-under-french-law-of-the-eu-mandatory-withdrawal-button-for-online-sales ; https://www.dreyfus.fr/en/2026/07/28/online-withdrawal-function-how-should-businesses-make-their-interfaces-compliant-from-june-19-2026/ (recherche)
- [S55] DSA — lignes directrices art. 28 (14/07/2025) — https://www.freshfields.com/en/our-thinking/blogs/technology-quotient/dsa-decoded-6-the-european-commission-finalises-guidelines-on-the-protection-of-102kv4s ; https://www.taylorwessing.com/en/insights-and-events/insights/2025/07/rd-european-commission-guidelines-on-protection-of-minors-under-the-digital-services-act (recherche)
- [S56] DSA — définition de plateforme en ligne — https://prighter.com/resources/laws/dsa/articles/article-3 ; https://www.europarl.europa.eu/doceo/document/E-10-2025-000228-ASW_EN.html (recherche)
- [S57] EDPB — Guidelines 3/2025 DSA/GDPR v2 — https://www.edpb.europa.eu/system/files/2026-09/edpb_guidelines_202503_interplay-dsa-gdpr_v2_en.pdf (recherche, non lue)
- [S58] COPPA amended rule — https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule ; https://www.davispolk.com/insights/client-update/ftc-prioritizes-coppa-enforcement-new-compliance-obligations-take-effect (recherche)
- [S59] CNIL — recommandations applications mobiles ; SDK — https://www.cnil.fr/fr/recommandations-applications-mobiles ; https://cnil.fr/fr/applications-mobiles-comment-integrer-des-sdk-et-respecter-la-vie-privee-des-utilisateurs (recherche ; ouverture bloquée)
- [S60] CNIL — Refuser les cookies doit être aussi simple qu'accepter — https://www.cnil.fr/refuser-les-cookies-doit-etre-aussi-simple-quaccepter-mise-en-conformite-de-tous-les-organismes (recherche)
- [S61] CNIL — Liste des traitements avec AIPD requise — https://www.cnil.fr/fr/liste-traitements-aipd-requise ; https://www.cnil.fr/sites/default/files/atoms/files/liste-traitements-avec-aipd-requise-v2.pdf (recherche ; ouverture bloquée)
- [S62] CNIL — Consentement parental sous 15 ans — https://cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans (recherche)
- [S63] ANJ — Lignes directrices publicité (2022-C-001) — https://anj.fr/sites/default/files/2022-02/Communication%202022-C-001_Lignes%20directrices%20PUB.pdf ; https://questions.assemblee-nationale.fr/dyn/16/questions/QANR5L16QE3784.pdf (recherche)
- [S64] Loi Évin / CSP L. 3323-2 — https://www.santepubliquefrance.fr/index.php/alcool/quelles-sont-les-dispositions-reglementaires-liees-a-la-consommation-dalcool-en-france ; https://www.legifrance.gouv.fr/codes/id/LEGIARTI000006688014/2005-02-24 (recherche)

**Sources inaccessibles pendant la session** (DNS bloqué par la politique réseau de l'environnement) : support.google.com, www.revenuecat.com, appodeal.com, www.cnil.fr, eur-lex.europa.eu, android-developers.googleblog.com, docs.expo.dev, daringfireball.net, www.revenuelab.fyi. La page web npmjs.com a répondu 403 (le registre npm était accessible). La page Apple ATT s'est ouverte sans contenu exploitable. Toutes les informations issues de ces domaines sont marquées « (recherche) » et doivent être reconfirmées.
