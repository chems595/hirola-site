# STRATÉGIE DE MONÉTISATION ET DE CROISSANCE — PROJET FOOTBALL

> Version 1.0 — 29/11/2026. **Rapport d'analyse : aucune modification de l'application n'a été faite pour le produire.**
> Chiffres sourcés : `research/COMPETITOR_MONETIZATION.md`, `research/ADS_PAYMENTS_LEGAL.md`, `research/GROWTH_PARTNERSHIPS.md`, et les sources listées en fin de document. Tout le reste est une **hypothèse explicite**. Simulation reproductible : `finance/simulate.mjs` → `finance/SIMULATION_RESULTS.md`.
> **Aucune estimation n'est une garantie de revenus.** Les montants « résultat » ne comprennent ni ta rémunération, ni les impôts.
>
> Limite de la recherche : l'environnement bloquait l'ouverture directe de nombreux sites (stores, Flashscore, fournisseurs, boutiques). Les chiffres viennent d'extraits de moteurs de recherche ou de rapports tiers et doivent être revérifiés avant décision.

---

## 0. Résumé exécutif — verdict critique

1. **Le marché paie peu par utilisateur.** Les leaders monétisent environ **0,7 à 1 € par utilisateur actif mensuel (MAU) et par an**, surtout par la publicité et l'affiliation (déduit de leurs comptes 2025 : FotMob ≈ 208 M NOK de CA, Sofascore ≈ 28,9 M€). Notre modèle aboutit au même ordre de grandeur (0,68 €/MAU/an au cas central) : **la rentabilité est une affaire de volume, pas de prix**.
2. **Le seuil de rentabilité se situe vers 25 000–30 000 MAU** (cas central, licence de données à ~130–300 €/mois). Si la licence de redistribution coûte ~1 000 €/mois, il passe au-delà de 40 000 MAU. **Sous 10 000 MAU, aucune combinaison réaliste ne couvre les coûts fixes** : la priorité absolue des 12 premiers mois est la croissance et la rétention, pas l'optimisation des revenus.
3. **Le levier le plus sous-exploité par la concurrence est la confiance** : tous les leaders sont liés aux paris (régie iGaming chez FotMob, cotes non masquables chez Flashscore, apps détenues par des bookmakers). Un positionnement **« zéro pari, pub discrète, données fiables »** est libre et cohérent avec ce qui est déjà construit.
4. **Mix recommandé** :
   - publicité discrète et non personnalisée (≈ 30–40 % du revenu) ;
   - Premium à 2,49 €/mois ou 19,99 €/an, plus un retrait de pub à vie à 9,99 € (≈ 40 %) ;
   - affiliation officielle sans paris ;
   - sponsoring à partir de ~50 000 MAU.
5. **Les bloquants juridiques précèdent les revenus.** Rien ne peut être activé en production avant :
   - le contrat de données (G1) ;
   - l'AIPD et une CMP certifiée pour la publicité (G17) ;
   - les CGV et les obligations d'abonnement pour le Premium (G15).
