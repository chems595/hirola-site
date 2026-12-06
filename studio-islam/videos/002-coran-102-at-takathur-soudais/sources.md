# Sources — sourate At-Takathur (102), « La course aux richesses »

## Texte arabe

- **Source affichée** : API Quran.com v4, champ `text_uthmani` (écriture uthmanie) — https://api.quran.com/api/v4/verses/by_chapter/102?fields=text_uthmani
- **Source de contrôle** : Tanzil, texte uthmani (`txt-2`), comparé caractère par caractère (voyelles et signes de lecture compris) après normalisation Unicode NFC.
- La basmala est le verset 1:1 (Al-Fâtiha) tel que le récitateur la lit en ouverture.

## Traduction

- **Muhammad Hamidullah**, ressource Quran.com n° 31 — https://api.quran.com/api/v4/verses/by_chapter/102?translations=31
- **Contrôle** : même traduction sur Tanzil (`fr.hamidullah`) — https://tanzil.net/trans/?transID=fr.hamidullah&type=txt-2
- Affichage : texte de Quran.com sans les appels de note ; seule la typographie est adaptée (apostrophe courbe, espace insécable avant ! ? : ;, guillemets « »). Aucun mot n'est modifié, ajouté ou retiré ; les mots entre parenthèses sont ceux du traducteur.

## Récitation

- **Cheikh Abd ar-Rahman as-Soudais** (Quran.com : « Abdur-Rahman as-Sudais », ressource n° 3).
- Fichiers verset par verset publiés par Quran.com (https://verses.quran.com/), empreintes SHA-256 consignées dans `sources/coran_verifie.json`.
- Horodatage mot à mot : segments publiés par Quran.com pour cette récitation (champ `segments`) ; ils pilotent la mise en or du mot récité et l'apparition de la traduction.
- Traitement : fichiers des versets mis bout à bout **sans pause ajoutée** (c'est ainsi que Quran.com assemble l'enregistrement continu de la sourate : chaque verset commence à la fin du précédent), normalisation à −14 LUFS. **Aucune note, aucun mot ni aucune règle de tajwîd n'est modifié ou généré.**
- **Aucune musique, aucun effet sonore** n'est ajouté à la récitation.

## Droits (à lire avant publication)

- Les enregistrements sont diffusés gratuitement par Quran.com et EveryAyah et largement repris par les chaînes de rappel ; **je n'ai trouvé aucune licence écrite** qui en précise les conditions de réutilisation. Pour une chaîne monétisée, obtenez l'accord de l'ayant droit (le récitateur ou son producteur).
- La traduction de Muhammad Hamidullah (révisée) reste protégée ; Tanzil la diffuse pour un usage non commercial. Même précaution pour une exploitation commerciale.
- Polices : Amiri Quran et Oswald (licence SIL OFL, `fonts/`). Animations : dessinées par programme (`pipeline/motifs.py`), aucune image tierce, aucun logo ni filigrane.
