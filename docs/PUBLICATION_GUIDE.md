# Publier sur l'App Store — où en est l'application (30/11/2026)

Comparaison entre les étapes des deux vidéos TikTok fournies (« une vraie app mobile avec Claude Code → publiée sur l'App Store ») et l'état réel du projet.

## Les 5 étapes des vidéos

| # | Étape (vidéos) | État du projet |
|---|---|---|
| 1 | Installer **React Native + Expo** | ✅ Fait : Expo SDK 58, React Native, iOS + Android + Web avec un seul code |
| 2 | Commencer par une **V1 simple**, puis ajouter des fonctionnalités | ✅ Largement dépassé : matchs, centre de match, compositions illustrées, classements, joueurs, actualités, favoris, mercato, notifications, 7 langues |
| 3 | **Tester sur son téléphone** (QR code Expo Go) | ⏳ Nécessite un ordinateur (`pnpm app`, voir README). En attendant : version en ligne sur Render, ouverte depuis Safari et ajoutée à l'écran d'accueil |
| 4 | **Fiche App Store** : titre, description, mots-clés, captures, certificats | ✅ Brouillon prêt : `docs/store/APP_STORE_LISTING.md` (FR/EN, longueurs vérifiées) et `docs/store/screenshots/` (5 captures 1320 × 2868, format iPhone 6,9 po). Les certificats sont créés automatiquement par EAS au premier build |
| 5 | **Soumettre** puis « feu vert » d'Apple | ❌ Pas encore possible : voir ci-dessous |

## Ce que les vidéos ne disent pas (et qui bloque réellement)

1. **Compte Apple Developer** : 99 USD par an, au nom de l'éditeur. Décision et paiement humains (rien n'est souscrit par l'assistant). Aucun Mac n'est nécessaire : EAS construit l'app dans le cloud (`eas build -p ios`) puis l'envoie (`eas submit`). **TestFlight** permet ensuite d'installer la vraie app native sur son propre iPhone avant toute publication.
2. **Droits sur les données** : publier une app qui affiche des données sportives exige l'accord du fournisseur pour cet usage (offres gratuites = usage personnel ou limité à vérifier) ; logos et photos ne sont pas sous licence (désactivés par défaut).
3. **Textes légaux** : politique de confidentialité et page de support publiques (URL obligatoires), étiquettes « App Privacy » exactes (`docs/legal/APP_STORE_COMPLIANCE.md`).
4. **Hébergement** : l'offre gratuite de Render s'endort après 15 minutes ; une app publique a besoin d'un serveur toujours actif, d'une base de données et de Redis (prévus dans le code, `NODE_ENV=production`).
5. **Règles de revue Apple** : contenu réel et utile (pas une démo), pas de marque de tiers dans le nom, les mots-clés ou les captures, classification d'âge correcte.

## Sécurité (« n'oubliez pas la sécurité »)

Déjà en place : aucune clé secrète dans l'application (clés uniquement côté serveur), HTTPS, limitation de débit, validation stricte des entrées, politique de sécurité des pages (CSP sans script en ligne), en-têtes de sécurité, aucun accès fichier hors du dossier Web (testé), suppression des données à la demande, modèle de menaces et audit (`docs/security/`). Vérifié le 30/11/2026 : aucun secret dans l'historique git ; `pnpm audit --prod` : 4 vulnérabilités modérées, uniquement dans des outils de développement (non embarquées dans l'app).

Avant une publication : test d'intrusion externe, coffre de secrets, comptes protégés par double authentification (Apple, Expo, GitHub, Render, fournisseur de données).
