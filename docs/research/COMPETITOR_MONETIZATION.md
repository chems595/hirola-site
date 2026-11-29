# Monétisation des applications concurrentes : scores de football en direct

> **PROJET FOOTBALL** : étude concurrentielle de la monétisation
> Rédigée le **29 novembre 2026**. Toutes les sources ont été consultées le **29/11/2026** sauf mention contraire.
> Contrainte produit rappelée : **aucun pari, aucune cote, aucune affiliation bookmaker** (exclusion définitive).

---

## 0. Méthode et niveau de confiance (à lire en premier)

- **Outil** : recherche web (WebSearch, mode standard et étendu). **Je n'ai pas pu ouvrir les pages directement** : la lecture d'URL (WebFetch) est bloquée par le réseau de la session pour `apps.apple.com` et `flashscore.com`. Conformément aux consignes de la session, je n'ai pas essayé d'autres domaines. **Tous les chiffres ci-dessous viennent donc des extraits renvoyés par le moteur de recherche**, pas d'une lecture complète des pages.
- **Conséquence sur les prix des stores** : les fiches App Store indexées sont des instantanés dont la **date de capture est inconnue**. Un prix « relevé » ici est donc un prix **vu dans un extrait indexé, à une date inconnue**. Il faut le revérifier sur le store du pays avant toute décision.
- **Légende utilisée dans le document** :
  - **[F]** : fait sourcé (chiffre présent dans la source citée).
  - **[F-sec]** : fait rapporté par une source secondaire (agrégateur, presse spécialisée, blog) qui cite un document primaire que je n'ai pas lu.
  - **[D]** : déduction ou calcul de ma part.
  - **[NV]** : non vérifié (source peu fiable, contradictoire ou non datée).
- Les numéros entre crochets, par exemple [S12], renvoient à la liste des sources en fin de document (§9).

---

## 1. Synthèse en un tableau

