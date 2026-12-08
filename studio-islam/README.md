# Studio Islam : chaîne de production de vidéos éducatives verticales

Vidéos 9:16 (TikTok, Reels, Shorts) sur l'islam, au format **documentaire illustré**, avec sources vérifiées,
narration soignée, arabe exact et contrôle qualité. Ce dossier est indépendant du reste du dépôt.

```
studio-islam/
├── style-guide.md                  direction artistique, typographie, règles de respect du sacré, validation DA
├── references/analyse-references.md analyse mesurée des vidéos de référence
├── fonts/                          Amiri (arabe), Poppins, Cormorant Garamond (licence OFL)
├── pipeline/                       la chaîne (Python + FFmpeg)
│   ├── project.py      chargement/validation de video.yaml
│   ├── tts.py          moteurs vocaux : ElevenLabs, Gemini, OpenAI, Kokoro (local, témoin) + enregistrements humains
│   ├── images.py       illustrations : OpenAI gpt-image, Google Imagen 4 ; cartons provisoires
│   ├── audio.py        narration segmentée, pauses, nappe musicale originale, mixage, loudness −14 LUFS
│   ├── subtitles.py    sous-titres karaoké (ASS), incrustations arabes, cartons, SRT
│   ├── render.py       mouvements de caméra sous-pixel, fondus, étalonnage, encodage H.264/AAC
│   ├── qc.py           contrôle qualité automatique
│   ├── storyboard_md.py génère storyboard.md
│   └── produce.py      point d'entrée
│   ├── recitation.py   vidéos de récitation coranique (sources, vérification, audio, rendu, contrôle, docs)
│   └── motifs.py       motifs animés « trait doré » (un par verset)
├── videos/002-coran-102-at-takathur-soudais/   récitation Soudais, sourate 102
├── videos/003-coran-091-ash-shams-alafasy/     récitation Alafasy, sourate 91
└── videos/001-alhamdoulillah-eternuement/
    ├── video.yaml                  fichier maître (narration, scènes, prompts, arabe, cartons)
    ├── script.md  storyboard.md  sources.md  verification_religieuse.md
    ├── prononciation_arabe.md  choix_format.md  quality_check.md
    ├── sources/hadiths_verifies.json  textes arabes vérifiés (base du contrôle automatique)
    ├── captions.srt  voiceover.wav  animatique.mp4   (video_finale.mp4 une fois images et voix produites)
    └── assets/images/  assets/audio/arabe/
```

## Installation

Prérequis : Python ≥ 3.11, FFmpeg ≥ 6 avec libass (`ffmpeg -filters | grep ass`).

```bash
cd studio-islam
pip install -r requirements.txt
# voix témoin locale (facultative, ~350 Mo) :
mkdir -p models && cd models
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

## Clés de service (jamais dans les fichiers ni les journaux)

| Variable | Service | Sert à | Hôte réseau à autoriser |
|---|---|---|---|
| `OPENAI_API_KEY` | OpenAI (crédits API) | illustrations `gpt-image-1` ; voix `gpt-4o-mini-tts` | api.openai.com |
| `GEMINI_API_KEY` | Google AI Studio (facturation activée pour Imagen) | illustrations Imagen 4 (9:16 natif) ; voix Gemini TTS (français + arabe) | generativelanguage.googleapis.com (déjà joignable) |
| `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_ID` | ElevenLabs | **voix recommandée** pour la narration française ; arabe en multilingue | api.elevenlabs.io |

Combinaison recommandée : **Imagen 4 ou gpt-image pour les images + ElevenLabs pour la voix + enregistrement
humain pour les 3 formules arabes.** Une seule clé (OpenAI ou Gemini) suffit à produire images et voix.

Dans un environnement cloud Claude Code, une clé enregistrée comme « secret réseau » est injectée par le proxy :
la variable peut alors rester vide. Variables facultatives : `OPENAI_IMAGE_MODEL`, `IMAGEN_MODEL`,
`OPENAI_TTS_VOICE`, `GEMINI_TTS_VOICE`, `ELEVENLABS_MODEL`, `KOKORO_DIR`.

## Fabriquer une vidéo (processus obligatoire)

```bash
V=videos/001-alhamdoulillah-eternuement
python -m pipeline.produce $V verifier                       # 1. structure + arabe identique aux sources vérifiées
python -m pipeline.produce $V images-test --fournisseur imagen   # 2. 3 images de test → build/comparaison_DA.jpg
#    valider selon style-guide.md § 7, puis « approuvee: true » dans video.yaml
python -m pipeline.produce $V images --fournisseur imagen    # 3. toutes les illustrations (bloqué sans approbation)
python -m pipeline.produce $V voix-essai --moteur elevenlabs --voix ID1,ID2,ID3   # 4. comparer les voix à l'écoute
#    déposer les enregistrements arabes dans assets/audio/arabe/ (voir prononciation_arabe.md)
python -m pipeline.produce $V voix --moteur elevenlabs       # 5. narration segmentée → voiceover.wav
python -m pipeline.produce $V montage                        # 6. → video_finale.mp4 + captions.srt
python -m pipeline.produce $V controle                       # 7. contrôle automatique → quality_check.md
python -m pipeline.storyboard_md $V                          #    storyboard.md à jour des durées réelles
```

Sans images ni voix professionnelle, `voix --moteur kokoro` puis `montage --animatique` produisent une
**animatique** (cartons + voix témoin) pour caler rythme et montage. Elle porte la mention « non publiable ».

Avant chaque nouveau sujet : recherche et tableau de vérification (`verification_religieuse.md`), puis
`video.yaml`. Les textes arabes affichés doivent figurer, voyelles comprises, dans `sources/hadiths_verifies.json`
(ou un fichier équivalent pour le Coran), sinon `verifier` échoue.

## Vidéos de récitation coranique (style « trait doré sur fond noir »)

Aucune clé de service n'est nécessaire : textes et audio viennent de sources publiques, les animations sont
dessinées par programme.

```bash
V=videos/002-coran-102-at-takathur-soudais      # recitation.yaml : sourate, versets, récitateur, motifs
python -m pipeline.recitation $V sources     # Quran.com (texte uthmani, traduction, audio, segments) + Tanzil
python -m pipeline.recitation $V verifier    # arabe identique sur les 2 sources, traduction conforme, audio intact
python -m pipeline.recitation $V audio       # récitation assemblée (−14 LUFS) + chronologie mot à mot
python -m pipeline.recitation $V apercu      # planche d'images fixes (build/apercu.jpg) pour juger les motifs
python -m pipeline.recitation $V rendu       # video_finale.mp4 + captions.srt  (~2 min pour 50 s, 4 cœurs)
python -m pipeline.recitation $V controle    # quality_check.md
python -m pipeline.recitation $V docs        # sources.md, verification_coran.md, storyboard.md
```

Hôtes réseau utilisés : api.quran.com, verses.quran.com, tanzil.net. Pour une nouvelle sourate : copier un
`recitation.yaml`, changer `sourate`, `versets`, `recitateur.quran_com_id` (liste :
`https://api.quran.com/api/v4/resources/recitations`) et choisir un motif par verset dans `pipeline/motifs.py`
(ou en dessiner un nouveau). Le texte arabe et la traduction ne sont jamais saisis à la main.

