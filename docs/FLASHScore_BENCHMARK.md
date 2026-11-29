# Benchmark Flashscore — PROJET FOOTBALL

> Document de travail interne. Nom de travail du produit : **PROJET FOOTBALL**.
> Rédaction : 29 novembre 2026. Périmètre : football uniquement (Flashscore couvre plus de 35 sports).

## 0. Méthode, niveau de preuve et limites

**Sources utilisées.** Recherches web publiques (moteur de recherche) effectuées le 29/11/2026 : pages d'aide/FAQ et articles « news » de Flashscore, extraits des fiches App Store, agrégateurs de données d'applications (Bitrise, AppFollow, AppGoblin, AppBrain), rapports Exodus Privacy, Trustpilot, presse spécialisée (journalism.co.uk, SBC News, European Gaming), billets publiés par les concurrents.

**Limite importante.** L'outil de lecture directe de pages web n'était pas autorisé par le réseau de cette session : **les pages apps.apple.com, play.google.com et flashscore.com n'ont pas pu être ouvertes directement**. Les informations proviennent des extraits et synthèses renvoyés par le moteur de recherche. Aucune mesure n'a été faite sur l'application elle-même (pas d'installation, pas de capture, pas de scraping).

**Convention de marquage utilisée dans tout le document :**

| Marqueur | Signification |
|---|---|
| **[V]** | Vérifié via une source publique citée (section 9). Le chiffre ou le fait est attribué à sa source et à sa date quand elle est connue. |
| **[O]** | Observation usuelle de l'interface, issue de la connaissance générale du produit, **non revérifiée dans cette session**. À confirmer par un test manuel (iOS + Android + web) avant toute décision. |
| **[D]** | Déduction / analyse de l'équipe produit (ce document), pas un fait. |
| **[NV]** | Non vérifié : information recherchée mais introuvable ou contradictoire. |

**Action recommandée avant décision :** une session de test manuel structurée (un samedi chargé, un mercredi de Ligue des champions, un jour de trêve) sur iOS, Android et web, avec captures internes (non publiées) pour confirmer les points [O].

---

## 1. Résumé exécutif

### Ce qui fait le succès de Flashscore

1. **Vitesse perçue.** Flashscore revendique produire ses propres données en continu dans ses centres de données 24 h/24 et 7 j/7 et met en avant la rapidité de la mise à jour des scores [V]. Aucun chiffre de latence en secondes n'est publié [NV]. Le fait que des utilisateurs se plaignent de recevoir les buts *avant* leur flux vidéo montre que la vitesse est réelle et qu'elle est perçue comme telle [V : avis App Store].
2. **Densité.** Une liste de matchs très compacte (une ligne par match, regroupement par pays/compétition) qui permet de balayer des centaines de rencontres [O]. C'est sa signature visuelle.
3. **Couverture.** Plus de 35 à 38 sports selon les sources, plus de 30 langues, des milliers de compétitions [V]. Pour le football, la profondeur va jusqu'aux divisions inférieures et aux championnats mineurs [O].
4. **Audience.** L'éditeur Livesport annonce plus de 155 millions d'utilisateurs mensuels pour le groupe (octobre 2025), dont plus de 125 millions pour Flashscore, et environ 200 millions de téléchargements de l'application Flashscore [V : communication de l'entreprise, non auditée]. Près des deux tiers des utilisateurs viennent d'abord pour le football [V].
5. **Notifications configurables.** Des réglages par sport, puis par équipe et par match (Android depuis la v5.13, iOS depuis la v25.1), et le suivi de joueurs (depuis la v25.8) [V].
6. **Sobriété fonctionnelle.** L'application fait une seule chose (les résultats en direct) et la fait de façon fiable. Les ajouts récents (actualités, notes de joueurs, transferts) se greffent sans changer ce cœur [D].
7. **Excellente note sur l'App Store.** Environ 4,8/5 sur environ 100 000 à 110 000 avis selon les traqueurs tiers [V, chiffres tiers non datés avec précision].

### Faiblesses identifiées

- **Publicité et contenus de paris.** Des critiques récurrentes portent sur le volume, la taille et la nature (paris) des publicités [V : synthèses d'avis]. Selon sa FAQ, l'abonnement sans publicité n'existe que sur iOS, et les cotes ainsi que les contenus sponsorisés restent visibles même avec cet abonnement [V]. La même FAQ indique que les cotes ne peuvent pas être masquées, une option étant « envisagée » [V].
- **Notifications.** Les avis décrivent des notifications parfois en avance sur le flux vidéo (spoiler), parfois en retard d'une à deux minutes, des scores ou buts erronés suivis de corrections, et des pertes d'alertes après une mise à jour du téléphone [V : avis]. La FAQ renvoie l'utilisateur vers l'optimisation de batterie d'Android [V]. Nous n'avons pas trouvé de plainte documentée de **doublons** spécifiques à Flashscore [NV].
- **Refontes contestées.** Certains utilisateurs jugent la nouvelle interface moins efficace, notamment à cause de l'espacement accru entre les matchs, ce qui contredit la promesse de densité [V : avis App Store].
- **Profondeur statistique en retrait** par rapport à FotMob et Sofascore (xG, cartes de tirs, momentum, heatmaps) [D, à partir des positionnements publiés par ces concurrents]. Flashscore rattrape une partie du retard avec la « Flashscore Rating » (Opta, plus de 250 ligues, juin 2026) [V].
- **Confidentialité.** Des traqueurs publicitaires et analytiques sont présents (AppsFlyer, AdMob, Firebase, Facebook Login selon Exodus) et des données sont liées à l'identité selon les étiquettes App Store, qui varient d'un pays à l'autre [V].
- **Pas de Live Activities confirmées sur iOS.** Les widgets iOS documentés sont des widgets d'**actualités**, pas de score en direct [V pour les widgets d'actualités ; NV pour les Live Activities].

