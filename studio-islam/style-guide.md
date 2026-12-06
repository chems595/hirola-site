# Guide de style — chaîne « vidéos islamiques éducatives »

Établi à partir de l'analyse image par image des vidéos de référence (détail mesuré dans
`references/analyse-references.md`) et de la planche d'objectif fournie (désert doré, ville historique,
baleine sous l'eau, caravane). Aucun logo, filigrane, nom de compte ni élément identifiant des créateurs
d'origine n'est repris.

## 1. Intention

Un **documentaire illustré** : chaque plan ressemble à une image de film peinte à la main, qui raconte ce que
dit la phrase. On vise la richesse picturale de la planche d'objectif (réalisme pictural, lumière naturelle,
profondeur), au-dessus du dessin semi-aplat de la référence « Younous », et sans la monochromie orange
saturée de la référence « Jumu'ah ».

## 2. Rendu des illustrations

| Paramètre | Règle |
|---|---|
| Technique | Peinture numérique / *matte painting* au réalisme pictural : textures peintes visibles, pas de rendu 3D « plastique », pas de manga, pas de dessin pour enfants. |
| Lumière | Toujours motivée : soleil bas (heure dorée), rais de lumière dans la poussière, lampe à huile, aube. Contre-jours et ombres longues. Lumière volumétrique dosée. |
| Profondeur | Trois plans lisibles (avant-plan sombre ou flou, sujet, fond atmosphérique). Brume, poussière, perspective atmosphérique. |
| Composition | 9:16 natif. Sujet dans les deux tiers supérieurs ; tiers inférieur calme (sous-titres à 1 330 px). Bande 380–740 px laissée respirable pour l'arabe et les cartons. Varier les valeurs de plan : très gros plan, plan moyen, plan large, plongée, contre-plongée. |
| Grain | Léger grain film et vignettage au montage (pas dans le prompt). |
| Texte | **Jamais de texte, lettre ni calligraphie générés dans l'image.** Tout l'arabe est ajouté au montage. |

## 3. Palettes par acte (s'adaptent à l'histoire, jamais une seule teinte pour toute la vidéo)

| Ambiance | Palette | Exemples d'usage |
|---|---|---|
| Vie quotidienne, souk, heure dorée | ambre, ocre, terre de Sienne, crème | Accroche, scènes d'échange |
| Recueillement, savoir, nuit | ombre brune profonde, flamme dorée, bleu nuit | Manuscrit, savant, lampe finale |
| Mosquée du VIIᵉ siècle | sable pâle, ombres chaudes, rais dorés | Récit d'Anas |
| Création, mystère, mer, ciel | bleu-vert profond (teal), or lumineux, émeraude | Adam, Younous, scènes sous-marines |
| Tempête, danger | bleu ardoise, gris, éclairs blancs | Récits dramatiques (ex. Younous) |

## 4. Personnages et lieux

- Personnages **fictifs** récurrents décrits par une fiche fixe (vêtements, âge, barbe, couleurs) répétée **mot
  pour mot** dans chaque prompt : c'est la clé de la continuité (voir `style.personnages` dans `video.yaml`).
- Vêtements et architecture **datés** : Hedjaz du VIIᵉ siècle = briques crues, troncs de palmier, toits de
  palmes ; **ni minaret, ni dôme, ni vitre, ni tapis** (anachronismes visibles dans certaines références).
- Mosquée de Médine du VIIᵉ siècle : murs bas en briques crues, piliers en troncs de palmier, toit de palmes,
  sol de sable.

## 5. Respect du sacré (règles absolues)

1. Allah n'est jamais représenté, ni par une figure ni par un symbole anthropomorphe.
2. **Aucun prophète n'est montré**, ni visage, ni silhouette, ni personnage de dos qui l'identifierait (une des
   références montre Younous de dos : nous ne le faisons pas). On montre le lieu, la lumière, les objets et les
   témoins. Une source lumineuse hors champ peut suggérer la présence du Prophète ﷺ ; aucune figure centrale.
3. Pas d'anges représentés.
4. Les savants historiques sont montrés de dos ou par leurs mains, sans visage inventé.
5. Aucun détail visuel présenté comme historiquement certain s'il n'est pas documenté : les décors restent
   génériques et plausibles.

## 6. Texte à l'écran