6. **Design « corps et têtes »** : faisable et recommandé, sous forme d'**illustrations originales** (silhouettes en maillot du club, avec numéro). Les vraies têtes de joueurs réels exigent une **banque d'images licenciée** (photos Getty fournies via Sportradar Images, ou Getty/IMAGO en direct), sur devis. Un visage « ressemblant » généré pour un joueur réel est écarté (droit à l'image, tromperie).

---

## 1. Analyse de l'application actuelle (état au 29/11/2026)

| Domaine | État | Conséquence pour la monétisation |
|---|---|---|
| Fonctionnel | Accueil, centre de match, fiches, favoris, recherche, réglages, 7 langues, thèmes, temps réel, notifications | Base gratuite **réellement utile** : condition d'un freemium sain |
| Données | Démo fictive ; adaptateur API-Football non validé sur clé réelle ; aucun contrat | **Aucun revenu possible avant G1.** Le coût de licence est la principale inconnue du modèle |
| Comptes | Aucun (favoris locaux, installation anonyme) | Premium possible sans compte (droits liés au compte store, via RevenueCat avec identifiant anonyme). Comptes utiles plus tard pour le multi-appareils |
| Publicité | Aucune ; l'app affiche « aucune publicité, aucun traceur » | Activer la pub implique : textes de confidentialité, App Privacy / Data safety, CMP, AIPD (G17) |
| Rétention | Favoris et notifications. **Manquent** : onboarding « choisis tes équipes », widgets, Live Activities, résumé quotidien, partage d'images | Ce sont les meilleurs leviers de rétention : à faire **avant** la monétisation agressive |
| Design | Identité premium, écussons générés, terrain SVG à pastilles numérotées | Les figures de joueurs illustrées augmenteraient l'immersion (§14) |
| Architecture | Modulaire, API versionnée, config validée, outbox, cache | Permet d'ajouter un module `monetization` **sans refonte** (§15) |

**Atouts spécifiques** :
- fiabilité visible (source, fraîcheur) ;
- notifications sans doublon ;
- aucun pari ;
- multilingue FR/AR, qui ouvre le Maghreb et l'Afrique francophone, marchés peu servis dans leur langue.

**Faiblesses à corriger avant de monétiser** :
- pas de premier écran de personnalisation ;
- pas de widget ;
- pas de raison quotidienne de revenir hors jours de match.

---

## 2. Concurrence — ce qui fonctionne, ce qui irrite

| App | Modèle | Prix relevés (à revérifier) |
|---|---|---|
| FotMob | Pub + régie iGaming + abonnement sans pub | 1,99 €/mois · 5,99 €/3 mois · 17,99 €/an · retrait pub 2,99 € |
| Sofascore | Pub + Plus/Pro (probabilités, « insights ») | Plus : 2,49–5,00 €/mois selon pays, 24,99–49,99 €/an ; Pro ≈ 5× Plus |
| Flashscore | Pub + cotes + Flashscore+ (iOS seulement) | 3,99 €/mois · 33,99 €/an |
| OneFootball | Pub + vidéo + passes payants | Sans pub 0,99 €/mois (iOS) |
| 365Scores | Pub + paris + VIP | Retrait pub à vie 9,99 $ |
| L'Équipe | Abonnement éditorial | 7,99 à 27,99 €/mois |

**Ce qui fonctionne** :
- gratuité large ;
- vitesse ;
- abonnement sans pub peu cher ;
- frugalité opérationnelle (FotMob : ≈ 30 salariés, marge ≈ 52 %).

**Ce qui irrite (avis récurrents)** :
- interstitiels plein écran pendant le direct ;
- vidéos avec son ;
- pub qui persiste après paiement ;
- stats autrefois gratuites passées derrière le paywall ;
- sans-pub réservé à iOS ;
- omniprésence des paris.

**Opportunités** :
- zéro pari ;
- zéro interstitiel pendant le direct ;
- Premium disponible sur iOS, Android **et** Web ;
- jamais retirer une fonction gratuite existante.

Détails : `research/COMPETITOR_MONETIZATION.md`.

---

## 3. Publicité

### 3.1 Réseau recommandé

| Option | Pour | Contre | Verdict |
|---|---|---|---|
| **Google AdMob** (mobile) | Gratuit, demande mondiale, bannières/natif/rewarded, CMP gratuite (UMP, certifiée TCF), SDK `react-native-google-mobile-ads` 17.4.0 (21/10/2026) avec plugin Expo, compatible React Native ≥ 0,86 (projet : 0,88.1) | Exige un *development build* (pas Expo Go), pas de Web | **Retenu pour le lancement** |
| Médiation AppLovin MAX / LevelPlay | +10–30 % de revenus annoncés via la mise en concurrence | Complexité, plus de SDK donc plus de données partagées | Plus tard (> 50 000 MAU) |
| Google AdSense / Ad Manager (Web) | Monétise la version Web | Consentement cookies, CSP, SEO | Avec les pages Web indexables (P2) |
| Ventes directes / sponsoring | Meilleur CPM, contrôle total | Commercial à mener | > 50 000 MAU (§7) |

**Coûts** :
- AdMob et UMP : gratuits ;
- comptes Apple (99 $/an) et Google (25 $) : déjà nécessaires ;
- coût réel : temps d'intégration (§15) et conformité (AIPD, juriste).

### 3.2 Formats et emplacements précis

**Principe directeur : la pub ne coupe jamais l'information.** Aucune pub :
- pendant un match en direct consulté ;
- dans les notifications ;
- à l'ouverture de l'app ;
- dans les réglages, la recherche en cours de saisie, l'onboarding et les favoris.

| Emplacement | Format | Règle | Pourquoi |
|---|---|---|---|
| Accueil, liste des matchs | **Natif** (carte au style de l'app, marquée « Annonce ») | Après le 3e groupe de compétitions, puis au plus tous les 8 groupes ; **jamais au-dessus des favoris ni des matchs en direct** ; 3 maximum par journée affichée | Emplacement le plus vu, intégré au flux |
| Fiche compétition | Natif sous le classement | 1 par page | Moment de lecture, pas d'urgence |
| Centre de match (non en direct) | Bannière adaptative en bas de l'onglet Résumé | Masquée si le match est en direct | Pas de distraction pendant le live |
| Fiches équipe et joueur | Bannière en bas de page | 1 par page | Consultation calme |
| Sortie d'un match **terminé** | Interstitiel | Au plus 1 toutes les 10 min, 2 par jour, jamais les 3 premiers jours d'usage, jamais pendant/après un live suivi | **Non activé au lancement** ; à tester (A/B) seulement si les revenus l'exigent |
| Fonctions avancées | **Rewarded (opt-in)** | « Regarder une vidéo pour débloquer 24 h de comparaison de joueurs / stats avancées » | Vraie valeur pour l'utilisateur, sans contrainte |
| App open, vidéo avec son, pop-up | — | **Exclus** | Première cause de mauvaises notes chez les concurrents |

**Contrôles de contenu** :
- classement de contenu maximal « tous publics » ;
- **catégories bloquées** : jeux d'argent et paris, alcool, rencontres, politique, contenus sensibles.

**Performance** :
- chargement différé hors du chemin critique ;
- emplacements de hauteur réservée (aucun saut de mise en page) ;
- aucune pub en mode économie de données (option à arbitrer).

### 3.3 Consentement, données personnelles, mineurs

* **CMP certifiée obligatoire** dans l'EEE, le Royaume-Uni et la Suisse (Google EU User Consent Policy). Sans CMP certifiée, seules des « Limited Ads » sont servies. UMP est certifiée IAB TCF (v2.3, obligatoire depuis le 1er mars 2026). Le refus doit être aussi simple que l'acceptation (CNIL).
* **Âge** : question d'âge neutre et facultative à l'activation de la pub (réglage `TEEN` / moins de l'âge de consentement dans le SDK). En France, le consentement d'un mineur de moins de 15 ans exige l'accord parental : en l'absence de réponse, on applique le mode le plus protecteur.
* **ATT (iOS)** : environ 38 % d'opt-in au T1 2026 (Adjust). Inutile si nous ne faisons pas de suivi.
* **Blocage de catégories** : des annonces de casino passant malgré le blocage ont été documentées. Il faut surveiller le centre d'examen des annonces et signaler les annonceurs.
* **Recommandation : annonces non personnalisées par défaut pour tous** (contextuelles, sans profilage). Avantages :
  - mineurs protégés sans contrôle d'âge ;
  - pas de demande ATT sur iOS ;
  - AIPD et déclarations plus simples.

  Coût : eCPM plus bas (≈ −30 à −50 %, hypothèse non sourcée). La personnalisation pourra être testée plus tard pour les adultes consentants, après AIPD.
* **DSA art. 28(2)** : interdit la pub par profilage aux mineurs identifiés. Il vise les « plateformes en ligne » : notre app ne l'est probablement pas tant qu'elle n'héberge pas de contenus d'utilisateurs, mais l'option « non personnalisé » rend la question sans objet.
* **À mettre à jour** :
  - politique de confidentialité et texte « aucune publicité » des réglages ;
  - App Privacy (Apple) et Data safety (Google) ;
  - registre des traitements ;
  - **AIPD obligatoire avant lancement** (gate G17).

### 3.4 Revenus potentiels, iOS vs Android, limites

* **eCPM de référence (France, Appodeal juin 2023 via Statista)** :
  - interstitiel : 5,55 $ sur iOS, 3,14 $ sur Android ;
  - rewarded : 9,82 $ sur iOS, 4,69 $ sur Android ;
  - bannières : ~0,80 à 2,00 $ dans les pays « tier 2 » (Playwire).

  **iOS rapporte ~1,7–2× plus par impression qu'Android.** En France, Android représente toutefois la majorité des utilisateurs, et l'Afrique du Nord est très majoritairement sur Android avec des eCPM nettement plus bas.
* **Fourchettes France/UE avec consentement** (Playwire, Business of Apps via Liftoff) : bannière 0,50–1,50 $, interstitiel 5–8 $, rewarded 10–15 $. Le modèle reste volontairement en dessous.
* **Hypothèses du modèle** (après mix 40/60 et ×0,6 pour le non personnalisé) : bannière 0,30 €, natif 0,70 €, interstitiel 2,30 €, rewarded 3,70 €.
* **Ordre de grandeur** : ~1,6–2 € de pub par mois pour 1 000 MAU, soit environ **0,2 €/MAU/an**. La pub seule ne financera jamais un produit de qualité à faible audience.
* **Limites** :
  - revenus faibles en dessous de ~50 000 MAU ;
  - forte saisonnalité (trêves) ;
  - dépendance à Google ;
  - risque de mauvaises notes en cas d'excès ;
  - **aucune pub sur le Web via AdMob**.

---

## 4. Premium

### 4.1 Principe

**Tout ce qui existe aujourd'hui reste gratuit**, sans exception : scores, direct, centre de match, compositions, classements, favoris illimités, notifications. Le Premium vend du **confort, de la profondeur et de la personnalisation**, jamais l'accès à l'information de base.

### 4.2 Structure proposée

| Fonctionnalité | Gratuit | Premium |
|---|---|---|
| Scores, direct, centre de match, stats fournies, compositions, classements | ✅ | ✅ |
| Favoris illimités, notifications par catégorie, heures calmes | ✅ | ✅ |
| Publicité | Discrète, non personnalisée | **Aucune** |
| Widgets | 1 widget « Mes matchs » | Tous les widgets (multi-équipes, classement, grand format) |
| Live Activities / notification persistante | 1 match à la fois | Plusieurs matchs |
| Notifications avancées | — | Alertes par joueur suivi (but, passe, carton, remplacement) ; **délai anti-spoiler** réglable (diffusion en différé) ; résumé groupé |
| Comparateur joueurs/équipes, graphiques d'évolution sur plusieurs saisons | Aperçu (ou 24 h via rewarded) | ✅ (dépend de la licence historique) |
| **Résumé factuel de match / « Mon briefing » quotidien (IA)** | — | ✅ — généré **uniquement à partir des données sourcées**, vérifié par des règles (aucun fait non présent dans les données), mention « résumé automatique » |
| Personnalisation | Thème sombre/clair | Thèmes aux couleurs de mon club, icônes d'app alternatives, tableau de bord réorganisable |
| Cartes de score partageables | Avec filigrane discret | HD, sans filigrane, modèles exclusifs |
| Vue multi-matchs (tablette/Web) | — | ✅ |

**L'IA est un « plus », pas un argument central.** Coût faible (≈ 0,05 €/abonné/mois avec un modèle léger, hypothèse), mais risque d'erreur factuelle : génération contrainte et contrôle automatique obligatoires (règle n°1 du projet).

### 4.3 Prix à tester

**Recommandation de lancement : 2,49 €/mois ou 19,99 €/an** (affiché « 1,67 €/mois », économie de 33 %), plus un **retrait de pub à vie à 9,99 €** pour ceux qui refusent les abonnements.

Justification :
- FotMob à 1,99 € ou 17,99 € ne vend que le sans-pub ;
- Flashscore+ à 3,99 € ou 33,99 € est critiqué ;
- notre Premium apporte davantage.

Tests ensuite :
- 1,99 € contre 2,99 € par mois ;
- essai gratuit de 7 jours sur l'annuel seulement ;
- prix régionaux (Maghreb : environ −50 %).

### 4.4 Conversion, désabonnement, présentation

* **Conversion attendue : 0,5 à 2,5 % des MAU** (cas central 1,2 %). Repères : RevenueCat 2026, ≈ 2,1 % des téléchargements convertis à 35 jours en freemium, toutes catégories (le sport convertit moins que la productivité). INMA : 0,6 % pour les médias.
* **Désabonnement** : rétention à 1 an de 28 % pour l'annuel contre 8 % pour le mensuel (RevenueCat 2026), d'où l'importance de **pousser l'annuel**. Le désabonnement suit aussi la saison : l'annuel lisse les trêves.
* **Quand proposer Premium** :
  - jamais au premier lancement ;
  - après 7 jours d'usage **et** au moins 3 favoris ;
  - au toucher d'une fonction Premium (aperçu flouté + explication) ;
  - après la 2e session d'un rewarded ;
  - au plus **une proposition proactive tous les 14 jours** ;
  - « Plus tard » toujours visible.
* **Présentation honnête** :
  - prix TTC clair, renouvellement et résiliation expliqués ;
  - lien « Gérer mon abonnement » ;
  - « Restaurer mes achats » ;
  - aucun compte à rebours artificiel, aucune case pré-cochée ;
  - résiliation en quelques clics (obligation française depuis 2023) ;
  - **bouton de rétractation** obligatoire depuis le 19/06/2026 (ordonnance 2026-2).

### 4.5 Avantages et inconvénients

**Avantages** : revenu récurrent, indépendant de l'audience publicitaire ; bonne image (« soutenir une app sans paris »).

**Inconvénients** :
- commissions de 15 % (Small Business Program) ;
- TVA (20 % en France) ;
- support ;
- risque de « paywall creep » à éviter : règle écrite, aucune fonction gratuite ne passe en Premium ;
- les stats avancées et l'historique dépendent de la licence de données (coût).

---

## 5. Achats ponctuels

| Idée | Prix | Intérêt | Difficulté | Potentiel | Remarque |
|---|---|---|---|---|---|
| **Retrait de pub à vie** | 9,99 € | Élevé | Faible | Moyen | Concurrents : 2,99 € (FotMob) à 9,99 $ (365Scores) |
| Packs de thèmes (couleurs de club, « Nuit de derby », rétro) | 1,99 € | Moyen | Faible | Faible | Couleurs génériques, **pas de logos** (marques) |
| Icônes d'app alternatives | 0,99 € | Faible | Faible | Faible | Simple et apprécié |
| **Rétrospective de saison personnelle** (« Ma saison » en poster HD) | 2,99 € | Moyen | Moyenne | Moyen | Version simple gratuite et partageable (viralité) |
| Pack « Compétition » (ex. CAN 2027 : widgets, thème, notifications spéciales) | 2,99 € | Moyen | Moyenne | Moyen, ponctuel | Événementiel |
| Pourboire « Soutenir l'app » | 1,99 / 4,99 / 9,99 € | Faible | Faible | Faible | Via achat intégré obligatoire (Apple 3.1.1) |

---

## 6. Affiliation et partenariats (sans paris)

Commissions relevées via moteurs de recherche, à revérifier :

| Partenaire | Commission | Intégration pertinente |
|---|---|---|
| Boutiques officielles / Fanatics, Kitbag (Impact) | ~5–8 % | Fiche équipe : « Maillot officiel » (lien affilié **identifié**) |
| Amazon Partenaires FR | 4 % sport, 4,5 % livres | Fiche joueur : livres et biographies ; équipement |
| Diffuseurs : Canal+ (affi.io), DAZN (Awin) | Canal+ : 20 € sans engagement, 57 € avec ; DAZN France : non vérifié | Centre de match : « Où regarder ? » (forte valeur, sous réserve des droits par pays) |
| Billetterie officielle (Ticketmaster via Impact, billetteries des clubs) | 1–5 % (non vérifié) | Prochain match à domicile. **Jamais de revente non autorisée** (délit, art. 313-6-2 du Code pénal) |
| Fnac, Decathlon | jusqu'à 10 % / 1–3 % | Jeux vidéo de foot, équipement amateur |

**Le plus intéressant : « Où regarder ? ».** C'est utile au fan, l'information est rare, et la commission par abonnement est élevée. Cela demande toutefois une base de droits de diffusion par pays, à maintenir ou à obtenir.

**Règles** :
- mention « Lien partenaire » ;
- aucun classement de produits biaisé ;
- aucune recommandation sans rapport avec l'écran consulté.

---

## 7. Contenus et fonctionnalités sponsorisés

Exemples intégrables proprement, toujours marqués « Présenté par / Sponsorisé » :

1. **« Le match de la semaine présenté par [marque] »** : une carte dans l'accueil du vendredi au lundi.
2. **Sponsor d'une rubrique ou d'un événement** : « Spécial CAN 2027 », « Foot féminin », « Foot amateur ».
3. **Sponsor du récap quotidien** (« Ton briefing du lundi, offert par… »).
4. **Thème offert** par une marque pendant un événement (thème gratuit pour tous, logo du sponsor dans les réglages uniquement).
5. **Offres spéciales** : réduction partenaire sur l'équipement pour les utilisateurs d'une compétition donnée.

**Refusés** : notifications sponsorisées, faux contenus éditoriaux, sponsors de paris ou d'alcool.

**Prix** : aucun CPM public trouvé pour la France. Le modèle suppose 1 500 €/mois à 100 000 MAU (hypothèse). Cibles réalistes : équipementiers locaux, marques de boissons non alcoolisées, opérateurs télécoms, plateformes de jeux vidéo.

---

## 8. Autres modèles de revenus (réalistes)

| Modèle | Réaliste ? | Condition |
|---|---|---|
| **Foot amateur** : pages de ligues et clubs amateurs, scores saisis par les clubs, sponsors locaux, offre « club » payante (≈ 5–15 €/mois) | **Oui, stratégique** : données propres (pas de licence), concurrence faible, viralité locale | Modération (contenus d'utilisateurs ⇒ statut de plateforme, DSA), comptes |
| Widgets de scores embarquables (sites, blogs) « Propulsé par » | Oui pour la croissance ; payant sans marque | **Accord écrit du fournisseur requis** (redistribution) |
| Écrans pour bars / clubs-houses (mode TV) | Oui, petit marché B2B | Même accord fournisseur |
| API de données | **Non** | Revente interdite par les licences |
| Marque blanche pour clubs/ligues | Plus tard | Équipe commerciale |
| Abonnement famille / multi-appareils | Plus tard | Comptes |

---

## 9. Étude de rentabilité

Hypothèses principales (toutes dans `finance/simulate.mjs`) :
- 22 sessions par mois ;
- 90 % des gratuits exposés à la pub, remplissage 80 % ;
- 1,2 bannière, 0,8 natif et 0,03 interstitiel par session ;
- 0,3 rewarded par mois ;
- Premium 2,49 €/mois ou 19,99 €/an (65 % annuel), TVA 20 %, commission des stores 15 % ;
- achats ponctuels : 0,2 % de MAU acheteurs par mois à 4 € ;
- affiliation : 3 % de clics, 2,5 % de conversion, panier de 70 €, commission de 6 % ;
- sponsoring dès 50 000 MAU.

**Résultats mensuels, cas central** (hors TVA, après commissions ; **avant rémunération du fondateur et impôts**) :

| MAU | Pub | Premium | Ponctuels | Affiliation | Sponsoring | **CA net** | Coûts totaux | **Résultat** |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 2 € | 2 € | 1 € | 0 € | 0 € | **4 €** | 355 € | **−351 €** |
| 500 | 8 € | 8 € | 3 € | 2 € | 0 € | **21 €** | 357 € | **−336 €** |
| 1 000 | 16 € | 17 € | 6 € | 3 € | 0 € | **42 €** | 360 € | **−318 €** |
| 5 000 | 82 € | 83 € | 28 € | 16 € | 0 € | **209 €** | 468 € | **−259 €** |
| 10 000 | 165 € | 166 € | 57 € | 32 € | 0 € | **419 €** | 491 € | **−72 €** |
| 50 000 | 823 € | 831 € | 283 € | 158 € | 750 € | **2 845 €** | 1 295 € | **+1 550 €** |
| 100 000 | 1 646 € | 1 661 € | 567 € | 315 € | 1 500 € | **5 689 €** | 2 125 € | **+3 564 €** |

* **Cas prudent** (eCPM ×0,6, conversion 0,5 %) : 100 000 MAU ⇒ +1 821 €/mois.
* **Cas optimiste** (eCPM ×1,5, conversion 2,5 %) : 100 000 MAU ⇒ +6 238 €/mois ; seuil vers 9 000 MAU.
* **Licence de données à 1 000 €/mois** : 10 000 MAU ⇒ −942 €/mois ; 50 000 MAU ⇒ +850 €/mois.
* **Seuil de rentabilité (central) : ~28 600 MAU.**
* **Lecture honnête** :
  - en dessous de ~10 000 MAU, le projet coûte environ 300 à 500 €/mois, essentiellement la licence de données, l'hébergement et le juridique amorti ;
  - à 100 000 MAU, il dégage un **revenu d'appoint** (~2 000 à 6 000 €/mois), pas une entreprise avec salariés ;
  - une activité salariée suppose plusieurs centaines de milliers de MAU, ou un relais B2B / foot amateur.

---

## 10. Coûts

| Poste | Démarrage | Récurrent | Commentaire |
|---|---|---|---|
| Apple Developer / Google Play | — | 99 $/an · 25 $ une fois | Indispensables ; Google exige 12 testeurs pendant 14 jours avant la production |
| EAS (builds) | 0 € | 0 à ~19–99 $/mois | Offre gratuite suffisante au début |
| AdMob, UMP (CMP mobile) | 0 € | 0 € | Gratuits |
| CMP Web (si AdSense) | — | 0 à ~50 €/mois | Seulement avec la pub Web (P2) |
| RevenueCat | 0 € | Gratuit jusqu'à 2 500 $ de revenus suivis par mois, puis 1 % (alternatives : Adapty, gratuit sous 5 000 $ ; Qonversion, jusqu'à 10 000 $) | Évite de développer validation des reçus et restauration |
| Commissions des stores | — | **Apple** : 15 % (Small Business Program ; UE depuis le 01/10/2026 : achat intégré 26 %/15 %, lien externe 15 %/10 %). **Google** : ≈ 15 % (US/UK/EEE depuis le 30/06/2026 : 10 % de service + 5 % Play Billing) | Le Web via Stripe (~1,5 % + 0,25 €) est possible plus tard |
| Licence de données | ? | **130 à 1 000+ €/mois** | **Principal risque** ; devis de redistribution indispensable |
| Hébergement UE | — | 60 €/mois (≤ 1 000 MAU) à 1 200 €/mois (100 000 MAU) | Hypothèses cohérentes avec `FINAL_REPORT.md` §12 |
| IA (résumés) | — | ≈ 4 $/mois pour 300 résumés/jour mis en cache (modèle léger à 0,10 $ / 0,50 $ par million de tokens) ; le modèle financier retient prudemment 0,05 €/abonné | Génération par match, partagée par tous ; garde-fous factuels |
| Juridique (AIPD, CGV, politique, revue) | ~2 000–5 000 € | Amorti ~150 €/mois | **Ne pas économiser ici** |
| Support | — | ~4 €/1 000 MAU/mois | E-mail et FAQ au début |
| Marketing | 0 € | 0 à 2 000 €/mois | §12 |

**Principe d'économie** : rien de payant avant l'usage réel. Pas de médiation, de CMP payante, d'analytics payant ni de campagnes avant 10 000 MAU.

---

## 11. Attirer et faire revenir les utilisateurs (sans manipulation)

| Levier | Effet | Priorité |
|---|---|---|
| **Onboarding « choisis tes équipes et compétitions »** au premier lancement (30 s, passable) | Personnalisation immédiate ; base des notifications | **P1** |
| **Widgets** et **Live Activities** | Présence quotidienne sans ouvrir l'app ; différenciation n°1 du benchmark | **P1** |
| **Résumé quotidien** de mes équipes (notification unique le matin, désactivable) | Habitude saine même hors jours de match | **P1** |
| Cartes de score partageables (image) + liens profonds Web | Bouche-à-oreille, acquisition gratuite | **P1** |
| Pronostics entre amis **sans argent ni lots** (ligues privées, classement) | Social, rétention en saison | P2 (gratuit et sans lot pour rester hors jeux d'argent et loteries publicitaires) |
| Badges discrets (« 30 matchs suivis ») | Faible risque, effet modéré | P3 |
| Parrainage : « Offre 1 mois de Premium à un ami, tu gagnes 1 mois » | Viral et éthique | P2 (aucune récompense liée à l'installation ou à un avis, Apple 3.2.2) |
| Rétrospective de saison partageable (« Mon année foot ») | Pic viral en fin de saison | P2 |
| Mode multi-matchs (tablette/Web) | Fans intensifs | P2 |

**Indicateurs** :
- D1/D7/D30 ;
- part des MAU avec au moins 1 favori ;
- opt-in aux notifications ;
- widgets installés ;
- partages par 1 000 MAU ;
- note moyenne des stores.

---

## 12. Faire connaître l'application (budget faible d'abord)

**Ordre des actions :**

1. **ASO dès le jour 1 (0 €)** :
   - fiches en FR/EN/AR avec des mots-clés « scores foot en direct », « résultats football », « نتائج مباريات » ;
   - Apple Custom Product Pages (jusqu'à 70, liables à des mots-clés) et fiches personnalisées Google Play, par exemple une page « CAN » et une page « Ligue 1 » ;
   - captures montrant les figures de joueurs, le terrain et le message « sans paris ».
2. **Vidéos courtes hebdomadaires (0 €)**, en **animations de données uniquement** (aucun extrait de match : droits des organisateurs). Formats :
   - « Le week-end en 30 secondes » : scores animés de 5 championnats ;
   - « Le but le plus tardif du week-end » : timeline animée ;
   - « Classement qui bouge » : course de classement ;
   - « Ce que les stats ne disent pas » : un fait chiffré vérifié ;
   - « Avant/après » du nouveau design ;
   - démo « 3 secondes pour trouver ton match ».
3. **Pages Web indexables** (match, équipe, compétition) et widget gratuit « Propulsé par » pour les clubs amateurs (sous réserve de l'accord fournisseur).
4. **Communautés** : Discord et Reddit de supporters, groupes de clubs amateurs, forums maghrébins ; offrir des codes Premium aux modérateurs (mention de collaboration).
5. **Micro-créateurs** (5 000 à 50 000 abonnés) rémunérés en Premium à vie et petit forfait. Mention « Collaboration commerciale » obligatoire (loi influenceurs 2023).
6. **Lancement calé sur un événement** : CAN 2027 (19/06–17/07/2027) et Coupe du monde féminine 2027 (24/06–25/07/2027), avec pack spécial, page store dédiée et contenus en arabe et en français.
7. **Payant seulement ensuite** :
   - Apple Search Ads sur les mots-clés de marque concurrents et « scores », en France (≈ 0,9–1,5 $ par clic toutes catégories ; Sports beaucoup plus cher aux États-Unis) ;
   - CPI sport indicatifs ≈ 1,75 $ sur Android en France.

**Budgets** :

| Budget | Actions |
|---|---|
| 0 € | 1 à 4 |
| 500 € | + 3 à 5 micro-créateurs et un test Apple Search Ads |
| 2 000 € | + campagne de lancement d'un événement, ciblée sur une langue et un pays à la fois |

Détails et sources : `research/GROWTH_PARTNERSHIPS.md`.

---

## 13. Plan d'intégration progressif

| Idée | Revenus | Difficulté technique | Coût | Intérêt utilisateur | Impact UX | Durée estimée | Dépendances |
|---|---|---|---|---|---|---|---|
| **Priorité 1** | | | | | | | |
| Module monétisation (droits Premium, couche pub abstraite, politique de placements, config distante) | Socle | Moyenne | 0 € | — | Nul | 3–4 j | — |
| Pub native/bannières + CMP UMP, non personnalisée | Moyen | Moyenne | 0 € | Faible (négatif si mal fait) | Faible si règles §3.2 | 3–5 j + dev build | G17 (AIPD), comptes AdMob |
| Premium + retrait de pub à vie (RevenueCat) | Moyen à élevé | Moyenne | 0 € au début | Moyen | Positif (sans pub) | 5–7 j | G15 (CGV), comptes stores |
| Onboarding favoris | Indirect (rétention) | Faible | 0 € | Élevé | Positif | 1–2 j | — |
| Figures de joueurs illustrées (§14) | Indirect (attrait, captures stores) | Moyenne | 0 € | Élevé | Positif | 3–4 j | — |
| Cartes de score partageables | Indirect (acquisition) | Moyenne | 0 € | Moyen | Positif | 2–3 j | — |
| Widgets iOS/Android + Live Activities | Indirect, argument Premium | **Élevée** (natif Swift/Kotlin) | 0 € | Très élevé | Positif | 2–3 sem | Dev build, données réelles |
| **Priorité 2** (dès ~10 000 MAU) | | | | | | | |
| Rewarded « 24 h de stats avancées » | Faible à moyen | Faible | 0 € | Moyen | Neutre (opt-in) | 1–2 j | Pub P1, comparateur |
| Comparateur et graphiques multi-saisons (Premium) | Moyen | Moyenne | Licence historique ? | Élevé | Positif | 1–2 sem | Contrat de données |
| Résumés IA factuels (Premium) | Faible à moyen | Moyenne | ≈ 0,05 €/abonné | Moyen | Positif si fiable | 1 sem | Données réelles, garde-fous |
| Affiliation (maillot officiel, « Où regarder ? ») | Moyen | Faible à moyenne | 0 € | Élevé (« Où regarder ? ») | Neutre si marqué | 1 sem | Programmes acceptés, base des droits TV |
| Pronostics entre amis sans lot, parrainage | Indirect | Moyenne | 0 € | Élevé | Positif | 2–3 sem | Comptes (G16) |
| Pages Web SEO + AdSense | Moyen | Moyenne | CMP Web | Moyen | Neutre | 1–2 sem | Accord fournisseur Web |
| **Priorité 3** (ambitieux, plus tard) | | | | | | | |
| Ventes directes et sponsoring | Élevé | Faible (technique) | Temps commercial | Neutre | Neutre si marqué | Continu | ~50 000 MAU |
| Foot amateur (données propres, offre club) | Potentiellement élevé | **Élevée** | Modération | Élevé | Positif | 2–3 mois | Comptes, DSA, modération |
| Médiation publicitaire | +10–30 % de pub | Moyenne | 0 € | — | Neutre | 1 sem | > 50 000 MAU |
| Photos de joueurs licenciées | Indirect | Faible | **Devis (élevé)** | Élevé | Positif | — | Contrat images |
| Widgets B2B, écrans de bars, marque blanche | Moyen | Moyenne | — | — | — | — | Accord fournisseur, commercial |

---

## 14. Design immersif : « corps et têtes » des joueurs

Une maquette a été produite hors projet. Proposition :

| Cible | Rendu | Justification |
|---|---|---|
| **Joueurs réels** (données fournisseur) | **Figure « maillot »** : buste vectoriel aux couleurs du club (uni, rayures, cerceaux, écharpe), numéro et **tête stylisée sans traits du visage** | Immersif sans prétendre représenter la personne ; aucun droit à l'image en jeu |
| **Joueurs fictifs** (démo) | Personnages illustrés variés (teintes de peau, coiffures) | Univers inventé : aucun risque |
| **Photos réelles** (option payante) | Têtes détourées issues d'une banque licenciée (Getty via Sportradar Images, IMAGO) | Seule voie légitime pour de vrais visages ; devis requis |
| Visage « ressemblant » généré par IA pour un joueur réel | **Écarté** | Droit à l'image, tromperie de l'utilisateur |

**Intégrations prévues** :
- en-tête de fiche joueur (grande figure + dégradé aux couleurs du club) ;
- **compositions sur le terrain** (maillots à la place des pastilles) ;
- podium des buteurs ;
- cartes partageables ;
- captures des stores.

Les couleurs de maillot réelles sont fournies par certains fournisseurs avec les compositions (à confirmer en données réelles) ; à défaut, la couleur dérivée de l'équipe est utilisée.

À corriger par rapport à la maquette : lisibilité des numéros sur maillots rayés (plaque de fond).

---

## 15. Modifications concrètes proposées — **en attente de ton accord**

Aucune ne supprime une fonctionnalité ni ne change l'architecture : ce sont des **ajouts** de modules.

| Lot | Contenu | Fichiers touchés | Impact | Testable ici ? |
|---|---|---|---|---|
| **A. Design joueurs** | Composant `PlayerFigure` (SVG) ; champ optionnel `kit` (couleurs/motif) sur les équipes et compositions ; apparence des joueurs fictifs dans la démo ; intégration dans la fiche joueur, le terrain, les buteurs et l'effectif | `packages/domain` (types optionnels), `apps/api/providers/*`, `apps/mobile/components` | Aucun changement d'API cassant ; captures plus attractives | **Oui** (Web + tests) |
| **B. Socle monétisation** | `apps/mobile/src/monetization/` : droits Premium (store), politique de placements (fonction pure testée : plafonds, zones interdites, jamais pendant le direct), composant `AdSlot` avec fournisseurs interchangeables (AdMob natif, Web / placeholder, aucun en démo/tests) ; config distante `GET /v1/config/monetization` (activation/désactivation sans nouvelle version) | Nouveaux fichiers, quelques insertions dans l'accueil et les fiches | Sans effet visible tant que les drapeaux sont éteints | **Oui** (placeholders marqués « Annonce — test ») |
| **C. AdMob + consentement** | `react-native-google-mobile-ads` + UMP, IDs de test en dev, catégories bloquées, non personnalisé par défaut ; mise à jour des textes de confidentialité, App Privacy, Data safety, registre | `app.config.ts`, i18n ×7, `docs/legal/*` | Nécessite un **development build** ; le texte « aucune publicité » change | **Partiellement** (pas d'annonce réelle sans appareil) |
| **D. Premium** | Écran Premium (offres, restauration, gestion), RevenueCat avec identifiant anonyme, déblocages : sans pub, thèmes club, alertes joueurs, cartes HD ; règles de présentation (§4.4) | Nouveaux écrans, réglages, i18n ×7 | Aucune fonction gratuite retirée | **Partiellement** (achats réels uniquement en sandbox sur appareil) |
| **E. Rétention** | Onboarding favoris, cartes de score partageables (image), résumé quotidien (notification) | Mobile + worker | Positif | **Oui** (sauf push réel) |
| **F. Finitions** | Écran « Licences », pages légales in-app, espace mercato | Mobile | Positif | **Oui** |

**Ordre recommandé** : A → E → B → F, puis C et D une fois les comptes et le juridique prêts. Les lots C et D ne pourront de toute façon pas être publiés avant G15/G17.

**Décisions qui t'appartiennent** :
1. Valides-tu les **lots** à implémenter, et dans quel ordre ?
2. Pour les visages : variante A pour les réels et B pour la démo, ou demander un devis de photos licenciées ?
3. Publicité : **non personnalisée pour tous** (recommandé) ou personnalisée pour les adultes consentants ?
4. Prix Premium de lancement : **2,49 €/mois, 19,99 €/an et 9,99 € pour le retrait de pub à vie** ?
5. Interstitiels : **désactivés au lancement** (recommandé) ou testés dès le départ ?

---

## Sources principales (consultées le 29/11/2026)

* Statista / Appodeal — eCPM par type d'annonce en France (juin 2023) : https://statista.com/statistics/1400838/ecpm-ad-type-ios-android-france
* Playwire — AdMob eCPM benchmarks : https://www.playwire.com/blog/admob-ecpm-benchmarks-what-publishers-should-expect
* MonetizeMore — 2026 AdMob playbook : https://www.monetizemore.com/blog/admob-monetization/
* Google AdMob — EU User Consent / certified CMP : https://support.google.com/admob/answer/10113207 ; https://developers.google.com/admob/react-native/privacy/gdpr
* react-native-google-mobile-ads (docs, issue de compatibilité Expo) : https://cdn.jsdelivr.net/npm/react-native-google-mobile-ads@16.3.3/docs/index.mdx ; https://github.com/invertase/react-native-google-mobile-ads/issues/835
* RevenueCat — tarifs : https://revenuecat.com/pricing
* Apple — changements UE (août 2026) : https://apple.com/newsroom/2026/08/apple-announces-changes-for-apps-in-the-european-union ; MacRumors : https://www.macrumors.com/2026/08/18/eu-app-store-fee-change/
* DSA art. 28 — lignes directrices mineurs (Taylor Wessing) : https://www.taylorwessing.com/en/insights-and-events/insights/2025/07/rd-european-commission-guidelines-on-protection-of-minors-under-the-digital-services-act ; EDPB DSA/RGPD : https://www.edpb.europa.eu/system/files/2026-09/edpb_guidelines_202503_interplay-dsa-gdpr_v2_en.pdf
* Concurrence, conversion, rétention : `research/COMPETITOR_MONETIZATION.md`
* Affiliation, sponsoring, marketing, CPI : `research/GROWTH_PARTNERSHIPS.md`
