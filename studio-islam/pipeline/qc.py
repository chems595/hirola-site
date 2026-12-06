"""Contrôle qualité automatique. Il ne remplace pas le visionnage et l'écoute intégrale (voir quality_check.md)."""
from __future__ import annotations

import json
import re
import statistics
import subprocess
from pathlib import Path

from . import subtitles
from .project import Project

HADITH_PUNCT = re.compile(r"[‏‎ـ\"“”‏«»]")


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", HADITH_PUNCT.sub("", s)).strip()


def check_arabic_against_sources(project: Project) -> list[tuple[str, str, bool, str]]:
    """Chaque texte arabe affiché doit figurer, voyelles comprises, dans un matn vérifié (sources/hadiths_verifies.json)."""
    src = json.loads((project.dir / "sources" / "hadiths_verifies.json").read_text(encoding="utf-8"))
    matns = [(h["reference"], _norm(h["matn"])) for h in src["hadiths"]]
    rows = []
    items = [(k, a["texte"]) for k, a in project.arabic.items()] + \
            [(f"carton {c['scene']}", c["arabe"]) for c in project.data.get("cartons", [])]
    for name, text in items:
        hit = next((ref for ref, m in matns if _norm(text) in m), "")
        rows.append((name, text, bool(hit), hit))
    return rows


def probe(path: Path) -> dict:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)],
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def loudness(path: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    s = r.stderr[r.stderr.rfind("Summary:"):]
    get = lambda k: float(re.search(rf"{k}:\s+(-?[\d.]+)", s).group(1))
    return {"I": get("I"), "LRA": get("LRA"), "TP": get("Peak")}


def black_segments(path: Path) -> list[tuple[float, float]]:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-vf", "blackdetect=d=0.4:pix_th=0.06",
                        "-an", "-f", "null", "-"], capture_output=True, text=True)
    return [(float(a), float(b)) for a, b in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", r.stderr)]


def contact_sheet(path: Path, out: Path, every: float = 3.0) -> Path:
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(path), "-vf",
                    f"fps=1/{every},scale=270:480,tile=8x6:padding=4:color=0x111111", "-frames:v", "1",
                    "-q:v", "3", str(out)], check=True)
    return out


def scene_stills(project: Project, path: Path, outdir: Path) -> list[Path]:
    outdir.mkdir(exist_ok=True)
    outs = []
    for s in project.scenes:
        t = (s.start + s.end) / 2
        o = outdir / f"{s.id}.jpg"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{t:.2f}", "-i", str(path),
                        "-frames:v", "1", "-q:v", "3", str(o)], check=True)
        outs.append(o)
    return outs


def run(project: Project, video: Path, timeline: dict, animatic: bool) -> str:
    res: list[tuple[str, bool, str]] = []
    info = probe(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    res.append(("Résolution 1080×1920", (v["width"], v["height"]) == (1080, 1920), f"{v['width']}×{v['height']}"))
    res.append(("30 i/s", v["r_frame_rate"] == "30/1", v["r_frame_rate"]))
    res.append(("H.264 yuv420p", v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p",
                f"{v['codec_name']} {v['pix_fmt']}"))
    res.append(("AAC 48 kHz stéréo", a["codec_name"] == "aac" and a["sample_rate"] == "48000" and a["channels"] == 2,
                f"{a['codec_name']} {a['sample_rate']} Hz {a['channels']} canaux"))
    dur = float(info["format"]["duration"])
    res.append(("Durée conforme à la narration", abs(dur - timeline["duration"]) < 0.2,
                f"{dur:.2f} s (narration {timeline['duration']:.2f} s)"))
    ld = loudness(video)
    res.append(("Loudness −14 LUFS ±1 (réseaux sociaux)", abs(ld["I"] + 14) <= 1, f"{ld['I']} LUFS, LRA {ld['LRA']} LU"))
    res.append(("Crête ≤ −1 dBTP", ld["TP"] <= -1.0, f"{ld['TP']} dBTP"))
    blacks = [b for b in black_segments(video) if b[0] > 0.8 and b[1] < dur - 1.5]
    res.append(("Aucun noir parasite", not blacks, str(blacks) if blacks else "aucun"))
    speed = subtitles.reading_speed_issues(project)
    res.append(("Vitesse de lecture des sous-titres ≤ 20 car./s", not speed, "; ".join(speed) or "conforme"))
    fr = [s["rms_db"] for s in timeline["segments"] if s["lang"] == "fr"]
    med = statistics.median(fr)
    outl = [f"{s['id']} ({s['rms_db']} dB)" for s in timeline["segments"] if s["lang"] == "fr" and abs(s["rms_db"] - med) > 4]
    res.append(("Homogénéité de niveau entre segments de voix (±4 dB)", not outl,
                f"médiane {med:.1f} dB ; écarts : {', '.join(outl) or 'aucun'}"))
    ar_rows = check_arabic_against_sources(project)
    res.append(("Textes arabes identiques aux sources vérifiées (voyelles comprises)", all(r[2] for r in ar_rows),
                "; ".join(f"{r[0]} → {r[3] or 'INTROUVABLE'}" for r in ar_rows)))
    ar = [s for s in timeline["segments"] if s["lang"] == "ar"]
    human = [s for s in ar if s["source"].startswith("enregistrement")]
    res.append(("Arabe prononcé par une voix humaine compétente", len(human) == len(ar),
                f"{len(human)}/{len(ar)} segments ; autres : {sorted({s['source'] for s in ar if s not in human})}"))
    res.append(("Voix de narration professionnelle", timeline["engine"] != "kokoro",
                f"moteur : {timeline['engine']}" + (" (voix témoin, non publiable)" if timeline["engine"] == "kokoro" else "")))
    missing = [s.id for s in project.scenes if not project.image_path(s.id).exists()]
    res.append(("Illustrations définitives présentes", not missing, f"manquantes : {', '.join(missing)}" if missing else "toutes"))
    res.append(("Direction artistique approuvée", bool(project.data["direction_artistique"]["approuvee"]),
                "images de test à valider" if not project.data["direction_artistique"]["approuvee"] else "oui"))
    sheet = contact_sheet(video, project.build / "planche_contact.jpg")
    scene_stills(project, video, project.build / "plans")
    lines = [f"| {'✅' if ok else '❌'} | {name} | {detail} |" for name, ok, detail in res]
    verdict = "PUBLIABLE" if all(ok for _, ok, _ in res) else "NON PUBLIABLE (voir ❌)"
    return ("| | Contrôle automatique | Résultat |\n|---|---|---|\n" + "\n".join(lines) +
            f"\n\n**Verdict automatique : {verdict}**  ·  fichier contrôlé : `{video.name}`  ·  planche : `build/{sheet.name}`\n")