| Élément | Police | Taille (sur 1080×1920) | Couleur | Position | Animation |
|---|---|---|---|---|---|
| Sous-titres français | Poppins Bold | 62 | blanc ; mots-clés or `#E8C77A` | centre, y = 1 330 | karaoké mot à mot (mots à venir à ~65 % d'opacité), 2 à 6 mots par ligne, ≤ 30 caractères |
| Translittération d'une formule arabe | Poppins Bold Italique | 58 | or | y = 1 330 | fondu |
| Formule arabe prononcée | Amiri Bold, voyelles complètes | 150 | or, ombre douce | centre, y = 560 | fondu 350 ms |
| Carton de citation (hadith) | Amiri Bold + référence en Poppins 34 | 96 / 34 | or / blanc cassé | y = 470 / 590 | fondu 450 ms |
| Titre d'accroche | Poppins Bold majuscules, mot-clé en or | 84 | blanc / or | y = 560 | fondu 500 ms |

Polices libres (licence OFL) fournies dans `fonts/`. L'arabe est mis en forme par libass (HarfBuzz/FriBidi) :
liaisons, sens de lecture et diacritiques sont vérifiés visuellement à chaque vidéo.

## 7. Validation de la direction artistique (avant toute production complète)

1. Générer les **3 images de test** listées dans `video.yaml` (`direction_artistique.images_test`, trois scènes de
   natures différentes : personnage, lieu sacré, paysage) : `python -m pipeline.produce <vidéo> images-test`.
2. Comparer la planche `build/comparaison_DA.jpg` aux images de référence (déposées localement dans
   `references/images/`, non versionnées) selon la grille ci-dessous, note de 1 à 5 :

   | Critère | Attendu |
   |---|---|
   | Lumière | motivée, cinématographique, contrastes maîtrisés |
   | Profondeur | 3 plans lisibles, atmosphère |
   | Matière | peinte, pas plastique ni « IA générique » lisse |
   | Personnages | conformes à leur fiche, mains et visages sans défaut |
   | Fidélité historique | aucun anachronisme |
   | Respect du sacré | règles du § 5 |
   | Lisibilité 9:16 | zones de texte libres, sujet lisible sur téléphone |
   | Adéquation | l'image dit ce que dit la phrase |

3. Toute note < 4 : corriger le prompt (ancre de style, éclairage, cadrage, interdits) et régénérer.
   Corrections fréquentes : « painterly realism, visible brush texture » contre l'aspect lisse ;
   « motivated single light source » contre l'éclairage plat ; préciser la valeur de plan et la focale.
4. Quand les trois images atteignent 4 partout, passer `approuvee: true` : la commande `images` est bloquée
   jusque-là.

## 8. Rythme et montage

- Un plan par idée ; durée typique 3 à 9 s (la référence « Younous » tient ses images 5 à 7 s). Au-delà de 10 s,
  découper le plan.
- Mouvements lents et continus : zoom 5 à 10 %, travellings doux, rendus au sous-pixel (pas de saccade).
- Fondus enchaînés de 0,8 s ; ouverture et fermeture au noir.
- Silences : ils font partie du récit (la référence « Younous » laisse ≈ 22 % de silences > 0,35 s).

## 9. Son

- Voix au premier plan ; loudness finale −14 LUFS intégrés, crête ≤ −1 dBTP (normes TikTok/Reels/Shorts).
- Musique : nappe d'ambiance discrète (−24 dB, comprimée par la voix) générée localement (aucun droit tiers),
  ou aucune musique (`--sans-musique`), choix fréquent sur les chaînes islamiques.
- Aucun effet sonore ni musique tiers sans licence écrite adaptée.

## 10. Vidéos de récitation (format « trait doré »)

- Fond noir bleuté étoilé ; dessins au trait or `#EDC273`, halo lumineux ; feu en orangé `#FF8533` seulement pour
  la Fournaise ou un châtiment.
- Un motif par verset, qui dit **ce que dit le verset**, sans jamais montrer Allah, un prophète ou un ange, ni
  une scène de violence explicite. Silhouettes humaines génériques, sans visage.
- Arabe : Amiri Quran 82 px (réduit si la ligne dépasse 960 px), y = 470 ; mot récité en or.
- Traduction : Oswald Medium 58 px, y = 590, révélée mot à mot entre le premier et le dernier mot récité.
- Aucune musique ni effet sonore sur la récitation. Récitation non modifiée (découpe des silences et volume).
