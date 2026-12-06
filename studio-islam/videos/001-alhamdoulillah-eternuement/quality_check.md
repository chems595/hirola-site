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
| | Contrôle automatique | Résultat |
|---|---|---|
| ✅ | Résolution 1080×1920 | 1080×1920 |
| ✅ | 30 i/s | 30/1 |
| ✅ | H.264 yuv420p | h264 yuv420p |
| ✅ | AAC 48 kHz stéréo | aac 48000 Hz 2 canaux |
| ✅ | Durée conforme à la narration | 140.95 s (narration 140.95 s) |
| ✅ | Loudness −14 LUFS ±1 (réseaux sociaux) | -14.0 LUFS, LRA 3.4 LU |
| ✅ | Crête ≤ −1 dBTP | -1.4 dBTP |
| ✅ | Aucun noir parasite | aucun |
| ❌ | Vitesse de lecture des sous-titres ≤ 20 car./s | f12 « Trois phrases. Une louange … » : 20.3 car./s (> 20.0); f22 « Ce soulagement est un bienfait » : 20.5 car./s (> 20.0); f29 « Alors la prochaine fois que » : 20.3 car./s (> 20.0) |
| ✅ | Homogénéité de niveau entre segments de voix (±4 dB) | médiane -18.9 dB ; écarts : aucun |
| ✅ | Textes arabes identiques aux sources vérifiées (voyelles comprises) | alhamdulillah → Sahîh al-Boukhârî 6224; yarhamukallah → Sahîh al-Boukhârî 6224; yahdikumullah → Sahîh al-Boukhârî 6224; yarhamukallah_ya_adam → Jâmi' at-Tirmidhî 3368 (numérotation Dorar / éd. Châkir) = n° 3367, Livre 47 hadith 420 sur Sunnah.com; carton S13 → Sahîh Muslim 2991a; carton S14 → Sahîh al-Boukhârî 6226; carton S16b → Jâmi' at-Tirmidhî 3368 (numérotation Dorar / éd. Châkir) = n° 3367, Livre 47 hadith 420 sur Sunnah.com |
| ❌ | Arabe prononcé par une voix humaine compétente | 0/6 segments ; autres : ['MANQUANT — silence réservé (enregistrement arabe à fournir)'] |
| ❌ | Voix de narration professionnelle | moteur : kokoro (voix témoin, non publiable) |
| ❌ | Illustrations définitives présentes | manquantes : S01, S02, S03, S04, S05, S06, S07, S08, S10, S11, S12, S13, S14, S15, S15b, S16, S16b, S16c, S17, S18 |
| ❌ | Direction artistique approuvée | images de test à valider |

**Verdict automatique : NON PUBLIABLE (voir ❌)**  ·  fichier contrôlé : `animatique.mp4`  ·  planche : `build/planche_contact.jpg`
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
