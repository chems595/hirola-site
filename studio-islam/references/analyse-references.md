# Analyse des vidéos de référence

Fichiers reçus : 3 vidéos et 1 capture d'écran (planche d'objectif). La 4ᵉ vidéo annoncée n'a pas été reçue.
La vidéo « personnage en bâton » fait partie des trois reçues : on a donc **deux** références illustrées
et **une** référence « bâton ». Les fichiers d'origine ne sont pas versionnés dans ce dépôt (contenus tiers).

Mesures obtenues avec FFmpeg/ffprobe (détection de plans, `ebur128`, `silencedetect -35 dB / 0,35 s`) et
planches d'images extraites toutes les 2 s.

## Caractéristiques techniques

| | Réf. 1 « Younous et la baleine » | Réf. 2 « L'histoire du Jumu'ah » | Réf. 3 « Alhamdulillah » (bâton) |
|---|---|---|---|
| Format | 576×1024 (9:16), 30 i/s, H.264 | 576×1024, 30 i/s | 576×1024, 30 i/s |
| Durée | 2 min 25 s | 1 min 56 s | 1 min 02 s |
| Audio | AAC 44,1 kHz stéréo | AAC 44,1 kHz stéréo | AAC 44,1 kHz stéréo |
| Loudness intégrée | −28,6 LUFS (très faible pour les réseaux) | −15,0 LUFS | −15,8 LUFS |
| Plage dynamique (LRA) | 4,1 LU | 13,8 LU (musique très présente) | 3,2 LU |
| Silences > 0,35 s | 58, total 31,7 s (≈ 22 %) : narration lente et posée | 4 : narration continue sur musique | aucun : nappe musicale continue |
| Changements d'image | ~25 plans, tenus 4 à 7 s, fondus | ~40 plans, transitions rapides (zooms, noirs) | animation continue sur un même décor |

## Direction artistique observée

**Réf. 1 (illustrée)** : illustration 2D semi-aplat à dégradés doux (style « roman graphique »). Palette
ocre/or pour la terre, bleu-vert profond pour la mer, la nuit, la tempête (éclairs). Personnage principal
encapuchonné, toujours de dos, réutilisé d'un plan à l'autre : continuité forte. Titre en capitales à
empattements crème sur l'image. Ouverture : courte séquence d'accroche, titre, carton de chaîne sur fond noir.
Sous-titres : sans empattement gras, blanc, centrés vers 60 % de la hauteur, effet karaoké (mot prononcé
blanc, mots à venir grisés), 2 à 4 mots.

**Réf. 2 (illustrée)** : rendu « peinture à l'huile », contre-jours, silhouettes sur soleil couchant, brume dense.
Palette orange/ambre quasi monochrome. Titre et sous-titres en capitales condensées (type Bebas), blanc/jaune.
Traduction d'un verset affichée en capitales. **Anachronismes** : minarets et dômes dans la Médine du
VIIᵉ siècle (à éviter). Représente une figure centrale de dos et en silhouette.

**Réf. 3 (bâton)** : fond vert sombre avec motif géométrique d'étoiles à huit branches très discret, cône de
lumière dorée, particules. Personnages-bâtons lumineux dorés. Calligraphie arabe dorée vocalisée, translittération
en petit dessous. Sous-titres à empattements (type Cormorant) blancs, mots-clés en or. Carton final avec logo.
Contenu : reprend la formule « le tout premier mot de l'humanité », extrapolation du hadith d'at-Tirmidhî que
notre vidéo nuance.

**Planche d'objectif (capture)** : réalisme pictural plus détaillé que les deux références illustrées :
ville de pierre et de briques à l'heure dorée, palmiers, ville ancienne en contre-jour, baleine sous les rais
de lumière, caravane dans la poussière. C'est la cible de rendu retenue.

## Ce que nous reprenons / améliorons

