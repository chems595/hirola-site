# PROJET — Politique de confidentialité — [NOM DE L'APPLICATION À COMPLÉTER]

> **AVERTISSEMENT INTERNE (à retirer avant publication)** — Ce projet a été rédigé par un assistant d'IA, **qui n'est pas avocat**. Il ne constitue pas un avis juridique. Il décrit le fonctionnement **du MVP tel qu'il est construit au 29/11/2026** (sans compte, sans publicité, sans outil de mesure d'audience). **Il doit être validé par un professionnel du droit compétent et par le DPO s'il est désigné avant toute publication ou mise en production.** Toute évolution du produit (comptes, Premium, rapports de plantage, publicité, nouveau prestataire) impose de le mettre à jour **avant** le déploiement de l'évolution. Les passages entre crochets `[À COMPLÉTER]` doivent être renseignés ; les passages `[SI …]` ne doivent être publiés que si la condition est remplie.
>
> Points à trancher avant publication : base légale des notifications (exécution des CGU ou intérêt légitime — voir `DATA_PROTECTION_REGISTER.md`, T1) ; décision sur Sentry ; durées de conservation ; liste définitive des prestataires ; affichage ou non des blessures de joueurs.

**Version** : [À COMPLÉTER, ex. 1.0] — **Date d'entrée en vigueur** : [À COMPLÉTER]

---

## 1. En bref

- Vous pouvez utiliser l'application **sans créer de compte** et **sans nous donner votre nom ni votre adresse e-mail**.
- Vos **favoris, langue, thème et fuseau horaire** sont enregistrés **uniquement sur votre appareil**.
- Si vous **activez les notifications**, nous enregistrons sur nos serveurs le minimum nécessaire pour vous les envoyer : un jeton de notification, un identifiant d'installation aléatoire, les équipes, compétitions et matchs que vous suivez, vos préférences de notification, votre langue et votre fuseau horaire.
- Vous pouvez tout effacer à tout moment avec le bouton **« Supprimer mes données serveur »** dans les paramètres.
- **Pas de publicité, pas de revente de données, pas de profilage, pas d'outil de mesure d'audience.**

## 2. Qui est responsable de vos données ?

Le responsable du traitement est :
[À COMPLÉTER : raison sociale], [forme juridique] au capital de [À COMPLÉTER] €, immatriculée au RCS de [À COMPLÉTER] sous le numéro [À COMPLÉTER], dont le siège est situé [À COMPLÉTER : adresse] (ci-après « **nous** »).

