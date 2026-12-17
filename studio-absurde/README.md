# Studio absurde — vidéos « tuto absurde » 9:16

Chaîne entièrement locale : voix Kokoro (ff_siwis) → timings mot à mot → rendu 3D low-poly (three.js dans Chromium headless) → bruitages + musique pizzicato synthétisés → MP4 1080×1920.

```bash
npm install                                   # three + police Montserrat
python3 tts.py <dossier_modeles_kokoro> build # build/voice.wav + build/timing.json
node render.js build/video_noaudio.mp4 30     # images → vidéo muette
python3 sound.py build                        # build/mix.wav (−14 LUFS)
ffmpeg -i build/video_noaudio.mp4 -i build/mix.wav -c:v copy -c:a aac -b:a 192k -shortest build/final.mp4
```

- `script.json` : texte de la voix off (une ligne = une phrase).
- `tts.py` : prononciations corrigées dans `FIX` (+ clé `fix` du script) ; timings mot à mot par alignement DTW (chaque mot synthétisé seul, aligné sur la phrase).
- `web/main.js` : les scènes, découpées sur les index de mots (`T(i)` = début du mot i).
- `node render.js --stills dossier 1.5 8.4 …` : images de contrôle.

Modèles Kokoro : `kokoro-v1.0.onnx` et `voices-v1.0.bin` (releases GitHub de thewh1teagle/kokoro-onnx).

## Épisode 2 — « sapin Ballon d'Or »

```bash
python3 tts.py <modeles> build/ep2 episodes/ep2/script.json
EP=ep2 BUILD=build/ep2 node render.js build/ep2/video_noaudio.mp4 30   # affiche « avertissements IK : N » (doit être 0)
python3 sound.py build/ep2 ep2
ffmpeg -i build/ep2/video_noaudio.mp4 -i build/ep2/mix.wav -c:v copy -c:a aac -b:a 192k -shortest output/ep2-sapin-ballon-dor.mp4
```

- `web/ep2.js` : scènes de l'épisode 2 (page `web/index.html?ep=ep2&build=build/ep2`).
- Les mains qui tiennent un objet passent par une IK à deux os ; tout écart main/cible > 2,5 cm est signalé par `render.js`.

## Épisode 3 — « le chat Premier ministre »

```bash
python3 tts.py <modeles> build/ep3 episodes/ep3/script.json
EP=ep3 BUILD=build/ep3 node render.js build/ep3/video_noaudio.mp4 30
python3 sound.py build/ep3 ep3          # mix.wav + mix_sans_musique.wav
ffmpeg -i build/ep3/video_noaudio.mp4 -i build/ep3/mix.wav -c:v copy -af loudnorm=I=-14:TP=-1.5 -c:a aac -b:a 192k -shortest output/ep3-chat-premier-ministre.mp4
```

- `web/ep3.js` : chat en « équilibre chinois » sur un escabeau, Macron, Jul, Poutine, président du PSG.
- `sound.py` écrit aussi `mix_sans_musique.wav` (voix + bruitages) pour poser un son tendance directement dans TikTok.

## Épisode 4 — « le QCM chiki brrr »

```bash
# extrait sonore fourni par l'utilisateur (non versionné) → build/ep4/chikibrr.wav
python3 tts.py <modeles> build/ep4 episodes/ep4/script.json   # les lignes {"clip": ...} laissent un blanc à la durée de l'extrait
EP=ep4 BUILD=build/ep4 node render.js build/ep4/video.mp4 30
python3 sound.py build/ep4 ep4          # pose l'extrait (version « classe entière » puis version réverbérée)
ffmpeg -i build/ep4/video.mp4 -i build/ep4/mix.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.5 -c:a aac -b:a 192k -shortest output/ep4-qcm-chiki-brrr.mp4
```

- `web/ep4.js` : QCM en classe, réponse A → toute la classe crie « chiki brrr », lettre A au feutre sur le crâne du prof qui devient un réveil, Macron en trottinette, Poutine correcteur, PSG contre Real Madrid, la trousse gagne la Ligue des champions.
- `script.json` accepte des lignes `{"clip": "chemin.wav", "label": "TEXTE"}` : un son tendance inséré tel quel, affiché en sous-titre.

## Épisode 5 — « allô doudou » (baguette, pigeon, Ronaldo, tour Eiffel)

```bash
python3 tts.py <modeles> build/ep5 episodes/ep5/script.json
EP=ep5 BUILD=build/ep5 node render.js build/ep5/video.mp4 30
python3 sound.py build/ep5 ep5
ffmpeg -i build/ep5/video.mp4 -i build/ep5/mix.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.5 -c:a aac -b:a 192k -shortest output/ep5-allo-doudou.mp4
```

- `web/ep5.js` : la baguette appelle « allô doudou », le pigeon crie « chiki brrr », Ronaldo atterrit sur un camion poubelle (« siuuu »), Macron et Poutine font « six seven » sur une trottinette, la tour Eiffel danse, mariage baguette + pigeon.
- `sound.py` : `CLIPFX` choisit l'effet de chaque extrait (foule ou réverbération).

## Épisode 6 — « la boîte aux lettres gagne l'Eurovision » (format de l'épisode 1)

```bash
python3 tts.py <modeles> build/ep6 episodes/ep6/script.json
EP=ep6 BUILD=build/ep6 node render.js build/ep6/video.mp4 30
python3 sound.py build/ep6 ep6
ffmpeg -i build/ep6/video.mp4 -i build/ep6/mix.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.5 -c:a aac -b:a 192k -shortest output/ep6-boite-aux-lettres-eurovision.mp4
```

- Même structure que l'épisode 1 (chaîne d'actions absurdes, sans son tendance) : voisin qui arrose des croissants, canapé dans la machine à laver, lunettes de soleil pour la boîte aux lettres, bise à une vache, ping-pong contre Mbappé sur un trampoline, Eurovision.
- Les phrases longues sont coupées aux virgules dans `script.json` : l'alignement mot à mot reste précis.

## Épisode 7 — « le bonhomme de neige président » (suite de l'épisode 2, thème Noël)

```bash
python3 tts.py <modeles> build/ep7 episodes/ep7/script.json
EP=ep7 BUILD=build/ep7 node render.js build/ep7/video.mp4 30
python3 sound.py build/ep7 ep7
ffmpeg -i build/ep7/video.mp4 -i build/ep7/mix.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.5 -c:a aac -b:a 192k -shortest output/ep7-bonhomme-de-neige-president.mp4
```

- Même thème que l'épisode 2 (le plus vu) : bonhomme de neige qui fait des abdos, Père Noël caché dans le frigo, lunettes de ski pour la dinde, check avec un renne qui éternue des paillettes, patinage, signature au Real Madrid à la place de Mbappé, investiture à l'Élysée.
- Personnages de folklore (Père Noël, renne, bonhomme de neige) et personnalités en caricature low-poly ; aucun personnage de dessin animé protégé n'est redessiné.
