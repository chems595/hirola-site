"""Chaîne de production — point d'entrée.

  python -m pipeline.produce <dossier_video> verifier
  python -m pipeline.produce <dossier_video> images-test --fournisseur openai|imagen
  python -m pipeline.produce <dossier_video> images      --fournisseur openai|imagen   (après approbation)
  python -m pipeline.produce <dossier_video> voix-essai  --moteur elevenlabs --voix id1,id2,id3
  python -m pipeline.produce <dossier_video> voix        --moteur elevenlabs [--moteur-arabe elevenlabs]
  python -m pipeline.produce <dossier_video> montage     [--animatique] [--sans-musique]
  python -m pipeline.produce <dossier_video> controle
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from . import audio, images, project as projmod, qc, render, subtitles, tts

MARK_A, MARK_B = "<!-- QC-AUTO:DEBUT -->", "<!-- QC-AUTO:FIN -->"


def cmd_verifier(p, args):
    print(f"✔ video.yaml valide : {len(p.scenes)} scènes, {len(p.segments)} segments "
          f"({sum(s.lang == 'ar' for s in p.segments)} en arabe).")
    bad = False
    for name, text, ok, ref in qc.check_arabic_against_sources(p):
        print(f"  {'✔' if ok else '✘'} {name:24} {text}  ←  {ref or 'INTROUVABLE dans les sources vérifiées'}")
        bad |= not ok
    words = sum(len(s.spoken.split()) for s in p.segments if s.lang == "fr")
    print(f"  {words} mots en français ≈ {words / 2.3:.0f} s de voix à débit posé (hors pauses).")
    return 1 if bad else 0


def _gen(p, provider: str, ids: list[str]):
    gen = images.PROVIDERS[provider]()
    out = p.assets / "images"; out.mkdir(parents=True, exist_ok=True)
    for sid in ids:
        sc = p.scene(sid)
        dst = p.image_path(sid)
        if dst.exists() and not getattr(gen, "overwrite", False):
            print(f"  = {sid} existe déjà ({dst.name}) — supprimer pour régénérer"); continue
        print(f"  → {sid} « {sc.title} » …", flush=True)
        gen.generate(sc.prompt, dst)
        (out / f"{sid}.prompt.txt").write_text(f"fournisseur: {provider}\n\n{sc.prompt}\n", encoding="utf-8")


def cmd_images_test(p, args):
    ids = p.data["direction_artistique"]["images_test"]
    _gen(p, args.fournisseur, ids)
    sheet = images.comparison_sheet(p, ids, p.dir.parent.parent / "references" / "images", p.build / "comparaison_DA.jpg")
    print(f"Planche de comparaison : {sheet}\nComparer aux références (style-guide.md § 7), corriger les prompts si besoin,"
          f" puis passer « approuvee: true » dans video.yaml.")


def cmd_images(p, args):
    if not p.data["direction_artistique"]["approuvee"] and not args.forcer:
        sys.exit("Direction artistique non approuvée : lancer « images-test », valider, puis « approuvee: true ».")
    _gen(p, args.fournisseur, [s.id for s in p.scenes])


def cmd_voix_essai(p, args):
    """Même passage lu par plusieurs voix, pour choisir à l'écoute (build/essais_voix/)."""
    out = p.build / "essais_voix"; out.mkdir(exist_ok=True)
    sample = [p.segment(i) for i in ("f04", "f15b", "f17", "f28")]
    for v in (args.voix or "").split(",") if args.voix else [None]:
        eng = tts.ENGINES[args.moteur](v) if v else tts.ENGINES[args.moteur]()
        parts = []
        for s in sample:
            f = out / f"{args.moteur}_{v or 'defaut'}_{s.id}.wav"
            eng.synth(s, f); parts.append(audio.read_wav(f)); parts.append(audio.np.zeros(int(0.6 * audio.SR)))
        audio.write_wav(out / f"essai_{args.moteur}_{v or 'defaut'}.wav", audio.np.concatenate(parts))
        print(f"  ✔ essai_{args.moteur}_{v or 'defaut'}.wav")


def cmd_voix(p, args):
    tl = audio.build_voice(p, args.moteur, args.moteur_arabe)
    print(f"✔ voiceover.wav : {tl['duration']:.1f} s")
    for s in tl["segments"]:
        if not s["source"].startswith(("synthèse " + args.moteur, "enregistrement")):
            print(f"  ⚠ {s['id']} : {s['source']}")


def image_resolver(p, animatic: bool):
    cards = p.build / "cartons"; cards.mkdir(exist_ok=True)

    def resolve(scene):
        img = p.image_path(scene.id)
        if img.exists():
            return img
        if not animatic:
            sys.exit(f"Illustration manquante : {img} (ou utiliser --animatique)")
        c = cards / f"{scene.id}.png"
        if not c.exists():
            images.PlaceholderCards().make(scene, c)
        return c
    return resolve


def cmd_montage(p, args):
    audio.apply_timeline(p)
    ass, srt = subtitles.build(p, animatic=args.animatique)
    mixed = audio.mix(p, music=not args.sans_musique)
    name = "animatique.mp4" if args.animatique else "video_finale.mp4"
    out = render.render(p, mixed, ass, p.dir / name, image_resolver(p, args.animatique),
                        preset="medium" if args.animatique else "slow")
    print(f"✔ {out}  ·  sous-titres {srt.name}")


def cmd_controle(p, args):
    tl = audio.apply_timeline(p)
    video = p.dir / ("animatique.mp4" if args.animatique else "video_finale.mp4")
    report = qc.run(p, video, tl, args.animatique)
    qf = p.dir / "quality_check.md"
    txt = qf.read_text(encoding="utf-8")
    txt = re.sub(re.escape(MARK_A) + ".*?" + re.escape(MARK_B), f"{MARK_A}\n{report}{MARK_B}", txt, flags=re.S)
    qf.write_text(txt, encoding="utf-8")
    print(report)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dossier")
    ap.add_argument("etape", choices=["verifier", "images-test", "images", "voix-essai", "voix", "montage", "controle"])
    ap.add_argument("--fournisseur", default="openai", choices=list(images.PROVIDERS))
    ap.add_argument("--moteur", default="elevenlabs", choices=list(tts.ENGINES))
    ap.add_argument("--moteur-arabe", default=None, choices=[k for k, v in tts.ENGINES.items() if v.supports_arabic])
    ap.add_argument("--voix", default=None)
    ap.add_argument("--animatique", action="store_true")
    ap.add_argument("--sans-musique", action="store_true")
    ap.add_argument("--forcer", action="store_true")
    args = ap.parse_args()
    p = projmod.load(args.dossier)
    fn = {"verifier": cmd_verifier, "images-test": cmd_images_test, "images": cmd_images,
          "voix-essai": cmd_voix_essai, "voix": cmd_voix, "montage": cmd_montage, "controle": cmd_controle}[args.etape]
    sys.exit(fn(p, args) or 0)


if __name__ == "__main__":
    main()
