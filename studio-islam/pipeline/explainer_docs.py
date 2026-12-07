"""Documents d'une vidéo « explication illustrée » : script.md, sources.md, verification_religieuse.md,
storyboard.md et la partie manuelle de quality_check.md (générés depuis les fichiers vérifiés)."""
from __future__ import annotations

import json
import re

from .decors import DECORS

SCENE_DOC = {
    "accroche": "Typographie seule : « LA TOUTE PREMIÈRE INTERDICTION », tampon « NE MANGE PAS » barré, puis "
                "« N’APPROCHEZ PAS » ; « 1 MOT ».",
    "arbre": "Sol de sable, un arbre central (sans aucun personnage : Adam et son épouse ne sont pas montrés). "
             "Carte arabe 2:35 récitée ; jardin d’arbres ; « SAUF UN ARBRE » ; tampon « N’EN MANGEZ PAS » barré ; "
             "cercle pointillé autour de l’arbre ; mot تَقْرَبَا et racine Q-R-B.",
    "cartes_versets": "Trois cartes de versets (17:32, 6:151, 6:152) qui s’empilent ; la carte récitée/lue est "
                      "en avant.",
    "tafsir": "Livre ouvert « TAYSÎR · 17:32 », tampon AS-SA’DÎ ; citation arabe du tafsir ; fiches « = PLUS FORT » "
              "et « CE QUI Y MÈNE / CE QUI Y POUSSE ».",
    "deux_limites": "Citation d’As-Sa’dî (2:187) ; deux panneaux : « LES ORDRES » (silhouette contre la limite, "
                    "2:229) et « LES INTERDITS » (silhouette loin de la limite, zone hachurée, 2:187).",
    "berger": "Berger générique avec bâton, moutons, clôture et pâturage protégé ; un mouton s’approche de la "
              "clôture ; citations arabes d’Al-Boukhârî 52.",
    "premiers_pas": "Carte qui change : LE REGARD / LA PAROLE / LE DÉSIR (texte arabe d’Al-Boukhârî 6243) ; "
                    "empreintes qui avancent vers le bord ; le bord s’allume.",
    "pas_du_diable": "Empreintes vers le bord, carte arabe 24:21 récitée ; tampon « SAUTE ! » barré ; la silhouette "
                     "avance d’un pas, puis d’un autre.",
    "aujourdhui": "Grande silhouette sans visage avec un cœur ; téléphone, message de 23:48, épingle de lieu.",
    "conclusion": "Questions « EST-CE INTERDIT ? » puis « EST-CE QUE ÇA M’EN RAPPROCHE ? » ; flèche « LA "
                  "DISTANCE » jusqu’au bord ; carte finale فَلَا تَقْرَبُوهَا (2:187) et liste des sources.",
}


