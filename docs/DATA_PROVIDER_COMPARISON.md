# PROJET FOOTBALL — Comparatif des fournisseurs de données football

> **Statut** : document d'aide à la décision humaine. Nous ne souscrivons à rien.
> **Date de relevé** : 29 novembre 2026. Tous les prix et toutes les clauses citées sont « relevés le 2026-11-29 » sauf mention contraire. Ils doivent être revérifiés le jour de la décision.
> **Rédaction** : synthèse de recherche documentaire. Ce n'est **pas** un avis juridique.

---

## 0. Méthode, niveaux de preuve et limites (à lire en premier)

### 0.1 Conditions de collecte

Pendant la rédaction, l'environnement d'exécution **ne permettait pas d'ouvrir directement** les sites des fournisseurs. Le proxy réseau a refusé les connexions directes à `api-football.com`, `docs.sportmonks.com`, `sportmonks.com`, `football-data.org`, `thesportsdb.com`, `developer.sportradar.com` et `web.archive.org`. De plus, `transfermarkt.*` refuse le robot du moteur de recherche. Les informations viennent donc de trois canaux, signalés partout par une étiquette :

| Étiquette | Signification | Fiabilité |
|---|---|---|
| **[OFF]** | Contenu d'une **page officielle du fournisseur**, restitué par le moteur de recherche (extraits ou résumé de la page indexée). La page n'a pas été ouverte directement. | Bonne, mais un extrait peut être tronqué ou dater de la dernière indexation. |
| **[MIR]** | **Miroir tiers** de la documentation officielle : dépôt public `github.com/withqwerty/football-docs` (commit `e7aac92`). Chaque fichier y indique l'URL officielle d'origine, une URL d'archive web.archive.org et une date de collecte (`crawled_at`). Certains fichiers reprennent la doc officielle (par ex. `llms-full.txt` de Sportmonks) ; d'autres sont des notes « curated » rédigées par ce tiers à partir de la doc et de vrais appels API. | Bonne pour la structure. À reconfirmer sur la doc officielle avant de coder. |
| **[TIERS]** | Source tierce : blog, comparateur, projet GitHub qui reproduit des réponses réelles. | Indicative seulement. |
| **[ANALYSE]** | Notre analyse et nos recommandations. | — |
| **non vérifié** | Information non confirmée. La démarche pour la vérifier est indiquée. | — |

### 0.2 Règles appliquées

- Aucun prix, aucun chiffre de couverture et aucune clause n'a été inventé. Quand deux pages officielles se contredisent, **les deux valeurs sont citées**.
- Les sources tierces ne servent qu'à repérer un risque ou à observer le comportement réel d'une API. Elles ne remplacent jamais la doc officielle.
- **Action obligatoire avant décision** : un humain ouvre chaque page de la section 8 dans un navigateur, confirme les valeurs et archive une copie PDF datée de chaque page Tarifs et CGU (preuve en cas de litige).

---

## 1. Résumé exécutif et recommandation

### 1.1 Constat principal [ANALYSE]

1. **Aucun fournisseur « self-service » bon marché n'accorde clairement une licence de redistribution commerciale.**
   - **API-Football** écrit dans ses CGU qu'il ne fournit **pas** de « licence » pour publier ses données dans les applications et sites de l'utilisateur. Toute licence doit être demandée « aux autorités compétentes » [OFF].
   - **Sportmonks** autorise, dans sa FAQ, à construire et vendre des produits affichant les données. Ses CGU contiennent pourtant une formule « usage personnel et non commercial » [OFF]. Ces deux textes se contredisent.
   - **football-data.org** demande de le contacter pour tout usage commercial. Il interdit aussi de continuer à exploiter les données après la fin de l'abonnement [OFF].
2. **Aucun fournisseur self-service ne propose de SLA contractuel ni de push.** API-Football et Sportmonks fonctionnent uniquement en polling REST. Sportmonks dit explicitement ne pas offrir de webhooks ni de SLA [OFF].
3. **Le push temps réel et la couverture contractuelle se trouvent chez les fournisseurs « entreprise »** (Sportradar, Stats Perform/Opta, Genius Sports, Enetpulse). Leurs prix ne sont pas publics.
4. **Logos et photos** : aucun fournisseur de données n'accorde de droits sur les logos de clubs ni sur les photos de joueurs. Les URL d'images fournies par les API sont une commodité, pas une licence [OFF].
5. **Valeurs marchandes** : aucune source sous licence commerciale claire n'a été identifiée par API. Transfermarkt n'a pas d'API officielle. Ses CGU interdiraient l'extraction automatisée (§ 11.1 d'après une source tierce ; page non consultable directement).

### 1.2 Recommandation [ANALYSE]

| Rôle | Choix recommandé | Pourquoi | Condition bloquante à lever |
|---|---|---|---|
| **Fournisseur principal MVP/beta** | **API-Football v3** (accès direct API-SPORTS, offre *Ultra* ; *Mega* si la couverture s'étend) | Très large couverture annoncée (« +1 200 leagues & cups ») et prix public faible. Les **flags de couverture par ligue et par saison** (`/leagues` → `seasons[].coverage`) sont exploitables directement par le code. Le batch `/fixtures?ids=` (jusqu'à 20 matchs, avec events, lineups et stats) économise les appels. Statuts et événements bien documentés. | **Accord écrit d'API-SPORTS** sur l'usage commercial et l'affichage public dans une app mobile et sur le web (leurs CGU disent ne fournir aucune licence de publication). Analyse juridique sur les droits des ligues (« autorités compétentes »). |
| **Fournisseur de secours / croisement** | **Sportmonks Football API v3** (offre *Growth*, 30 ligues, ou *Pro*, 120 ligues, selon le périmètre) | Modèle de données riche : états typés, types d'événements avec ID, VAR et « Goal Disallowed » typés, xG en option. Quota par entité et par heure, prévisible. Endpoint `livescores/latest` (changements des 10 dernières secondes). Collecte indépendante d'API-Football, donc utile pour détecter les erreurs. | Confirmation écrite que l'affichage commercial est autorisé, pour lever la contradiction FAQ/CGU. |
| **Troisième avis gratuit (scores seulement, top compétitions)** | football-data.org (offre gratuite, 12 compétitions) — **uniquement en interne, pour contrôle** | Sert à vérifier les scores finaux des grandes compétitions sans coût supplémentaire. | Ne rien afficher sans accord commercial. Les CGU imposent une attribution et interdisent l'exploitation après la fin de l'abonnement. |
| **Montée en gamme (croissance / échelle)** | Appel d'offres entre **Sportradar** (Soccer v4 / Soccer Extended + Push Feeds + Images API) et **Stats Perform (Opta)**. Genius Sports et Enetpulse en alternatives. | Push (flux HTTP streaming avec heartbeat de 5 s chez Sportradar), niveaux de couverture contractuels, collecte propriétaire (Opta), images sous licence (Sportradar Images API, avec headshots fournis par Getty pour l'UEFA). Contrat négociable sur la redistribution, les territoires et le SLA. | Devis. Clauses de redistribution, d'audience, de territoires et de conservation. Budget à valider. |
| **Logos / photos** | MVP : **pas de logos officiels ni de photos** (initiales et couleurs neutres, ou visuels créés en interne), sauf licence obtenue. Croissance : Sportradar Images API ou agence (Getty Images / IMAGO) sous contrat « app ». | Les logos sont des marques des clubs. Les photos d'agence sont « éditoriales » par défaut, avec des restrictions d'usage commercial ou mobile. | Avis juridique sur l'usage des logos (usage référentiel ou nominatif) par territoire. |
| **Valeurs marchandes** | **Hors MVP.** Ne pas afficher de valeurs Transfermarkt. Plus tard, licence CIES Football Observatory ou Football Benchmark (sur demande). | Aucune source sous licence commerciale vérifiée accessible par API. | Licence écrite incluant la redistribution dans une app grand public. |

### 1.3 Conditions à valider par un humain ou un juriste avant toute souscription

1. **Licence de publication** : confirmation écrite de chaque fournisseur retenu que l'affichage des données dans une app mobile (iOS/Android) et sur un site web commercial (publicité et/ou abonnement) est autorisé, sans limite d'audience ou avec une limite chiffrée.
2. **Droits des organisateurs** : déterminer si un accord des ligues ou organisateurs est requis. Exemples : Football DataCo pour les données Premier League/EFL/SPFL, LFP, UEFA, FIFA. API-Football renvoie explicitement l'utilisateur vers les « autorités compétentes » [OFF]. Stats Perform mentionne, dans un ancien contrat-cadre (MLA 2020), qu'une licence supplémentaire Football DataCo a été exigée pour afficher certaines données des ligues britanniques [OFF, document daté de 2020].
3. **Droit sui generis des bases de données (UE)** et doctrine sur les calendriers de matchs : analyse par un juriste [ANALYSE — non vérifié dans ce document].
4. **Logos et photos** : stratégie validée par un juriste, territoire par territoire.
5. **Stockage et conservation** : droit de conserver l'historique après la fin du contrat. football-data.org l'interdit explicitement [OFF]. Ce point n'a pas été trouvé chez API-Football ni chez Sportmonks.
6. **Notifications push** : vérifier qu'un « but » envoyé par notification est bien couvert par la licence.
7. **Statistiques dérivées** : vérifier si nos propres calculs (classements de forme, notes, agrégats) restent la propriété du fournisseur.
8. **Remboursement et qualité** : les CGU d'API-Football précisent que des données incorrectes ou manquantes ne justifient **pas** de remboursement [OFF]. Ce point doit être pris en compte dans l'évaluation du risque.

---

## 2. Matrice comparative des fournisseurs

### 2.1 Fournisseurs « self-service » (prix publics)

