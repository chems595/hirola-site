# Tableau de vérification religieuse — vidéo 001

Méthode : chaque texte arabe a été relevé dans **deux sources numériques** (jeu de données *hadith-api* de
fawazahmed0 et Sunnah.com), puis comparé caractère par caractère, voyelles comprises, par un script
(`sources/hadiths_verifies.json`, champ `textes_identiques`). Ces deux sources reprennent vraisemblablement
une même édition numérique : elles garantissent la fidélité de la transcription, pas une révision
indépendante du manuscrit. Les jugements d'authenticité viennent de Sunnah.com (Darussalam, al-Albânî) et de
la *Mawsû'a Hadîthiyya* de Dorar.net, source indépendante.
Le contrôle qualité re-vérifie automatiquement, à chaque montage, que **chaque texte arabe affiché** se trouve
mot pour mot dans un de ces textes vérifiés.

Niveaux : **A** = Sahîh al-Boukhârî / Sahîh Muslim · **B** = hadith authentifié (sahîh/hasan) hors des deux
Sahîh, avec divergence éventuelle signalée · **C** = explication de savant, attribuée nommément · **D** = non
vérifiable ou contesté → supprimé.

| # | Affirmation dans la vidéo | Source | Référence exacte | Niveau | Lien | Usage dans le script |
|---|---|---|---|---|---|---|
| 1 | Le Prophète ﷺ a ordonné de dire *al-hamdu lillâh* en éternuant ; l'autre répond *yarhamuka-llâh* ; le premier répond *yahdîkumu-llâh wa yuslihu bâlakum*. Rapporté par Abou Hourayra. | Sahîh al-Boukhârî, Livre des bonnes manières (al-Adab) | n° 6224 (éd. Fath al-Bârî) ; *in-book* 78/248 | A | https://sunnah.com/bukhari:6224 | Citation intégrale, traduite ; les 3 formules arabes prononcées et affichées |
| 2 | « Trois phrases : une louange, une prière, une prière en retour » | Lecture directe du hadith n° 1 | — | Résumé fidèle | — | Formule du narrateur, ne prétend pas citer |
| 3 | Deux hommes éternuèrent auprès du Prophète ﷺ ; il répondit à l'un et non à l'autre ; interrogé, il dit : « Celui-ci a loué Allah, et toi tu ne L'as pas loué. » Rapporté par Anas ibn Mâlik. | Sahîh Muslim ; Sahîh al-Boukhârî | Muslim 2991 a (*in-book* 55/69) ; Boukhârî 6221 et 6225 | A | https://sunnah.com/muslim:2991a · https://sunnah.com/bukhari:6225 | Récit + citation ; carton arabe = formulation de Muslim 2991 a |
| 4 | La réponse est liée à la louange (sans louange, pas de réponse) | Hadith d'Abou Mousâ : « s'il ne loue pas Allah, ne lui répondez pas » | Sahîh Muslim 2992 | A | https://sunnah.com/muslim:2992 | Conclusion « la prière de l'un répond à la louange de l'autre » |
| 5 | « Allah aime l'éternuement et déteste le bâillement » | Sahîh al-Boukhârî (Abou Hourayra) | n° 6223 et 6226 | A | https://sunnah.com/bukhari:6223 · https://sunnah.com/bukhari:6226 | Citation ; carton arabe = formulation du n° 6226 |
| 6 | L'éternuement libère le corps de ce qui l'encombrait ; ce soulagement est un bienfait à louer ; l'échange fait naître l'affection entre croyants | Ibn Daqîq al-'Îd (m. 702 H), cité par la *Mawsû'at al-Âdâb ach-Char'iyya* (Dorar) | Dorar, Âdâb al-'utâs, « Tachmît al-'âtis idhâ hamida-llâh » | C | https://dorar.net/aadab/2400 | Attribuée nommément (« L'imam Ibn Daqîq al-'Îd écrit… ») ; paraphrase fidèle, pas de guillemets |
| 7 | Quand Allah créa Adam et lui insuffla l'âme, il éternua et dit *al-hamdu lillâh* ; son Seigneur lui dit « Qu'Allah te fasse miséricorde, ô Adam ». Rapporté par Abou Hourayra. | Jâmi' at-Tirmidhî, Livre du tafsîr (sourate al-A'râf) ; aussi al-Bazzâr, Ibn Hibbân, al-Hâkim | Tirmidhî 3368 (numérotation Châkir/Dorar) = 3367, *in-book* 47/420 sur Sunnah.com | B | https://sunnah.com/tirmidhi/47/420 · https://dorar.net/hadith/search?q=لما%20خلق%20الله%20آدم%20ونفخ%20فيه%20الروح%20عطس | Présenté comme « rapporté par at-Tirmidhî, jugé authentique par plusieurs spécialistes ». Jugements relevés : at-Tirmidhî *hasan gharîb min hâdhâ al-wajh* ; al-Hâkim *sahîh* ; al-Albânî *sahîh* (Hidâyat ar-Ruwât) et *isnâd hasan* (Takhrîj as-Sunna 596) ; al-Wâdi'î *sahîh selon les critères de Muslim* ; Darussalam *hasan*. Aucun affaiblissement relevé dans les sources consultées. |
| 8 | « À l'instant où la vie entra en lui, Adam loua son Seigneur » | Lecture du hadith n° 7 (« لما… نفخ فيه الروح عطس فقال الحمد لله ») | — | Résumé fidèle | — | Remplace la formule répandue « premier mot de l'humanité », jugée extrapolée |
| 9 | « Des millions de musulmans la prononcent chaque jour » | Constat général (pratique répandue) | — | Affirmation de bon sens, non religieuse | — | Formule d'accroche, sans chiffre précis |

## Affirmations écartées

| Affirmation répandue | Pourquoi elle est écartée |
|---|---|
| « Le cœur s'arrête une fraction de seconde quand on éternue, d'où la louange » | Faux médicalement (Cleveland Clinic : https://health.clevelandclinic.org/does-your-heart-stop-when-you-sneeze ; UAMS Health : https://uamshealth.com/medical-myths/does-your-heart-stop-for-an-instant-when-you-sneeze/) et absent des textes. |
| « C'est le tout premier mot de l'humanité » | Extrapolation du hadith n° 7 ; remplacée par une formulation fidèle (n° 8). |
| Statut juridique de la réponse (obligatoire / collectif / recommandé) | Divergence réelle entre savants (obligation collective selon beaucoup ; Ibn Daqîq al-'Îd estime que le sens apparent du texte est l'obligation, et Ibn al-Qayyim y penche ; sunna fortement recommandée selon d'autres, dont la plupart des chaféites selon les extraits consultés). Non traité ici pour ne pas simplifier abusivement ; sources : https://fiqh.islamonline.net/تشميت-العاطس-حكمه-وحكمته/ , https://binbaz.org.sa/fatwas/25257 (consultées via extraits de recherche, **non lues intégralement**). |

## Points d'attention pour la relecture humaine

- Traduction de *bâlakum* : « votre état » (sens courant : « vos affaires, votre condition »). Validée comme
  traduction usuelle ; à confirmer par le relecteur.
- *Yarhamuka-llâh* en fin de vidéo : formule de réponse, prononcée seule, sans cadre de citation.
- La version de Dorar du hadith d'Adam porte « رحمك الله ربك يا آدم » (version d'Ibn Hibbân / al-Wâdi'î) ; le carton
  affiche la version d'at-Tirmidhî « يَرْحَمُكَ اللَّهُ يَا آدَمُ ». Le carton cite donc bien la référence d'at-Tirmidhî.
