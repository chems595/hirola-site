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
- `tts.py` : prononciations corrigées dans `FIX` (coach, check, fais-lui).
- `web/main.js` : les scènes, découpées sur les index de mots (`T(i)` = début du mot i).
- `node render.js --stills dossier 1.5 8.4 …` : images de contrôle.

Modèles Kokoro : `kokoro-v1.0.onnx` et `voices-v1.0.bin` (releases GitHub de thewh1teagle/kokoro-onnx).
