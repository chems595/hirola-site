# PRODUCT REQUIREMENTS — PROJET FOOTBALL

> Nom de travail : **PROJET FOOTBALL** (propositions de marque : `BRAND_NAMING.md`, non retenues sans validation).
> Version 0.1 — 29/11/2026. Statuts : ✅ implémenté et testé · 🟡 partiel · ⛔ bloqué (licence/compte) · 🔜 planifié.

## 1. Vision

Devenir la référence internationale du suivi du football : **rapide, fiable, belle, sobre**. La différenciation principale vis-à-vis du leader (analyse : `FLASHScore_BENCHMARK.md`) :

1. **Fiabilité visible** : chaque donnée a une source, un horodatage et un état de fraîcheur affichés ; jamais de donnée inventée ; pannes expliquées.
2. **Sans paris, sans traqueurs** : expérience gratuite propre (aucune cote, aucun SDK publicitaire dans le MVP).
3. **Notifications sans doublon ni spam** : déduplication garantie côté serveur, heures calmes, catégories fines.
4. **Design premium** cohérent sombre/clair, animations utiles et respect de « réduire les animations ».

## 2. Utilisateurs cibles

| Persona | Besoin principal | Fonctionnalités clés |
|---|---|---|
| Le supporter fidèle | Suivre son club sans rien rater | Favoris, notifications, centre de match |
| Le « multi-championnats » | Voir tous les scores du jour vite | Accueil groupé, filtres, densité compacte |
| L'amateur de stats | Comprendre un match | Stats, compositions sur terrain, classement, face-à-face |
| Le fan international | Langue, fuseau, compétitions locales | 7 langues (RTL), fuseaux, couverture extensible |

## 3. Exigences fonctionnelles

### A. Accueil — matchs du jour
| Exigence | Statut |
|---|---|
| Matchs en direct / à venir / terminés de la journée, groupés par compétition, ordre intelligent (favoris → direct → rang éditorial) | ✅ |
| Navigation hier/aujourd'hui/demain, bandeau ±21 jours, calendrier mensuel pour toute date | ✅ |
| Ligne de match : équipes, écussons (générés, aucun logo tiers), score animé, statut, minute extrapolée plafonnée, cartons rouges, heure locale, tirs au but | ✅ |
| Filtres Tous/Direct/À venir/Terminés/Favoris avec compteurs + recherche texte (sans accents) | ✅ |
| Repli/dépli des compétitions, mode compact, plusieurs centaines de matchs (test 1 000 matchs, FlashList) | ✅ |
| Mises à jour temps réel (WebSocket) + flash discret sur un but | ✅ |

### B. Centre de match
| Exigence | Statut |
|---|---|
| En-tête : score, minute, période, score MT, tirs au but, lien vers les équipes | ✅ |
| Résumé : chronologie miroir (buts, passeurs si fournis, c.s.c., penaltys, penaltys manqués, cartons, 2e jaune, remplacements, VAR, buts annulés barrés, séance de tirs au but) | ✅ |
| Statistiques : uniquement celles fournies (22 clés dont xG), barres animées | ✅ |
| Compositions : formation, terrain SVG **seulement si la grille est fournie**, titulaires, remplaçants, entraîneurs, capitaine | ✅ |
| Classement avec mise en évidence des deux équipes ; face-à-face avec bilan | ✅ |
| Onglets masqués si la compétition ne les couvre pas (`coverage`) | ✅ |
| Partage (texte + mention démo) | ✅ — carte image partageable 🔜 |