| Repris | Amélioré |
|---|---|
| 9:16, 30 i/s, fondus, plans tenus 3–9 s, mouvements lents | Résolution 1080×1920 (au lieu de 576×1024) |
| Narration posée avec silences (réf. 1) | Loudness normalisée −14 LUFS (réf. 1 était à −28,6) |
| Karaoké mot à mot, mots-clés en or | Arabe vérifié caractère par caractère, police Amiri |
| Continuité de personnages | Fiches personnages fixes répétées dans chaque prompt |
| Palettes adaptées à l'action | Aucun anachronisme ; aucun prophète représenté, même de dos |

## Référence 4 : récitation « trait doré sur fond noir » (Al-Baqara 2:28–29)

Mesures : 576×1024, 30 i/s, 46,5 s, −14 LUFS ; récitation seule (aucune musique), puis carton de fin de
plateforme (non repris).

| Élément | Observation | Repris dans nos vidéos de récitation |
|---|---|---|
| Fond | noir bleuté, étoiles très discrètes, vignettage | identique (fond calculé + étoiles scintillantes) |
| En-tête | « SOURATE AL-BAQARA » capitales condensées blanches, « 2 : 28 — 29 » petit, or, espacé ; visible au début et à la fin | identique (Oswald Bold 66 / Regular 32, interlettrage 7 px) |
| Arabe | une ligne en haut (≈ 25 % de la hauteur), blanc, change avec chaque segment récité | Amiri Quran ; **en plus** : le mot récité passe en or (horodatage mot à mot du récitateur) |
| Traduction | sous l'arabe, condensée blanche, révélée mot à mot, mots-clés en or | identique (Oswald Medium 58, ≤ 880 px par ligne) |
| Illustrations | dessins au trait doré lumineux (personnage contour, bougie, faisceau, cercles, arcs numérotés, galaxie), une idée par segment, animés en continu | moteur `pipeline/motifs.py` : un motif animé par verset, halo lumineux calculé |
| Transitions | fondus courts entre segments | fondu enchaîné 0,45 s |
| Fin | en-tête + « Abonne-toi pour d'autres rappels » | identique, plus le nom du récitateur et du traducteur ; **sans logo ni pseudonyme** |

## Référence 5 : explication illustrée « n'approchez pas » (Al-Isrâ' 17:32)

- Format : ~2 min, papier beige vieilli, aplats bleu nuit / brique / sable, silhouettes sans visage, étiquettes
  en police mono sur fond sombre, gros titres condensés, tampons rouges, cartes crème pour l'arabe, boîte de
  sous-titres blanche arrondie (2 lignes, mots-clés en brique), voix off masculine très naturelle.
- Contenu : 17:32, explication d'As-Sa'dî, hadith du berger (Al-Boukhârî 52), hadith des « premiers pas »
  (Al-Boukhârî 6243 / Mouslim 2657), application concrète, conclusion en boucle sur la question du début.
- Notre vidéo 004 reprend le format (pas les images ni le texte) et prend un angle plus large : 2:35 (le premier
  interdit), 17:32, 6:151, 6:152, la nuance 2:229 / 2:187 expliquée par As-Sa'dî, 24:21 (les pas du Diable).
- Les logos et le pseudonyme du créateur visibles dans la référence ne sont pas reproduits.

## Référence 6 : récitation « nuit » d'Al-Baqara 2:286 (personnage encapuchonné)

- Format : ~45 s, fond nocturne, personnage en sweat à capuche sans visage, une scène par phrase (rocher porté,
  balance, tapis de prière, fardeau, ruines, mains levées, prosternation, ciel étoilé, lever de soleil), arabe en
  haut avec le mot récité en or, traduction française mot à mot, mots-clés en or, accroche au début.
- Récitateur identifié à l'écoute et aux durées : Abderrahman As-Soudais (Quran.com id 3).
- Notre vidéo 005 reprend le format (dessins et animation refaits de zéro) ; la scène « Tu es notre Maître »
  montre un ciel immense et non un astre lumineux, pour ne rien suggérer qui représente Allah. Vidéo 006 : même
  style sur la sourate Az-Zalzala (Alafasy).
- Le pseudonyme et le logo du créateur visibles dans la référence ne sont pas reproduits.