Contact pour toute question relative à vos données : [À COMPLÉTER : adresse e-mail dédiée].
Délégué à la protection des données (DPO) : [À COMPLÉTER : nom ou fonction et coordonnées] / [SI aucun DPO n'est désigné : supprimer cette ligne et conserver le contact ci-dessus].

## 3. Quelles données traitons-nous, pourquoi et sur quelle base ?

### 3.1 Préférences enregistrées sur votre appareil
- **Données** : équipes et compétitions favorites, langue, thème, fuseau horaire.
- **Où** : uniquement dans le stockage local de votre appareil (ou de votre navigateur pour la version web). **Nous n'y avons pas accès** et ces données ne nous sont pas transmises, sauf ce qui est décrit au point 3.2 si vous activez les notifications.
- **Pourquoi** : afficher l'application selon vos choix.
- **Durée** : jusqu'à ce que vous les modifiiez, réinitialisiez l'application, effaciez les données du navigateur ou désinstalliez l'application.
- Ce stockage est **strictement nécessaire** au service que vous demandez ; il ne requiert pas votre consentement (article 82 de la loi Informatique et Libertés). [À VALIDER (juriste)]

### 3.2 Notifications push (uniquement si vous les activez)
- **Données** : jeton de notification fourni par votre système (Apple Push Notification service, Firebase Cloud Messaging) [SI Expo Push Service : et le jeton Expo correspondant] ; identifiant d'installation aléatoire créé par l'application lorsque vous activez les notifications ; liste des équipes, compétitions et matchs suivis ; préférences de notification (types d'alertes) ; langue ; fuseau horaire ; dates techniques (création, mise à jour, dernier envoi).
- **Nous ne collectons pas** : nom, adresse e-mail, numéro de téléphone, localisation, contacts, identifiant publicitaire.
- **Pourquoi** : vous envoyer les alertes que vous avez demandées, dans votre langue et à la bonne heure.
- **Base légale** : [OPTION A : l'exécution des conditions d'utilisation que vous avez acceptées, pour fournir le service de notification que vous demandez (article 6.1.b du RGPD)] / [OPTION B : notre intérêt légitime à vous fournir le service de notification que vous avez activé (article 6.1.f du RGPD)]. [À VALIDER (juriste/DPO) — ne conserver qu'une option]
- **Votre choix** : les notifications sont désactivées tant que vous ne les activez pas. Vous pouvez les désactiver à tout moment dans les paramètres de l'application ou de votre appareil.
- **Durée** : tant que les notifications sont actives sur votre installation. Les données sont supprimées : immédiatement lorsque vous utilisez « Supprimer mes données serveur » ; [À VALIDER : lorsque vous désactivez toutes les notifications] ; dans un délai de [7] jours lorsque votre jeton est déclaré invalide par Apple ou Google (par exemple après désinstallation) ; après [12] mois sans activité de l'application. Les copies de sauvegarde sont écrasées dans un délai maximal de [30] jours.

### 3.3 Journaux techniques et sécurité
- **Données** : adresse IP, date et heure, adresse de la ressource demandée, code de réponse, type et version de l'application ou du navigateur.
- **Pourquoi** : faire fonctionner le service, le protéger contre les abus et les attaques (y compris la limitation du nombre de requêtes), diagnostiquer les pannes.
- **Base légale** : notre intérêt légitime à assurer la sécurité et la disponibilité du service (article 6.1.f du RGPD).
- **Durée** : [30 jours] pour les journaux courants ; jusqu'à [6 mois] pour les journaux de sécurité nécessaires à l'analyse d'un incident. [À VALIDER (DPO)]

### 3.4 [SI ACTIVÉ] Rapports de plantage
[Bloc à publier uniquement si la fonctionnalité est activée dans le build de production, après validation de la base légale.]
- **Données** : description technique de l'erreur, modèle d'appareil, version du système et de l'application, langue, date. Nous avons configuré l'outil pour **ne pas** conserver votre adresse IP et ne pas rattacher les rapports à votre identifiant d'installation.
- **Pourquoi** : corriger les erreurs de l'application.
- **Base légale** : [votre consentement, que vous donnez en activant l'option « Envoyer les rapports de plantage » dans les paramètres et que vous pouvez retirer à tout moment] [À VALIDER (juriste/DPO)].
- **Prestataire** : [À COMPLÉTER : Sentry / Functional Software, Inc., région de données].
- **Durée** : [90 jours].

### 3.5 Lorsque vous nous contactez
- **Données** : votre adresse e-mail, le contenu de votre message et les informations que vous choisissez de nous transmettre.
- **Pourquoi** : vous répondre, traiter vos signalements d'erreurs et vos demandes d'exercice de droits.
- **Base légale** : notre intérêt légitime à répondre à vos demandes (article 6.1.f) ; pour les demandes d'exercice de vos droits, le respect de nos obligations légales (article 6.1.c).
- **Durée** : [2 ans] après la clôture de votre demande ; [5 ans] pour les demandes d'exercice de droits (preuve). [À VALIDER (DPO)]

### 3.6 Informations sur les joueurs, entraîneurs et arbitres
L'application affiche des informations sportives concernant des personnes (nom, âge, nationalité, poste, club, statistiques, parcours [À COMPLÉTER selon la licence : photo, valeur estimée, indisponibilités]). Ces informations proviennent de **[À COMPLÉTER : fournisseurs de données sportives]**, qui les collectent auprès de sources publiques ou des organisateurs de compétitions. Nous les traitons sur la base de notre intérêt légitime à informer le public sur l'activité sportive professionnelle (article 6.1.f du RGPD). Nous n'affichons pas d'information médicale détaillée [À VALIDER (produit/DPO)]. Les personnes concernées peuvent s'opposer au traitement ou demander la rectification de leurs données en nous écrivant à [À COMPLÉTER] ; nous transmettons, si nécessaire, la demande à notre fournisseur. Cette information est publiée ici car il nous serait impossible de contacter individuellement chaque personne (article 14.5.b du RGPD).

## 4. Ce que nous ne faisons pas
- Nous **n'affichons pas de publicité** et n'intégrons **aucun outil publicitaire ni outil de mesure d'audience**.
- Nous **ne vendons ni ne louons** vos données.
- Nous **ne faisons pas de profilage** et ne prenons aucune décision automatisée vous concernant.
- Nous **ne vous suivons pas** entre applications ou sites (« tracking »).
- L'application ne propose **aucun pari** ni lien vers des sites de paris.

## 5. Qui reçoit vos données ?
Vos données sont accessibles uniquement aux membres habilités de notre équipe et à nos prestataires techniques, qui agissent sur nos instructions et sont liés par un contrat de sous-traitance conforme à l'article 28 du RGPD :

| Prestataire | Rôle | Localisation |
|---|---|---|
| [À COMPLÉTER : hébergeur] | Hébergement des serveurs et bases de données | [À COMPLÉTER : Union européenne] |
| [SI Expo Push Service : 650 Industries, Inc. (Expo)] | Acheminement des notifications | États-Unis |
| Apple Inc. (APNs) / Google LLC (FCM) | Remise des notifications sur votre appareil | États-Unis |
| [À COMPLÉTER : prestataire de messagerie / support] | Gestion des e-mails de support | [À COMPLÉTER] |
| [SI ACTIVÉ : Sentry] | Rapports de plantage | [À COMPLÉTER] |

Nous pouvons également communiquer des données lorsque la loi l'exige (autorités judiciaires ou administratives).

## 6. Transferts hors de l'Union européenne
Certains prestataires (voir tableau ci-dessus) sont situés aux États-Unis. Ces transferts sont encadrés par [À COMPLÉTER pour chaque prestataire : la décision d'adéquation de la Commission européenne relative au cadre de protection des données UE–États-Unis (« Data Privacy Framework »), lorsque le prestataire y est certifié ; à défaut, les clauses contractuelles types adoptées par la Commission européenne]. Vous pouvez obtenir une copie des garanties applicables en nous écrivant à [À COMPLÉTER]. Nous limitons les données transmises à ces prestataires au strict nécessaire (par exemple, le service de notification ne reçoit pas la liste de vos favoris, seulement le jeton et le contenu de la notification). [À VÉRIFIER (CTO) : conforme à l'implémentation]

## 7. Sécurité
Nous mettons en œuvre des mesures adaptées : chiffrement des échanges (HTTPS), chiffrement des données stockées, stockage haché de l'identifiant d'installation, limitation des accès, journalisation des accès d'administration, limitation du nombre de requêtes et mises à jour de sécurité régulières. Aucune mesure n'offre une sécurité absolue ; en cas de violation de données présentant un risque, nous la notifierons à la CNIL et, si le risque est élevé, nous vous en informerons dans les conditions prévues par le RGPD.

## 8. Mineurs
L'application est destinée à tout public et peut être utilisée par des adolescents. Elle ne comporte ni publicité, ni profilage, ni fonctionnalité de discussion ou de partage de contenus entre utilisateurs, et ne demande ni nom ni adresse e-mail. Nous ne demandons pas votre âge. Si vous avez moins de 15 ans, nous vous encourageons à lire cette politique avec l'un de vos parents. [À VALIDER (juriste) : rédaction adaptée aux adolescents (éventuelle version simplifiée) ; analyse art. 8 RGPD / art. 45 loi Informatique et Libertés selon la base légale retenue au point 3.2]

## 9. Vos droits
Vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition (pour les traitements fondés sur l'intérêt légitime) et, le cas échéant, de portabilité, ainsi que du droit de définir des directives relatives au sort de vos données après votre décès.

- **Effacement immédiat** : Paramètres > **« Supprimer mes données serveur »**. Cette action supprime de nos serveurs votre jeton de notification, votre identifiant d'installation, vos abonnements aux notifications et vos préférences associées. Les copies de sauvegarde sont écrasées dans un délai maximal de [30] jours. Vos préférences locales restent sur votre appareil jusqu'à ce que vous les effaciez.
- **Autres demandes** : écrivez-nous à [À COMPLÉTER]. Comme nous ne connaissons ni votre nom ni votre e-mail, nous pourrons vous demander l'identifiant affiché dans Paramètres > [À COMPLÉTER : « Mes données »] afin de retrouver les données concernées. Nous répondons dans un délai d'un mois, qui peut être prolongé de deux mois en cas de demande complexe (nous vous en informerons).
- **Réclamation** : vous pouvez introduire une réclamation auprès de la **CNIL** (3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07 — www.cnil.fr) ou de l'autorité de protection des données de votre pays de résidence. [À VÉRIFIER : adresse postale CNIL en vigueur]

## 10. Version web
La version web n'utilise **aucun cookie ni traceur non essentiel**. Vos préférences sont enregistrées dans le stockage local de votre navigateur, uniquement pour faire fonctionner le site selon vos choix ; c'est pourquoi aucun bandeau de consentement n'est affiché. [SI des notifications web sont proposées : décrire le traitement correspondant — À COMPLÉTER]

## 11. Évolutions de cette politique
Nous mettrons à jour cette politique avant toute évolution du service qui modifie le traitement de vos données (par exemple, création de comptes, abonnement Premium). La date de version figure en haut de ce document. En cas de modification importante, nous vous en informerons dans l'application.

## 12. Contact
[À COMPLÉTER : adresse e-mail] — [À COMPLÉTER : adresse postale]

---

### Annexe interne (à retirer avant publication) — traçabilité
- Fondé sur : `DATA_PROTECTION_REGISTER.md` (T1 à T6) et `APP_STORE_COMPLIANCE.md` (section 4 : la présente politique doit rester cohérente avec les déclarations App Privacy et Data safety).
- Exigences visées : RGPD art. 12 à 14 ; Apple Guideline 5.1.1(i) (données collectées, usages, tiers, conservation/suppression, révocation du consentement) ; Google Play User Data policy (URL publique, non géorestreinte, accessible dans l'app ; conservation et suppression).
- Sources et mode de consultation : voir `LEGAL_COMPLIANCE_REGISTER.md`, section 5 (consultation du 29/11/2026).
- Statut : **À valider (juriste) / À valider (DPO)**.
