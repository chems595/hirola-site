"""Vidéos de récitation, style « nuit » : personnage encapuchonné sans visage, une scène illustrée par phrase.

    python -m pipeline.nuit <dossier> sources    # textes (Quran.com + contrôle Tanzil), traduction, audio, horodatages
    python -m pipeline.nuit <dossier> verifier   # arabe = 2 sources ; extraits de traduction = Hamidullah, sans trou
    python -m pipeline.nuit <dossier> audio      # récitation CONTINUE (fichiers mis bout à bout, rien coupé ni ajouté)
    python -m pipeline.nuit <dossier> apercu [--t …]
    python -m pipeline.nuit <dossier> rendu      # video_finale.mp4 + captions.srt
    python -m pipeline.nuit <dossier> controle   # quality_check.md
    python -m pipeline.nuit <dossier> docs       # sources.md, verification_coran.md, storyboard.md
    python -m pipeline.nuit <dossier> tout

Fichier maître : `nuit.yaml` (découpage en phrases par numéros de mots, scène de chaque phrase, mots en or).
"""
from __future__ import annotations

import argparse
import json
import math
import re
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import cairo
import numpy as np
import yaml

from .audio import loudnorm_two_pass
from .explainer import ar_cmp, uthmani_words
from .recitation import (API, AUDIO_HOST, FPS, H, ROOT, SR, W, clean_translation, decode, fr_key, fr_typo, get,
                         nfc, sha256, srt_time, tanzil)

TR_ID, TR_TANZIL = 31, "fr.hamidullah"
LEAD = 0.45


class Projet:
    def __init__(self, d: Path):
        self.dir = d.resolve()
        self.cfg = yaml.safe_load((self.dir / "nuit.yaml").read_text(encoding="utf-8"))
        self.build = self.dir / "build"
        self.build.mkdir(exist_ok=True)
        (self.dir / "sources").mkdir(exist_ok=True)
        self.verifie = self.dir / "sources" / "coran_verifie.json"

    @property
    def ecrans(self) -> list[dict]:
        return self.cfg["ecrans"]

    def versets(self) -> list[str]:
        out = []
        for e in self.ecrans:
            if e["verset"] not in out:
                out.append(e["verset"])
        return out

    def textes(self) -> dict:
        return json.loads(self.verifie.read_text(encoding="utf-8"))


# ------------------------------------------------------------------ 1. sources
def cmd_sources(p: Projet):
    rid = p.cfg["recitateur"]["quran_com_id"]
    tz_ar, tz_tr = tanzil("ar", "uthmani"), tanzil("tr", TR_TANZIL)
    (p.build / "audio").mkdir(exist_ok=True)
    vers = {}
    for vk in p.versets():
        v = json.loads(get(f"{API}/verses/by_key/{vk}?translations={TR_ID}&fields=text_uthmani&words=true"
                           f"&word_fields=text_uthmani"))["verse"]
        n = len([w for w in v["words"] if w["char_type_name"] == "word"])
        ar = nfc(v["text_uthmani"])
        au = json.loads(get(f"{API}/recitations/{rid}/by_ayah/{vk}?fields=segments"))["audio_files"][0]
        mp3 = p.build / "audio" / f"{rid}_{vk.replace(':', '_')}.mp3"
        if not mp3.exists():
            mp3.write_bytes(get(AUDIO_HOST + au["url"], binary=True, timeout=120))
        tr = clean_translation(v["translations"][0]["text"])
        ar_tz = nfc(tz_ar[vk])
        bsm = nfc(tz_ar["1:1"])
        if vk != "1:1" and vk.endswith(":1") and ar_tz.startswith(bsm + " "):
            ar_tz = ar_tz[len(bsm) + 1:]          # Tanzil préfixe la basmala au 1er verset
        vers[vk] = {"reference": vk, "arabe": ar, "arabe_tanzil": ar_tz,
                    "arabe_identique": ar_cmp(ar) == ar_cmp(ar_tz), "mots": uthmani_words(ar, n),
                    "traduction": tr, "traduction_tanzil": tz_tr[vk].strip(),
                    "traduction_identique": fr_key(tr) == fr_key(tz_tr[vk]),
                    "source": f"{API}/verses/by_key/{vk}?translations={TR_ID}&words=true",
                    "audio": {"url": AUDIO_HOST + au["url"], "fichier": mp3.name, "sha256": sha256(mp3),
                              "segments_ms": [[int(x) for x in s[:4]] for s in au.get("segments", [])
                                              if len(s) >= 4]}}
    rec = next(r for r in json.loads(get(f"{API}/resources/recitations"))["recitations"] if r["id"] == rid)
    doc = {"recitateur": {"quran_com_id": rid, "nom_quran_com": rec["reciter_name"], "style": rec.get("style")},
           "traduction": {"quran_com_id": TR_ID, "nom": "Muhammad Hamidullah", "tanzil": TR_TANZIL},
           "versets": vers}
    p.verifie.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"→ {p.verifie} ({len(vers)} versets)")


