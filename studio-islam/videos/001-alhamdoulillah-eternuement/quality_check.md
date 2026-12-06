# Contrôle qualité — vidéo 001 « Pourquoi dit-on Al-hamdou lillah après avoir éternué ? »

## État au 6 décembre 2026

**La vidéo finale n'existe pas encore.** Seule une **animatique** (`animatique.mp4`) a été produite : elle valide
la chaîne de montage de bout en bout (timing, mouvements, fondus, sous-titres, incrustations arabes, mixage,
loudness, encodage). Elle utilise des **cartons provisoires** à la place des illustrations et une **voix témoin
locale** (Kokoro, voix « ff_siwis ») qui n'a pas le niveau professionnel exigé. Elle n'est pas publiable.

Bloquants pour la version finale :

| Bloquant | Ce qu'il faut | Où cela s'insère |
|---|---|---|
| Illustrations | Une clé de génération d'images (OpenAI gpt-image ou Google Imagen 4) | `images-test` puis `images` |
| Voix française professionnelle | Une clé ElevenLabs (recommandé), Gemini TTS ou OpenAI TTS | `voix-essai` puis `voix` |
| Arabe prononcé | 3 enregistrements par un locuteur compétent (voir `prononciation_arabe.md`) ou un moteur multilingue, **puis validation par un arabophone** | `assets/audio/arabe/` |
| Musique | Optionnelle : nappe originale générée localement (aucun droit tiers) ; `--sans-musique` disponible | `montage` |

## Contrôle automatique (dernière exécution)

<!-- QC-AUTO:DEBUT -->
<!-- QC-AUTO:FIN -->

## Contrôle manuel (à faire sur la version finale, case par case)

| Point | Méthode | État |
|---|---|---|
| Fautes dans les sous-titres | Relecture de `captions.srt` et visionnage | Relu sur l'animatique |
| Références citées à l'écran | Comparaison avec `sources.md` | Conformes (contrôle automatique arabe + relecture des numéros) |
| Images : aucune représentation d'Allah ni des prophètes | Visionnage plan par plan (`build/plans/`) | À faire sur les illustrations |
| Images : aucun texte/calligraphie générés, aucun anachronisme (minaret, dôme, vitres) | Visionnage plan par plan | À faire |
| Continuité des personnages (marchand, voisin) | Comparaison S02, S05, S07, S17 | À faire |
| Transitions et mouvements sans saccade | Visionnage intégral sur téléphone | Validé sur l'animatique |
| Synchronisation voix / sous-titres | Visionnage intégral | Validée sur l'animatique (voix témoin) ; à refaire avec la voix finale |
| Prononciation française (noms propres : Boukhârî, Hourayra, Ibn Daqîq al-'Îd, Tirmidhî) | Écoute intégrale | À faire avec la voix finale |
| Prononciation arabe | Écoute par un arabophone compétent | **À faire — obligatoire** |
| Ruptures de ton entre segments | Écoute intégrale ; écart de niveau mesuré automatiquement | À faire avec la voix finale |
| Volume musique / voix | Écoute au casque et sur haut-parleur de téléphone | Validé sur l'animatique (−24 dB + compression par la voix) |
| Zones d'interface TikTok/Reels (bas 20 %, colonne droite) | Visionnage avec gabarit | Sous-titres placés à 1 330 px, au-dessus de la zone basse |

Le verdict « publiable » ne sera prononcé qu'une fois toutes les lignes du tableau automatique en ✅ **et** le
contrôle manuel terminé.
