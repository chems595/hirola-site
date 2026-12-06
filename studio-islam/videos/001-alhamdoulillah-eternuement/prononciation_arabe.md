# Prononciation de l'arabe — vidéo 001

**Statut : NON VÉRIFIÉ À L'ÉCOUTE.** Aucun audio arabe n'a encore été produit : dans l'animatique, les
passages arabes sont des silences réservés (le texte arabe s'affiche, aucune voix ne le lit).
La voix française ne lit **jamais** une translittération : chaque passage arabe est un segment séparé.

## Expressions à enregistrer (3 fichiers suffisent)

Les textes, voyelles comprises, sont identiques à ceux de Sahîh al-Boukhârî 6224 (contrôlé automatiquement par
`python -m pipeline.produce … verifier`).

| Fichier attendu (`assets/audio/arabe/`) | Texte vocalisé | Translittération (arrêt) | Sens | Utilisé aux segments |
|---|---|---|---|---|
| `ar_alhamdulillah.wav` | الْحَمْدُ لِلَّهِ | al-ḥamdu lillāh | Louange à Allah | a01, a02, a05 |
| `ar_yarhamukallah.wav` | يَرْحَمُكَ اللَّهُ | yarḥamuka-llāh | Qu'Allah te fasse miséricorde | a03, a06 |
| `ar_yahdikumullah.wav` | يَهْدِيكُمُ اللَّهُ وَيُصْلِحُ بَالَكُمْ | yahdīkumu-llāhu wa yuṣliḥu bālakum | Qu'Allah vous guide et améliore votre état | a04 |

Le carton « يَرْحَمُكَ اللَّهُ يَا آدَمُ » (Tirmidhî) est **affiché seulement**, sa traduction est dite en français.

## Points de prononciation à surveiller

| Expression | Points délicats |
|---|---|
| al-ḥamdu lillāh | **ḥ** (ح) pharyngal sourd, souffle serré, ni « h » français ni « kh » ; **lillāh** : *l* géminé (لِّ), *ā* long, *l* emphatique (« lourd ») dans *Allāh* précédé de *i* → ici **léger** (après la voyelle *i* de *li-*, la règle classique est un *lām* léger). Pause finale : pas de *-i* final prononcé. |
| yarḥamuka-llāh | **ḥ** pharyngal ; liaison *-ka-llāh* (l'alif de « Allāh » n'est pas prononcé) ; *lām* de *Allāh* **emphatique** (après *a*). |
| yahdīkumu-llāhu wa yuṣliḥu bālakum | *ī* long dans *yahdīkumu* ; liaison *-mu-llāhu* avec *lām* emphatique ; **ṣ** (ص) emphatique ; **ḥ** pharyngal dans *yuṣliḥu* ; *ā* long de *bālakum* ; pause sur *-kum* (sans voyelle finale). |

## Procédure de production (par ordre de préférence)

1. **Enregistrement humain** par un locuteur maîtrisant la prononciation classique (imam, enseignant de
   tajwid/arabe) : WAV ou FLAC, 48 kHz, voix calme, pièce sans écho, 1 s de silence avant/après,
   3 prises par expression. Déposer les meilleures prises sous les noms ci-dessus : la chaîne les utilise en
   priorité, retire les silences de tête/queue et les insère à leur place.
2. **À défaut**, synthèse par un moteur qui prend réellement en charge l'arabe, avec le texte **vocalisé**
   (jamais une translittération) : `--moteur-arabe elevenlabs` (modèle multilingue, même timbre que la
   narration) ou `--moteur-arabe gemini`. Le résultat reste marqué « À FAIRE VALIDER par un arabophone » dans
   le contrôle qualité tant qu'un enregistrement humain ne l'a pas remplacé.
3. Dans tous les cas : **écoute par un arabophone compétent** avant publication, consignée ci-dessous.

## Journal de validation

| Date | Expression | Source audio | Validé par | Remarques |
|---|---|---|---|---|
| — | — | — | — | Aucun audio arabe produit à ce jour |