Aucune vidéo n'est publiée automatiquement sur un réseau social.

## Vidéos « explication illustrée » (aplats sur papier beige, voix off + versets récités)

Exemple : `videos/004-napprochez-pas/`. Le fichier maître est `explication.yaml` (scènes, narration, mots en
couleur) ; les hadiths et le tafsir cités sont déclarés dans `sources/citations.yaml`.

```bash
python -m pipeline.explainer videos/004-napprochez-pas sources    # versets, tafsir, hadiths, audio du récitateur
python -m pipeline.explainer videos/004-napprochez-pas verifier   # chaque citation = texte source, mot pour mot
python -m pipeline.explainer videos/004-napprochez-pas audio      # voix off + extraits récités, chronologie
python -m pipeline.explainer videos/004-napprochez-pas apercu     # planche d'images fixes
python -m pipeline.explainer videos/004-napprochez-pas rendu      # video_finale.mp4 + captions.srt
python -m pipeline.explainer videos/004-napprochez-pas controle   # quality_check.md
python -m pipeline.explainer videos/004-napprochez-pas docs       # script, sources, vérification, storyboard
```

- Voix : `voix.moteur: piper` (local, gratuit ; modèle `models/piper/fr_FR-tom-medium.onnx`, à télécharger depuis
  le dépôt `rhasspy/piper-voices` sur Hugging Face) ou `elevenlabs` (voix bien plus naturelle ; nécessite
  `ELEVENLABS_API_KEY` et `ELEVENLABS_VOICE_ID` dans les variables d'environnement, jamais dans un fichier).
- L'arabe n'est jamais lu par la voix française : il est récité (fichiers du récitateur de Quran.com, découpés au
  mot près grâce aux horodatages publiés).
- Décors : `pipeline/decors.py` (une fonction par scène) ; primitives de dessin : `pipeline/flat.py`.

## Vidéos de récitation « nuit » (personnage encapuchonné sans visage, une scène par phrase)

Exemples : `videos/005-coran-002-286-soudais/` (Al-Baqara 2:286, As-Soudais) et
`videos/006-coran-099-az-zalzala-alafasy/` (sourate 99 entière, Alafasy). Fichier maître : `nuit.yaml`
(découpage du verset en phrases par numéros de mots, scène, extrait de la traduction Hamidullah, mots en or).

```bash
python -m pipeline.nuit videos/005-coran-002-286-soudais tout   # sources, verifier, audio, apercu, rendu, controle, docs
```

- Récitation d'un seul tenant : les fichiers du récitateur sont mis bout à bout sans coupe ni pause ajoutée ;
  `controle` refuse tout blanc de plus de 0,9 s.
- Arabe affiché mot par mot en or au moment où il est récité (horodatages publiés par Quran.com) ; la traduction
  apparaît mot à mot pendant la phrase ; `verifier` exige que les extraits redonnent toute la traduction.
- Scènes : `pipeline/nuit_scenes.py` (aucun prophète, ange ni représentation d'Allah — pas d'astre ou de lumière
  personnifiée) ; rendu et textes : `pipeline/nuit_rendu.py`.

## Durées de calcul indicatives (4 cœurs, sans GPU)

Voix témoin : 30 s. Rendu d'une vidéo de 2 min 20 : ~9 min en qualité finale (`-preset slow`), ~5 min pour
l'animatique.