### Implications pour PROJET FOOTBALL [D]

Le seuil d'entrée est la **vitesse et la fiabilité**, sur lesquelles nous ne pourrons pas battre Flashscore sans un fournisseur de données de premier rang. Il faut donc :

- égaler la densité (vue compacte réelle) ;
- **dépasser sur la confiance** : fraîcheur visible, corrections transparentes, aucune notification fausse non signalée ;
- dépasser sur le **contrôle** : un mode sans paris, des notifications anti-spam et anti-spoiler ;
- dépasser sur l'**expérience native** : Live Activities, widgets de score, mode match.

---

## 2. Analyse des 18 fonctionnalités

Légende des champs : **Utilité** · **Organisation observée** · **Données nécessaires** · **Fidélisation** · **Défauts / améliorations** · **Comment faire mieux**.

### 2.1 Écran d'accueil / liste des matchs
- **Utilité** : point d'entrée unique, qui répond à la question « que se passe-t-il maintenant ? ».
- **Organisation observée** : liste du jour regroupée par pays puis compétition, avec un en-tête par compétition. Chaque match tient sur une ligne : heure ou minute, équipes, score, étoile de favori [O]. Un onglet de filtre « En direct » est présent [O]. Le bandeau de dates est horizontal [O]. Des publicités sont insérées dans la liste [V : FAQ et avis].
- **Données nécessaires** : programme (fixtures), statut du match, score, minute, cartons rouges, référentiel pays/compétitions/équipes, logos sous licence.
- **Fidélisation** : très forte. C'est l'écran ouvert plusieurs fois par jour.
- **Défauts / améliorations** : densité réduite par la refonte selon certains avis [V]. Les publicités et les cotes s'intercalent dans la liste [V]. Aucun signal visible de fraîcheur de la donnée [O].
- **Faire mieux** : deux densités (compacte / confort) au choix de l'utilisateur. Le bloc « Mes favoris » est toujours en tête. Un indicateur discret de fraîcheur. Aucune publicité entre deux matchs d'une même compétition.

### 2.2 Journées et calendriers
- **Utilité** : préparer son week-end et retrouver un résultat passé.
- **Organisation observée** : navigation par jour (J−7 à J+7 environ) depuis la liste principale [O]. Dans une fiche compétition, onglets résultats / calendrier / classement [O].
- **Données nécessaires** : calendrier complet par saison, journées (rounds), reports et matchs à rejouer, fuseaux horaires.
- **Fidélisation** : moyenne. Usage de planification.
- **Défauts / améliorations** : les reports et changements d'horaire sont peu signalés [O/D]. Pas d'export d'agenda connu [NV].
- **Faire mieux** : export ICS ou abonnement calendrier pour les équipes favorites. Badge « horaire modifié ». Vue « par journée » avec un pas net d'une journée à l'autre.

### 2.3 Filtres pays / compétition / équipe / date
- **Utilité** : réduire le bruit les jours chargés.
- **Organisation observée** : filtre par date et filtre « En direct » [O]. Liste des pays et compétitions dans un menu [O]. La FAQ Flashscore (version UK) indiquait que les **compétitions** ne pouvaient « pas encore » être mises en favori [V, date de la page inconnue]. Sur le web, une colonne de ligues épinglées est habituelle [O, à confirmer].
- **Données nécessaires** : taxonomie stable (pays, confédération, niveau, coupe/championnat), popularité par marché.
- **Fidélisation** : forte pour les utilisateurs avancés.
- **Défauts / améliorations** : la combinaison de filtres (ex. « mes compétitions + en direct + demain ») n'est pas possible [O/D].
- **Faire mieux** : filtres combinables et mémorisés, « vues enregistrées » (ex. « Top 5 + Ligue 1 + CAF »).

### 2.4 Suivi en direct
- **Utilité** : suivre un ou plusieurs matchs sans vidéo.
- **Organisation observée** : la fiche match s'affiche désormais en page pleine et non plus en petite fenêtre [V]. Elle comporte des onglets (résumé, statistiques, compositions, face-à-face, classement, cotes) [V partiel]. Un commentaire audio gratuit est proposé pendant la Coupe du monde 2026 [V].
- **Données nécessaires** : flux d'événements en temps réel (push et non polling), minute officielle, temps additionnel.
- **Fidélisation** : maximale pendant les matchs des équipes favorites.
- **Défauts / améliorations** : l'écran peut se mettre en veille [O]. Pas de Live Activity confirmée [NV].
- **Faire mieux** : un « mode match » plein écran, Live Activity / notification persistante, un multiplex de 2 à 4 matchs sur tablette ou web.

### 2.5 Scores et actualisation
- **Utilité** : la promesse centrale.
- **Organisation observée** : mise à jour automatique et mise en évidence visuelle du but (clignotement ou couleur) [O]. Données produites en interne 24 h/24 [V]. Des corrections de résultats existent et sont reconnues par la FAQ [V].
- **Données nécessaires** : flux temps réel à faible latence (scouts au stade ou flux TV), canal de correction (but annulé, VAR).
- **Fidélisation** : critique. Une erreur visible détruit la confiance.
- **Défauts / améliorations** : corrections peu explicites selon les avis (« mauvais résultats / mauvaises notifications de but ») [V].
- **Faire mieux** : horodatage « mis à jour il y a X s », statut « but en vérification VAR », historique des corrections dans la fiche match.