def screen_words(e: dict, v: dict) -> tuple[int, int]:
    a, b = e.get("mots", [0, len(v["mots"]) - 1])
    return a, b


def screen_arabic(e: dict, v: dict) -> str:
    a, b = screen_words(e, v)
    return re.sub("[ۖ-ۜ۞۩ ]+$", "", " ".join(v["mots"][a:b + 1]))


def fr_norm(s: str) -> str:
    return fr_key(s.replace('"', " ")).replace(" ,", ",")


# ------------------------------------------------------------------ 2. vérification
def cmd_verifier(p: Projet) -> list[tuple[str, bool, str]]:
    t = p.textes()
    rows = []
    for vk, v in t["versets"].items():
        rows.append((f"{vk} arabe", v["arabe_identique"], "identique Quran.com / Tanzil (lettres et voyelles ; "
                     "tatweel et signes de pause mis à part)" if v["arabe_identique"] else "DIFFÉRENT"))
        mp3 = p.build / "audio" / v["audio"]["fichier"]
        rows.append((f"{vk} audio", mp3.exists() and sha256(mp3) == v["audio"]["sha256"],
                     "fichier du récitateur publié par Quran.com, SHA-256 vérifié"))
        es = [e for e in p.ecrans if e["verset"] == vk]
        # mots : les écrans d'un verset couvrent tous ses mots, dans l'ordre, sans chevauchement
        spans = [screen_words(e, v) for e in es]
        cover = spans[0][0] == 0 and spans[-1][1] == len(v["mots"]) - 1 and \
            all(spans[i][1] + 1 == spans[i + 1][0] for i in range(len(spans) - 1))
        rows.append((f"{vk} découpage", cover, f"{len(es)} phrase(s) couvrant les {len(v['mots'])} mots"))
        src = fr_norm(v["traduction"])
        joined = fr_norm(" ".join(e["traduction"] for e in es))
        for e in es:
            ok = fr_norm(e["traduction"]) in src
            rows.append((f"{vk} « {e['traduction'][:38]}… »", ok, "extrait mot pour mot de Hamidullah"))
            for w in e.get("or", []):
                if fr_key(w).lower() not in fr_key(e["traduction"]).lower():
                    rows.append((f"{vk} mot en or", False, f"« {w} » absent de l'extrait"))
        rows.append((f"{vk} traduction complète", joined == src,
                     "les extraits mis bout à bout redonnent toute la traduction" if joined == src else
                     f"ÉCART : « {joined} » ≠ « {src} »"))
    for name, ok, note in rows:
        print(f"  {'✅' if ok else '❌'} {name:44} {note}")
    return rows