| Critère | **API-Football v3** (API-SPORTS) | **Sportmonks Football API v3** | **football-data.org v4** | **TheSportsDB** |
|---|---|---|---|---|
| **Couverture annoncée** | « +1 200 leagues & cups » (page d'accueil) ; « 1 254 Leagues & Cups » (page de statistiques) [OFF] | « 2 200+ » (page Football API), « 2 300+ » (FAQ), « 2 500+ » (page comparatif) [OFF] — chiffres incohérents entre pages | Gratuit : 12 compétitions. Standard : 30. Advanced : 50. Pro : 100 [OFF, page Pricing] | Base communautaire ; nombre non vérifié |
| **Compétitions internationales** | Coupe du monde (guide « FIFA World Cup 2026 » officiel), Ligue des champions [OFF]. Autres : voir § 3 | Page produit « World Cup 2026 API » et page Conference League [OFF] | Ligue des champions, Coupe du monde, Euro (offre gratuite) [OFF] | non vérifié |
| **Football féminin** | « Frauen Bundesliga » et « FA WSL » listées [OFF]. Autres : non vérifié | Nombreuses compétitions féminines sur la page Coverage [OFF]. Détail par ligue : non vérifié | non vérifié (aucune compétition féminine dans l'offre gratuite) [ANALYSE] | non vérifié |
| **Live : fréquence annoncée** | `/fixtures` mis à jour **toutes les 15 s**. Le délai réel peut varier selon la compétition [OFF]. Fréquences « indicatives » [MIR] | Livescores « typiquement 10–30 s ». Scores « généralement en 10 s après un but ». Events et stats toutes les 30–60 s. `livescores/latest` = matchs mis à jour dans les **10 dernières secondes**. Ne pas interroger plus souvent que toutes les 10 s [OFF] | Offre gratuite : scores **différés**. Live via l'option « Free w/ Livescores » (12 €/mois) [OFF] | Livescore réservé au premium (« 2 minutes » selon des tiers) [TIERS] |
| **Précision des événements** | Types : `Goal` (Normal Goal / Own Goal / Penalty / Missed Penalty), `Card` (Yellow Card / Red card), `Subst`, `Var` (Goal cancelled / Penalty confirmed). Événements VAR **depuis 2020-2021**. Passeur dans `assist` [OFF] | Types avec ID : Goal 14, Own Goal 15, Penalty 16, Missed Penalty 17, Substitution 18, Yellowcard 19, Redcard 20, Yellow/Red card 21, tirs au but 22/23, VAR 10, Goal Disallowed 1512, VAR_CARD 1697 [MIR, page Types] | Buteurs, cartons et remplacements avec l'option « Deep Data » (29 €) [TIERS] ; non vérifié sur la page officielle | Non adapté au détail des événements [MIR] |
| **Stats de match** | Stats d'équipe par match (`/fixtures/statistics`, option `half=true` depuis la saison 2024) et stats joueurs par match (`/fixtures/players`) [MIR]. **xG : non vérifié** | Nombreux types de stats (tirs, passes, duels…) [MIR]. **xG en option payante**, données xG depuis 2024/25 selon la page Coverage xG [OFF] | Option « statistics » 15 €/mois [TIERS] ; non vérifié | non |
| **Compositions** | `formation`, `startXI[].player.pos`, **`grid` au format `X:Y`** (ligne:colonne dans la formation), remplaçants, entraîneur [MIR] | Include `lineups` et `formations`. Lineup `type_id` 11 = titulaire, 12 = remplaçant ; champ `formation_position` [MIR]. `formation_field` : non vérifié | Option Deep Data [TIERS] | non vérifié |
| **Données joueurs** | Profils, stats de saison (pagination de 20), effectifs actuels, blessures et suspensions (`/injuries`) [MIR] | Joueurs, effectifs par saison, « sidelined » (indisponibles) [MIR] | Effectifs (Deep Data) [TIERS] | Profils et visuels communautaires [MIR] |
| **Transferts** | `/transfers` : date, `type` (texte libre), club entrant et sortant. **Pas de montant structuré ni de valeur marchande** [MIR] | Endpoints Transfers avec champ `amount` (souvent `null`) et Transfer Rumours (montant, devise). **Aucun champ « market value » trouvé** [OFF] | non | non |
| **Historique** | Profondeur exacte non vérifiée. L'offre gratuite limite les saisons accessibles [OFF/MIR] | Par défaut : **3 dernières saisons par ligue**. Option payante « Historical Data ». Historique complet en Enterprise [OFF] | non vérifié | non vérifié |
| **Push / webhooks** | **Aucun webhook trouvé** : polling uniquement [OFF, absence constatée] | **Pas de webhooks** (FAQ officielle) : polling [OFF] | non vérifié (polling REST) | non |
| **Limites de requêtes** | Free 100/jour, 10/min · Pro 7 500/jour, 300/min · Ultra 75 000/jour, 450/min · Mega 150 000/jour, 900/min [MIR, vérifié le 2026-10-15] | **Par entité et par heure** (Fixture, Team, Player…) : Free 3 000 · Starter 2 000 · Growth 2 500 · Pro 3 000 · Enterprise 5 000. Options payantes pour plus d'appels [MIR, doc officielle du 2026-08-31] | Free 10/min. Paliers payants de 20 à 120/min selon la page Pricing (la doc API indique 30–60/min : incohérence) [OFF] | Free 30/min · Premium 100/min · Business 120/min [MIR] |
| **Tarifs publics (relevés le 2026-11-29)** | **Contradiction entre pages officielles** : Pro / Ultra / Mega = **19 / 29 / 39 USD par mois** (article officiel) **ou 16 / 26 / 36 USD par mois** (page d'accueil) [OFF]. Prépayé, sans renouvellement automatique ; retour à l'offre gratuite à expiration [OFF] | **EUR/mois** : Starter **29 €** (5 ligues), Growth **99 €** (30 ligues), Pro **249 €** (120 ligues), Enterprise **sur devis**. Annuel : environ −20 % [OFF]. Options payantes (xG, prédictions, cotes, historique, appels) : prix non vérifiés | **EUR/mois** : Free 0 €, Free w/ Livescores 12 €, Free + Deep Data 29 €, Standard 49 €, Advanced 99 €, Pro 199 € [OFF] | Environ 9 USD/mois (Patreon) [TIERS] ; non vérifié officiellement |
| **SLA / disponibilité** | Aucun SLA trouvé. Endpoint `/status` et état des serveurs dans le dashboard [OFF] | « Pas de SLA ni de garantie de disponibilité » (FAQ, page ancienne). Disponibilité 99,99 % présentée comme **mesurée, pas garantie** [OFF] | non vérifié (projet porté par une personne, page « About me ») [ANALYSE] | non |
| **Redistribution commerciale (app mobile + web)** | **Pas de licence de publication accordée** ; « autorités compétentes ». Revente des données interdite sans autorisation [OFF] | FAQ : produits payants autorisés, affichage aux utilisateurs autorisé ; revente ou redistribution du **flux** sur accord. CGU : « distribution, transfert et stockage autorisés, revente interdite » **mais aussi** « usage strictement personnel et non commercial » → **contradiction** [OFF] | Usage commercial : contacter le fournisseur (blog) [OFF] | Usage commercial réservé au premium selon des tiers ; non vérifié |
| **Mise en cache / stockage** | Mise en cache recommandée par le fournisseur (référentiels chargés une fois par jour). Les appels aux logos ne sont pas décomptés mais sont limités en débit : stocker localement ou via un CDN [OFF] | Mise en cache recommandée (types, états, ligues, équipes) [MIR] | Autorisé implicitement pendant l'abonnement ; **interdit de continuer à exploiter les données après la fin de l'abonnement** [OFF] | non vérifié |
| **Conservation après le contrat** | **non vérifié** (aucune clause trouvée) | **non vérifié** | **Interdite** [OFF] | non vérifié |
| **Attribution** | non vérifié | Attribuer logos et photos à leurs propriétaires (recommandation) [OFF] | **Obligatoire** : « Football data provided by the Football-Data.org API » (CGU de 2018) ou « Data provided by football-data.org » (FAQ) [OFF] | non vérifié |
| **Images / logos** | URL incluses (logos de ligues et d'équipes, photos de joueurs). **Fournies uniquement à des fins d'identification**. Droits détenus par des tiers (ligues, clubs) ; responsabilité de l'utilisateur [OFF] | Logos et photos « protégés par le droit d'auteur de leur propriétaire ». Fournis par commodité, **pas sous licence** [OFF] | Logos et photos appartenant aux ayants droit ; autorisation séparée requise [OFF] | Visuels communautaires ; licence non vérifiée |
| **Authentification** | En-tête `x-apisports-key` (accès direct) [OFF/MIR] | Paramètre `api_token` ou en-tête `Authorization: <token>` [MIR] | En-tête `X-Auth-Token` : **non vérifié dans cette session** | v1 : clé dans le chemin (clé publique `123`). v2 : en-tête `X-API-KEY` [MIR] |

### 2.2 Fournisseurs « entreprise » ou spécialisés (prix non publics sauf mention)

| Critère | **Sportradar** (Soccer v4 / Soccer Extended v4) | **Stats Perform / Opta** | **Genius Sports** | **Enetpulse** | **Goalserve** | **SportsDataIO** | **Hudl StatsBomb** |
|---|---|---|---|---|---|---|---|
| **Couverture annoncée** | « plus de 650 compétitions uniques » (guide de migration v3→v4) **et** « plus de 1 000 compétitions » (page d'aperçu) [OFF/MIR] — incohérent | 3 900+ compétitions, tous sports confondus. Produits football : 230+ (Dynamic Stats API), 80+, 60+ selon le produit [OFF] | Plus de 4 000 matchs par saison dans le football britannique (données officielles) [OFF] ; mondial : non vérifié | 600+ / 500+ / 400+ / 200+ ligues selon la page [OFF] — incohérent | 400+ ligues en live / 1 000+ compétitions [OFF] — incohérent | 20+ ligues [TIERS] | Collecte propriétaire ; liste commerciale non vérifiée |
| **Live : latence** | Push Events et Push Statistics (streaming HTTP, heartbeat toutes les 5 s). Live Timelines Delta : delta de 10 s. Pas de latence de bout en bout publiée [MIR/OFF] | Temps réel (analystes + vision par ordinateur) [OFF] ; latence non publiée | « Données les plus rapides » (marketing) ; non vérifié | Push XML « instantané » [OFF] | non vérifié | non vérifié | Non orienté live : non vérifié |
| **Niveau de détail** | 9 tiers de couverture ; nœuds `coverage` (competition / group / sport_event) ; `sport_event_properties` booléens. Extended : 100+ points de données, coordonnées XY, **xG** [MIR] | Flux d'événements complet (F24), xG, xGOT [MIR — miroir tiers] | Données officielles orientées paris et tracking [OFF] | Live stats pour les grands championnats européens [OFF] | JSON/XML [OFF] | non vérifié | Événements très détaillés, xG, 360 [MIR] |
| **Push / webhooks** | **Oui** (Push Feeds) [MIR] | Flux et API [OFF] ; mode push : non vérifié | non vérifié | **Oui** (push XML) [OFF] | non vérifié | non vérifié | non |
| **Tarifs** | **Sur devis**. Essai de 30 jours : 1 000 requêtes, 1 requête/s [OFF] | **Sur devis**. Licence par compétition, pays et niveau de données [OFF] | **Sur devis** | **Sur devis** | Soccer : **150 USD / 1 mois, 800 USD / 6 mois, 1 200 USD / 12 mois** ; essai de 30 jours [OFF, à revérifier] | Production sur devis. L'essai n'autorise pas la redistribution [TIERS] | Sur devis. Open Data : recherche et usage non commercial, attribution requise [TIERS/MIR] |
| **SLA** | non vérifié (à négocier) | non vérifié | non vérifié | non vérifié | non vérifié | non vérifié | non vérifié |
| **Redistribution / licence** | Contractuelle, à négocier | « Les licences de données n'incluent pas les droits de diffusion » [OFF] | Exclusivité Football DataCo pour la distribution aux **bookmakers** jusqu'en 2028-29 [OFF] | non vérifié | non vérifié | Essai non redistribuable [TIERS] | Open Data non commerciale |
| **Images** | **Images API** : logos (ligue-1, epl, la-liga, serie-a, bundesliga, uefa-champions-league, europa-league, mls, bra-serie-a…), **headshots fournis par Getty** pour MLS, NWSL et UEFA (hommes et femmes). Mise en cache côté client recommandée [OFF] | non vérifié | non vérifié | non vérifié | non vérifié | non vérifié | non |
| **Authentification** | En-tête `x-api-key` ; TTL de cache indiqué dans `cache-control` [MIR] | non vérifié | non vérifié | non vérifié | non vérifié | non vérifié | non vérifié |

> **Avertissement [ANALYSE]** : un miroir tiers décrit une « clé de flux » Opta embarquée dans le site public theanalyst.com. Son utilisation serait **non autorisée** : ne jamais l'utiliser. Seul un contrat Stats Perform donne accès aux données Opta.

### 2.3 Valeurs marchandes : qui propose une licence commerciale ?

| Source | API officielle ? | Licence commerciale ? | Constat |
|---|---|---|---|
| **Transfermarkt** | **Non**. Aucune API ni licence de données mentionnée dans les CGU, la FAQ ou le pied de page (selon une source tierce) [TIERS] | Non publique | Les CGU (s'appliquant à transfermarkt.de et à tous les sites « Transfermarkt ») interdiraient, au **§ 11.1**, l'accès automatisé et la copie, avec une réserve expresse sur le *text and data mining* [TIERS — **non vérifié directement** : le site refuse le robot du moteur de recherche]. Les valeurs sont des **estimations communautaires** : « Transfermarkt does not use an algorithm » [MIR, page officielle « mwdefinition », collectée le 2026-09-24]. Les « API Transfermarkt » trouvées en ligne (Apify, ScrapingBee…) sont des **scrapers non officiels** : risque juridique. **À exclure.** |
| **Sportmonks** | Oui (transferts) | Selon le contrat | **Aucun champ « market value » trouvé.** `amount` des transferts (souvent `null`), rumeurs avec montant et devise [OFF] |
| **API-Football** | Oui (transferts) | Voir § 2.1 | Pas de montant ni de valeur : `type` en texte libre [MIR] |
| **CIES Football Observatory** | Pas d'API publique trouvée | Accès payant (« paid subscription ») ; prix par club sur consultation [OFF] | Modèle fondé sur environ 1 500 transferts payants des 5 dernières saisons (big-5) [OFF]. Licence de redistribution : **à demander au CIES** |
| **Football Benchmark (KPMG)** | non vérifié | Abonnement pour l'accès complet (annonce ancienne) [OFF/TIERS] | 8 300+ joueurs de 358 clubs (rapport 2023) ; données de performance Hudl/Wyscout (page méthodologie actuelle) [OFF]. Redistribution : non vérifié |
| **Opta / Sportradar** | non vérifié | non vérifié | À demander lors de l'appel d'offres |
| Off The Pitch, PlayerElo | API annoncée [TIERS] | PlayerElo annonce une licence commerciale (offre Business) [TIERS] | Méthodologie et fiabilité non évaluées |

**Recommandation [ANALYSE]** : pas de valeur marchande au MVP. Si le produit l'exige : licence écrite CIES ou Football Benchmark, affichage de la mention « estimation » et attribution, sans mélange de sources.

### 2.4 Logos et photos

| Source | Ce qui a été constaté |
|---|---|
| API-Football / Sportmonks / football-data.org | Fournissent des URL (logos, photos) **sans licence** ; droits détenus par les clubs, ligues ou photographes [OFF] |
| **Sportradar Images API** | Logos de ligues et d'équipes, headshots (fournis par Getty pour MLS, NWSL et UEFA), photos d'action ; correspondance avec les ID Sportradar [OFF] |
| **Getty Images** (API Connect) | Le contenu « editorial » ne peut pas servir à des usages commerciaux, promotionnels, publicitaires ou de paris sans licence spécifique. Les CGU Connect restreignent la réutilisation sur des sites ou apps mobiles sauf mention dans le contrat. Les organisateurs d'événements imposent parfois leurs propres restrictions [OFF] |
| **IMAGO** | Images football disponibles par défaut pour un usage **éditorial** (licence RM). Usage non éditorial sur accord spécifique. Livraison par API, FTP ou push [OFF]. Usage en app mobile : non vérifié |
| Agences françaises (Panoramic, Icon Sport…) | **non vérifié** : à consulter |
| **Logos de clubs** [ANALYSE] | Ce sont des **marques déposées** et des œuvres protégées. Leur affichage dans une app commerciale relève d'une analyse juridique (usage référentiel, risque d'impression d'affiliation) ou d'une licence (club, ligue ou agrégateur sous contrat). |

---

## 3. Matrice de couverture des compétitions

### 3.1 Avertissement fondamental

**Qu'un fournisseur « couvre » une compétition ne garantit pas le même niveau de détail.** La couverture varie :

- **par compétition** : le score live peut exister sans compositions ni stats ;
- **par saison** : une saison passée peut être moins (ou plus) détaillée. Sportradar précise que les propriétés de couverture ne reflètent que la saison en cours ou la dernière [MIR] ;
- **par phase** : les premiers tours de coupe sont souvent moins couverts que les phases finales (Sportradar) [MIR] ;
- **par match** : Sportradar fournit une couverture `sport_event` qui peut différer de celle de la saison. Pour les matchs amicaux, la couverture est décidée au cas par cas [MIR] ;
- **dans le temps** : chez API-Football, `true` ne garantit pas des données complètes pour chaque match, et une saison future peut afficher des flags `false` avant son début [MIR]. Une compétition sans couverture live peut rester en `NS` jusqu'à la saisie du résultat après le match [MIR].

➡️ **Règle de code** : avant chaque saison (et chaque jour pendant la saison), lire les endpoints de couverture et activer ou désactiver les fonctions de l'app **par compétition et par saison**. Ne jamais déduire la couverture d'un seul match observé.

### 3.2 Flags de couverture d'API-Football (à utiliser dans le code)

Endpoint : `GET /leagues?id={league}&season={year}` (ou `current=true`). Chaque élément `response[]` contient `league`, `country` et `seasons[]`. Chaque saison contient `year`, `start`, `end`, `current` et **`coverage`** :

```json
"coverage": {
  "fixtures": {
    "events": true,
    "lineups": true,
    "statistics_fixtures": false,
    "statistics_players": false
  },
  "standings": false,
  "players": true,
  "top_scorers": true,
  "top_assists": true,
  "top_cards": true,
  "injuries": false,
  "predictions": true,
  "odds": false
}
```

| Flag | Type | Signification | Endpoint concerné |
|---|---|---|---|
| `coverage.fixtures.events` | bool | Événements de match disponibles | `/fixtures/events`, bloc `events` de `/fixtures?id(s)=` |
| `coverage.fixtures.lineups` | bool | Compositions disponibles | `/fixtures/lineups` |
| `coverage.fixtures.statistics_fixtures` | bool | Stats **d'équipe** par match | `/fixtures/statistics` |
| `coverage.fixtures.statistics_players` | bool | Stats **joueurs** par match | `/fixtures/players` |
| `coverage.standings` | bool | Classements | `/standings` |
| `coverage.players` | bool | Joueurs et stats de saison | `/players` |
| `coverage.top_scorers` | bool | Meilleurs buteurs | `/players/topscorers` |
| `coverage.top_assists` | bool | Meilleurs passeurs | `/players/topassists` |
| `coverage.top_cards` | bool | Joueurs les plus sanctionnés | `/players/topyellowcards`, `/players/topredcards` (le second n'est pas vérifié) |
| `coverage.injuries` | bool | Blessures et absences | `/injuries` |
| `coverage.predictions` | bool | Prédictions | `/predictions` (hors périmètre produit) |
| `coverage.odds` | bool | Cotes | `/odds` (hors périmètre ; à éviter en France sans analyse ANJ) |

**Preuves** : structure et types observés (`fixtures.events`, `lineups`, `statistics_fixtures`, `statistics_players`, `standings`, `players`, `top_scorers`, `top_assists`, `top_cards`, `injuries`) dans une réponse réelle du 2026-10-15 [MIR]. `predictions` et `odds` apparaissent dans des réponses réelles publiées sur GitHub [TIERS]. Le miroir les a volontairement exclus (« excluded product fields »). La doc officielle dit que `true` ne garantit pas la complétude [MIR].

**Important** : il n'existe **pas** de flag « live score ». Le live dépend de la compétition. Pour le détecter, il faut observer les statuts `1H`/`2H` en temps réel, ou consulter la page `/coverage` du site, qui affiche des colonnes « events, fixtures/lineups, fixtures/statistics, players, predictions, odds, standings » avec la mention « May vary according to the seasons or fixtures » [OFF].

**Équivalents chez les autres fournisseurs** :
- **Sportmonks** : endpoints « My » (My Leagues, My Data Features, My Endpoints), présentés comme la « single source of truth » de ce qui est activé sur le compte. « Coverage Finder » montre la couverture globale. Les options payantes (xG, Expected Lineups…) se vérifient séparément [OFF].
- **Sportradar** : Coverage Matrix (`coverage-matrix.sportradar.com`), nœuds `coverage` dans Summaries, Lineups et Timeline, `sport_event_properties` (booléens ou `live`/`post`) [MIR].

### 3.3 Matrice compétitions × fournisseurs

Légende :
- **L** = annoncé ou listé dans la couverture officielle ;
- niveau entre parenthèses quand la doc le précise ;
- **NV** = non vérifié ;
- **—** = non couvert selon la page officielle (offre indiquée).

Pour API-Football, le niveau réel (score live / événements / stats / compositions / joueurs) se lit **dans les flags par saison** du § 3.2. Il n'a pas pu être relevé ici, car les colonnes de la page `/coverage` n'étaient pas lisibles via le moteur de recherche.

| Compétition | API-Football | Sportmonks | Sportradar | Stats Perform/Opta | football-data.org (gratuit) | TheSportsDB |
|---|---|---|---|---|---|---|
| Ligue 1 | **L** (page coverage) [OFF] | **L** (page « Ligue 1 API » : lineups, events, stats ; xG avec l'option ; ID ligue 301) [OFF] | L (logo `ligue-1` dans l'Images API) ; données : NV → Coverage Matrix | NV | **L** (offre gratuite) [OFF] | NV |
| Premier League | **L** [OFF] | **L** (page « Premier League API » ; xG avec l'option ; ID 8) [OFF] | L (logo `epl`) ; données NV | **L** (fournisseur officiel « insights » de Football DataCo, selon la presse) [TIERS] | **L** [OFF] | NV |
| LaLiga | **L** [OFF] | NV | L (logo `la-liga`) ; données NV | NV | **L** [OFF] | NV |
| Serie A | **L** [OFF] | NV | L (logo `serie-a`) ; données NV | NV | **L** [OFF] | NV |
| Bundesliga | NV (seuls « DFB Pokal » et « Frauen Bundesliga » sont visibles dans l'extrait) | NV | L (logo `bundesliga`) ; données NV | NV | **L** [OFF] | NV |
| UEFA Champions League | **L** [OFF] | NV | L (logo `uefa-champions-league`) ; données NV | NV | **L** [OFF] | NV |
| UEFA Europa League | NV | NV | L (logo `europa-league`) ; données NV | NV | — (non listée dans l'offre gratuite) | NV |
| UEFA Conference League | NV | **L** (page « Conference League API ») [OFF] | NV | NV | — | NV |
| Coupe de France | **L** (article officiel « Coupe de france ») [OFF] | NV | NV | NV | — | NV |
| FA Cup (Angleterre) | NV (seules les FA Cup d'Écosse et de Corée du Sud apparaissent dans l'extrait) | NV | NV | NV | — | NV |
| Copa del Rey | NV | NV | NV | NV | — | NV |
| Coupe du monde FIFA | **L** (guides officiels CM 2026) [OFF] | **L** (page « World Cup API ») [OFF] | NV | NV | **L** [OFF] | NV |
| Euro | NV | NV | NV | NV | **L** [OFF] | NV |
| Copa América | NV | NV | NV | NV | — | NV |
| CAN (Coupe d'Afrique des nations) | NV | NV (des tournois féminins CAF sont listés) | NV | NV | — | NV |
| Ligue des champions féminine | NV | NV | NV (headshots UEFA féminins dans l'Images API) | NV | — | NV |
| D1 Arkema / Première Ligue (France, féminin) | NV | NV | NV | NV | — | NV |
| WSL (Angleterre, féminin) | **L** (« FA WSL » dans un article officiel) [OFF] | NV | NV | NV | — | NV |
| MLS | **L** [OFF] | NV | L (logo `mls`, headshots fournis par Getty) [OFF] | NV | — | NV |
| Brasileirão Série A | **L** (« Brasil Serie A ») [OFF] | NV | L (logo `bra-serie-a`) ; données NV | NV | **L** [OFF] | NV |
| Saudi Pro League | **L** (« Saudi-Arabia : Pro League », article officiel) [OFF] | NV | NV | NV | — | NV |
| Botola Pro (Maroc) | **L** (page coverage) [OFF]. ⚠️ Un développeur tiers dit avoir quitté API-Football après la suspension de son compte [TIERS] | NV | NV | NV | — | NV |
| Ligue 2 | **L** (section France de la page coverage) [OFF] | NV | NV | NV | — | NV |

**Démarche pour remplacer chaque « NV »** :
1. **API-Football** : avec une clé gratuite, appeler `GET /leagues?search=…` puis `GET /leagues?id=…&season=2026`, et relever les flags. Attention : l'offre gratuite limite les saisons (`errors.plan` sur les saisons récentes) [MIR], donc on ne pourra relever que des saisons anciennes sans offre payante.
2. **Sportmonks** : consulter le Coverage Finder sur le site, puis, pendant l'essai de 14 jours, l'endpoint « My Data Features ».
3. **Sportradar** : consulter la Coverage Matrix publique (`coverage-matrix.sportradar.com`), colonne « Extended Statistics ».
4. **Stats Perform, Genius Sports, Enetpulse** : demander la grille de couverture par compétition et par saison dans l'appel d'offres (§ 7).

---

## 4. Mapping technique pour les adaptateurs

### 4.1 API-Football v3

#### 4.1.1 Accès et authentification

| Élément | Valeur | Source |
|---|---|---|
| URL de base (accès direct) | `https://v3.football.api-sports.io` | [MIR] (requêtes réussies le 2026-10-15) |
| En-tête d'authentification | `x-apisports-key: <clé>` (un seul en-tête personnalisé ; méthode GET uniquement) | [OFF] + [MIR] |
| RapidAPI (historique) | `https://api-football-v1.p.rapidapi.com/v3` avec `x-rapidapi-key` et `x-rapidapi-host`. **Disponibilité actuelle non vérifiée.** Le miroir déconseille cette voie pour un nouveau projet. Les CGU indiquent que RapidAPI gère alors le compte, les paiements et l'accès | [MIR] / [OFF] |
| Statut du compte | `GET /status` (ne consomme pas de quota) | [MIR] |

#### 4.1.2 En-têtes de quota renvoyés

| En-tête | Signification |
|---|---|
| `x-ratelimit-requests-limit` | Quota **journalier** alloué |
| `x-ratelimit-requests-remaining` | Requêtes restantes **dans la journée** |
| `X-RateLimit-Limit` | Requêtes maximales **par minute** |
| `X-RateLimit-Remaining` | Requêtes restantes **dans la minute** |

Sources : [OFF] (article « How ratelimit works », 2026-06-12) et [MIR] (présents dans les réponses réussies du 2026-10-15). Points d'attention [MIR] :
- ces en-têtes **sont absents** de certaines réponses d'erreur ;
- dépasser le débit renvoie **HTTP 429** avec un objet `errors` ;
- un trafic excessif peut entraîner un blocage par pare-feu ;
- **HTTP 200 ne signifie pas succès** : une requête incomplète (`/players?team=541` sans `season`) renvoie 200 avec `errors` sous forme d'**objet** (et non de tableau), `results: 0` et `response: []`. L'adaptateur doit tester `errors` (tableau vide ou objet non vide) avant tout traitement.

#### 4.1.3 Endpoints utiles

| Besoin | Endpoint | Paramètres clés | Remarques |
|---|---|---|---|
| Matchs en direct | `GET /fixtures?live=all` | `live` (`all` ou liste d'ID de ligues séparés par `-` : **format à reconfirmer**) | Mise à jour toutes les 15 s [OFF] |
| Matchs par date | `GET /fixtures?date=YYYY-MM-DD` | `date`, `league`, `season`, `timezone`, `status` | `timezone` change l'affichage, pas l'identité du match [MIR] |
| Détail en lot | `GET /fixtures?ids=id1-id2-…` | jusqu'à **20** ID | Renvoie events, lineups, stats d'équipe et stats joueurs [MIR]. **Clé de l'économie d'appels** |
| Événements | `GET /fixtures/events?fixture={id}` | `team`, `player`, `type` | Tableau vide pour un match pas encore joué (ce n'est pas une erreur) [MIR] |
| Compositions | `GET /fixtures/lineups?fixture={id}` | — | `formation`, `coach`, `startXI[].player{id,name,number,pos,grid}`, `substitutes[]` (`grid` à `null`) [MIR] |
| Stats d'équipe | `GET /fixtures/statistics?fixture={id}` | `half=true` (depuis la saison 2024) | `statistics[].type` / `value` de type hétérogène (int, string ou null) [MIR] |
| Stats joueurs (match) | `GET /fixtures/players?fixture={id}` | — | Attention à l'orthographe du fournisseur : `penalty.commited` [MIR] |
| Classements | `GET /standings?league=&season=` | — | `standings` est un **tableau de tableaux** (groupes) [MIR] |
| Joueurs (saison) | `GET /players?team=&season=&page=` | 20 résultats par page | Orthographe du fournisseur : `appearences` [MIR] |
| Effectif actuel | `GET /players/squads?team=` | pas de `season` | Inclut `photo` [MIR] |
| Blessures | `GET /injuries?fixture=` / `?ids=` (max 20) / `?team=&season=` | — | `Missing Fixture` ou `Questionable` [MIR] |
| Transferts | `GET /transfers?team=` / `?player=` | — | `teams.in` / `teams.out` ; `type` en texte libre [MIR] |
| Couverture | `GET /leagues?id=&season=` | `current=true` | Voir § 3.2 |
| Tours | `GET /fixtures/rounds?league=&season=&dates=true` | — | [MIR] |
| Confrontations directes | `GET /fixtures/headtohead?h2h=id1-id2` | `last` | [MIR] |
| Meilleurs buteurs, passeurs, cartons | `/players/topscorers`, `/players/topassists`, `/players/topyellowcards` | `league`, `season` | [OFF] (`/players/topredcards` : non vérifié) |

#### 4.1.4 Codes de statut des matchs (`fixture.status.short`)

**Les 19 codes demandés sont confirmés** dans le tableau de statuts de la doc officielle v3 (version 3.9.3, vérifiée le 2026-10-15 par le miroir) [OFF] + [MIR].

| Court | Long (doc officielle) | Catégorie | Description (doc officielle, traduite) | Mapping interne proposé [ANALYSE] |
|---|---|---|---|---|
| `TBD` | Time To Be Defined | Scheduled | Programmé, date ou heure pas encore connue. Vérifié et mis à jour quotidiennement | `SCHEDULED_TBD` |
| `NS` | Not Started | Scheduled | — | `SCHEDULED` |
| `1H` | First Half, Kick Off | In Play | Première mi-temps en cours | `LIVE_1H` |
| `HT` | Halftime | In Play | Mi-temps. Le résumé du moteur de recherche donne la description « Finished in the regular time » : **probable erreur de la doc ou de l'extraction, à revérifier** | `LIVE_HT` |
| `2H` | Second Half, 2nd Half Started | In Play | Seconde mi-temps en cours | `LIVE_2H` |
| `ET` | Extra Time | In Play | Prolongation en cours | `LIVE_ET` |
| `BT` | Break Time | In Play | Pause pendant la prolongation | `LIVE_BREAK_ET` |
| `P` | Penalty In Progress | In Play | Séance de tirs au but après prolongation (la doc écrit « Penaly ») | `LIVE_PENALTIES` |
| `SUSP` | Match Suspended | In Play | Suspendu par l'arbitre ; peut être reporté à un autre jour | `SUSPENDED` |
| `INT` | Match Interrupted | In Play | Interrompu par l'arbitre ; reprise attendue dans quelques minutes | `INTERRUPTED` |
| `FT` | Match Finished | Finished | Terminé dans le temps réglementaire | `FINISHED` |
| `AET` | Match Finished | Finished | Terminé après prolongation, sans tirs au but | `FINISHED_AET` |
| `PEN` | Match Finished | Finished | Terminé après la séance de tirs au but | `FINISHED_PEN` |
| `PST` | Match Postponed | Postponed | Reporté. Repasse à `NS` quand la nouvelle date est connue | `POSTPONED` |
| `CANC` | Match Cancelled | Cancelled | Annulé ; ne sera pas joué | `CANCELLED` |
| `ABD` | Match Abandoned | Abandoned | Arrêté (météo, sécurité, éclairage, joueurs ou arbitres) ; reprogrammation selon la compétition | `ABANDONED` |
| `AWD` | Technical Loss | Not Played | — (défaite sur tapis vert) | `AWARDED` |
| `WO` | WalkOver | Not Played | Victoire par forfait ou absence de l'adversaire | `WALKOVER` |
| `LIVE` | In Progress | In Play | Très rare : match en cours sans information de période ni de temps écoulé | `LIVE_UNKNOWN_PERIOD` |

Points d'attention :
- `long` vaut « Match Finished » pour **FT, AET et PEN** : il faut toujours se baser sur `short`.
- `fixture.status.elapsed` (int ou null) et `fixture.status.extra` (int ou null, temps additionnel) [MIR].
- Les scores de prolongation et de tirs au but `null` ne valent **pas** 0 [MIR].
- Un changement de date ne crée **pas** de nouvel ID de match [MIR].

#### 4.1.5 Types et détails d'événements (`/fixtures/events`)

| `type` (doc) | `detail` (doc officielle, casse exacte) | Remarques |
|---|---|---|
| `Goal` | `Normal Goal`, `Own Goal`, `Penalty`, `Missed Penalty` | [OFF]. `Missed Penalty` a le type `Goal` mais **n'est pas un but** |
| `Card` | `Yellow Card`, `Red card` (minuscule à « card ») | [OFF]. Pas de détail « second jaune » dans la doc ; des tiers mentionnent `Yellow-Red Card` / « Second Yellow card » : **non vérifié** |
| `Subst` | `Substitution [1, 2, 3...]` (soit `Substitution 1`, `Substitution 2`…) | [OFF]. La doc affiche `Subst`, mais plusieurs projets observent **`subst` en minuscules** dans les réponses [TIERS] : comparer sans tenir compte de la casse |
| `Var` | `Goal cancelled`, `Penalty confirmed` | [OFF]. Disponible depuis la saison 2020-2021 [OFF] |

Comportements observés par des tiers (**non documentés officiellement, à confirmer en recette**) [TIERS] :
- en pratique, d'autres détails VAR apparaissent, par exemple **`Goal Disallowed - offside`** : prévoir une correspondance par expression régulière (`/disallow|cancel/i`) et journaliser tout détail inconnu ;
- quand la VAR annule un but, l'API **retire parfois l'événement `Goal` d'origine** du tableau, avec ou sans ajout d'un événement `Var` : l'adaptateur doit gérer la **disparition** d'un événement, pas seulement les ajouts ;
- sur un but contre son camp, `team.id` est celui de l'équipe **bénéficiaire** ;
- les tirs au but de la séance peuvent arriver comme des `Goal` avec `comments` contenant « Penalty Shootout » : les exclure du score du match ;
- `assist` est rempli pour d'autres familles d'événements (par exemple le joueur sortant ou entrant lors d'un remplacement) : ne compter une passe décisive que pour `type = Goal` [MIR].

Structure d'un événement [MIR] : `time.elapsed` (int), `time.extra` (int|null), `team.id`, `player.id`, `player.name`, `assist.id` (int|null), `assist.name`, `type`, `detail`, `comments` (null|string).

**Clé d'idempotence proposée [ANALYSE]** : l'API ne fournit pas d'ID d'événement stable (non vérifié). Utiliser le hash de `(fixture.id, type normalisé, detail, team.id, player.id, time.elapsed, time.extra)` et rapprocher les variantes (nom du joueur corrigé, passeur ajouté après coup).

### 4.2 Sportmonks Football API v3

#### 4.2.1 Accès et authentification [MIR — doc officielle collectée le 2026-08-31]

| Élément | Valeur |
|---|---|
| URL de base | `https://api.sportmonks.com/v3/football/…` (cœur : `https://api.sportmonks.com/v3/core/…`) |
| Authentification | Paramètre `?api_token=<token>` **ou** en-tête `Authorization: <token>` (sans préfixe « Bearer » dans l'exemple officiel). Les deux méthodes partagent le même quota |
| Jetons | Sans expiration ; créés dans MySportmonks. La doc recommande un middleware backend (pas de jeton côté client) |
| Codes HTTP | 200, 400, 401, **403 (fonctionnalité hors offre)**, **429 (limite horaire)**, 500 |

#### 4.2.2 Quota (par **entité** et par heure)

- Corps de réponse : `"rate_limit": { "resets_in_seconds": 1847, "remaining": 2749, "requested_entity": "Fixture" }`.
- En-têtes HTTP : **`x-ratelimit-limit`** (limite horaire de l'entité) et **`x-ratelimit-remaining`**. La doc affirme qu'ils sont toujours identiques au corps.
- La fenêtre d'une heure démarre à la **première requête** sur l'entité. `livescores`, `fixtures/date` et `fixtures/multi` consomment tous le quota de l'entité **Fixture**.
- Les erreurs de validation (par exemple un include inexistant, code 5001) **n'ont pas** d'objet `rate_limit`.

#### 4.2.3 Endpoints utiles [MIR]

| Besoin | Endpoint |
|---|---|
| Live (tous les matchs du jour) | `GET /v3/football/livescores` |
| Live (en cours uniquement) | `GET /v3/football/livescores/inplay` |
| Live (modifiés dans les 10 dernières s) | `GET /v3/football/livescores/latest` → **base du polling incrémental** |
| Matchs par date | `GET /v3/football/fixtures/date/{YYYY-MM-DD}` |
| Matchs par période | `GET /v3/football/fixtures/between/{start}/{end}` (option `/{team_id}`) |
| Match par ID / en lot | `GET /v3/football/fixtures/{id}` · `GET /v3/football/fixtures/multi/{id1,id2,…}` (nombre maximal d'ID : non vérifié) |
| Matchs modifiés récemment | `GET /v3/football/fixtures/latest` |
| Events, lineups, stats | Includes sur fixture : `?include=events;lineups;statistics;scores;formations;state;participants` (également `periods`, `timeline`, `sidelined`, `xGFixture`, `lineups.player`, `events.player`…) |
| Classements | `GET /v3/football/standings/seasons/{season_id}` ; classement live : non vérifié dans le miroir |
| Joueurs / effectifs | `GET /v3/football/players/{id}` · `GET /v3/football/squads/seasons/{season_id}/teams/{team_id}` |
| Transferts | Endpoints Transfers : All, by ID, Latest, Between dates, by Team, by Player ; Transfer Rumours [OFF] |
| États / types | `GET /v3/football/states` · `GET /v3/core/types` (à mettre en cache au démarrage) |
| Couverture | Endpoints « My » (My Leagues / My Data Features / My Endpoints) [OFF] ; `GET /v3/football/leagues/live` |

#### 4.2.4 États des matchs (`state_id`) [MIR — doc officielle + réponse réelle publiée]

| id | `state` / `developer_name` | name | short_name (doc) | Équivalent API-Football [ANALYSE] |
|---|---|---|---|---|
| 1 | NS | Not Started | NS | NS |
| 2 | INPLAY_1ST_HALF | 1st Half | 1st | 1H |
| 3 | HT | Half Time | HT | HT |
| 4 | BREAK | Break | BRK | (attente de la prolongation ou des tirs au but : sens ambigu dans la doc) |
| 5 | FT | Full Time | FT | FT |
| 6 | INPLAY_ET | Extra Time | et | ET |
| 7 | AET | After Extra Time | AET | AET |
| 8 | FT_PEN | After Penalties | FTP | PEN |
| 9 | INPLAY_PENALTIES | Penalties | **PEN** | P ⚠️ |
| 10 | POSTPONED | Postponed | POST | PST |
| 11 | SUSPENDED | Suspended | NV | SUSP |
| 12 | CANCELLED | Cancelled | NV | CANC |
| 13 | TBA | To Be Announced | NV | TBD |
| 14 | WO | Walk Over | NV | WO |
| 15 | ABANDONED | Abandoned | NV | ABD |
| 16 | DELAYED | Delayed | NV | (pas d'équivalent) |
| 17 | AWARDED | Awarded | NV | AWD |
| 18 | INTERRUPTED | Interrupted | NV | INT |
| 19 | AWAITING_UPDATES | Awaiting Updates | NV | (pas d'équivalent) |
| 20 | DELETED | Deleted | DEL | (match remplacé ; récupérable avec un filtre « deleted ») |
| 21 | EXTRA_TIME_BREAK | Extra Time - Break | NV | BT |
| 22 | INPLAY_2ND_HALF | 2nd Half | NV | 2H |
| 23 | INPLAY_ET_2ND_HALF (developer_name `INPLAY_ET_SECOND_HALF`) | ET - 2nd Half | NV | ET |
| 25 | PEN_BREAK | Penalties - Break | NV | (pause avant les tirs au but) |
| 26 | PENDING | Pending | **PEN** | (en attente de mise à jour) |

⚠️ **Le `short_name` « PEN » est utilisé par deux états (9 et 26)** [OFF]. Il faut mapper sur `state_id` ou `developer_name`, **jamais sur `short_name`**. La liste vient d'une réponse réelle publiée sur GitHub [TIERS] et des extraits de doc [MIR]. **À reconfirmer** par `GET /v3/football/states` dès l'essai.

#### 4.2.5 Types d'événements (`events[].type_id`) [MIR — doc Types collectée le 2026-09-30]

| type_id | name | developer_name |
|---|---|---|
| 14 | Goal | GOAL |
| 15 | Own Goal | OWNGOAL |
| 16 | Penalty | PENALTY |
| 17 | Missed Penalty | MISSED_PENALTY |
| 18 | Substitution | SUBSTITUTION (`player_id` = joueur entrant, `related_player_id` = joueur sortant) |
| 19 | Yellowcard | YELLOWCARD |
| 20 | Redcard | REDCARD |
| 21 | Yellow/Red card | YELLOWREDCARD |
| 22 | Penalty Shootout Missed | PENALTY_SHOOTOUT_MISS |
| 23 | Penalty Shootout Goal | PENALTY_SHOOTOUT_GOAL |
| 10 | VAR | VAR |
| 1512 | Goal Disallowed | GOAL_DISALLOWED |
| 1697 | VAR_CARD | VAR_CARD |

Structure d'un événement [MIR] : `id` (**ID stable fourni**), `fixture_id`, `type_id`, `participant_id`, `player_id`, `related_player_id`, `player_name`, `minute`, `extra_minute`, `section`, `result` (par exemple « 1-0 »), `info`, `addition`, `injured`.

Il existe environ 1 300 types au total. La liste complète demande une clé (`GET /v3/core/types`) [MIR]. Le passeur d'un but se trouve probablement dans `related_player_id` sur l'événement but : **non vérifié**, à confirmer en recette.

### 4.3 Ce qui n'a pas pu être vérifié (mapping)

- Le format exact du paramètre `live` d'API-Football (`all` est confirmé par l'usage courant ; la syntaxe `id-id` n'est pas confirmée ici).
- La présence de **xG** dans `/fixtures/statistics` d'API-Football.
- La liste complète des `detail` VAR et cartons réellement émis par API-Football.
- La disponibilité actuelle d'API-Football via RapidAPI.
- Chez Sportmonks : le nombre maximal d'ID dans `fixtures/multi`, l'endpoint de classement live, `formation_field`, et les `short_name` des états 11 à 25.
- Les en-têtes de football-data.org (`X-Auth-Token`, compteurs de requêtes).
- **Démarche** : une journée de recette avec clés d'essai (offre gratuite API-Football, Free ou essai de 14 jours Sportmonks), en capturant les réponses brutes (sans clé dans les journaux) pour des matchs en direct d'un samedi.

---

## 5. Stratégie de résolution des conflits entre fournisseurs [ANALYSE]

### 5.1 Principes

1. **Conserver toutes les observations brutes** : table `provider_observation` avec `provider`, `entity_type`, `external_id`, `payload_hash`, `payload` (ou pointeur vers le stockage), `fetched_at`, `provider_updated_at` si fourni, `http_status`, `quota_snapshot`.
2. **Séparer l'observation de la vérité publiée** : table `resolved_value` avec `value`, `sources[]`, `rule_id`, `reliability_level`, `resolved_at`, `superseded_by`.
3. **Table de correspondance des identités** : `entity_mapping(internal_id, provider, external_id, confidence, matched_by, verified_by_human)`. Matchs rapprochés par date ±36 h, équipes déjà mappées et compétition. Équipes et joueurs rapprochés par nom normalisé, date de naissance et nationalité, avec **validation humaine** pour les compétitions prioritaires.
4. **Ne jamais mélanger deux sources dans un même bloc statistique** (par exemple possession API-Football et tirs Sportmonks) : les définitions diffèrent.

### 5.2 Niveaux de fiabilité

| Niveau | Définition |
|---|---|
| **A — Confirmé** | Deux fournisseurs indépendants concordent, **ou** fournisseur sous licence officielle de la compétition (niveau entreprise), **ou** statut final stable depuis plus de 30 min chez la source principale sans contradiction. |
| **B — Source principale** | Valeur issue du fournisseur principal seul, cohérente avec les règles de vraisemblance. |
| **C — Source secondaire seule** | Le principal ne fournit rien ; seule la source de secours fournit la valeur. Affichage possible avec un indicateur discret. |
| **D — Conflit** | Les sources divergent au-delà de la fenêtre de confirmation. Affichage de la dernière valeur A ou B, alerte à l'opérateur, aucune notification push. |

### 5.3 Priorité par champ (MVP)

| Champ | Priorité | Règle de confirmation | Notification push |
|---|---|---|---|
| Score live | Principal → Secours | Afficher dès réception du principal (niveau B). Passage en A quand le secours concorde ou si 90 s s'écoulent sans retrait. Une **baisse** de score (annulation VAR) est acceptée de toute source si l'événement `Var`/`Goal Disallowed` existe, ou si la disparition du but est confirmée sur 2 cycles de polling. | Push « But » après **confirmation légère** : 2 cycles consécutifs du principal **ou** concordance avec le secours. Viser une latence cible inférieure ou égale à 30 s, à valider. |
| Statut du match (live, mi-temps, fin) | Principal | `FT/AET/PEN` passent en A après concordance du secours ou 30 min stables. Un `FT` suivi d'un nouveau statut live déclenche une alerte. | Push « Fin du match » sur statut final + score stable sur 2 cycles. |
| Buteur | Principal | Les corrections tardives de buteur (passage en CSC, changement de joueur) sont **acceptées** et versionnées. Le secours sert d'arbitre en cas de conflit persistant plus de 10 min. | Correction silencieuse (pas de nouvelle notification). |
| Passeur | Principal | Niveau B maximum sans confirmation. Jamais de notification. | Non |
| Cartons rouges | Principal | Comme le score (2 cycles). Les cartons annulés via `VAR_CARD` (Sportmonks) entraînent le retrait. | Optionnel (préférence utilisateur) |
| Compositions | Principal ; secours si le principal est vide 30 min avant le coup d'envoi | Pas de fusion joueur par joueur : composition entière d'une seule source. | « Compos disponibles » |
| Stats de match | Principal uniquement (bloc complet) | Afficher la source dans les métadonnées. | Non |
| Classements | **Recalcul interne** à partir des résultats A, comparé au classement fournisseur | Un écart (critères de départage, pénalités de points) entraîne une alerte opérateur ; afficher le classement fournisseur en attendant. | Non |
| Calendrier / horaires | Principal ; changement d'horaire confirmé par le secours ou l'officiel | `TBD/PST` affichés comme provisoires. | « Match reporté » seulement au niveau A |
| Valeurs marchandes | Source licenciée unique | Pas de croisement : affichage « estimation (source, date) ». | Non |

### 5.4 Règles de vraisemblance (détection d'anomalies)

- Le score ne peut augmenter que de +1 par cycle et par équipe sans événement `Goal` associé : sinon niveau D.
- Le nombre de buts dans `events` doit correspondre au score : sinon on attend 2 cycles, puis alerte.
- Un minutage d'événement supérieur au temps écoulé + 15 est rejeté.
- Un joueur expulsé ne peut plus marquer après son expulsion.
- Un match en live depuis plus de 3 h 30 déclenche une alerte (statut bloqué).

### 5.5 Traçabilité

- Chaque valeur affichée dans l'app porte `source`, `external_id`, `as_of` et `reliability` (déjà prévu dans le modèle unifié).
- Journal d'audit de toutes les décisions (`rule_id`, valeurs en concurrence).
- Rejeu possible à partir des observations brutes, avec une rétention à définir **selon les clauses contractuelles** (§ 7).
- Tableau de bord opérateur : conflits ouverts, retard par fournisseur, quota restant (en-têtes `x-ratelimit-*`, `rate_limit`).

---

## 6. Estimation des coûts de données

### 6.1 Principe [ANALYSE]

Le backend centralise tous les appels aux fournisseurs : **le volume d'appels dépend du nombre de compétitions et de matchs suivis, pas du nombre d'utilisateurs**. La diffusion aux clients passe par nos WebSockets et nos notifications push (coût d'infrastructure séparé, non traité ici).

**Exceptions** :
- licences facturées **par audience** (MAU, pages vues, téléchargements), **par application**, **par plateforme** (web ou mobile) ou **par territoire**, ce qui est fréquent chez les fournisseurs entreprise ;
- options payantes (xG, historique) ;
- droits des ligues ou organisateurs le cas échéant ;
- images (souvent facturées au volume ou à l'audience).

### 6.2 Budget d'appels type (hypothèse MVP)

Hypothèses : 25 compétitions, au maximum 40 matchs simultanés, environ 12 h de fenêtres live un jour chargé.

| Poste | API-Football | Sportmonks |
|---|---|---|
| Liste live | `fixtures?live=all` toutes les 15 s, soit 240/h | `livescores/latest` toutes les 10 s, soit 360/h (entité Fixture) |
| Détail des matchs en cours | `fixtures?ids=` (20 matchs par appel) toutes les 15 s, soit 2 × 240 = 480/h | `fixtures/multi` avec includes toutes les 30 s, soit environ 240/h (dépend du maximum d'ID : NV) |
| Référentiels (classements toutes les heures, calendriers, effectifs une fois par jour) | ≈ 1 000–2 000/jour | Réparti par entité (Team, Player, Season…) |
| **Total pic journalier** | **≈ 10 000–11 000 requêtes/jour** : dépasse **Pro** (7 500/jour), tient largement dans **Ultra** (75 000/jour, 450/min) | ≈ 600/h sur Fixture : tient dans **Growth** (2 500/h) et **Pro** (3 000/h) |

### 6.3 Trois niveaux

| Niveau | Configuration proposée [ANALYSE] | Coût données publié (relevé le 2026-11-29) | Ce qui n'est pas chiffrable |
|---|---|---|---|
| **MVP / beta (≤ 10 000 utilisateurs)** | API-Football **Ultra** + Sportmonks **Growth** (30 ligues) en secours + football-data.org gratuit (contrôle interne) | API-Football Ultra : **29 USD** ou **26 USD/mois** selon la page (contradiction). Sportmonks Growth : **99 €/mois** (environ 79 €/mois en annuel). football-data.org : 0 €. **Total ≈ 26–29 USD + 99 €/mois**, hors options. Variante Sportmonks Pro (120 ligues) : 249 €/mois. | Accord écrit de redistribution (peut-être payant). Option xG Sportmonks (prix NV). Logos et photos : exclus. |
| **Croissance (≈ 500 000 MAU)** | Même socle technique (coût d'appels **quasi inchangé**), éventuellement API-Football **Mega** (39 ou 36 USD/mois) et Sportmonks **Pro** (249 €/mois) ou **Enterprise** (sur devis, avec SLA si négocié). Démarrer l'appel d'offres entreprise. | ≈ 36–39 USD + 249 €/mois **si** les CGU self-service autorisent cette audience (à confirmer). | Sportmonks Enterprise : sur devis. Images sous licence (Sportradar Images, Getty, IMAGO) : sur devis. Conseil juridique. |
| **Échelle (plusieurs millions)** | Fournisseur entreprise principal (Sportradar ou Opta) avec push, SLA, images et couverture contractuelle ; un fournisseur self-service conservé en secours | **Sur devis** : aucun prix public chez Sportradar, Stats Perform, Genius Sports ou Enetpulse [OFF]. **Ne pas budgéter sans devis.** | Devis selon compétitions, territoires, niveau de données, audience et plateformes. Droits des ligues éventuels. |

Les autres prix publics relevés sont indicatifs pour la comparaison :
- football-data.org : Standard 49 €, Advanced 99 €, Pro 199 € par mois ;
- Goalserve Soccer : 150 USD/mois ou 1 200 USD/an ;
- TheSportsDB : environ 9 USD/mois [TIERS].

---

## 7. Questions à poser aux commerciaux et juristes avant signature

### 7.1 Questions communes à tous les fournisseurs

**Redistribution et usage**
1. Le contrat autorise-t-il l'**affichage public** des données dans une application **commerciale** (gratuite avec publicité, freemium, abonnement) ?
2. Une licence couvre-t-elle **web + iOS + Android** ? Combien d'**applications** et de **marques** ? Les widgets, l'Apple Watch, Android Auto et les assistants vocaux sont-ils inclus ?
3. Quels **territoires** sont autorisés (France, UE, monde) ? Certaines compétitions sont-elles restreintes par territoire ?
4. Existe-t-il un plafond d'**audience** (MAU, requêtes de nos utilisateurs, pages vues) ou une tarification par audience ?
5. Les **notifications push** (but, carton, fin de match) sont-elles couvertes ? Y a-t-il une contrainte de délai (embargo) ?
6. Les **statistiques dérivées** que nous calculons (classements recalculés, forme, notes, graphiques) nous appartiennent-elles ? Peuvent-elles survivre à la fin du contrat ?
7. Pouvons-nous **croiser** vos données avec celles d'un autre fournisseur et afficher le résultat fusionné ?
8. Une **attribution** est-elle obligatoire (texte, logo, emplacement) ? Pouvons-nous mentionner votre nom ?
9. Faut-il des **droits supplémentaires des ligues ou organisateurs** (Football DataCo, LFP, UEFA, FIFA…) ? Qui les porte : vous ou nous ?
10. Quelles **restrictions** s'appliquent aux paris, aux cotes et aux contenus liés aux jeux d'argent (régulation ANJ en France) ?

**Stockage, cache, fin de contrat**

11. Quelle durée de **mise en cache** et de **stockage** est autorisée pendant le contrat ? Pouvons-nous servir des données historiques depuis notre base ?
12. Que devons-nous **supprimer** à la fin du contrat ? Pouvons-nous conserver les résultats et l'historique des saisons passées ? Faut-il un **certificat de destruction** ?
13. Quel est le **préavis de résiliation** ? Le contrat est-il reconduit tacitement ? Quelles sont les conditions de résiliation pour manquement à la qualité ?

**Qualité, SLA, support**

14. **SLA** : disponibilité garantie (en %), pénalités ou crédits, temps de réponse du support, astreinte le week-end (jours de match).
15. **Latence** mesurée (but réel → API) par compétition, avec méthodologie.
16. **Processus de correction** des données (délai, notification des corrections, journal des modifications).
17. Origine des données : **collecte propre** (scouts, vision par ordinateur) ou agrégation ? Quels partenaires ?
18. **Couverture contractuelle** par compétition et par saison (annexe chiffrée), et que se passe-t-il si une compétition est perdue en cours de contrat ?

**Images**

19. Les **logos** et **photos** fournis sont-ils sous licence pour notre usage ? Sinon, proposez-vous une offre images (prix, territoires, durée, usage mobile) ?

**Commercial**

20. Prix, indexation à la hausse au renouvellement (un ancien contrat-cadre Stats Perform prévoyait +15 % au renouvellement [OFF, 2020]), dépassements de volume, engagement minimal, essai.

### 7.2 Questions spécifiques par fournisseur

| Fournisseur | Questions spécifiques |
|---|---|
| **API-Football / API-SPORTS** | (a) Vos CGU disent que vous ne fournissez **aucune licence de publication** et renvoient aux « autorités compétentes ». Concrètement, pouvons-nous afficher vos données dans une app commerciale ? Pouvez-vous le confirmer **par écrit** ? (b) Qui sont vos partenaires de données (les CGU ne les nomment pas) ? (c) Existe-t-il une offre au-delà de Mega, avec SLA et contrat signé ? (d) Quelle est la politique de suspension de compte (un tiers rapporte une suspension) ? (e) Les prix 16/26/36 et 19/29/39 USD apparaissent tous deux sur votre site : lequel est valable et pour quelle durée ? (f) RapidAPI est-il encore supporté ? (g) Liste exhaustive des valeurs `detail` (VAR, cartons) émises en production. (h) Existe-t-il une clause de conservation des données après expiration ? |
| **Sportmonks** | (a) Lever la contradiction entre la FAQ (usage commercial autorisé) et les CGU (« personal and non-commercial use ») : avenant écrit. (b) Le nombre de ligues de l'offre est-il défini au choix et modifiable en cours de saison ? (c) Prix des options xG, Historical Data et appels supplémentaires. (d) SLA possible en Enterprise ? (e) Une valeur marchande est-elle prévue ? (f) Délai de correction des événements (VAR, buteur). |
| **football-data.org** | (a) Conditions et prix d'un usage commercial. (b) La clause interdisant l'exploitation après l'abonnement couvre-t-elle aussi nos statistiques dérivées ? (c) Quelle continuité de service est assurée (structure, support) ? |
| **Sportradar** | (a) Push Events et Push Statistics : latence, reconnexion, rejeu, nombre de connexions. (b) Compétitions Tier 1–3 incluses dans le devis. (c) Images API : couverture des logos et headshots pour la Ligue 1, le football féminin, la CAN et la Botola ; droits mobile. (d) Tarification par audience ou par plateforme ? (e) Conditions d'usage média et non-paris. |
| **Stats Perform / Opta** | (a) Licence média pour une app grand public (et non pour les paris). (b) Opta Stream et widgets ou flux bruts. (c) Ligue 1, Ligue 2, D1 Arkema : profondeur et latence. (d) Valeurs marchandes ou indicateurs équivalents. (e) Mention « Opta » obligatoire ? (f) Licence Football DataCo à prévoir pour les compétitions britanniques ? |
| **Genius Sports** | (a) Existe-t-il une offre **média / app** (hors bookmakers) ? (b) Couverture hors football britannique. (c) Les données officielles Premier League sont-elles accessibles à un éditeur d'app non-paris ? |
| **Enetpulse / Goalserve / SportsDataIO** | (a) Nombre exact de compétitions (leurs pages se contredisent). (b) Push XML : protocole, latence. (c) CGU de redistribution. (d) Images. |
| **CIES / Football Benchmark** (valeurs) | (a) Licence de redistribution de valeurs individuelles dans une app grand public. (b) API ou export ? Fréquence de mise à jour ? (c) Mention obligatoire, durée, territoire. |
| **Getty Images / IMAGO** | (a) Licence « app mobile + web » pour les photos de joueurs (usage éditorial ou commercial). (b) Logos de clubs : non couverts, à confirmer. (c) Coût par audience. (d) Restrictions des organisateurs (UEFA, LFP…). |

---

## 8. Sources (URL et date de consultation)

Toutes les sources ont été **consultées le 2026-11-29**.
- [OFF] = page officielle restituée par le moteur de recherche (non ouverte directement, le proxy de l'environnement bloquait l'accès).
- [MIR] = miroir tiers (dépôt `withqwerty/football-docs`, commit `e7aac92`, cloné le 2026-11-29). La date de collecte d'origine et l'archive sont indiquées.
- [TIERS] = source tierce.

### API-Football / API-SPORTS
- [OFF] https://www.api-football.com/documentation-v3 — statuts, événements, VAR, authentification. [MIR] version 3.9.3, collectée les 2026-10-15 et 2026-10-16. Archive : https://web.archive.org/web/20261012113830/https://www.api-football.com/documentation-v3
- [OFF] https://www.api-football.com/pricing
- [OFF] https://www.api-football.com/ — « +1 200 leagues & cups », prix 16/26/36 USD
- [OFF] https://www.api-football.com/news/post/how-to-get-started-with-api-football-the-complete-beginners-guide — prix 19/29/39 USD
- [OFF] https://www.api-football.com/news/post/how-ratelimit-works (publié le 2026-06-12) — en-têtes de quota
- [OFF] https://www.api-football.com/news/post/var-events — VAR depuis 2020-2021
- [OFF] https://www.api-football.com/coverage — liste de couverture (« May vary according to the seasons or fixtures »)
- [OFF] https://www.api-football.com/news/post/list-of-all-available-leagues-cup
- [OFF] https://www.api-football.com/news/post/fifa-world-cup-2026-guide-to-using-data-with-api-sports
- [OFF] https://www.api-football.com/news/post/how-to-save-calls-to-the-api
- [OFF] https://www.api-football.com/terms — absence de licence de publication, revente interdite, pas de remboursement pour données incorrectes
- [OFF] https://api-sports.io/terms ; https://api-sports.io/sports/football
- [MIR] https://github.com/withqwerty/football-docs/blob/main/docs/api-football/api-access.md et `data-model.md`, `data/api-football-observations.json`
- [TIERS] https://github.com/selviler/livescore-service (journal de réponses réelles incluant `coverage.predictions` et `coverage.odds`)
- [TIERS] https://github.com/vedantadhobley/found-footy/blob/d9b24b61696f9b03cadd053f54170e6575d09185/docs/api-football/events-shape.md — retrait des buts annulés par la VAR, CSC, `subst`
- [TIERS] https://github.com/oyvhov/world-cup-pool/blob/1f5b25c2e173d91a4d2c2c67eecd3b9680430af0/frontend/src/lib/liveEvents.ts — « Goal Disallowed - offside »
- [TIERS] https://github.com/gounajjar/maroc-foot/pull/3 — suspension de compte rapportée (Botola Pro)

### Sportmonks
- [OFF] https://www.sportmonks.com/football-api/plans-pricing/ ; https://www.sportmonks.com/football-api/ ; https://www.sportmonks.com/soccer-api/ ; https://www.sportmonks.com/glossary/live-football-data-api/
- [OFF] https://www.sportmonks.com/faq/ ; https://docs.sportmonks.com/v3/api-faq — pas de webhooks, pas de SLA, fréquences live, historique sur 3 saisons
- [OFF] https://www.sportmonks.com/terms-of-service/ — clauses de redistribution, logos
- [OFF] https://www.sportmonks.com/football-api/coverage/ ; https://docs.sportmonks.com/v3/tutorials-and-guides/tutorials/data-features-per-league ; https://docs.sportmonks.com/v3/tutorials-and-guides/guides/how-to-use-the-coverage-finder ; https://docs.sportmonks.com/v3/tutorials-and-guides/tutorials/expected/coverage
- [OFF] https://www.sportmonks.com/football-api/ligue-1-api/ ; https://www.sportmonks.com/football-api/premier-league-api/ ; https://www.sportmonks.com/football-api/conference-league-api/ ; https://www.sportmonks.com/football-api/world-cup-api/
- [OFF] https://docs.sportmonks.com/v3/definitions/states ; https://docs.sportmonks.com/football/definitions/states/fixture-states
- [OFF] https://docs.sportmonks.com/v3/endpoints-and-entities/endpoints/transfers/get-transfers-by-player-id (et les autres pages Transfers et Transfer Rumours)
- [OFF] https://docs.sportmonks.com/v3/tutorials-and-guides/tutorials/livescores-and-fixtures/livescores
- [MIR] `docs/sportmonks/*.md` (source `https://docs.sportmonks.com/football/llms-full.txt`, collectée le 2026-08-31 ; archive https://web.archive.org/web/20261125124744/https://docs.sportmonks.com/v3/llms-full.txt) ; `data/sportmonks-types-truth.json` (collecté le 2026-09-30)
- [TIERS] https://github.com/spmdev152/tactiqo/blob/b244c4158d0dff65c506a11dacf0ffc169677163/backend/tests/unit/sportmonks/states.json — liste complète des états

### Sportradar
- [OFF] https://developer.sportradar.com/soccer/docs/soccer-ig-api-basics ; https://developer.sportradar.com/soccer/docs/soccer-ig-data-coverage-tiers ; https://developer.sportradar.com/soccer/docs/soccer-ig-match-status-workflow ; https://developer.sportradar.com/soccer/reference/soccer-v3-to-v4-migration-guide ; https://developer.sportradar.com/soccer/reference/soccer-faq ; https://developer.sportradar.com/docs/read/football_soccer/Soccer_v4 ; https://developer.sportradar.com/docs/read/football_soccer/Soccer_Extended_v4
- [OFF] https://developer.sportradar.com/soccer/docs/soccer-ig-account-maintenance — essai de 30 jours, 1 000 requêtes, 1 requête/s
- [OFF] https://developer.sportradar.com/images-and-editorials/reference ; https://developer.sportradar.com/sportradar-updates/changelog/images-api-new-soccer-and-nascar-headshots ; https://developer.sportradar.com/images-and-editorials/reference/images-logo-image
- [OFF] https://coverage-matrix.sportradar.com/ (cité par la FAQ ; non consulté)
- [MIR] `docs/sportradar/*.md` (collectés le 2026-07-09 ; archive https://web.archive.org/web/20260612050032/https://developer.sportradar.com/soccer/docs/soccer-ig-api-basics)

### Stats Perform / Opta
- [OFF] https://developers.statsperform.com/coverage-and-data-rights ; https://developers.statsperform.com/stats-perform-products ; https://www.statsperform.com/opta-feeds/ ; https://www.statsperform.com/faqs/stats-perform-faqs-pricing-licensing/ ; https://www.statsperform.com/mla2020/
- [TIERS] https://www.sportsvideo.org/2023/08/10/stats-perform-extends-long-term-official-statistics-partnership-for-premier-league-efl-and-spfl/
- [MIR] `docs/opta/data-provenance.md` (source https://www.statsperform.com/products/opta-data/, collectée le 2026-09-24)

### Genius Sports
- [OFF] https://www.geniussports.com/newsroom/genius-sports-and-football-dataco-extend-exclusive-official-data-partnership-through-2029/
- [OFF] https://www.geniussports.com/newsroom/genius-sports-extends-official-betting-data-partnership-with-football-dataco-and-secures-ai-powered-tracking-technology-expansion-with-the-english-premier-league-and-english-football-league/

### football-data.org
- [OFF] https://www.football-data.org/pricing ; https://www.football-data.org/coverage ; https://www.football-data.org/about (CGU, juin 2018) ; https://www.football-data.org/documentation/faq ; https://www.football-data.org/blog ; https://docs.football-data.org/general/v4/index.html

### TheSportsDB
- [MIR] `docs/thesportsdb/*.md` (source https://www.thesportsdb.com/docs_api_guide et https://www.thesportsdb.com/docs_api_data, collectées le 2026-07-09)
- [TIERS] https://sportsapi.co.uk/providers/thesportsdb/ ; https://freeapihub.com/apis/thesportsdb-api

### Enetpulse, Goalserve, SportsDataIO, StatsBomb
- [OFF] https://enetpulse.com/football-data/ ; https://enetpulse.com/sports-data-feeds/ ; https://enetpulse.com/premier-league-api/
- [OFF] https://www.goalserve.com/en/sport-data-feeds/soccer-api/prices ; https://www.goalserve.com/en/sport-data-feeds/football-api/prices ; https://www.goalserve.com/en/sport-data-feeds/soccer-api/coverage
- [OFF] https://sportsdata.io/cart/free-trial/soccer ; [TIERS] https://sportsapis.dev/apis/sportsdata-io
- [MIR] `docs/statsbomb/api-access.md`, `data-provenance.md` (source https://www.hudl.com/en_gb/products/statsbomb, collectée le 2026-09-24)

### Valeurs marchandes
- [MIR] `docs/transfermarkt/data-provenance.md` (source https://www.transfermarkt.co.uk/navigation/mwdefinition, collectée le 2026-09-24)
- [TIERS] https://hproxy.com/blog/proxies-for-transfermarkt — lecture tierce du § 11.1 des CGU Transfermarkt
- [OFF] https://football-observatory.com/-Value- ; https://www.cies.ch/cies/news/news-detail/article/new-exclusive-cies-football-observatory-transfer-value-estimates
- [OFF] https://footballbenchmark.com/player-valuation-methodology ; https://footballbenchmark.com/data-and-analytics
- [TIERS] https://playerelo.football/football-data-api ; https://offthepitch.com/player-valuation

### Images
- [OFF] https://www.gettyimages.com/eula ; https://www.gettyimages.com/gi-resources/Files/Legal/Connect_by_Getty_Images_Standard_Terms_and_Conditions.pdf ; https://www.gettyimages.com/api
- [OFF] https://connect.imago-images.com/en/license-football-images ; https://www.imago-images.com/about/photo-agency

### Sources inaccessibles ou non consultées directement
- **Accès direct bloqué par le proxy de l'environnement** (connexion refusée) : `www.api-football.com`, `docs.sportmonks.com`, `www.sportmonks.com`, `www.football-data.org`, `www.thesportsdb.com`, `developer.sportradar.com`, `web.archive.org`. Leur contenu a été obtenu via le moteur de recherche ou le miroir.
- **Refus du robot du moteur de recherche** : `transfermarkt.de`, `.com`, `.fr`, `.co.uk`. Les CGU de Transfermarkt n'ont donc **pas pu être lues**, même indirectement (seule une lecture tierce est disponible).
- **Non trouvées ou non consultées** : Coverage Matrix de Sportradar, grilles de couverture Opta, Genius Sports et Enetpulse, CGU de TheSportsDB, Goalserve et Enetpulse, liste RapidAPI d'API-Football.