### 2.6 Chronologie des événements
- **Utilité** : comprendre le match en dix secondes.
- **Organisation observée** : liste verticale par mi-temps (buts, passeurs, cartons, remplacements, penalties manqués, VAR) avec des icônes [O].
- **Données nécessaires** : événements typés horodatés, joueurs impliqués, statut VAR.
- **Fidélisation** : forte (consultation après coup).
- **Défauts / améliorations** : peu de contexte (pas de score au moment de l'événement, pas de lien vers la statistique) [O/D].
- **Faire mieux** : score cumulé affiché à chaque événement, filtre « buts seulement », lien vers la fiche joueur.

### 2.7 Compositions et formations
- **Utilité** : avant le match (qui joue ?) et pendant (qui est entré ?).
- **Organisation observée** : terrain avec schéma tactique et liste des remplaçants. **Compositions probables** générées par algorithme avant l'officialisation [V]. Notes de joueurs visibles dans la composition [V].
- **Données nécessaires** : compositions officielles (environ 1 h avant le coup d'envoi), positions, numéros, blessés/suspendus, entraîneurs.
- **Fidélisation** : très forte (la notification « compos officielles » est un moment clé).
- **Défauts / améliorations** : distinction parfois floue entre probable et officiel [D].
- **Faire mieux** : un badge explicite « Probable » / « Officielle » avec l'heure de publication, et une notification à la publication des compositions.

### 2.8 Statistiques de rencontre
- **Utilité** : juger la domination au-delà du score.
- **Organisation observée** : barres comparatives (possession, tirs, tirs cadrés, corners, fautes, cartons, etc.), xG mis en avant pour la Coupe du monde 2026 [V].
- **Données nécessaires** : statistiques d'équipe en direct (fournisseur de type Opta/Stats Perform, utilisé par Flashscore [V]).
- **Fidélisation** : moyenne à forte (public « stats »).
- **Défauts / améliorations** : moins visuel que FotMob ou Sofascore (cartes de tirs, momentum) [D].
- **Faire mieux** : stats par période (1re/2e mi-temps, tranches de 15 min), graphique de momentum fondé uniquement sur des événements observés, glossaire intégré.

### 2.9 Classements et résultats précédents
- **Utilité** : contexte sportif (enjeu, forme).
- **Organisation observée** : classement dans la fiche match et dans la fiche compétition. Onglet face-à-face avec forme récente à domicile et à l'extérieur, et accès aux matchs passés [V]. Classement « en direct » pendant les journées [O].
- **Données nécessaires** : classements calculés (règles de départage par compétition), historique des confrontations, forme.
- **Fidélisation** : forte en fin de saison.
- **Défauts / améliorations** : règles de départage rarement expliquées [D].
- **Faire mieux** : classement en direct avec flèches de mouvement, légende des zones (relégation, coupes d'Europe) et explication des critères de départage.

### 2.10 Fiches joueurs
- **Utilité** : suivre un joueur au-delà de son club.
- **Organisation observée** : statistiques de match détaillées, note moyenne de saison, « Player Card » expliquant la note [V]. Suivi de joueurs favoris (jusqu'à 100) avec notifications : buts, passes, cartons, titularisation [V].
- **Données nécessaires** : identité, club/sélection, carrière, statistiques par match/saison/compétition, blessures, valeur (optionnel).
- **Fidélisation** : en hausse (usage fantasy et suivi d'expatriés).
- **Défauts / améliorations** : profondeur historique et comparaisons limitées [D].
- **Faire mieux** : courbes d'évolution, comparateur, résumé de saison généré à partir des données.

### 2.11 Fiches clubs
- **Utilité** : centre de gravité du supporter.
- **Organisation observée** : résultats, calendrier, classement, effectif, transferts, actualités [O/V partiel].
- **Données nécessaires** : effectif, staff, stade, palmarès (optionnel), calendrier toutes compétitions confondues.
- **Fidélisation** : très forte (l'équipe favorite est le premier motif d'installation [D]).
- **Défauts / améliorations** : fiche « annuaire », peu personnalisée [D].
- **Faire mieux** : « tableau de bord club » : prochain match, forme, blessés, joueur en forme, stats de saison, le tout sur un écran.

### 2.12 Transferts
- **Utilité** : suivre le mercato.
- **Organisation observée** : suivi des transferts de l'équipe et des joueurs favoris, avec notifications, depuis la v26.7 (football uniquement) [V].
- **Données nécessaires** : transferts confirmés (date, type : prêt, définitif, libre, montant si public), sources fiables.
- **Fidélisation** : saisonnière, très forte pendant les fenêtres de transferts.
- **Défauts / améliorations** : risque de mélange entre rumeurs et faits [D].
- **Faire mieux** : uniquement des transferts **officiels**, horodatés et sourcés. Aucune rumeur (cohérent avec notre positionnement de fiabilité).

### 2.13 Notifications
- **Utilité** : retenir l'utilisateur hors de l'app.
- **Organisation observée** : réglages par sport (roue crantée → « Paramètres des notifications »), hérités par équipe et par match, avec possibilité de couper un match. Les changements d'un sport peuvent être appliqués aux équipes existantes [V]. Types : coup d'envoi, compositions, buts, cartons, mi-temps, fin [V partiel].
- **Données nécessaires** : flux temps réel, infrastructure de push (APNs/FCM) capable de pics massifs.
- **Fidélisation** : levier n°1, mais aussi premier motif de désinstallation en cas de spam [D].
- **Défauts / améliorations** : avance ou retard par rapport au flux vidéo, fausses alertes, pertes après mise à jour de l'OS [V : avis]. Les doublons ne sont pas documentés [NV].
- **Faire mieux** : déduplication, regroupement, notification de correction explicite, **décalage anti-spoiler réglable**, heures calmes, centre de notifications in-app (historique).

### 2.14 Favoris
- **Utilité** : personnalisation de base.
- **Organisation observée** : étoile sur les matchs et les équipes. Limites annoncées : 200 matchs, 200 équipes, 100 joueurs. Les matchs terminés sont retirés des favoris [V].
- **Données nécessaires** : compte utilisateur optionnel, synchronisation multi-appareils.
- **Fidélisation** : forte (coût de changement d'application).
- **Défauts / améliorations** : compétitions non favorisables selon une FAQ [V, à revérifier]. Pas de groupes de favoris [NV].
- **Faire mieux** : favoris pour les compétitions, groupes (« Mon club », « Fantasy », « Expatriés marocains »), import et export.

### 2.15 Recherche
- **Utilité** : accès direct à une entité.
- **Organisation observée** : recherche équipes, compétitions et joueurs [O].
- **Données nécessaires** : index multilingue, alias (ex. « PSG », « Barça », translittérations arabes), popularité.
- **Fidélisation** : moyenne, mais une frustration forte si la recherche échoue.
- **Défauts / améliorations** : gestion des alias et translittérations inconnue [NV].
- **Faire mieux** : recherche universelle tolérante aux fautes, multilingue (y compris en caractères arabes), avec des requêtes simples (« Ligue 1 2019 », « Mbappé buts 2024 »).

### 2.16 Actualités
- **Utilité** : rétention entre deux matchs, monétisation.
- **Organisation observée** : section actualités lancée en 2021-2022 (rédaction propre et dépêches), personnalisée selon les équipes et joueurs favoris, avec push éditoriaux [V]. Widgets d'actualités iOS [V]. Encadrés et articles orientés paris lors des grands tournois [V].
- **Données nécessaires** : rédaction ou partenariat d'agence, droits images.
- **Fidélisation** : moyenne. Elle pousse aussi au « bruit ».
- **Défauts / améliorations** : mélange éditorial, paris et produit [D].
- **Faire mieux** (à notre échelle) : ne pas lancer de rédaction en V1. Préférer des **résumés automatiques fondés sur les données** (cf. §6), clairement étiquetés comme tels.

### 2.17 Statistiques individuelles et collectives
- **Utilité** : classements des buteurs et passeurs, stats d'équipe par saison.
- **Organisation observée** : la « Flashscore Rating » condense plus de 70 statistiques en une note, par rôle, avec 10 minutes de jeu minimum, sur plus de 250 ligues (juin 2026) [V]. Glossaire xG [V].
- **Données nécessaires** : agrégats saison/compétition, données avancées (xG, passes progressives) sous licence.
- **Fidélisation** : forte chez les passionnés et les joueurs de fantasy.
- **Défauts / améliorations** : notes « boîte noire » contestées chez les concurrents (avis sur Sofascore) [V]. Flashscore met en avant la transparence de sa note [V].
- **Faire mieux** : toujours afficher la donnée brute à côté d'une éventuelle note, et expliquer chaque indicateur.

### 2.18 Paramètres et personnalisation
- **Utilité** : confort et contrôle.
- **Organisation observée** : thème clair/sombre [V], langue, notifications, abonnement sans publicité (iOS uniquement) [V]. Pas d'option pour masquer les cotes [V].
- **Données nécessaires** : préférences locales et synchronisées.
- **Fidélisation** : indirecte, mais décisive pour les utilisateurs gênés par les paris [D].
- **Défauts / améliorations** : manque de contrôle sur les paris et les publicités [V].
- **Faire mieux** : **mode « sans paris »** gratuit, choix de densité, taille de texte dynamique, économie de données, fuseau horaire, ordre des compétitions.

---

## 3. Jours de forte affluence (centaines de matchs)

Exemples : samedi après-midi européen, soirées de coupes d'Europe, dernière journée de championnats, phases de groupes de grands tournois (la Coupe du monde 2026 comptait 48 équipes et 104 matchs [V]).

**Comportement observé chez Flashscore [O, à confirmer par test] :**

- **Densité** : une ligne par match, en-têtes de compétition compacts. L'écran affiche de nombreux matchs, moins qu'avant la refonte selon certains avis [V].
- **Ordonnancement** : favoris (« Mes matchs ») accessibles en priorité, puis compétitions selon une logique de popularité par pays de l'utilisateur [O].
- **Repli / dépli** : les en-têtes de compétition peuvent être repliés. Les compétitions mineures sont souvent repliées par défaut [O].
- **Épinglage** : sur le web, une liste de ligues épinglées est habituelle. Dans l'app, la FAQ indiquait que les ligues n'étaient pas encore favorisables [V/NV, contradiction à lever par test].
- **Filtre « En direct »** : il réduit la liste aux matchs en cours [O].

**Recommandations PROJET FOOTBALL [D] :**

1. **Ordre déterministe et explicable** : (1) matchs favoris en cours, (2) favoris à venir aujourd'hui, (3) compétitions épinglées dans l'ordre choisi, (4) compétitions populaires du marché, (5) le reste replié, par pays.
2. **Repli automatique intelligent** au-delà d'un seuil (ex. plus de 150 matchs) : les compétitions non suivies sont repliées avec un compteur « 12 matchs · 3 en direct ».
3. **Épinglage de compétitions** par glisser-déposer, synchronisé entre appareils.
4. **Barre « En direct maintenant » compacte** en haut de l'écran, défilable horizontalement, réservée aux favoris.
5. **Performance** : listes virtualisées, mises à jour différentielles (seuls les matchs modifiés sont redessinés), aucun saut de défilement à la mise à jour.
6. **Infrastructure** : dimensionner les envois de push pour les pics simultanés (fins de mi-temps synchronisées, dernière journée).

---

## 4. Analyse des avis utilisateurs

### Indicateurs publics (chiffres tiers, à revérifier sur les stores)

| Indicateur | Valeur | Source / date | Statut |
|---|---|---|---|
| Note App Store (global) | 4,82 / 5, environ 110,8 k avis | Bitrise (non daté) | [V tiers] |
| Note App Store (US) | 4,8 / 5, 101 651 avis | AppFollow (maj 29/09/2025) | [V tiers] |
| Tonalité des avis iOS (analyse textuelle) | environ 67 % positifs / 33 % négatifs sur environ 108 k avis | Justuseapp (méthode non publiée) | [V tiers, fiabilité faible] |
| Google Play (app principale) : installations | 83,1 M, 2,2 M notes | AppGoblin (non daté) | [V tiers] |
| Google Play : note moyenne | **non trouvée** | — | [NV] |
| Google Play : « Sécurité des données » | 6 types de données déclarés (interactions, e-mail, identifiants, journaux de plantage, identifiants d'appareil…) | NowSecure (synthèse) | [V tiers] |
| Traqueurs détectés (Android) | AppsFlyer, Facebook Login, AdMob, Crashlytics, Firebase Analytics… | Exodus Privacy (rapport 2024) | [V] |
| App Privacy (iOS) | Identifiants utilisés pour le suivi. Achats, coordonnées, contenu utilisateur et identifiants liés à l'identité (étiquettes variables selon le pays) | Extraits App Store | [V partiel] |
| Abonnement sans publicité (Flashscore+) | 3,99 €/mois ou 33,99 €/« season pass », iOS uniquement | Article Flashscore (non daté) + FAQ | [V] |

### Points forts récurrents
- Vitesse des scores et des alertes [V].
- Couverture très large, sports et championnats mineurs [V].
- Réglages fins de notifications par équipe et par match [V].
- Moins de « notifications de correction » que d'autres apps de livescore, selon un avis Trustpilot [V, avis isolé].

### Critiques récurrentes
| Thème | Exemples (paraphrasés) | Source | Fréquence estimée |
|---|---|---|---|
| Publicités / paris | Publicités de plus en plus nombreuses et grandes, en particulier pour les paris. Une publicité redirigeait vers l'App Store. En 2025, une redirection intempestive vers une app de e-commerce | Game Brain (synthèse d'environ 1 460 avis), avis App Store, Trustpilot (sept. 2025) | Élevée [D] |
| Notifications trop rapides (spoiler) | But notifié avant de le voir sur le flux | Avis App Store | Moyenne |
| Notifications en retard | But reçu une à deux minutes après | Avis App Store / synthèses | Moyenne |
| Données erronées / corrections | Mauvais résultats ou fausses notifications de but. Stat de hors-jeu contestée | Avis App Store, Trustpilot 2025, Sikayetvar | Moyenne |
| Notifications perdues | Alertes de coup d'envoi ou de mi-temps manquantes après mise à jour de l'OS | Avis App Store | Faible à moyenne |
| Refonte / densité | Nouveau design jugé moins efficace, trop d'espace entre les matchs | Avis App Store | Faible à moyenne |
| Lenteur au démarrage / plantages | Chargement lent à l'ouverture, plantages après mise à jour | Avis App Store, FAQ « l'app est lente » | Faible à moyenne |
| Doublons de notifications | **Aucune occurrence trouvée pour Flashscore** | — | [NV] |

**Note méthodologique** : ces fréquences sont qualitatives. Une analyse quantitative demanderait un export d'avis via un outil sous licence (AppFollow, Appfigures…), ce qui n'a pas été fait.

---

## 5. Autres concurrents à connaître

| Application | Positionnement différenciant (2 à 3 lignes) | Statut |
|---|---|---|
| **FotMob** (FotMob AS, Norvège) | Le football uniquement, avec une profondeur statistique « analyste » : xG, cartes de tirs, notes, équipe-type de la semaine. Live Activities et widgets iOS mis en avant. Abonnement (environ 15,99 $/an sur la fiche US). | [V : fiches App Store] |
| **Sofascore** | Multisport « data-viz » : Attack Momentum, heatmaps, cartes de passes, dribbles et actions défensives, notes de joueurs. Épinglage de ligues en tête de liste. Masquage des cotes réservé aux abonnés sans publicité. Environ 4,9 sur iOS et environ 4,5 sur Android (environ 1,1 M notes). | [V : blog et aide Sofascore, AppBrain] |
| **OneFootball** | Média football plus que livescore : actualités, vidéos et **diffusion de matchs** selon les droits régionaux (ex. matchs de Serie A gratuits au Royaume-Uni et en Irlande, pay-per-view). | [V : fiches App Store] |
| **LiveScore** | Marque historique du livescore, gratuite et épurée. L'activité de paris (LiveScore Bet, avec streaming réservé aux comptes de pari) est séparée de l'app de scores. | [V : fiches App Store, sites spécialisés] |
| **365Scores** | Multisport (10 sports), tableau de bord personnalisable, prédictions d'avant-match, vidéos de buts. Interface colorée. | [V : fiche App Store, comparatif publié par Sofascore, donc partial] |
| **Apple Sports** (iOS) | Gratuit, sans publicité, Live Activities et widgets natifs. Montre que l'expérience « écran verrouillé » est devenue un standard. | [V : MacRumors, Apple Newsroom] |
| **Kooora** (monde arabe) | Référence historique arabophone. Très pertinent si nous visons l'Afrique du Nord et le Moyen-Orient. | [NV : non recherché en détail dans cette session] |

---

## 6. Différenciation : évaluation des idées

Échelles : **Intérêt** 1 (faible) à 5 (fort) · **Coût** S (< 2 semaines-équipe), M (2 à 6), L (6 à 12), XL (> 12 ou dépendance forte aux licences de données) · **Priorité** P0 (MVP), P1 (V1.x), P2 (V2), P3 (exploratoire). Toutes les évaluations sont des **[D]**.

### 6.1 Idées imposées

| # | Idée | Intérêt | Coût | Données nécessaires | Priorité | Commentaire |
|---|---|---|---|---|---|---|
| 1 | Tableau de bord personnalisable | 4 | M | Favoris, préférences | P1 | Modules réorganisables (Mes matchs, Prochain match, Classement de mon club…). Garder un défaut excellent : la majorité ne personnalise pas. |
| 2 | Suivi des joueurs favoris | 5 | M | Événements joueurs, composition, minutes | **P0** | Flashscore l'a (100 joueurs). Il faut l'égaler dès le MVP, avec en plus un fil « mes joueurs aujourd'hui ». |
| 3 | Fiche statistique très détaillée | 4 | L | Stats avancées sous licence | P1 | Le coût est surtout lié aux licences. Prévoir la dégradation selon le niveau de couverture de la compétition. |
| 4 | Graphiques d'évolution des performances | 4 | M | Historique par match | P1 | Courbes sur 5, 10 ou 38 matchs. Différenciant sur mobile si lisible. |
| 5 | Widgets iOS / Android | 5 | M | Flux temps réel, background refresh | **P0** | Flashscore documente des widgets d'actualités, pas de scores : c'est une ouverture claire. |
| 6 | Live Activities (iOS) / notification live persistante (Android) | 5 | L | Push temps réel (ActivityKit push), FCM | **P0** (match favori) | Standard posé par Apple Sports et FotMob. Les limites iOS sur le nombre d'activités simultanées imposent de prioriser les favoris. |
| 7 | Cartes de match partageables | 4 | S | Score, événements, logos sous licence | P1 | Acquisition virale. Attention aux droits sur les logos et à notre propre charte. |
| 8 | Résumés statistiques automatiques fondés exclusivement sur les données | 4 | M | Événements et stats | P1 | Des modèles de phrases déterministes (pas d'invention), étiquetés « généré à partir des données ». |
| 9 | Recherche universelle | 4 | M | Index multilingue et alias | **P0** | Indispensable dès le MVP. Translittérations arabes et latines. |
| 10 | Espace personnel | 3 | M | Compte, synchro | P1 | Compte optionnel. Tout doit fonctionner sans compte. |
| 11 | Navigation simple | 5 | S | — | **P0** | 4 onglets maximum. Principe transversal plus que fonctionnalité. |
| 12 | Mode économie de données | 3 | S | — | P1 | Logos basse définition, polling réduit, pas d'images d'actualités. Fort intérêt sur les marchés émergents. |
| 13 | Consultation hors-ligne du cache | 3 | M | Cache local | P1 | Derniers résultats, classements et calendrier des favoris, avec mention « dernière mise à jour à hh:mm ». |
| 14 | Comparaisons joueurs | 4 | M | Stats saison normalisées (par 90 min) | P2 | Normaliser par minutes et par compétition pour éviter les comparaisons trompeuses. |
| 15 | Comparaisons équipes | 3 | M | Stats d'équipe saison | P2 | Utile avant les matchs (vue face-à-face enrichie). |
| 16 | Recherche par saison / compétition | 3 | M | Archives multi-saisons | P2 | Dépend de la profondeur historique du fournisseur. |
| 17 | Statistiques historiques | 3 | XL | Archives longues sous licence | P3 | Coût de données élevé, public de niche. |

### 6.2 Idées originales

| # | Idée | Intérêt | Coût | Données nécessaires | Priorité | Commentaire |
|---|---|---|---|---|---|---|
| A | **Indicateur de fraîcheur et de fiabilité de la donnée** (« mis à jour il y a 3 s », « but en vérification VAR », « donnée partielle pour cette compétition ») | 5 | M | Horodatage par événement, niveau de couverture par compétition | **P0** | Répond directement aux critiques sur les erreurs et les corrections. Signature de marque possible : la transparence. |
| B | **Mode « sans paris »** (aucune cote, aucun contenu de pari, gratuit) | 5 | S | — | **P0** | Flashscore ne permet pas de masquer les cotes, et Sofascore le réserve aux abonnés [V]. Différenciation immédiate et lisible. Impact à mesurer sur le modèle de revenus. |
| C | **Notifications groupées intelligentes anti-spam** (déduplication, regroupement « 3 buts dans vos matchs », plafonds, heures calmes) | 5 | M | Moteur de règles de notification | **P0** | Le spam de notifications est un motif majeur de désinstallation [D]. |
| D | **Décalage anti-spoiler réglable** (retarder les notifications de 0 à 60 s pour s'aligner sur son flux TV ou streaming) et « mode spoiler-free » qui masque les scores | 4 | S | — | P1 | Répond à une plainte explicite des avis (notifications plus rapides que le flux) [V]. |
| E | **Journal des corrections** (score modifié, but annulé, carton requalifié) dans la fiche match, avec notification de correction explicite | 4 | S | Flux de corrections du fournisseur | P1 | Transforme une faiblesse du secteur en preuve de sérieux. |
| F | **« Mode match » plein écran** (gros score, chronologie, écran maintenu allumé, orientation paysage, lisible à distance) | 4 | S | Flux temps réel | P1 | Usage au bar ou en second écran. |
| G | **Résumé de journée de mes favoris** (digest du soir ou du lendemain matin, push unique) | 4 | S | Résultats, stats favoris | P1 | Remplace une dizaine de notifications par une seule. |
| H | **Densité adaptative / vue « jour chargé »** (repli automatique et compteur par compétition au-delà d'un seuil) | 4 | S | — | **P0** | Cf. §3. |
| I | **Multiplex** 2 à 4 matchs sur tablette et web | 3 | M | Flux temps réel | P2 | Usage des soirées de Ligue des champions et des dernières journées. |
| J | **Abonnement calendrier (ICS)** des matchs de mes équipes, avec mise à jour automatique en cas de report | 3 | S | Calendrier, fuseaux | P1 | Faible coût, utilité forte et quotidienne. |
| K | **Accessibilité de premier rang** (VoiceOver/TalkBack, contrastes, daltonisme pour les couleurs d'équipes, texte dynamique) | 4 | M | — | P1 | Rarement mise en avant par les concurrents. Exigence européenne croissante (European Accessibility Act) [D]. |
| L | **Profils multilingues mixtes** (interface FR, noms d'équipes en arabe ou en latin au choix) | 3 | M | Référentiel de noms traduits | P2 | Pertinent pour les publics bilingues. |
| M | **« Pourquoi ce classement ? »** : explication des critères de départage et scénarios simples (« si X gagne et Y perd… ») calculés de façon déterministe | 3 | M | Règles par compétition | P2 | Fort intérêt en fin de saison et en phase de groupes. |

### 6.3 Les 5 priorités recommandées [D]

1. **Live Activities / notification persistante + widgets de score** (5, 6)
2. **Notifications intelligentes anti-spam** (C), complétées par le décalage anti-spoiler (D) en P1
3. **Indicateur de fraîcheur et de fiabilité** (A), complété par le journal des corrections (E)
4. **Mode « sans paris »** (B)
5. **Suivi des joueurs favoris + recherche universelle** (2, 9), sur une base de **navigation simple et densité adaptative** (11, H)

---

## 7. Données : points d'attention transverses [D]

- Le **choix du fournisseur de données** (couverture, latence, corrections, droits sur les logos et les photos) conditionne plus de la moitié des fonctionnalités ci-dessus. Il doit précéder la conception détaillée.
- Prévoir des **niveaux de couverture** par compétition (score seul, événements, compositions, stats avancées) et une interface qui se dégrade proprement : ne jamais afficher de stat vide sans explication.
- Les **logos de clubs et de compétitions** sont protégés : ils ne doivent être utilisés que via une licence du fournisseur ou d'une autre source autorisée.

---

## 8. Limites et règles éthiques du benchmark

- Nous **nous inspirons des conventions ergonomiques du secteur** (liste compacte par compétition, étoile de favori, onglets de fiche match), qui sont des standards partagés par l'ensemble des acteurs.
- Nous **ne copions ni code, ni logo, ni marque, ni textes, ni images, ni interface pixel par pixel** de Flashscore ou d'un concurrent. Les maquettes de PROJET FOOTBALL doivent être conçues à partir de notre propre système de design (couleurs, typographie, iconographie, ton éditorial).
- Les citations d'avis sont **paraphrasées**. Aucun texte propriétaire n'est reproduit.
- Aucune collecte automatisée (scraping) n'a été effectuée. Toute collecte future de données concurrentes doit respecter les conditions d'utilisation des sites concernés et passer par une validation juridique.
- Les chiffres tiers (notes, installations, audiences) sont **indicatifs**. Ils doivent être revérifiés sur les stores le jour de toute présentation externe.

---

## 9. Sources (consultées le 29/11/2026 via moteur de recherche)

> « Via moteur de recherche » : contenu lu à travers les extraits et synthèses de recherche, **pas par ouverture directe de la page** (accès réseau bloqué dans cette session pour apps.apple.com, flashscore.com et, par extension, les autres domaines).

**Flashscore / Livesport (sources primaires)**
- FAQ publicités : https://www.flashscore.com/faq/ads ; https://www.flashscore.fr/faq/ads ; https://www.flashscore.co.uk/faq/ads
- FAQ « l'application est lente / plante » : https://www.flashscore.com/faq/issue ; https://www.flashscore.fr/faq/issue
- FAQ fonctionnalités (favoris, limites) : https://www.flashscore.com/faq/capabilities ; https://www.flashscore.co.uk/faq/capabilities
- FAQ notifications : https://www.flashscore.com/faq/notifications
- FAQ cotes : https://www.flashscore.com/faq/odds
- FAQ données / notes : https://www.flashscore.com/faq/data
- FAQ générale (origine des données) : https://flashscore.com/faq/background ; https://www.flashscore.com/faq/information
- Notifications par équipe et par match : https://www.flashscore.com/news/a-new-level-of-notifications-customise-your-settings-for-each-team-or-match/nR4k89xo
- Suivi des joueurs : https://www.flashscore.com/news/follow-your-favourite-football-stars-and-stay-up-to-date-with-new-player-notifications/WOhdeelA/
- Suivi des transferts (v26.7) : https://www.flashscore.com/news/keep-track-of-your-team-s-and-favourite-players-transfers-with-new-features/hfunpf6s/
- Fiche match en page pleine : https://www.flashscore.com/news/new-look-match-details-on-flashscore-a-full-page-instead-of-a-small-window/QJg8Wtgg
- Flashscore+ (sans publicité, prix) : https://www.flashscore.com/news/flashscore-introduces-ad-free-flashscore-new-subscription-prices/KSkarX2d
- Widgets iOS (actualités) : https://www.flashscore.com/news/breaking-sports-news-always-at-hand-set-up-flashscore-widgets-in-the-ios-app/lQie8mdd
- Flashscore Rating : https://www.flashscore.com/news/rating/WtG2SIIU/ ; https://europeangaming.eu/portal/press-releases/2026/06/17/207256/flashscore-launches-opta-powered-player-rating-system-across-250-leagues/
- Audience (155 M+ / 400 M+ téléchargements groupe) : https://www.flashscore.com/news/flashscore-celebrates-155-million-monthly-users-400-million-app-downloads/zkFjk8kA
- Guide Coupe du monde 2026 : https://flashscore.com/news/world-cup-2026--complete-guide/dIfmZ9Y0/
- Politique de confidentialité : https://www.flashscore.com/privacy-policy

**Stores et agrégateurs**
- App Store Flashscore (fiches régionales) : https://apps.apple.com/app/id766443283 ; https://apps.apple.com/gb/app/id766443283 ; https://apps.apple.com/zw/app/id766443283?l=en-gb ; https://apps.apple.com/au/app/id766443283
- Bitrise (note iOS) : https://bitrise.io/resources/tools/app-navigator/apps/ios/eu.livesport.FlashScore-com
- AppFollow (note iOS US) : https://apps.appfollow.io/ios/flashscore-live-scores-news/766443283?country=us
- Justuseapp (analyse d'avis) : https://justuseapp.com/en/app/766443283/flashscore-live-scores/reviews
- AppGoblin (Android) : https://appgoblin.info/apps/eu.livesport.FlashScore_com/keywords
- NowSecure (Data Safety) : https://www.nowsecure.com/marc-app/flashscore-scores-news-android/
- Exodus Privacy (traqueurs) : https://reports.exodus-privacy.eu.org/en/reports/501487
- Game Brain (synthèse d'avis) : https://gamebrain.co/game/flashscore-live-scores-news
- Trustpilot : https://ca.trustpilot.com/review/flashscore.com ; https://fr-be.trustpilot.com/review/flashscore.com?page=3
- Sikayetvar : https://www.sikayetvar.com/en/flashscore-us

**Presse**
- journalism.co.uk : https://www.journalism.co.uk/flashscores-world-cup-playbook-creators-data-driven-news-and-real-time-scores/
- SBC News : https://sbcnews.co.uk/technology/2025/11/12/flashscore-150m-soccer/ ; https://sbcnews.co.uk/mobile/2025/09/15/flashscore-follow-player-xx/

**Concurrents**
- FotMob App Store : https://apps.apple.com/app/id488575683 ; https://apps.apple.com/US/app/id488575683
- Sofascore Attack Momentum : https://www.sofascore.com/en-us/news/how-sofascores-attack-momentum-changed-sport-analysis
- Sofascore épinglage des ligues : https://sofascore.helpscoutdocs.com/article/156-how-to-pin-and-manage-your-leagues-on-main-screen
- Sofascore masquage des cotes : https://sofascore.helpscoutdocs.com/article/165-how-to-hide-odds-information
- Sofascore Live Activities : https://sofascore.helpscoutdocs.com/article/77-how-to-activate-live-activities
- Sofascore notes Android : https://www.appbrain.com/app/sofascore-live-sports-scores/com.sofascore.results
- Sofascore vs 365Scores (source partiale) : https://www.sofascore.com/news/sofascore-vs-365scores-which-live-score-app-to-use
- OneFootball App Store : https://apps.apple.com/gb/app/id382002079
- LiveScore App Store : https://apps.apple.com/gb/app/id356928178 ; LiveScore Bet : https://apps.apple.com/gb/app/id1519045912
- 365Scores App Store : https://apps.apple.com/us/app/-/id571801488
- Apple Sports (Live Activities, widgets) : https://www.macrumors.com/2025/09/16/apple-sports-app-home-screen-widget/

**Sources non consultables ou non trouvées dans cette session**
- Pages App Store et Google Play ouvertes directement (note Google Play officielle, section « App Privacy » complète, liste exhaustive des achats intégrés) : **bloquées par le réseau de la session**.
- Site flashscore.com / flashscore.fr ouvert directement : **bloqué**. Aucune observation directe de l'interface.
- Reddit et forums : aucun fil pertinent trouvé par recherche.
- Latence chiffrée de Flashscore : non publiée.