| App (éditeur) | Modèle principal | Offre payante grand public | Prix relevés (devise, store) | Paris / cotes dans l'app | Audience annoncée |
|---|---|---|---|---|---|
| **FotMob** (FotMob AS, Norvège) | Pub display + affiliation + placements fixes | FotMob+ (Standard / Family), « Remove all ads » | FR (App Store, date inconnue) : 1,99 €/mois ; 5,99 € / 3 mois ; 17,99 €/an ; Remove all ads 2,99 € ; Gold Member 2,99 € [S3]. US : 1,99 $/mois ; 15,99 $/an ; Family 2,99 $/mois ou 29,99 $/an [S1][S4]. UK : 1,99 £/mois ; 14,99 £/an [S1] | Oui : régie iGaming exclusive bwise Media depuis janv. 2025 [S9] | 20M+ MAU (site), 21M MAU (media kit 2026) [S6][S7] |
| **Sofascore** (Sofa IT d.o.o., Croatie) | Pub + partenariats ; Plus/Pro depuis août 2026 | **Plus** (sans pub), **Pro** (sans pub + « AI Insights » / probabilités) | AT : Plus 5,00 € / 49,99 € ; GR : Plus 2,49 € / 24,99 € ; TR : Plus ₺80 / ₺799,99, Pro ₺299,99 (dates inconnues) [S13][S14]. Pro ≈ 5× Plus par mois [S15] | Probabilités de victoire dans Pro ; widgets B2B | 40M MAU (communiqué Sofascore, 2026) [S16] ; 100M téléchargements Android [S16] |
| **Flashscore** (Livesport, Tchéquie) | Pub + contenus paris | Flashscore+ (sans bannières), **iOS uniquement** | 3,99 €/mois ou 33,99 €/« season pass » 12 mois ; 3,99 £/mois ou 29,99 £/an ; DK 39 kr/mois ou 249 kr [S20][S21] | Oui, et les cotes **ne peuvent pas être masquées** [S22] | 125,3M MAU (oct. 2025) ; 155,9M avec BeSoccer [S24][S25] |
| **OneFootball** (OneFootball GmbH, Allemagne) | Pub (>90 % du CA, chiffre ancien) + streaming PPV + marketplace | Abonnement sans pub (iOS), passes de chaînes et ligues | Sans pub : 0,99 €/mois (iOS) [S31] ; 0,99 $ US, 0,99 £ UK, 1,29 $ CA [S32]. Serie BKT : 69,99 €/saison, 49,99 € en promo Black Friday [S33] | **Oui** : partenariat Polymarket (juin 2026) [S36] | « 645M fans/mois » de portée revendiquée ; ~20M utilisateurs gérés en direct (ancien) [S34][S36] |
| **LiveScore** (LiveScore Group, UK) | Média au service du pari (LiveScore Bet, Virgin Bet) | Option payante qui « réduit la pub » (prix non trouvé) [S41] | Non trouvé | Oui ; interrupteur « Odds » pour masquer les cotes [S42] | 50M+ utilisateurs mensuels (LinkedIn du groupe, non daté) [S43] |
| **365Scores** (Entain depuis 2023) | Média de pari (propriété d'un bookmaker) | « Remove ads forever », VIP, Tips | Remove ads forever 9,99 $ (US, tracker 04/04/2026) ; 12,99 $ CA (ancien) ; VIP/Tips 9,99–119,99 $ [S46] | Oui (pronostics « experts », VIP/Tips) | ~18M MAU (Entain, juin 2023) [S45] |
| **BeSoccer** (Livesport depuis nov. 2024) | Pub | App séparée **BeSoccer Plus** sans pub | Prix non trouvé | n.c. | ~25M utilisateurs mensuels à l'acquisition [S48] |
| **ESPN** (Disney, US) | Abonnement streaming + pub + paris (DraftKings) | ESPN Select / ESPN Unlimited | Unlimited 29,99 $/mois ou 299,99 $/an ; Select 11,99 $/mois [S51] | Oui (onglet paris DraftKings) [S52] | n.c. |
| **theScore** (PENN, US/CA) | Média + opérateur de paris (theScore Bet) | n.c. | n.c. | Oui (theScore Bet a remplacé ESPN Bet le 1/12/2025) [S53] | n.c. |
| **L'Équipe** (groupe Amaury, France) | Abonnement presse numérique + pub + TV | Essentiel, Classique, L'Équipe+ (avec Ligue 1+) | Essentiel 7,99 €/mois engagé ou 10,99 € sans engagement ; Classique 8,99 € ou 12,99 € ; L'Équipe + Ligue 1+ 22,99 € ou 27,99 €/mois (promo 14,99 € pendant 3 mois, août–sept. 2026) [S56][S57][S58] | Non (média) | 300 000 abonnés numériques (mai 2026, essais inclus) [S59] |

---

## 2. Fiches détaillées par application

### 2.1 FotMob

**Modèle économique**
- [F-sec] Le CA 2024 de 129,05 M NOK provient « principalement de la pub display in-app, de l'affiliation et de placements publicitaires fixes » [S10][S11].
- [F] Depuis janvier 2025, **bwise Media gère en exclusivité les ventes publicitaires mondiales et les partenariats iGaming** de FotMob, en priorité aux US et au UK. Les formats annoncés sont display dynamique, « hero placements » et intégrations natives. Une source mentionne aussi des cotes spécifiques aux matchs [S9].
- [F] Le deck commercial décrit le **« hero placement »** comme le format phare : en page d'accueil les jours de match, avec titre, texte et CTA. S'y ajoutent des **unités IAB ciblées par pays et par préférences** (compétitions et équipes favorites) et du **contenu co-brandé TikTok/Instagram** pour la Gen Z [S8].
- [F] La page « Advertise » met en avant placements premium, sponsorings et contenus sociaux de marque [S6].

**Prix relevés** (App Store, captures indexées non datées sauf mention)
| Pays | Mensuel | 3 mois | Annuel | Family | Retrait pub (achat unique) | Source |
|---|---|---|---|---|---|---|
| France | 1,99 € | 5,99 € | 17,99 € | n.c. | 2,99 € (+ « Gold Member » 2,99 €) | [S3] |
| États-Unis | 1,99 $ | 4,99 $ | 15,99 $ | 2,99 $/mois ; 29,99 $/an | 2,99 $ | [S1][S4] |
| Royaume-Uni | 1,99 £ | 4,99 £ | 14,99 £ | n.c. | 2,99 £ | [S1] (comparatif daté du 29/09/2026) |

- [F] App Pricing Lab recense **8 achats intégrés** sur l'App Store (instantané de mars 2026) [S4].
- [NV] Une ancienne fiche UK montrait « 1 year subscription £7.49 » et « 3 months £2.49 » [S4], soit des prix antérieurs. Je n'ai trouvé aucune mention d'essai gratuit.
- [NV] Je n'ai pas trouvé de description officielle du contenu de FotMob+ au-delà du retrait de la pub.

**Audience** : [F] 20M+ MAU (page Advertise) [S6] ; [F] 21M d'utilisateurs mensuels dans le monde et 2,6M MAU aux US (media kit 2026) [S7] ; [NV] « près de 25M MAU » (post LinkedIn non daté) [S7]. [F-sec] Sensor Tower : les WAU US sont passés de 1,2M à 1,6M pendant les 3 premières semaines de la Coupe du monde 2026 [S7]. [F-sec] Shifter : 300 000 téléchargements le premier jour de la Coupe du monde [S12].

**Revenus publics** (registre norvégien Brønnøysund, via agrégateurs)
- [F-sec] **2025 : CA 207,9 M NOK** (207 851 000), contre 129,1 M NOK en 2024 (+61 %). Résultat avant impôt 116,5 M NOK, **résultat net 91,1 M NOK**, résultat d'exploitation 108,2 M NOK, marge d'exploitation 52,1 % [S10][S11][S12].
- [F-sec] 2023 : 87 M NOK. 2024 : EBITDA 56,7 M NOK, environ 29–30 salariés, fondateurs Christer et Tommy Nordvik à ~47 % chacun [S10][S12].
- [D] Ordre de grandeur : 207,9 M NOK ÷ ~21M MAU ≈ **10 NOK par MAU et par an** (≈ 0,9 € au taux approximatif de 11,5 NOK/€, taux non vérifié).
- Remarque : FotMob est norvégien. Ses comptes relèvent du **Brønnøysundregistrene**, pas de Companies House (aucune entité UK pertinente trouvée).

**Notes stores** : [NV] App Store 4,9 (60K notes) et Google Play 4,7 (756K) selon Footrival [S60] ; 4,8 (780K) selon Topapps [S61]. Les deux sources se contredisent ; valeurs à vérifier en direct.

**Critiques récurrentes** [F, avis individuels]
- Pubs **au milieu des articles**, alors qu'elles étaient auparavant en bas [S17].
- **Pop-ups qui masquent** articles et commentaires live [S17].
- [F-sec] Plein écran sur l'écran du match live et **vidéos en lecture automatique avec le son** [S18][S19].
- Pubs qui ouvrent l'App Store ; pubs répétitives ou douteuses (« Hi, wanna chat ») [S19].
- Contre-point : certains avis jugent la pub « minimale et facile à fermer » [S17].

**Points forts** : qualité perçue (xG, cartes de tirs, widgets), prix d'abonnement très bas (≈ 18 €/an en FR), équipe minuscule et très rentable.

---

### 2.2 Sofascore

**Modèle économique**
- [F] Sofascore propose depuis longtemps un abonnement sans pub dans le menu profil [S13].
- [F] **Nouveaux plans « Plus » et « Pro »** (changelog App Store, version 26.08.10, environ 10–17 août 2026). Ils « débloquent des analyses de match supplémentaires et des probabilités de victoire » [S14].
- [F-sec] **Plus** retire la pub, essai 7 jours, facturation mensuelle ou annuelle (annuel environ 19 % moins cher). **Pro** retire la pub et ajoute un onglet « AI Insights » (probabilités de résultat jusqu'à 3 jours avant le match), essai 3 jours, mensuel. Dans la région testée par cette source, Pro coûte un peu plus de 5 fois Plus par mois [S15].
- [F-sec] Aucun historique de fiabilité publié pour les prévisions Pro [S15].
- [F] B2B : **widgets gratuits et sans limite** pour les médias, infographies sur mesure, placements partenaires « visibles dès l'ouverture de l'app » [S26][S27]. Partenariat NHL sur les données (octobre 2026) [S27].

**Prix relevés** (App Store, dates de capture inconnues, possiblement anciens)
| Pays | Plus mensuel | Plus annuel | Pro | Source |
|---|---|---|---|---|
| Autriche | 5,00 € | 49,99 € (+ « Remove Ads – 1 year » 49,99 €) | n.c. | [S13] |
| Grèce | 2,49 € | 24,99 € | n.c. | [S13] |
| Turquie | ₺80,00 | ₺799,99 | ₺299,99 | [S14] |
| États-Unis | 6,00 $ (?) | 59,99 $ (?) | 24,99 $ (?) | [S14][S15] (libellés ambigus) |

- [NV] « Premium » à 34,99 £ la première année puis 41,99 £ (footyapps) [S2] ; 4,99–7,99 £/mois (smartmatchpick) [S2]. Sources peu fiables qui se contredisent.
- [NV] Anecdote sur X : « paie 40 £/mois pour les AI insights » [S15]. **Aucun prix France (€) n'a pu être relevé.**

**Audience** : [F] 40M MAU (communiqué Sofascore lié aux 100M téléchargements Android, 2026) [S16] ; ancienne version de la page B2B : 25M MAU [S26]. [F-sec] 5e mondial des apps de sport en MAU selon Sensor Tower State of Mobile 2026 [S16][S25].

**Revenus publics** (FINA, registre croate)
- [F-sec] **Sofa IT d.o.o., 2025 : revenus totaux 28,92 M€ (+23,5 %), bénéfice net 7,13 M€ (+68,3 %)** [S28][S29].
- [F-sec] Exercice antérieur (article Forbes Hrvatska d'il y a environ 3 ans) : 15,37 M€ de CA et 4,47 M€ de bénéfice [S30].
- [D] 28,9 M€ ÷ 40M MAU ≈ **0,72 € par MAU et par an**.

**Notes stores** : [F-sec] Google Play 4,53 (1,1M notes, AppBrain) ; App Store 4,9 (74K, Gizmodo) [S62]. [NV] 3,8 selon Topapps [S61].

**Critiques récurrentes** [F, avis individuels]
- **Statistiques joueurs passées derrière un paywall** (« Pro »), dont l'onglet « top players » d'un club. Des utilisateurs demandent le retour des fonctions autrefois gratuites [S17b].
- **Pubs encore visibles après abonnement** ; écran « pris d'assaut » par une pub pendant le détail du match (Trustpilot, août 2026) [S17b].
- [F-sec] Plein écran fréquent et long, ouvrant parfois des liens externes (GameBrain) [S23].
- [F-sec] Les avis 1–3 étoiles portent sur la pub, le « paywall de stats grandissant » et des erreurs de données [S18].

**Points forts** : profondeur statistique, notes de joueurs, multi-sport, produit B2B (widgets) qui génère de la notoriété.

---

### 2.3 Flashscore (Livesport)

**Modèle économique**
- [F] La FAQ officielle indique que la pub finance la gratuité. **L'offre sans pub n'existe que sur iOS**, l'arrivée sur Android est seulement « possible » [S22]. Une réponse du développeur sur Google Play (fiche mise à jour en novembre 2026) confirme l'absence d'option sans pub sur Android, « nécessaire pour couvrir les coûts » [S21b].
- [F] **Les cotes et le contenu paris restent affichés** parce qu'ils « apportent de la valeur ». Ils **ne peuvent pas être masqués pour l'instant** ; une option dans les réglages est « envisagée » [S22]. Sur Soccerway (même groupe), la FAQ évoque la possibilité de **masquer le contenu paris contre un supplément** [S22].
- [F] Les collaborations sponsorisées dans les vidéos ou infographies et les pubs des lecteurs tiers (YouTube) ne peuvent pas être masquées [S22].

**Prix relevés** (annonce officielle « Flashscore introduces ad-free Flashscore+ », non datée ; environ 430 jours avant consultation selon le moteur, soit environ fin septembre 2025 [D/NV])
| Devise | Mensuel | « Season pass » 12 mois | Source |
|---|---|---|---|
| EUR | 3,99 € | 33,99 € | [S20] |
| GBP | 3,99 £ | 29,99 £ | [S20] |
| DKK | 39 kr | 249 kr | [S20] |
| USD (Adapty) | 3,99 $ | 29,99 $ | [S21] |

- [F] L'offre ne retire **que les bannières**. Elle avait été testée longtemps sur iOS avant la hausse de prix, et les abonnés existants conservent leur tarif [S20].

**Audience** : [F-sec] **125,3M MAU en octobre 2025** (record), 155,9M avec BeSoccer [S24][S25] ; n°1 mondial des apps de sport en MAU et en croissance de MAU, n°5 en téléchargements (Sensor Tower State of Mobile 2026, selon iGB) [S25].

**Revenus publics** [F-sec] **Livesport 2025 : CA 3,21 Md CZK** (2,67 Md en 2024, +20 %), résultat d'exploitation 1,12 Md CZK (841 M en 2024), **résultat net 2,24 Md CZK** [S24][S24b]. Note [D] : un résultat net supérieur au résultat d'exploitation suggère des éléments financiers ou exceptionnels ; à vérifier dans le rapport annuel. Aucune ventilation pub / affiliation paris n'a été trouvée. [D] ≈ 3,21 Md CZK ÷ 155,9M ≈ 20 CZK par MAU et par an (≈ 0,8 €, taux non vérifié).

**Notes** : [NV] 4,9 App Store (175K) et 4,8 Google Play (2,6M) selon Footrival [S60] ; Trustpilot 2,2/5 (56 avis) [S23].

**Critiques** : [F] pubs plein écran et non désactivables, sans option payante sur Android [S21b] ; pubs qui redirigent vers l'App Store [S23].

**Points forts** : vitesse (classé plateforme de résultats la plus rapide au UK, enquête pré-Coupe du monde 2026 [S25]), couverture multi-sport, échelle.

---

### 2.4 OneFootball (et « OneFootball+ »)

**Modèle économique**
- [F-sec] Plus de **90 % du CA vient de la publicité** (SportsPro, interview du co-CEO Patrick Fischer, article d'environ 3 ans) [S34]. Le COO qualifie la pub média de « bread and butter » ; le PPV est un premier pas vers le direct-to-consumer [S35].
- [F] **Abonnement sans pub iOS** (page d'aide officielle) : il retire les bannières pour **0,99 €/mois**, uniquement sur Apple, Android « en préparation » (page d'environ 650 jours) [S31]. App Store : 0,99 $ US (tracker mars 2026), 1,29 $ CA, 0,99 £ UK, ₹79 IN [S32].
- **« OneFootball+ » / « OneFootball Plus »** : [NV] cité seulement par des profils investisseurs secondaires [S37]. **Aucune annonce officielle ni aucun prix trouvés.** Je n'ai donc pas pu confirmer qu'il s'agit d'un produit distinct de l'abonnement sans pub à 0,99 €.
- [F] Streaming et passes : Serie BKT (LaB Channel) **69,99 €/saison**, 49,99 € en Black Friday jusqu'au 1er décembre [S33] ; City+ Access (Manchester City) en abonnement mensuel, lancé en juillet 2026 [S37] ; chaîne « European Leagues+ » [S37] ; marketplace in-app (merch, billets, abonnements), annoncée mi-2025 [S37].
- [F] **Partenariat Polymarket (juin 2026)** : marchés prédictifs intégrés aux pages match, aux contenus éditoriaux, au display et à la vidéo, puis des widgets de prédiction live. Polymarket est le partenaire exclusif dans l'app, là où c'est légal (pas en Allemagne) [S36].
- [F-sec] Web3 : token OFC (prévente en juin 2025) ; un accès sans pub pour les détenteurs est **évoqué**, pas confirmé [S38].
- [F-sec] Finances : « en voie d'un **EBITDA positif pour la première fois** » en 2026 (Fischer, SportBusiness, août 2026), modèle « asset-light », fermeture de l'entité Asie-Pacifique [S39]. Environ 283 salariés en mars 2026, contre 470 en 2023 [S40]. [NV] CA : 77,7 M$ (RocketReach), 25–50 M$ (LeadIQ) ; 33,8 M€ en 2022 pour l'entité allemande (Implisense) [S35][S40].

**Audience** : [F] « 645M fans/mois » de portée revendiquée, réseaux sociaux inclus (communiqué Polymarket) [S36] ; [F-sec] environ 20M utilisateurs gérés en direct sur l'app et le web (ancien) [S34] ; [NV] 12,4M MAU estimés (AppGoblin), 75,6M installations Android [S63].

**Notes** : [F-sec] Google Play 4,6 (1,63M votes), App Store 4,8 [S63].

**Critiques** : [F] des pubs qui **réapparaissent à chaque ouverture** malgré l'abonnement, jusqu'à la résiliation ; une mise à jour « remplie de pubs intrusives » [S31b].

**Points forts** : actualité et contenu éditorial agrégés, streaming légal de petites ligues, partenariats clubs et ligues.

---

### 2.5 LiveScore (LiveScore Group)

- [F-sec] **LiveScore Group, exercice clos au 31/03/2025 : CA 206,3 M£** (+15,3 % sur 179,0 M£), dont B2C 185,1 M£ (+18,3 %) et UK 175,6 M£. **Perte nette 28,6 M£** (26,7 M£ selon d'autres sources, probablement la perte d'exploitation), contre 48,9 M£ l'année précédente [S44][S44b]. Sortie des Pays-Bas en novembre 2024 [S44].
- [F-sec] Modèle explicitement « **média au service de l'acquisition de parieurs** » (LiveScore Bet, Virgin Bet) [S44]. Aucun CA séparé pour LiveScore Media.
- [F] **50M+ utilisateurs mensuels de l'app** (LinkedIn du groupe, non daté) ; 45M dans une version antérieure [S43]. [NV] 2,2–2,5M MAU estimés par AppGoblin [S43].
- [F-sec] Une option payante « réduit » la pub, prix introuvable [S41]. [NV] 5 $/mois d'après une source non fiable.
- [F] App Store UK : 4,8. Le développeur rappelle qu'un **interrupteur « Odds »** permet de masquer les cotes [S42]. Trustpilot : 3,2/5 (241 avis), critiques sur les pubs de l'accueil qui bloquent le défilement [S42].
- [D] Pertinence pour nous : c'est le contre-modèle. L'app de scores sert d'entonnoir d'acquisition pour un opérateur de paris, ce que nous excluons.

### 2.6 365Scores (Entain)

- [F] Racheté par **Entain** (bookmaker) le 5/04/2023 pour 150 M$ plus jusqu'à 10 M$ de compléments. 15M utilisateurs actifs à l'annonce ; **~18M MAU** selon la présentation investisseurs de juin 2023, dont environ la moitié sur des marchés de paris régulés [S45].
- [F] App Store US : **« Remove ads forever » 9,99 $** (tracker du 04/04/2026), 12,99 $ CA (ancien), abonnements **VIP et Tips** de 9,99 $ à 119,99 $, « expert predictions » [S46].
- [F-sec] Avis : un utilisateur a payé 9,99 $ pour retirer la pub [S46]. [NV] CA estimés entre 5 et 37,5 M$ selon les agrégateurs [S46].
- Aucun chiffre 2025–2026 (MAU, CA) n'est publié séparément par Entain [S47].

### 2.7 BeSoccer (Livesport depuis novembre 2024)

- [F] Acquisition finalisée en novembre 2024 : BeSoccer, BeSoccer Pro et Resultados de Fútbol, environ **25M utilisateurs mensuels** ajoutés [S48].
- [F] Le retrait permanent de la pub passe par une **app séparée « BeSoccer Plus »**, payante (réponse du développeur sur l'App Store) [S49]. **Prix non trouvé.**
- [F-sec] BeSoccer est cité comme étude de cas Google AdMob / Ad Manager (monétisation pub) [S49].

### 2.8 ESPN et theScore (US, pertinence limitée pour la France)

- [F] **ESPN Unlimited** : 29,99 $/mois ou 299,99 $/an ; **ESPN Select** : 11,99 $/mois. **Les deux formules contiennent de la pub** pendant les directs et les émissions [S51]. L'app intègre stats, **paris**, fantasy, commerce et multiview ; DraftKings alimente l'onglet paris et offre un mois d'ESPN Unlimited aux nouveaux parieurs [S51][S52].
- [F] ESPN Bet a fermé le 1/12/2025 et a été renommé **theScore Bet** (PENN) [S53]. theScore est un média dont la raison d'être économique est l'opérateur de paris.
- [D] Enseignement : aux US, l'app sportive « premium » est un **bundle droits TV + paris**, sans équivalent transposable pour une app de scores sans paris en Europe.

### 2.9 L'Équipe (référence française)

- [F] **300 000 abonnés numériques** annoncés le 19/05/2026, contre 254 000 en janvier et 285 000 en mars (+18 % depuis le 1er janvier), **essais inclus** [S59].
- **Prix** (sources tierces qui divergent, aucune page officielle lue) :
  - [F-sec] Essentiel : 0,99 € le 1er mois, puis 7,99 €/mois avec engagement 12 mois ou 10,99 €/mois sans engagement. Classique : 0,99 € puis 8,99 € ou 12,99 €/mois [S57].
  - [F-sec] Fiche App Store : abonnements « dès 9,99 €/mois (1er mois 0,99 €) sans engagement ». Classique = tous les contenus, kiosque, 2 comptes [S58].
  - [F-sec] **L'Équipe + Ligue 1+** : 22,99 €/mois engagé, 27,99 € sans engagement ; promotion à 14,99 €/mois pendant 3 mois (souscriptions du 1/08 au 6/09/2026) [S56].
  - [NV] Promos ponctuelles : 3,99 €/mois ou 4,99 €/mois pendant 1 an ; 2,19 €/mois pour les 80 ans du journal (expirées) [S57][S58].
- [F] Les formules diffèrent surtout par le nombre de comptes et les avantages éditoriaux [S57]. **Je n'ai trouvé aucune source qui confirme que l'abonnement supprime la publicité** ; la version gratuite contient de la pub [S58b].
- [F-sec] Note App Store 4,6 (environ 1 250–1 280 votes, Journal du Geek et Presse-Citron) [S58]. Avis isolé sur la lenteur du suivi des scores [S58].
- [D] Pertinence : la valeur payante de L'Équipe repose sur **l'exclusivité éditoriale et les droits vidéo** (Ligue 1+), pas sur les scores en direct, qui restent gratuits. Le marché français paie pour du **contenu**, pas pour des données.

---

## 3. Revenus publics comparés

| Société | Exercice | CA | Résultat | Audience de référence | CA / MAU / an [D] |
|---|---|---|---|---|---|
| FotMob AS | 2025 | 207,9 M NOK | Net 91,1 M NOK | ~21M MAU | ≈ 10 NOK (≈ 0,9 €) |
| Sofa IT d.o.o. (Sofascore) | 2025 | 28,92 M€ | Net 7,13 M€ | 40M MAU | ≈ 0,72 € |
| Livesport (Flashscore + BeSoccer) | 2025 | 3,21 Md CZK | EBIT 1,12 Md CZK ; net 2,24 Md CZK | 155,9M | ≈ 20 CZK (≈ 0,8 €) |
| LiveScore Group | FY au 31/03/2025 | 206,3 M£ (essentiellement paris) | Perte nette ~28,6 M£ | 50M+ | sans objet (CA de paris) |
| OneFootball | 2026 | n.c. (estimations contradictoires) | EBITDA positif « attendu » | n.c. | n.c. |

[D] **Enseignement** : les leaders sans abonnement massif monétisent un MAU autour de **0,7–1 € par an**, essentiellement par la pub et l'affiliation. FotMob atteint une marge d'exploitation d'environ 52 % avec une trentaine de salariés. Pour une app sans paris, **une partie de ce revenu par MAU disparaît**, celle tirée de l'affiliation et de l'iGaming. Aucune source ne permet de la chiffrer. Le revenu par utilisateur doit donc être compensé par l'abonnement, le sponsoring non-paris ou la frugalité des coûts.

---

## 4. Ce qui fonctionne / ce qui irrite

### 4.1 Ce qui fonctionne (faits observés)
1. **Abonnement « sans pub » à petit prix** : FotMob à environ 18 €/an en France, OneFootball à 0,99 €/mois, Flashscore+ à 33,99 €/an. Tous les leaders l'ont, souvent en **annuel** [S3][S20][S31].
2. **Formats sponsorisés liés au contexte du match** (hero placement les jours de match, ciblage par équipe favorite) plutôt que la pub générique [S8].
3. **Produits B2B gratuits comme levier de notoriété** (widgets Sofascore) [S26].
4. **Événements majeurs comme accélérateurs** : record de 137M téléchargements pour la catégorie au T2 2026 avec la Coupe du monde [S64] ; FotMob à 300 000 téléchargements le premier jour [S12].
5. **Petites équipes très rentables** : FotMob, environ 30 personnes, environ 52 % de marge [S11].
6. **Montée en gamme vers l'abonnement « insights »** (Sofascore Pro, août 2026) : un deuxième palier au-delà du simple retrait de pub [S14][S15].

### 4.2 Ce qui irrite (critiques récurrentes)
1. **Interstitiels plein écran et vidéos en lecture automatique avec son**, surtout pendant le live (FotMob, Sofascore, Flashscore) [S17][S18][S23].
2. **Pubs au milieu des contenus et pop-ups** qui masquent le texte ou le fil live [S17].
3. **Pubs qui persistent après paiement** (Sofascore, OneFootball) : la promesse payée n'est pas tenue, ce qui détruit la confiance [S17b][S31b].
4. **Fonctions autrefois gratuites basculées derrière un paywall** (stats joueurs Sofascore) [S17b].
5. **Asymétrie de plateforme** : sans pub sur iOS seulement (Flashscore, OneFootball) [S22][S31].
6. **Cotes et contenus paris imposés**, impossibles à masquer chez Flashscore [S22]. Intégration de marchés prédictifs chez OneFootball [S36].
7. **Prédictions « IA » payantes sans historique de fiabilité publié** [S15].
8. **Redirections publicitaires** vers l'App Store ou des sites externes [S19][S23].

---

## 5. Opportunités de différenciation pour une app SANS paris

[D] Toutes les propositions ci-dessous sont des déductions à partir des constats précédents.

1. **« Zéro pari, zéro cote, garanti » comme promesse de marque.** C'est un positionnement aujourd'hui **libre** : Flashscore impose les cotes, OneFootball intègre Polymarket, 365Scores et LiveScore appartiennent ou servent des opérateurs de paris, FotMob a une régie iGaming exclusive. Cibles naturelles : parents, mineurs de 13 à 17 ans selon la politique d'âge, publics sensibles au jeu, clubs et fédérations soucieux de leur image. Ce positionnement est aussi favorable au référencement auprès des stores et des marques familiales.
2. **Une pub « respectueuse » et contractuelle** : jamais d'interstitiel pendant un match en direct, jamais de vidéo avec son en lecture automatique, aucune pub dans le fil live, un plafond de fréquence publié. Ce sont précisément les irritants n°1 et n°2.
3. **Un abonnement honnête** : une fois payé, **aucune** pub nulle part, sur iOS, Android et web à parité dès le lancement. Ne jamais retirer une fonction gratuite existante pour la mettre derrière le paywall. Chaque irritant n°3 à n°5 de la concurrence devient un argument.
4. **Le prix d'entrée du marché** : il se situe entre **1 et 4 €/mois et 18 et 34 €/an** pour le sans-pub (FotMob, Flashscore+, OneFootball). Un plan annuel autour de 15–25 € est cohérent. Le palier « fonctionnel » (type Sofascore Pro) se paie beaucoup plus cher mais repose sur les probabilités, très proches du pari, que nous excluons.
5. **Une valeur Premium non liée au pari** : alertes avancées (par joueur, par seuil), multi-équipes et famille (FotMob a un plan Family), widgets et Live Activities, thèmes, mode hors-ligne, statistiques historiques, comparaisons, rapports de match personnalisés, export ou partage, multilingue de qualité. Ce sont des fonctions « confort et profondeur » plutôt que « prédiction ».
6. **Un sponsoring non-paris** : présentation de compétitions et de pages équipes par des marques grand public (équipementiers, alimentation, télécoms), contenus co-brandés et formats natifs contextuels. Les annonceurs « brand safe » qui fuient les environnements saturés de paris sont un argument commercial à tester (non vérifié, aucune donnée trouvée).
7. **Partenariats B2B et clubs** : widgets ou données pour clubs amateurs et ligues régionales (l'approche de Sofascore et de OneFootball avec les ligues), en France et dans l'UE d'abord.
8. **La conformité comme atout** : un modèle sans pari simplifie la conformité publicitaire (en France, l'ANJ et la loi encadrent la pub pour les jeux d'argent). C'est un point à faire valider juridiquement, je ne l'ai pas sourcé ici.

**Risque économique à assumer** [D] : renoncer aux paris prive de l'un des leviers de revenu par utilisateur des leaders. Le plan doit donc reposer sur une **forte rétention** et un **taux d'abonnement supérieur à la médiane freemium** (voir §6), plus une structure de coûts légère (modèle FotMob).

---

## 6. Benchmarks publics : conversion freemium vers abonnement, et rétention

> Aucune source ne publie de benchmark **spécifique aux apps de scores de football**. Les chiffres ci-dessous concernent toutes les apps à abonnement, les médias ou les catégories voisines.

### 6.1 Conversion (RevenueCat, State of Subscription Apps 2026)
| Indicateur | Valeur | Statut | Source |
|---|---|---|---|
| Téléchargement vers payant à J35, médiane toutes catégories | **≈ 2,0 %** (top 10 % > 9,1 %) | [F-sec] | [S65][S66] |
| Même indicateur, par store | iOS 2,6 % ; Google Play 0,9 % (une autre synthèse donne 2,9 % App Store) | [F-sec] | [S67] |
| Même indicateur, par région | Amérique du Nord 2,6 % ; Inde et Asie du Sud-Est 1,4 % | [F-sec] | [S65] |
| Apps **freemium**, téléchargement vers payant à J35 | **2,1 %**, contre **10,7 %** en hard paywall (12,1 % en 2025) | [F-sec] | [S65][S67] |
| Essai vers payant selon la durée de l'essai | ≤ 4 j : 25,5 % ; 5–9 j : 37,4 % ; 17–32 j : 42,5 % | [F-sec] | [S65] |
| Essai vers payant, Europe de l'Ouest | 29,7 % | [F-sec] | [S65] |
| Catégories (D35, iOS) | Health & Fitness 3,5 % (max) … Gaming 1,3 % (min) ; **pas de ligne Sports/News trouvée** | [F-sec] | [S67] |

### 6.2 Rétention des abonnés (RevenueCat)
| Indicateur | Valeur | Source |
|---|---|---|
| Rétention à 1 an, plans annuels | 28 % (31 % l'année précédente) | [S68] |
| Rétention à 1 an, plans mensuels | 8 % (10 % l'année précédente) | [S68] |
| Rétention à 1 an des abonnés annuels, freemium vs hard paywall | 28 % vs 27 % | [S68] |
| Apps à prix bas vs prix élevé (rétention médiane) | 36 % vs 23 % | [S68] |
| Abonnés annuels qui résilient et ne reviennent jamais | 95 % ; environ 20 % des mensuels résiliés reviennent dans l'année | [S68] (heise) |

### 6.3 Conversion médias et presse (pertinent pour un modèle « contenu »)
| Indicateur | Valeur | Statut | Source |
|---|---|---|---|
| Français payant pour de l'info en ligne | **12 %** en 2026 (+1) ; moyenne de 20 pays : 17 % | [F] | Reuters Institute DNR 2026 [S69] |
| Visiteur vers abonné, éditeurs de presse (INMA 2022, 166 éditeurs) | médiane 0,6 % ; top quartile 1,4 % | [F-sec] | [S70] |
| Utilisateur enregistré vers abonné (Piano 2024) | ≈ 19 % | [F-sec] | [S70] |
| Churn mensuel médian, abonnements numériques de presse nationale (INMA T4 2024) | 4,6 % | [F-sec] | [S70] |

### 6.4 Rétention d'usage J1 / J7 / J30
| Source | J1 | J7 | J30 | Statut |
|---|---|---|---|---|
| Adjust, Mobile App Trends 2026, **gaming** (janv. 2024–janv. 2026) | 27 % | 13 % | 5 % | [F-sec] PDF primaire cité [S71] |
| Adjust, toutes verticales (benchmark ancien, repris en 2026) | 26 % | 13 % | 7 % | [F-sec] [S72] |
| AppsFlyer 2025, toutes apps, **iOS / Android** | 25,4 % / 20,2 % | n.c. | 5,3 % / 3,8 % | [F-sec] [S73] |
| **Catégorie Sports** (Spreadcast, attribué à AppsFlyer, non daté) | **25,6 %** | **14,6 %** | **6,0 %** | [NV] [S72] |
| Paris sportifs (même source) | 31,0 % | 14,5 % | 4,8 % | [NV] [S72] |
| News à J30 (Braze, via Business of Apps) | n.c. | n.c. | iOS 15,3 % / Android 9,9 % | [F-sec] [S73] |
| Entertainment à J30 | n.c. | n.c. | 2,8–8,5 % selon la source | [NV] [S73] |

[D] **Lecture pour le projet** : une app de scores sans paris devrait viser au moins la ligne « Sports » (J30 ≈ 6 %), et idéalement le niveau « News » (J30 ≈ 10–15 %), grâce aux notifications d'équipe favorite. Côté monétisation, un freemium à **~2 %** des téléchargements convertis à J35 est la médiane du marché. La presse française montre que **seuls ~12 %** des Français paient pour de l'info en ligne.

---

## 7. Cinq enseignements clés

1. **Le marché paie très peu pour retirer la pub** (≈ 1–4 €/mois, 18–34 €/an). L'abonnement est un complément ; les leaders vivent de la pub et de l'affiliation, avec un revenu d'environ **0,7–1 € par MAU et par an** [D d'après S10–S12, S24, S28].
2. **Le pari est omniprésent** chez les concurrents : régie iGaming (FotMob), cotes impossibles à masquer (Flashscore), Polymarket (OneFootball), propriété de bookmakers (365Scores/Entain, LiveScore, theScore). Un **positionnement « zéro pari »** est donc différenciant et libre.
3. **La deuxième vague de monétisation** passe par des paliers « insights » (Sofascore Plus/Pro, août 2026). Elle s'appuie sur des probabilités, donc sur un terrain proche du pari. Notre palier premium doit miser sur le confort, la profondeur et la personnalisation.
4. **Les irritants sont constants et exploitables** : interstitiels en direct, vidéos avec son, pub après paiement, paywall sur des fonctions jusque-là gratuites, sans-pub limité à iOS.
5. **La frugalité gagne** : FotMob (environ 30 salariés, 207,9 M NOK de CA, environ 52 % de marge) contre OneFootball (restructurations, rentabilité seulement attendue en 2026 après l'épisode Web3). Les grands paris de diversification (NFT, droits) ont coûté cher.

---

## 8. Lacunes et sources inaccessibles

- **Bloquées par le réseau de la session** : `apps.apple.com` et `flashscore.com` (erreur DNS ENOTFOUND). Toute lecture directe a été abandonnée ensuite, conformément aux consignes. Pour fiabiliser les prix, il faut autoriser au minimum `apps.apple.com`, `play.google.com`, `flashscore.com`, `revenuecat.com`, `adjust.com` et `lequipe.fr` dans les réglages réseau, puis relancer la vérification.
- **Introuvables** :
  - prix France de Sofascore Plus/Pro, de LiveScore et de BeSoccer Plus ;
  - définition officielle de « OneFootball+ » ;
  - ventilation pub / affiliation / abonnement chez FotMob, Sofascore et Livesport ;
  - nombre d'abonnés payants chez l'un quelconque des concurrents ;
  - benchmarks de conversion ou de rétention spécifiques aux catégories « Sports » ou « News » dans RevenueCat ;
  - Sensor Tower et data.ai : aucun chiffre de rétention sports public trouvé.
- **Companies House** : non pertinent pour FotMob (Norvège) et Sofascore (Croatie) ; utilisé indirectement pour LiveScore (via la presse).
- **Notes stores** : les chiffres viennent d'agrégateurs qui se contredisent, à relever en direct sur les stores FR.

---

## 9. Sources (toutes consultées le 29/11/2026 via extraits de recherche)

**FotMob**
- [S1] footyapps, « FotMob vs SofaScore (2026) » : https://footyapps.com/guide/fotmob-vs-sofascore ; ontourfootball, « FotMob vs Sofascore 2026 » : https://ontourfootball.com/news/fotmob-vs-sofascore-which-is-better-in-2026
- [S2] smartmatchpick, Sofascore Predictions FAQ : https://smartmatchpick.com/guides/sofascore-predictions-faq
- [S3] App Store FR, FotMob (extrait indexé, date inconnue) : https://apps.apple.com/fr/app/fotmob-football-live-scores/id488575683?l=en-GB
- [S4] App Pricing Lab, FotMob IAP (mars 2026) : https://apppricinglab.com/iap/apple/488575683 ; AppCutter : https://appcutter.com/cancel/488575683
- [S6] FotMob, Advertise : https://www.fotmob.com/aboutUs/advertise
- [S7] FotMob Advertising Overview 2026 v2 (PDF) : https://data.fotmob.com/documents/media-kit/FotMob%20Advertising%20Overview%202026%20v2.pdf ; LinkedIn FotMob : https://linkedin.com/company/fotmob ; Sensor Tower Sports Report 2026 : https://sensortower.com/blog/beyond-the-game-the-sports-report-2026
- [S8] FotMob Sales Deck (PDF) : https://data.fotmob.com/1_external/Sales+Deck.pdf
- [S9] iGB, « FotMob and Bwise Media launch exclusive global igaming partnership » : https://igamingbusiness.com/company-news/fotmob-and-bwise-media-launch-exclusive-global-igaming-partnership/ ; SBC News : https://sbcnews.co.uk/technology/2025/10/22/fotmob-bwise-media-partner-world-cup/
- [S10] iGaming Today, « FotMob – the Norwegian success story » : https://www.igamingtoday.com/fotmob-the-norwegian-success-story-youve-probably-never-heard-of/ ; mainsights : https://www.mainsights.io/ma-news/fotball-app-fotmob-explores-acquisition-opportunities-amidst-strong-financial-growth
- [S11] Firmadatabasen, Fotmob AS : https://firmadatabasen.no/selskap/fotmob-as/918850511 ; Proff : https://www.proff.no/regnskap/fotmob/bergen/dataprogramvare-og-utvikling/IF341OV009O ; Kredittverdi : https://kredittverdi.no/foretak/918850511_fotmob_as
- [S12] Shifter, « Fotmob fikk 300.000 nedlastninger første VM-dag og passerte 200 millioner » : https://www.shifter.no/nyheter/omsetter-for-over-200-mill-den-norske-fotballappen-fikk-300000-nedlastninger-forste-vm-dag/467225 ; Shifter 2025 : https://www.shifter.no/nyheter/fotballapp-fortsetter-veksten-og-sikter-mot-200-millioner-i-2025/408286
- [S17] Google Play FotMob (avis) : https://play.google.com/store/apps/details?id=com.mobilefootie.wc2010&hl=en_IE ; App Store US (avis) : https://apps.apple.com/us/app/fotmob-soccer-live-scores/id488575683?see-all=reviews&platform=iphone
- [S18] Unstar, « 5 Soccer Apps Ranked (2026) » : https://unstar.app/blog/fotmob-onefootball-espn-365scores-sofascore-football-score-apps-ranked-2026
- [S19] AnecdoteAI, FotMob : https://www.anecdoteai.com/insights/fotmob ; JustUseApp : https://justuseapp.com/en/app/488575683/fotmob-soccer-live-scores/reviews ; Trustpilot : https://uk.trustpilot.com/review/fotmob.com

**Sofascore**
- [S13] App Store AT : https://apps.apple.com/at/app/sofascore-live-sports-scores/id1176147574?l=en-GB ; App Store GR : https://apps.apple.com/gr/app/sofascore-live-sports-scores/id1176147574 ; Google Play : https://play.google.com/store/apps/details?id=com.sofascore.results
- [S14] App Store US (changelog Plus/Pro) : https://apps.apple.com/us/app/sofascore-live-sports-scores/id1176147574 ; App Store TR : https://apps.apple.com/tr/app/sofascore-live-score-app/id1176147574 ; Soft112 : https://scores-app-ios.soft112.com/
- [S15] with-bet.com, « Sofascore review 2026: what Pro adds » : https://with-bet.com/tools/stats/sofascore ; X (anecdote) : https://x.com/rjb_1998/status/1934280842571882611
- [S16] Sofascore, « Surpasses 100 Million Downloads on Android » : https://www.sofascore.com/news/sofascore-surpasses-100-million-downloads-on-android ; « Among Top Sports Apps in 2026 » : https://www.sofascore.com/news/sofascore-among-top-sports-apps-in-2026
- [S17b] Google Play Sofascore (avis) : https://play.google.com/store/apps/details/?id=com.sofascore.results&hl=en_US ; Trustpilot : https://www.trustpilot.com/review/sofascore.com
- [S23] GameBrain, Sofascore : https://gamebrain.co/game/sofascore-live-sports-scores ; Trustpilot Flashscore : https://ca.trustpilot.com/review/flashscore.com ; JustUseApp Flashscore : https://justuseapp.com/en/app/766443283/flashscore-live-scores/reviews
- [S26] Sofascore B2B, media partnerships : https://corporate.sofascore.com/b2b/media-partnerships ; sports partnerships : https://corporate.sofascore.com/b2b/sports-partnerships
- [S27] Sofascore widgets : https://corporate.sofascore.com/widgets ; Sportcal, NHL x Sofascore : https://www.sportcal.com/newsletters/nhl-agrees-multi-year-sofascore-tie-up/
- [S28] FINA Info.BIZ, Sofa IT d.o.o. : https://infobiz.fina.hr/tvrtka/sofa-it-d-o-o/OIB-96366258208
- [S29] CompanyWall, Sofa IT d.o.o. : https://www.companywall.hr/tvrtka/sofa-it-doo/MM54zC6Y
- [S30] Forbes Hrvatska, directeur de Sofascore : https://forbes.dnevnik.hr/tech/direktor-tvrtke-sofascore-otkriva-za-forbes-hrvatska-zasto-su-uzeli-u-najam-cijeli-poslovni-toranj-i-nagomilali-zalihu-kvadrata/

**Flashscore / Livesport / BeSoccer**
- [S20] Flashscore, « introduces ad-free Flashscore+, new subscription prices » : https://www.flashscore.com/news/flashscore-introduces-ad-free-flashscore-new-subscription-prices/KSkarX2d ; version UK : https://www.flashscore.co.uk/news/flashscore-introduces-ad-free-flashscore-with-new-subscription-prices/xfLPIrAs/ ; version DK : https://www.flashscoreusa.com/news/flashscore-introducerer-reklamefri-flashscore-nye-abonnementspriser/QaVrgCMN/
- [S21] Adapty paywall library, Flashscore : https://adapty.io/paywall-library/flashscore-live-scores/
- [S21b] Google Play Flashscore : https://play.google.com/store/apps/details?id=eu.livesport.FlashScore_com&hl=en&gl=AL
- [S22] Flashscore FAQ pub : https://www.flashscore.com/faq/ads ; FAQ cotes : https://www.flashscore.com/faq/odds ; Soccerway FAQ US : https://us.soccerway.com/faq/ads
- [S24] Aroundprague, « Livesport and Flashscore: 155 million users and CZK 2.24bn profit » : https://aroundprague.cz/en/people/pavel-krbec-how-czech-livesport-and-flashscore-reached-155-million-users-and
- [S24b] Aroundprague, « Livesport revenue hits record 3.2 billion CZK » : https://aroundprague.cz/en/people/martin-hajek-and-livesport-turnover-of-the-czech-sports-results-empire-grows-to
- [S25] iGB, « Flashscore named world's number one sports app by Sensor Tower » : https://igamingbusiness.com/company-news/flashscore-named-worlds-number-one-sports-app-by-sensor-tower/ ; ITBrief : https://itbrief.co.uk/story/flashscore-named-uk-s-fastest-sports-results-platform
- [S48] Flashscore, « Livesport acquires BeSoccer and adds 25M monthly users » : https://www.flashscore.co.uk/news/livesport-acquires-besoccer-and-adds-25m-monthly-users-to-flashscore-s-100m/WfXU8BJ0/ ; SBC News : https://sbcnews.co.uk/technology/2024/11/06/livesport-finalises-acquisition-of-besoccer-assets-portfolio/
- [S49] App Store, BeSoccer Plus : https://apps.apple.com/mx/app/besoccer-plus/id669494869 ; Google AdMob, BeSoccer : https://www.google.ru/intl/en/ads/publisher/stories/besoccer/

**OneFootball**
- [S31] OneFootball Support, « The OneFootball Ad-Free Subscription (iOS) » : https://onefootballsupport.zendesk.com/hc/en-us/articles/4404631734289-The-OneFootball-Ad-Free-Subscription-iOS
- [S31b] App Store OneFootball (avis) : https://apps.apple.com/us/app/id382002079
- [S32] App Pricing Lab, OneFootball : https://apppricinglab.com/iap/apple/382002079 ; App Store CA : https://apps.apple.com/ca/app/id382002079 ; App Store GB : https://apps.apple.com/gb/app/onefootball-football-scores/id382002079
- [S33] News Minimalist, Serie BKT pass Black Friday : https://www.newsminimalist.com/articles/onefootball-offers-serie-bkt-annual-pass-for-euro4999-in-black-friday-deal-001373e5
- [S34] SportsPro, « New OneFootball co-CEO favours open platform » : https://www.sportspro.com/news/onefootball-platform-rights-web3-serie-a-bundesliga-ceo-interview/
- [S35] Textilwirtschaft (interview F. Koch) : https://www.textilwirtschaft.de/people-culture/was-macht-eigentlich-franz-koch-85-millionen-aktive-nutzer-sind-unsere-waehrung-134702 ; Implisense : https://app.implisense.com/en/companies/onefootball-gmbh-berlin--DEE1IBVQWK75 ; RocketReach : https://rocketreach.co/onefootball-profile_b5ec862bf42e7c6d
- [S36] Communiqué OneFootball x Polymarket (PR Newswire) : https://www.prnewswire.com/in/news-releases/onefootball-and-polymarket-announce-partnership-to-bring-football-prediction-markets-to-global-fans-302795379.html ; Inside World Football : https://www.insideworldfootball.com/2026/06/03/polymarket-targets-onefootballs-645m-users/ ; SBC News : https://sbcnews.co.uk/marketing/2026/06/01/polymarket-partners-with-onefootball/
- [S37] SportsPro, marketplace : https://www.sportspro.com/news/broadcast-ott/onefootball-e-commerce-ticketing-stadion-marketplace/ ; City+ Access : https://company-news.onefootball.com/of-news/onefootball-and-manchester-city-acces ; European Leagues+ : https://europeanleagues.com/european-leagues-launch-dedicated-european-leagues-channel-on-onefootball-platform/ ; Altss : https://altss.com/profile/onefootball-gmbh
- [S38] PR Newswire, prévente OFC : https://tools.prnewswire.com/en-us/live/20823/release/20250620EN14420 ; BitMart OFC : https://bitmart.zendesk.com/hc/en-us/articles/49497828778011-OneFootball-Credits-OFC
- [S39] SportBusiness Podcast « Token gains: OneFootball back from the brink » (13/08/2026) : https://shows.acast.com/sportbusiness-today ; SportBusiness organisation : https://media.sportbusiness.com/organisation/onefootball/
- [S40] Revelio Labs, effectifs OneFootball : https://www.reveliolabs.com/companies/onefootball/employees ; LeadIQ : https://leadiq.com/c/onefootball/5a1d7e47240000240058252f
- [S63] AppGoblin OneFootball : https://appgoblin.info/apps/de.motain.iliga ; Gizmodo : https://gizmodo.com/download/onefootball-live-soccer-scores ; AppBrain : https://www.appbrain.com/dev/Onefootball+GmbH/

**LiveScore / 365Scores / ESPN / theScore**
- [S41] Footrival, « Sofascore alternatives in 2026 » : https://footrival.com/sofascore-alternative
- [S42] App Store UK LiveScore : https://apps.apple.com/gb/app/id356928178 ; Trustpilot : https://au.trustpilot.com/review/www.livescore.com
- [S43] LinkedIn LiveScore Group : https://linkedin.com/company/livescoregroup ; LinkedIn LiveScore : https://linkedin.com/company/livescore ; AppGoblin : https://appgoblin.info/apps/356928178
- [S44] NEXT.io, « LiveScore Group cuts net loss » : https://next.io/news/results/livescore-group-cuts-net-loss-fy25/ ; iGaming News Today : https://igamingnewstoday.com/finance/livescore-group-hits-206-3m-fy25-under-sam-sadi-growth/
- [S44b] SBC News, « LiveScore narrows losses to £27m » : https://sbcnews.co.uk/europe/2026/04/13/livescore-loss-cut-to-27m/
- [S45] Gaming Intelligence, « Entain agrees $150m acquisition of 365scores » : https://www.gamingintelligence.com/finance/manda/171490-entain-agrees-150m-acquisition-of-365scores/ ; Entain, présentation 365scores (juin 2023) : https://www.entaingroup.com/media/oihhjoy1/entain-365scores-transcript-08062023.pdf
- [S46] App Pricing Lab, 365Scores : https://apppricinglab.com/iap/apple/571801488 ; App Store CA : https://apps.apple.com/ca/app/id571801488?l=en-ca ; JustUseApp : https://justuseapp.com/en/app/571801488/365scores-scores-en-direct/reviews
- [S47] Entain, résultats 2025 : https://www.entaingroup.com/news-insights/latest-news/2026/2025-full-year-results/
- [S51] ESPN, « What new ESPN DTC service plans cost » : https://africa.espn.com/espn/story/_/id/45989279/what-new-espn-dtc-service-plans-costs-key-facts ; SlashGear : https://www.slashgear.com/1956269/what-is-espn-unlimited-price-how-much-cost-what-included-new-service
- [S52] RotoWire, ESPN Unlimited via DraftKings : https://www.rotowire.com/article/espn-unlimited-free-trial-get-1-month-free-of-espn-unlimited-125180
- [S53] ESPN BET, « Rebrand to theScore Bet » : https://espnbet.zendesk.com/hc/en-us/articles/40921200115725-ESPN-BET-Rebrand-to-theScore-Bet ; Hollywood Reporter : https://www.hollywoodreporter.com/tv/tv-news/espn-bet-shuttered-amid-nba-gambling-scandal-1236419854/

**L'Équipe**
- [S56] TV-Direct, « L'Équipe + Ligue 1+ : prix 2026 » : https://www.tv-direct.fr/actualites/lequipe-ligue-1-plus-abonnement/
- [S57] Alloforfait, la chaîne L'Équipe et ses abonnements : https://alloforfait.fr/tv/lequipe ; Budgenie : https://budgenie.fr/lequipe-moins-cher/ ; Spliiit : https://www.spliiit.com/blog/abonnement-equipe-prix-papier-numerique
- [S58] App Store FR, L'Équipe : https://apps.apple.com/FR/app/id318133983 ; Journal du Geek : https://www.journaldugeek.com/telecharger/loisirs/lequipe-fr.html ; Presse-Citron : https://www.presse-citron.net/telecharger/loisirs/sports-divertissement/lequipe-fr.html ; Dealabs : https://www.dealabs.com/bons-plans/abonnement-mensuel-a-lequipe-numerique-pendant-1-an-puis-1199eurmois-3175684
- [S58b] Spliiit (comparatif gratuit vs payant) : https://www.spliiit.com/blog/abonnement-equipe-prix-papier-numerique ; CBNews : https://www.cbnews.fr/node/23428
- [S59] Mind Media, « L'Équipe passe la barre des 300 000 abonnés numériques » : https://www.mind.eu.com/media/article/lequipe-passe-la-barre-des-300-000-abonnes-numeriques/ ; The Media Leader FR : https://fr.themedialeader.com/apres-avoir-atteint-300-000-abonnes-numeriques-lequipe-deploie-son-plus-grand-dispositif-editorial-pour-le-mondial/

**Comparatifs et notes stores**
- [S60] Footrival : https://footrival.com/sofascore-alternative
- [S61] Topapps : https://topapps.app/en/best-apps-football-live-scores
- [S62] AppBrain Sofascore : https://www.appbrain.com/app/sofascore-live-sports-scores/com.sofascore.results ; Gizmodo : https://gizmodo.com/download/sofascore-live-score

**Benchmarks**
- [S64] Mobile Marketing Reads (Sensor Tower), « 137 million downloads in Q2 2026 » : https://www.mobilemarketingreads.com/sports-news-statistics-live-scores-apps-hit-record-137-million-downloads-in-q2-2026/ ; Sensor Tower : https://sensortower.com/blog/beyond-the-game-the-sports-report-2026
- [S65] RevenueCat, « State of Subscription Apps in 10 minutes… 2026 » : https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026 ; tasu.ai : https://tasu.ai/library/trial-to-paid-conversion-rate-benchmark
- [S66] RevenueCat, State of Subscription Apps 2026 : https://www.revenuecat.com/state-of-subscription-apps
- [S67] Neoads, « 2.1% vs 10.7% » : https://neoads.substack.com/p/hard-paywalls-convert-less-but-earn ; PPC Land : https://ppc.land/the-app-middle-class-is-dying-and-revenuecats-data-shows-exactly-how-fast/
- [S68] RevenueCat SOSA 2026 : https://www.revenuecat.com/state-of-subscription-apps-2026/ ; heise : https://heise.de/-11310636 ; TechCrunch : https://techcrunch.com/2026/03/10/ai-powered-apps-struggle-with-long-term-retention-new-report-shows
- [S69] Reuters Institute, Digital News Report 2026, France : https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/france ; Executive summary : https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/dnr-executive-summary
- [S70] Synthèse Piano / INMA (via roundups) : https://digitalcontentnext.org/blog/2025/09/25/state-of-subscriptions-2025-pushing-past-the-paywall-plateau/ ; https://www.mocono.app/tools/subscription-benchmark-tool
- [S71] Adjust, Mobile App Trends 2026 (PDF) : https://investgame.net/wp-content/uploads/2026/02/2026-02-18-adjust_mobile_app_trends_2026_41_pgs_wp.pdf
- [S72] Adjust, « What makes a good retention rate » : https://www.adjust.com/blog/what-makes-a-good-retention-rate/ ; Spreadcast : https://spreadcast.app/resources/app-retention-benchmarks
- [S73] Braze, App Retention Benchmarks : https://www.braze.com/resources/articles/mobile-app-retention ; GetStream : https://getstream.io/blog/app-retention-guide/