### C–E. Fiches joueur, équipe, compétition
| Exigence | Statut |
|---|---|
| Joueur : identité, âge calculé, nationalité, taille, pied, poste, numéro, club, stats saison par compétition, carrière | ✅ (selon données fournisseur) |
| Valeur marchande : champ prévu (nature, date, devise, source) ; **affichée « non disponible »** sans source licenciée | ✅ (⛔ source) |
| Blessures | ⛔ (donnée de santé : décision DPO requise — gate G5) |
| Photo de joueur | ⛔ (licence + droit à l'image — gate G3) |
| Équipe : infos, stade, entraîneur, effectif par poste, matchs récents/à venir, transferts confirmés | ✅ |
| Compétition : classement (zones), matchs, buteurs, saison ; toutes compétitions du fournisseur, par pays, féminines incluses | ✅ |

### F. Transferts
| Exigence | Statut |
|---|---|
| Transferts **confirmés uniquement**, type (transfert, prêt, retour, libre), date, clubs | ✅ |
| Montant affiché seulement si vérifié **et** licencié ; sinon « Montant non communiqué » | ✅ (aucun montant affiché à ce jour) |
| Espace mercato dédié (toutes équipes) | 🔜 |
| Rumeurs (type séparé, source obligatoire) | 🔜 (hors MVP, gate G4) |

### G. Notifications
| Exigence | Statut |
|---|---|
| Suivre équipe, joueur, compétition, match ; catégories (coup d'envoi, but, but annulé, penalty, rouge, mi-temps, fin, compos, transfert) | ✅ (transfert 🔜 côté producteur) |
| Opt-in explicite (permission demandée seulement à l'activation), heures calmes | ✅ |
| Déduplication garantie, suivi de livraison, purge des jetons invalides | ✅ |
| Live Activities iOS / notification persistante Android | 🔜 |

### H. Transverse
| Exigence | Statut |
|---|---|
| 7 langues (fr, en, es, de, it, pt, ar + RTL), formats localisés, fuseau configurable | ✅ |
| Thèmes sombre et clair conçus séparément, mode système | ✅ |
| Hors-ligne : cache persisté 24 h, bandeau « hors connexion » | ✅ |
| États explicites : hors-ligne / serveur injoignable / fournisseur en panne / données en retard / démo | ✅ |
| Mode économie de données (pas de WebSocket permanent) | ✅ |
| Suppression des données serveur depuis l'app | ✅ |
| Comptes utilisateurs (synchronisation multi-appareils) | 🔜 (G16) |
| Premium, publicité | 🔜 (G15, G17) |

## 4. Exigences non fonctionnelles (objectifs mesurables)

| Domaine | Objectif | Mesure actuelle |
|---|---|---|
| Démarrage à froid (mobile milieu de gamme) | < 2 s jusqu'à la liste en cache | ⏳ à mesurer sur appareil (build EAS requis) |
| Fluidité | 60 FPS sur listes et animations (thread UI) | ⏳ à mesurer sur appareil |
| Temps de réponse API (p95, origine) | < 150 ms hors liste du jour ; < 400 ms liste 480 matchs compressée | ✅ mesuré : p95 109 ms (direct), 42 ms (compétitions), 369 ms (journée 480 matchs, 1 cœur partagé avec la synchro) |
| Fraîcheur du direct | ≤ 15–30 s après le fournisseur (borne : fréquence de polling) | ✅ par conception (intervalles configurables), ⏳ à mesurer en réel |
| Diffusion temps réel | < 100 ms entre réception et tous les clients d'une instance | ✅ 1 000 clients servis en 25 ms d'écart |
| Disponibilité backend | 99,9 % mensuel | ⏳ (infra non provisionnée) |
| Taux de sessions sans crash | ≥ 99,8 % | ⏳ (crash reporting à décider — G9) |
| Batterie | pas de socket en arrière-plan ; mode économie | ✅ par conception |
| Hors-ligne | consultation des données vues < 24 h | ✅ |

## 5. Hors périmètre MVP

Paris et cotes (exclus définitivement) · vidéos · actualités éditoriales (droits) · logos et photos sous licence · valeurs marchandes · comptes · monétisation.

## 6. Modèle économique (synthèse — détails `ROADMAP.md` §4)

Gratuit complet et sans publicité au lancement ; Premium (sans pub si pub un jour, stats historiques avancées, widgets enrichis, notifications avancées, comparaisons) via achats intégrés Apple/Google ; publicité contextuelle non ciblée et jamais pour les mineurs, seulement après AIPD. Aucune promesse de revenus.
