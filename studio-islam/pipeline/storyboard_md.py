"""Génère storyboard.md à partir de video.yaml (+ build/timeline.json si la voix a été calée)."""
from __future__ import annotations

import sys
from pathlib import Path

from . import audio, project as projmod

MOVES = {"zoom_in": "zoom avant lent", "zoom_out": "zoom arrière lent", "pan_left": "travelling vers la gauche",
         "pan_right": "travelling vers la droite", "pan_up": "travelling vertical montant",
         "pan_down": "travelling vertical descendant", "static": "plan fixe"}


def main(d: str):
    p = projmod.load(d)
    timed = (p.build / "timeline.json").exists()
    if timed:
        audio.apply_timeline(p)
    cartons = {c["scene"]: c for c in p.data.get("cartons", [])}
    out = [f"# Storyboard — {p.data['titre']}\n",
           "Généré par `python -m pipeline.storyboard_md <dossier>` depuis `video.yaml`"
           + (" ; durées mesurées sur la narration (voix témoin)." if timed else "."),
           "Fondu enchaîné de 0,8 s entre chaque plan. Les prompts complets (style + fiches personnages) sont"
           " archivés avec chaque image dans `assets/images/<plan>.prompt.txt`.\n",
           f"Images de test pour valider la direction artistique : {', '.join(p.data['direction_artistique']['images_test'])}.\n"]
    for s in p.scenes:
        dur = f"{s.start:5.1f} → {s.end:5.1f} s ({s.end - s.start:.1f} s)" if timed else "—"
        m = s.motion
        out.append(f"## {s.id} · {s.title}\n")
        out.append(f"- **Temps** : {dur}")
        out.append(f"- **Ambiance** : {s.mood}")
        out.append(f"- **Caméra** : {MOVES.get(m.get('type'), m.get('type'))}, amplitude {int(100 * float(m.get('amplitude', 0)))} %")
        out.append("- **Narration** :")
        for g in s.segments:
            if g.lang == "ar":
                a = p.arabic[g.arabic_key]
                out.append(f"  - `{g.id}` [arabe] {a['texte']} — *{a['translit']}* (incrustation arabe + translittération)")
            else:
                out.append(f"  - `{g.id}` {g.spoken}  _(ton : {g.tone or 'naturel'} ; pause {g.pause} s)_")
        if s.id in cartons:
            c = cartons[s.id]
            out.append(f"- **Carton** : {c['arabe']} — {c['reference']}")
        out.append(f"- **Image recherchée** :\n\n  > {s.prompt.split(chr(10) + chr(10))[0]}\n")
    (p.dir / "storyboard.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(p.dir / "storyboard.md")


if __name__ == "__main__":
    main(sys.argv[1])