def cmd_docs(p):
    from .explainer import write_srt
    t = p.textes()
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    write_srt(p, tl)
    c = p.cfg
    by_id = {s["id"]: s for s in tl["scenes"]}

    # script.md
    L = [f"# Script — {c['titre']}", "",
         f"Durée : {tl['duree']:.0f} s. Voix : {voice_label(c)}. Récitation : {c['recitateur']['nom']}.", "",
         "Les passages entre crochets sont **récités** (voix du récitateur, jamais lue par la voix française) ; "
         "le sous-titre affiche alors la traduction du sens (Hamidullah).", ""]
    for sc in c["scenes"]:
        d = by_id[sc["id"]]
        L.append(f"## {sc['id']} · {d['debut']:.1f}–{d['fin']:.1f} s · {sc.get('etiquette', '')}".rstrip(" ·"))
        L.append("")
        for sg in sc["segments"]:
            if "recitation" in sg:
                fr = t["fragments"][sg["recitation"]]
                L.append(f"- [{fr['arabe']}] — *récitation {sg['recitation'].split('#')[0]}* — « {sg['traduction']} »")
            else:
                L.append(f"- {sg.get('ecrit', sg['voix'])}")
        L.append("")
    (p.dir / "script.md").write_text("\n".join(L), encoding="utf-8")

    # sources.md
    L = [f"# Sources — {c['titre']}", "",
         "## Coran", "",
         "- Texte arabe : API Quran.com v4 (`text_uthmani`), contrôlé contre Tanzil (Uthmani) : lettres et voyelles "
         "identiques (seuls diffèrent le tatweel et les signes de pause, sans valeur phonétique).",
         "- Traduction : Muhammad Hamidullah (Quran.com, ressource 31 ; contrôle Tanzil `fr.hamidullah`). Les "
         "traductions affichées sont des extraits mot pour mot.",
         f"- Récitation : {c['recitateur']['nom']} (Quran.com, récitation {c['recitateur']['quran_com_id']}), fichiers "
         "verset par verset de verses.quran.com, découpés au mot près grâce aux horodatages publiés par Quran.com "
         "(empreintes SHA-256 dans `sources/textes_verifies.json`). Aucun son n'est modifié ni généré.", ""]
    for vk, v in t["versets"].items():
        L.append(f"- **{vk}** — {v['source']}")
    L += ["", "## Hadiths et tafsir", ""]
    for key, ci in t["citations"].items():
        L.append(f"- **{ci['reference']}**{' — ' + ci['grade'] if ci.get('grade') else ''}")
        L.append(f"  - texte arabe contrôlé : {ci['source']}" + (f" · page : {ci['page']}" if ci.get("page") else ""))
        L.append(f"  - citation : {ci['arabe']} — {ci['fr']}")
    L += ["", "## Voix, musique, images", "",
          f"- Voix off : {voice_label(c)}.",
          "- Aucune musique, aucun effet sonore.",
          "- Illustrations dessinées par programme (`pipeline/flat.py`, `pipeline/decors.py`) ; polices sous licence "
          "SIL OFL (Oswald, Poppins, IBM Plex Mono, Amiri, Amiri Quran). Aucun logo, filigrane ni élément "
          "identifiant d'un autre créateur.",
          "- La vidéo de référence fournie a servi d'inspiration de format (aplats beiges, cartes, sous-titres) ; "
          "aucune image, aucun son ni aucun texte n'en est repris.", "",
          "## Droits (à lire avant publication)", "",
          "- Récitation : diffusée gratuitement par Quran.com ; aucune licence écrite trouvée. Pour une chaîne "
          "monétisée, obtenez l'accord de l'ayant droit.",
          "- Traduction Hamidullah : protégée ; courts extraits cités avec la source.",
          "- Voix Piper « tom » : modèle sous licence AGPL-3.0 (voir `models/piper/MODEL_CARD-tom`) ; l'audio produit "
          "n'est pas soumis à une restriction connue, mais vérifiez la licence si vous redistribuez le modèle.", ""]
    (p.dir / "sources.md").write_text("\n".join(L), encoding="utf-8")

    # verification_religieuse.md
    from .explainer import cmd_verifier
    rows = cmd_verifier(p)
    L = [f"# Vérification religieuse — {c['titre']}", "",
         "## Contrôles automatiques", "", "| | Élément | Contrôle |", "|---|---|---|"]
    L += [f"| {'✅' if ok else '❌'} | {n} | {note} |" for n, ok, note in rows]
    L += ["", "## Tableau des citations", "",
          "| Scène | Citation affichée | Source | Authenticité | Traduction |", "|---|---|---|---|---|"]
    for sc in c["scenes"]:
        for sg in sc["segments"]:
            if "recitation" in sg:
                fr = t["fragments"][sg["recitation"]]
                L.append(f"| {sc['id']} | {fr['arabe']} | Coran {fr['verset']} (mots {fr['mots'][0]}–{fr['mots'][1]}) "
                         f"| Coran | « {sg['traduction']} » (Hamidullah) |")
        for cc in sc.get("cartes", []):
            fr = t["fragments"][cc["arabe"]]
            L.append(f"| {sc['id']} | {fr['arabe']} | Coran {fr['verset']} | Coran | « {cc['fr']} » (Hamidullah) |")
        for k in ("citation", "citation2"):
            if k in sc:
                ci = t["citations"][sc[k]["arabe"]]
                L.append(f"| {sc['id']} | {ci['arabe']} | {ci['reference']} | {ci.get('grade', 'tafsir')} | {ci['fr']} |")
        for cc in sc.get("citations", []):
            ci = t["citations"][cc["arabe"]]
            L.append(f"| {sc['id']} | {ci['arabe']} | {ci['reference']} | {ci.get('grade', '')} | {ci['fr']} |")
    L += ["", "## Points d'attention", "",
          "- **2:35, « première interdiction faite à l'être humain »** : formulation de la narration. Le verset est "
          "le premier interdit adressé à Adam et à son épouse rapporté dans le Coran (récit d'Al-Baqara 2:35, "
          "repris en Al-A'râf 7:19). Adam et son épouse ne sont jamais montrés : seul l'arbre est dessiné.",
          "- **Racine Q-R-B** : تَقْرَبَا vient de la racine ق ر ب (proximité) ; seules les lettres latines « Q · R · B » "
          "sont écrites, aucun mot arabe n'est inventé.",
          "- **Nuance ordres / interdits** : c'est l'explication d'As-Sa'dî sur 2:187 (« فلا تقربوها » est plus fort "
          "que « ne le faites pas » ; pour les ordres Allah dit « فلا تعتدوها »), citée mot pour mot. Le mot « ordres » "
          "de la traduction de 2:229 et « lois » de 2:187 traduisent le même mot arabe حدود.",
          "- **Hadith du berger** (Al-Boukhârî 52, Mouslim 1599, d'An-Nou'mân ibn Bachîr) : la narration en donne le "
          "sens ; le texte arabe affiché est celui d'Al-Boukhârî. Le berger est un personnage de la parabole, "
          "générique et sans visage ; le Prophète ﷺ n'est jamais représenté.",
          "- **Hadith des premiers pas** (Al-Boukhârî 6243, Mouslim 2657, d'Abou Hourayra) : la fin (« et le sexe "
          "confirme tout cela ou le dément ») est rendue par « le reste ne fait que confirmer… ou démentir », sans "
          "texte ni image explicite.",
          "- **24:21** : « Ne suivez pas les pas du Diable » ; le Diable n'est pas représenté (seules des empreintes).",
          "- Traductions des hadiths et du tafsir : traduction du sens, faite par nous (relue sur la traduction "
          "anglaise de Sunnah.com). **Relecture par une personne de science recommandée avant publication.**", ""]
    (p.dir / "verification_religieuse.md").write_text("\n".join(L), encoding="utf-8")

    # storyboard.md
    L = [f"# Storyboard — {c['titre']}", "",
         f"1080×1920 · 30 i/s · {tl['duree']:.1f} s. Papier beige, aplats bleu nuit / brique / sable, étiquettes "
         "mono, sous-titres dans une boîte blanche arrondie (mots-clés en brique).", "",
         "| Scène | Temps | Étiquette | Ce qu'on voit |", "|---|---|---|---|"]
    for sc in c["scenes"]:
        d = by_id[sc["id"]]
        L.append(f"| {sc['id']} | {d['debut']:.1f}–{d['fin']:.1f} s | {sc.get('etiquette', '—')} | "
                 f"{SCENE_DOC.get(sc['decor'], DECORS[sc['decor']].__doc__ or '')} |")
    (p.dir / "storyboard.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    # quality_check.md : partie manuelle
    qc = p.dir / "quality_check.md"
    old = qc.read_text(encoding="utf-8") if qc.exists() else ""
    m = re.search(r"<!-- QC-AUTO:DEBUT -->.*<!-- QC-AUTO:FIN -->", old, re.S)
    block = m.group(0) if m else "<!-- QC-AUTO:DEBUT -->\n<!-- QC-AUTO:FIN -->"
    qc.write_text("\n".join([
        f"# Contrôle qualité — {c['titre']}", "",
        "## Contrôle automatique (dernière exécution)", "", block, "",
        "## Contrôle manuel", "", "| Point | Méthode | État |", "|---|---|---|",
        "| Prononciation de la voix off | Transcription automatique (Whisper) de narration.wav, relue | "
        "Intelligible ; noms propres arabes approximatifs (As-Sa'dî écrit « As Saâdi » pour la voix) |",
        "| Extraits récités | Transcription arabe de chaque extrait | Mots exacts, ni coupés ni débordants |",
        "| Synchronisation sous-titres / voix | Visionnage | Découpage par phrase, timing calculé sur chaque phrase |",
        "| Représentations interdites | Visionnage plan par plan | Aucune (pas d'Adam, de prophète, d'ange ni de "
        "Diable ; silhouettes sans visage) |",
        "| Texte arabe des images | Vérifié | Uniquement les textes de `sources/textes_verifies.json` |",
        "| Musique / effets | Écoute | Aucun |",
        "| Logos, filigranes | Visionnage | Aucun |",
        "| Relecture religieuse humaine | Personne de science | **À faire avant publication** |", ""]),
        encoding="utf-8")
    print("→ script.md, sources.md, verification_religieuse.md, storyboard.md, quality_check.md, captions.srt")


def voice_label(c):
    v = c["voix"]
    if v.get("moteur") == "piper":
        return f"synthèse locale Piper, voix « {v.get('modele')} » (homme, français)"
    return f"synthèse {v.get('moteur')}"