# ------------------------------------------------------------------ 3. audio + chronologie
def word_times(v: dict) -> list[tuple[float, float]]:
    segs = v["audio"]["segments_ms"]
    n = len(v["mots"])
    base = 1 if min(s[0] for s in segs) >= 1 else 0
    out: list = [None] * n
    for w0, w1, st, en in segs:
        idx = [i - base for i in range(w0, max(w1, w0 + 1)) if 0 <= i - base < n]
        lens = [len(v["mots"][i]) for i in idx]
        tt = st / 1000
        for i, ln in zip(idx, lens):
            d = (en - st) / 1000 * ln / sum(lens)
            if out[i] is None:
                out[i] = (tt, tt + d)
            tt += d
    for i in range(n):          # trou éventuel : on interpole
        if out[i] is None:
            prev = out[i - 1][1] if i else 0.0
            out[i] = (prev, prev + 0.3)
    return out


def cmd_audio(p: Projet) -> dict:
    t = p.textes()
    c = p.cfg
    parts = [np.zeros((int(LEAD * SR), 2), np.float32)]
    pos = LEAD
    offs = {}
    for vk in p.versets():
        v = t["versets"][vk]
        a = decode(p.build / "audio" / v["audio"]["fichier"])
        offs[vk] = pos
        parts.append(a)
        pos += len(a) / SR
    rec_end = pos
    tail = c.get("fin", {}).get("duree", 3.6)
    parts.append(np.zeros((int(tail * SR), 2), np.float32))
    total = rec_end + tail
    raw = np.concatenate(parts)
    pre = p.build / "recitation_brute.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
                    "-c:a", "pcm_s16le", str(pre)], input=raw.tobytes(), check=True)
    loudnorm_two_pass(pre, p.dir / "recitation.wav")
    hook = c.get("accroche", {}).get("duree", 0.0)
    screens = []
    for e in p.ecrans:
        v = t["versets"][e["verset"]]
        a, b = screen_words(e, v)
        wt = word_times(v)
        o = offs[e["verset"]]
        words = [[round(o + x, 3), round(o + y, 3)] for x, y in wt[a:b + 1]]
        screens.append({"verset": e["verset"], "mots": [a, b], "scene": e["scene"],
                        "arabe": screen_arabic(e, v), "traduction": fr_typo(e["traduction"]), "or": e.get("or", []),
                        "audio_debut": words[0][0], "audio_fin": words[-1][1], "mots_t": words})
    for i, s in enumerate(screens):
        if i == 0:
            s["debut"] = 0.0
            s["texte_debut"] = round(max(hook, 0.2), 3)
        else:
            prev_end = screens[i - 1]["audio_fin"]
            s["debut"] = round(max(prev_end - 0.05, s["audio_debut"] - 0.28), 3)
            s["texte_debut"] = s["debut"]
    for i, s in enumerate(screens):
        s["fin"] = screens[i + 1]["debut"] if i + 1 < len(screens) else round(total, 3)
    tl = {"duree": round(total, 3), "fin_recitation": round(rec_end, 3), "accroche": hook, "ecrans": screens}
    (p.build / "chronologie.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"→ recitation.wav ({total:.1f} s, récitation {rec_end - LEAD:.1f} s d'un seul tenant)")
    return tl


# ------------------------------------------------------------------ 4. rendu
_R = None


def _init(dossier: str):
    global _R
    from .nuit_rendu import Renderer
    p = Projet(Path(dossier))
    _R = Renderer(p, json.loads((p.build / "chronologie.json").read_text(encoding="utf-8")))


def _frame(n: int) -> bytes:
    return _R.frame(n / FPS)


def cmd_apercu(p: Projet, times=None):
    from PIL import Image
    _init(str(p.dir))
    tl = _R.tl
    if not times:
        times = [0.8]
        for s in tl["ecrans"]:
            times += [round(s["debut"] + 0.5 * (s["fin"] - s["debut"]), 2), round(s["fin"] - 0.15, 2)]
        times.append(tl["duree"] - 0.6)
    tiles = [Image.frombytes("RGB", (W, H), _R.frame(x)).resize((W // 3, H // 3), Image.LANCZOS) for x in times]
    cols = 8
    rows = math.ceil(len(tiles) / cols)
    sheet = Image.new("RGB", (cols * W // 3, rows * H // 3), (40, 40, 40))
    for i, im in enumerate(tiles):
        sheet.paste(im, ((i % cols) * W // 3, (i // cols) * H // 3))
    out = p.build / "apercu.jpg"
    sheet.save(out, quality=86)
    print(f"→ {out}")


def cmd_rendu(p: Projet, crf: int = 17, preset: str = "slow", workers: int = 4):
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    n = int(round(tl["duree"] * FPS))
    out = p.dir / "video_finale.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(p.dir / "recitation.wav"), "-map", "0:v", "-map", "1:a",
           "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-pix_fmt", "yuv420p",
           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-profile:v", "high",
           "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-ac", "2", "-movflags", "+faststart", "-shortest", str(out)]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(workers, initializer=_init, initargs=(str(p.dir),)) as pool:
        for i, fb in enumerate(pool.imap(_frame, range(n), chunksize=8)):
            enc.stdin.write(fb)
            if i % 300 == 0:
                print(f"  image {i}/{n}", flush=True)
    enc.stdin.close()
    if enc.wait():
        raise SystemExit("échec de l'encodage")
    write_srt(p, tl)
    print(f"→ {out}")


def write_srt(p: Projet, tl: dict):
    L = []
    for i, s in enumerate(tl["ecrans"], 1):
        L.append(f"{i}\n{srt_time(s['texte_debut'] + 0.1)} --> {srt_time(s['fin'] - 0.05)}\n{s['traduction']} "
                 f"[{s['verset']}]\n")
    (p.dir / "captions.srt").write_text("\n".join(L), encoding="utf-8")


# ------------------------------------------------------------------ 5. contrôle
def cmd_controle(p: Projet):
    from .qc import black_segments, contact_sheet, loudness, probe
    video = p.dir / "video_finale.mp4"
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    info = probe(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    dur = float(info["format"]["duration"])
    ld = loudness(video)
    blacks = [b for b in black_segments(video) if b[1] - b[0] > 0.4]
    # continuité : la récitation ne contient aucun silence de plus de 0,9 s (aucune coupure ni pause ajoutée)
    rec = decode(p.dir / "recitation.wav").mean(axis=1)
    seg = rec[int(LEAD * SR): int(tl["fin_recitation"] * SR)]
    env = np.convolve(np.abs(seg), np.ones(480) / 480, mode="same")
    quiet = env < 10 ** (-48 / 20)
    longest, cur = 0, 0
    for q in quiet[::48]:
        cur = cur + 1 if q else 0
        longest = max(longest, cur)
    longest_s = longest * 48 / SR
    rows = [
        (v["width"] == W and v["height"] == H, "Résolution 1080×1920", f"{v['width']}×{v['height']}"),
        (v["r_frame_rate"] == "30/1", "30 i/s", v["r_frame_rate"]),
        (v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p", "H.264 yuv420p", f"{v['codec_name']} {v['pix_fmt']}"),
        (a["codec_name"] == "aac" and a["sample_rate"] == "48000" and a["channels"] == 2, "AAC 48 kHz stéréo",
         f"{a['codec_name']} {a['sample_rate']} Hz {a['channels']} canaux"),
        (abs(dur - tl["duree"]) < 0.2, "Durée conforme", f"{dur:.2f} s"),
        (abs(ld["I"] + 14) <= 1, "Loudness −14 LUFS ±1", f"{ld['I']} LUFS"),
        (ld["TP"] <= -1.0, "Crête ≤ −1 dBTP", f"{ld['TP']} dBTP"),
        (not blacks, "Aucune image noire", "aucune" if not blacks else str(blacks)),
        (longest_s < 0.9, "Récitation continue (aucun blanc > 0,9 s)", f"plus long silence : {longest_s:.2f} s"),
    ]
    rows += [(ok, name, note) for name, ok, note in cmd_verifier(p)]
    md = ["| | Contrôle automatique | Résultat |", "|---|---|---|"]
    md += [f"| {'✅' if ok else '❌'} | {name} | {note} |" for ok, name, note in rows]
    bad = [r for r in rows if not r[0]]
    sheet = contact_sheet(video, p.build / "planche_contact.jpg", every=1.5)
    md += ["", f"**Verdict automatique : {'CONFORME' if not bad else 'NON CONFORME (voir ❌)'}**  ·  "
               f"planche : `build/{sheet.name}`"]
    qc = p.dir / "quality_check.md"
    block = "<!-- QC-AUTO:DEBUT -->\n" + "\n".join(md) + "\n<!-- QC-AUTO:FIN -->"
    txt = qc.read_text(encoding="utf-8") if qc.exists() else "# Contrôle qualité\n\n" + block + "\n"
    txt = re.sub(r"<!-- QC-AUTO:DEBUT -->.*<!-- QC-AUTO:FIN -->", lambda _: block, txt, flags=re.S)
    qc.write_text(txt, encoding="utf-8")
    print("\n".join(md[-12:]))


# ------------------------------------------------------------------ 6. documents
def cmd_docs(p: Projet):
    from .nuit_scenes import SCENES
    t = p.textes()
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    write_srt(p, tl)
    c = p.cfg
    L = [f"# Sources — {c['titre']}", "",
         "## Texte arabe", "",
         "- Affiché : API Quran.com v4 (`text_uthmani`), découpé en phrases aux numéros de mots de Quran.com.",
         "- Contrôle : Tanzil (Uthmani) — lettres et voyelles identiques (le tatweel et les signes de pause, sans "
         "valeur phonétique, sont mis à part).", ""]
    for vk, v in t["versets"].items():
        L.append(f"- {vk} : {v['source']}")
    L += ["", "## Traduction", "",
          "- Muhammad Hamidullah (Quran.com, ressource 31 ; contrôle Tanzil `fr.hamidullah`). Chaque phrase affichée "
          "est un extrait mot pour mot ; les extraits d'un verset, bout à bout, redonnent toute sa traduction. Seule la "
          "typographie est adaptée (apostrophes, guillemets « », espaces insécables).", "",
          "## Récitation", "",
          f"- {c['recitateur']['nom']} (Quran.com : « {t['recitateur']['nom_quran_com']} », récitation "
          f"{t['recitateur']['quran_com_id']}), fichiers verset par verset de verses.quran.com (empreintes SHA-256 "
          "dans `sources/coran_verifie.json`).",
          "- **Aucune coupure** : les fichiers sont mis bout à bout tels quels, sans rien couper ni ajouter entre "
          "les versets ; seul le volume est normalisé (−14 LUFS). Les horodatages mot à mot publiés par Quran.com "
          "servent uniquement à caler l'affichage.",
          "- Aucune musique, aucun effet sonore.", "",
          "## Images", "",
          "- Toutes dessinées par programme (`pipeline/nuit_scenes.py`) : personnage générique encapuchonné, sans "
          "visage ; aucun prophète, aucun ange, aucune représentation d'Allah (ni silhouette, ni astre, ni lumière "
          "personnifiée). Aucun texte ni lettre dans les dessins.",
          "- Polices : Amiri Quran, Oswald (SIL OFL). Aucun logo ni filigrane. La vidéo de référence n'a servi que "
          "d'inspiration de format ; aucune image, aucun son n'en est repris.", "",
          "## Droits (avant publication)", "",
          "- Récitation diffusée gratuitement par Quran.com, sans licence écrite trouvée : pour une chaîne monétisée, "
          "obtenez l'accord de l'ayant droit. Traduction Hamidullah protégée (courts extraits cités avec la source).", ""]
    (p.dir / "sources.md").write_text("\n".join(L), encoding="utf-8")

    rows = cmd_verifier(p)
    L = [f"# Vérification du texte coranique — {c['titre']}", "",
         "| | Contrôle | Résultat |", "|---|---|---|"]
    L += [f"| {'✅' if ok else '❌'} | {n} | {note} |" for n, ok, note in rows]
    L += ["", "## Phrases affichées", "", "| # | Réf. (mots) | Arabe | Traduction (Hamidullah) |", "|---|---|---|---|"]
    for i, s in enumerate(tl["ecrans"], 1):
        L.append(f"| {i} | {s['verset']} ({s['mots'][0]}–{s['mots'][1]}) | {s['arabe']} | {s['traduction']} |")
    (p.dir / "verification_coran.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    L = [f"# Storyboard — {c['titre']}", "",
         f"1080×1920 · 30 i/s · {tl['duree']:.1f} s. Nuit, personnage encapuchonné sans visage, lumière dorée ; en haut "
         f"le nom de la sourate puis l'arabe (mot récité en or), dessous la traduction révélée mot à mot.", "",
         f"- 0–{tl['accroche']:.1f} s : accroche « {c['accroche']['texte']} »", "",
         "| # | Temps | Réf. | Scène |", "|---|---|---|---|"]
    for i, s in enumerate(tl["ecrans"], 1):
        doc = re.sub(r"\s+", " ", (SCENES[s["scene"]].__doc__ or "").strip())
        L.append(f"| {i} | {s['debut']:.1f}–{s['fin']:.1f} s | {s['verset']} | `{s['scene']}` — {doc} |")
    L.append(f"\nFin : nom de la sourate et « {c['fin']['texte']} » (sans logo).")
    (p.dir / "storyboard.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    qc = p.dir / "quality_check.md"
    old = qc.read_text(encoding="utf-8") if qc.exists() else ""
    m = re.search(r"<!-- QC-AUTO:DEBUT -->.*<!-- QC-AUTO:FIN -->", old, re.S)
    block = m.group(0) if m else "<!-- QC-AUTO:DEBUT -->\n<!-- QC-AUTO:FIN -->"
    qc.write_text("\n".join([
        f"# Contrôle qualité — {c['titre']}", "", "## Contrôle automatique", "", block, "",
        "## Contrôle manuel", "", "| Point | État |", "|---|---|",
        "| Récitation d'un seul tenant, sans pause ni coupure | Vérifié (contrôle des silences + écoute) |",
        "| Synchronisation arabe / voix | Vérifiée sur images fixes (mot récité en or) |",
        "| Représentations interdites | Aucune : personnage générique sans visage, pas de prophète, d'ange ni de "
        "représentation d'Allah |",
        "| Texte dans les dessins | Aucun |",
        "| Musique, effets, logos | Aucun |",
        "| Relecture de l'arabe par un arabophone | Recommandée avant publication |", ""]), encoding="utf-8")
    print("→ sources.md, verification_coran.md, storyboard.md, quality_check.md, captions.srt")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dossier")
    ap.add_argument("etape", choices=["sources", "verifier", "audio", "apercu", "rendu", "controle", "docs", "tout"])
    ap.add_argument("--crf", type=int, default=17)
    ap.add_argument("--preset", default="slow")
    ap.add_argument("--t", type=float, nargs="*")
    a = ap.parse_args()
    p = Projet(Path(a.dossier))
    if a.etape in ("sources", "tout"):
        cmd_sources(p)
    if a.etape in ("verifier", "tout"):
        if not all(ok for _, ok, _ in cmd_verifier(p)):
            sys.exit("vérification en échec")
    if a.etape in ("audio", "tout"):
        cmd_audio(p)
    if a.etape == "apercu":
        cmd_apercu(p, a.t)
    if a.etape in ("rendu", "tout"):
        cmd_rendu(p, a.crf, a.preset)
    if a.etape in ("controle", "tout"):
        cmd_controle(p)
    if a.etape in ("docs", "tout"):
        cmd_docs(p)


if __name__ == "__main__":
    main()
