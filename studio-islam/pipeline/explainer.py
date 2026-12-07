"""Vidéos « explication illustrée » (aplats sur papier beige, voix off, versets récités).

    python -m pipeline.explainer <dossier> sources    # versets (Quran.com + Tanzil), tafsir, hadiths, audio récitateur
    python -m pipeline.explainer <dossier> verifier   # chaque citation affichée = texte source, mot pour mot
    python -m pipeline.explainer <dossier> audio      # voix off (Piper local ou ElevenLabs) + extraits récités
    python -m pipeline.explainer <dossier> apercu [--t 3 10 …]   # images fixes
    python -m pipeline.explainer <dossier> rendu      # video_finale.mp4 + captions.srt
    python -m pipeline.explainer <dossier> controle   # quality_check.md (partie automatique)
    python -m pipeline.explainer <dossier> docs       # script.md, sources.md, verification_religieuse.md, storyboard.md
    python -m pipeline.explainer <dossier> tout

Le fichier maître est `explication.yaml` (narration, scènes) ; les citations non coraniques sont déclarées dans
`sources/citations.yaml`. Aucune citation arabe n'est tapée à la main dans la narration : l'arabe affiché vient
des textes téléchargés et vérifiés (`sources/textes_verifies.json`).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import unicodedata
import urllib.request
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import yaml

from .audio import loudnorm_two_pass
from .recitation import (API, AUDIO_HOST, CACHE, FPS, H, ROOT, SR, W, clean_translation, fr_key, get, nfc,
                         sha256, srt_time, tanzil)

TR_ID, TR_TANZIL = 31, "fr.hamidullah"
TAFSIR_SAADI = 91
WAQF = re.compile("[\\u06D6-\\u06DC\\u06DE\\u06E9\\s]+$")
MARKS = re.compile("[\\u0640\\u06D6-\\u06DC\\u06DE\\u06E9]")   # tatweel, signes de pause, ۞ : sans valeur phonétique
HAD_NOISE = re.compile(r"[‎‏ـ\"“”«»]")
PIPER_DIR = ROOT / "models" / "piper"
GAP_SENTENCE = 0.16
LEAD, TAIL = 0.30, 3.2


def had_norm(s: str) -> str:
    return re.sub(r"\s+", " ", HAD_NOISE.sub("", nfc(s))).strip()


def ar_cmp(s: str) -> str:
    """Forme de comparaison : lettres et voyelles seules (sans tatweel, signes de pause ni ۞)."""
    s = re.sub(r"\s+", " ", MARKS.sub("", nfc(s))).strip()
    # sans tatweel, les signes qu'il portait se retrouvent sur la même lettre : on ordonne chaque grappe
    out, cl = [], []
    for ch in s:
        if unicodedata.combining(ch) or ch in "\u0670\u0654\u0655":
            cl.append(ch)
        else:
            out.append("".join(sorted(cl))); cl = []; out.append(ch)
    return "".join(out) + "".join(sorted(cl))


def uthmani_words(text: str, n: int) -> list[str]:
    """Découpe le texte uthmani de Quran.com en mots (les signes de pause isolés sont rattachés au mot qui
    précède) ; le nombre doit égaler celui des mots de Quran.com, qui numérote les segments audio."""
    out = []
    for tok in text.split(" "):
        if out and not MARKS.sub("", tok):
            out[-1] += " " + tok
        elif not MARKS.sub("", tok):
            continue
        else:
            out.append(tok)
    if len(out) != n:
        raise SystemExit(f"découpage en mots incohérent ({len(out)} ≠ {n})")
    return out


def tts_text(s: str) -> str:
    s = s.replace("«", "").replace("»", "").replace("ﷺ", "").replace("…", "...")
    return re.sub(r"\s+", " ", s).strip()


def split_sentences(s: str) -> list[str]:
    parts = re.split(r"(?<=[.!?…])\s+(?=[A-ZÀ-ÖÙ-Ý«])", s.strip())
    return [p for p in parts if p]


# ------------------------------------------------------------------ projet
class Projet:
    def __init__(self, d: Path):
        self.dir = d.resolve()
        self.cfg = yaml.safe_load((self.dir / "explication.yaml").read_text(encoding="utf-8"))
        self.cit = yaml.safe_load((self.dir / "sources" / "citations.yaml").read_text(encoding="utf-8"))
        self.build = self.dir / "build"
        self.build.mkdir(exist_ok=True)
        self.verifie = self.dir / "sources" / "textes_verifies.json"

    @property
    def scenes(self) -> list[dict]:
        return self.cfg["scenes"]

    def verse_keys(self) -> list[str]:
        """Toutes les clés « s:v#a-b » citées (récitations, cartes, racine, final)."""
        keys = []

        def add(k):
            if k and re.fullmatch(r"\d+:\d+#\d+-\d+", k) and k not in keys:
                keys.append(k)
        for sc in self.scenes:
            for sg in sc["segments"]:
                add(sg.get("recitation"))
            for c in sc.get("cartes", []):
                add(c.get("arabe"))
            add(sc.get("racine"))
            add(sc.get("final"))
        return keys

    def textes(self) -> dict:
        return json.loads(self.verifie.read_text(encoding="utf-8"))


def parse_key(k: str) -> tuple[str, int, int]:
    v, r = k.split("#")
    a, b = r.split("-")
    return v, int(a), int(b)


# ------------------------------------------------------------------ 1. sources
def cmd_sources(p: Projet):
    rid = p.cfg["recitateur"]["quran_com_id"]
    tz_ar = tanzil("ar", "uthmani")
    tz_tr = tanzil("tr", TR_TANZIL)
    (p.build / "audio").mkdir(exist_ok=True)
    versets, fragments = {}, {}
    for k in p.verse_keys():
        vk, a, b = parse_key(k)
        if vk not in versets:
            v = json.loads(get(f"{API}/verses/by_key/{vk}?translations={TR_ID}&fields=text_uthmani&words=true"
                               f"&word_fields=text_uthmani"))["verse"]
            words = [w["text_uthmani"] for w in v["words"] if w["char_type_name"] == "word"]
            words = uthmani_words(nfc(v["text_uthmani"]), len(words))
            au = json.loads(get(f"{API}/recitations/{rid}/by_ayah/{vk}?fields=segments"))["audio_files"][0]
            mp3 = p.build / "audio" / f"{rid}_{vk.replace(':', '_')}.mp3"
            if not mp3.exists():
                mp3.write_bytes(get(AUDIO_HOST + au["url"], binary=True, timeout=120))
            ar_qc, ar_tz = nfc(v["text_uthmani"]), nfc(tz_ar[vk])
            tr = clean_translation(v["translations"][0]["text"])
            versets[vk] = {
                "reference": vk, "arabe": ar_qc, "arabe_tanzil": ar_tz,
                "arabe_identique_hors_tatweel": ar_cmp(ar_qc) == ar_cmp(ar_tz),
                "mots": words, "traduction": tr, "traduction_tanzil": tz_tr[vk].strip(),
                "traduction_identique": fr_key(tr) == fr_key(tz_tr[vk]),
                "source": f"{API}/verses/by_key/{vk}?translations={TR_ID}&words=true",
                "audio": {"url": AUDIO_HOST + au["url"], "fichier": mp3.name, "sha256": sha256(mp3),
                          "segments_ms": [[int(x) for x in s[:4]] for s in au.get("segments", []) if len(s) >= 4]},
            }
        words = versets[vk]["mots"]
        frag = WAQF.sub("", " ".join(words[a:b + 1]))
        fragments[k] = {"verset": vk, "mots": [a, b], "arabe": frag}
    # tafsir et hadiths : textes complets téléchargés, citations contrôlées dedans
    textes_src = {}
    cits = {}
    for group in ("hadiths", "tafsir"):
        for key, c in p.cit.get(group, {}).items():
            url = c["source"]
            if url not in textes_src:
                if "tafsirs" in url:
                    t = json.loads(get(url))["tafsir"]["text"]
                    t = re.sub(r"<[^>]+>", "", t)
                else:
                    h = json.loads(get(url))
                    t = h["hadiths"][0]["text"] if "hadiths" in h else h["text"]
                textes_src[url] = nfc(t)
            full = textes_src[url]
            cits[key] = {**c, "type": group, "present_dans_source": had_norm(c["arabe"]) in had_norm(full),
                         "texte_source": full}
    doc = {"recitateur": {"quran_com_id": rid, "nom": p.cfg["recitateur"]["nom"]},
           "traduction": {"quran_com_id": TR_ID, "nom": "Muhammad Hamidullah", "tanzil": TR_TANZIL},
           "versets": versets, "fragments": fragments, "citations": cits}
    p.verifie.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"→ {p.verifie.relative_to(ROOT)} : {len(versets)} versets, {len(fragments)} extraits, {len(cits)} citations")
    for k, f in fragments.items():
        print(f"  {k:14} {f['arabe']}")


# ------------------------------------------------------------------ 2. vérification
def cmd_verifier(p: Projet) -> list[tuple[str, bool, str]]:
    t = p.textes()
    rows = []
    for vk, v in t["versets"].items():
        rows.append((f"{vk} arabe", v["arabe_identique_hors_tatweel"],
                     "identique Quran.com / Tanzil, lettres et voyelles" if v["arabe"] == v["arabe_tanzil"]
                     else ("identique Quran.com / Tanzil, lettres et voyelles (seuls diffèrent tatweel et signes "
                           "de pause, sans valeur phonétique)" if v["arabe_identique_hors_tatweel"] else "DIFFÉRENT")))
        mp3 = p.build / "audio" / v["audio"]["fichier"]
        rows.append((f"{vk} audio", mp3.exists() and sha256(mp3) == v["audio"]["sha256"],
                     f"fichier du récitateur (Quran.com), SHA-256 vérifié"))
    for k, f in t["fragments"].items():
        v = t["versets"][f["verset"]]
        ok = f["arabe"] in v["arabe"] and ar_cmp(f["arabe"]) == ar_cmp(" ".join(v["mots"][f["mots"][0]:f["mots"][1] + 1]))
        rows.append((f"extrait {k}", ok, f"mots {f['mots'][0]}–{f['mots'][1]} du verset {f['verset']}"))

    def tr_ok(vk, fr):
        tr = fr_key(t["versets"][vk]["traduction"])
        fk = fr_key(fr)
        return fk in tr or (fk[:1].lower() + fk[1:]) in tr or (fk[:1].upper() + fk[1:]) in tr

    for sc in p.scenes:
        for sg in sc["segments"]:
            if "recitation" in sg:
                vk = parse_key(sg["recitation"])[0]
                rows.append((f"{sc['id']} traduction {vk}", tr_ok(vk, sg["traduction"]),
                             f"« {sg['traduction']} » ⊂ Hamidullah (Quran.com)"))
            txt = sg.get("ecrit", sg.get("voix", sg.get("traduction", "")))
            for w in sg.get("or", []):
                ok = fr_key(w).lower().replace("'", "’") in fr_key(txt).lower().replace("'", "’")
                if not ok:
                    rows.append((f"{sc['id']} mot en couleur", False, f"« {w} » absent de « {txt} »"))
        for c in sc.get("cartes", []):
            vk = parse_key(c["arabe"])[0]
            rows.append((f"{sc['id']} carte {vk}", tr_ok(vk, c["fr"]), f"« {c['fr']} » ⊂ Hamidullah"))
    for key, c in t["citations"].items():
        rows.append((f"citation {key}", c["present_dans_source"], f"{c['reference']} — mot pour mot dans la source"))
    used = set()
    for sc in p.scenes:
        for k in ("citation", "citation2"):
            if k in sc:
                used.add(sc[k]["arabe"])
        for c in sc.get("citations", []):
            used.add(c["arabe"])
    for u in used:
        if u not in t["citations"]:
            rows.append((f"citation {u}", False, "non déclarée dans sources/citations.yaml"))
    for name, ok, note in rows:
        print(f"  {'✅' if ok else '❌'} {name:30} {note}")
    return rows


# ------------------------------------------------------------------ 3. audio
def decode(path: Path, ch: int = 1) -> np.ndarray:
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", str(ch), "-ar", str(SR), "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).copy()


def trim(a: np.ndarray, thr_db: float = -46, pre: float = 0.03, post: float = 0.06) -> np.ndarray:
    env = np.convolve(np.abs(a), np.ones(240) / 240, mode="same")
    idx = np.nonzero(env > 10 ** (thr_db / 20))[0]
    if not len(idx):
        return a
    return a[max(0, idx[0] - int(pre * SR)): min(len(a), idx[-1] + int(post * SR))]


class Voix:
    def __init__(self, cfg: dict, cache: Path):
        self.cfg, self.cache = cfg, cache
        self.moteur = cfg.get("moteur", "piper")
        cache.mkdir(parents=True, exist_ok=True)

    def synth(self, text: str) -> np.ndarray:
        h = hashlib.sha1(f"{self.moteur}|{self.cfg}|{text}".encode()).hexdigest()[:12]
        out = self.cache / f"{h}.wav"
        if not out.exists():
            raw = self.cache / f"{h}.raw.wav"
            if self.moteur == "piper":
                model = PIPER_DIR / f"{self.cfg.get('modele', 'fr_FR-tom-medium')}.onnx"
                subprocess.run([sys.executable, "-m", "piper", "-m", str(model), "-f", str(raw),
                                "--length-scale", str(self.cfg.get("vitesse", 1.0)),
                                "--noise-scale", "0.6", "--noise-w-scale", "0.75"],
                               input=text.encode(), check=True, capture_output=True)
            elif self.moteur == "elevenlabs":
                key = os.environ.get("ELEVENLABS_API_KEY")
                voice = os.environ.get("ELEVENLABS_VOICE_ID") or self.cfg.get("voice_id")
                if not key or not voice:
                    raise SystemExit("ElevenLabs : ELEVENLABS_API_KEY et ELEVENLABS_VOICE_ID requis.")
                body = json.dumps({"text": text, "model_id": self.cfg.get("modele_el", "eleven_multilingual_v2"),
                                   "voice_settings": {"stability": 0.45, "similarity_boost": 0.8, "style": 0.2,
                                                      "use_speaker_boost": True}}).encode()
                req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format="
                                             "mp3_44100_128", data=body, method="POST",
                                             headers={"xi-api-key": key, "Content-Type": "application/json"})
                with urllib.request.urlopen(req, timeout=120) as r:
                    raw = raw.with_suffix(".mp3")
                    raw.write_bytes(r.read())
            else:
                raise SystemExit(f"moteur de voix inconnu : {self.moteur}")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-ac", "1", "-ar", str(SR), str(out)],
                           check=True)
            raw.unlink()
        return trim(decode(out))


def frag_times(v: dict, a: int, b: int) -> tuple[float, float, float | None]:
    """Début du mot a, fin du mot b, début du mot b+1 (s) d'après les segments Quran.com [m0, m1 exclu, ms, ms]."""
    segs = v["audio"]["segments_ms"]
    n = len(v["mots"])
    base = 1 if min(s[0] for s in segs) >= 1 else 0
    times: dict[int, tuple[float, float]] = {}
    for w0, w1, st, en in segs:
        idx = [i - base for i in range(w0, max(w1, w0 + 1)) if 0 <= i - base < n]
        lens = [len(v["mots"][i]) for i in idx]
        tt = st / 1000
        for i, ln in zip(idx, lens):
            d = (en - st) / 1000 * ln / sum(lens)
            times.setdefault(i, (tt, tt + d))
            tt += d
    nxt = times.get(b + 1, (None,))[0]
    return times[a][0], times[b][1], nxt


def recitation_clip(p: Projet, key: str, t: dict) -> np.ndarray:
    vk, a, b = parse_key(key)
    v = t["versets"][vk]
    full = decode(p.build / "audio" / v["audio"]["fichier"])
    s, e, nxt = frag_times(v, a, b)
    s = max(0.0, s - 0.03)
    e = e + 0.45 if nxt is None else min(e + 0.35, nxt - 0.02)
    clip = full[int(s * SR): int(e * SR)].copy()
    n = len(clip)
    fi, fo = int(0.02 * SR), int(0.16 * SR)
    clip[:fi] *= np.linspace(0, 1, fi)
    clip[n - fo:] *= np.linspace(1, 0, fo) ** 1.5
    return clip


def rms(a: np.ndarray) -> float:
    return float(np.sqrt(np.mean(a ** 2)) + 1e-9)


def cmd_audio(p: Projet) -> dict:
    t = p.textes()
    c = p.cfg
    voix = Voix(c["voix"], p.build / "voix" / c["voix"].get("moteur", "piper"))
    gp, gs, gr = c.get("pause_phrase", 0.24), c.get("pause_scene", 0.4), c.get("pause_recitation", 0.3)
    v_parts, r_parts = [], []
    pos = LEAD
    scenes = []
    for si, sc in enumerate(c["scenes"]):
        if si:
            pos += gs - gp
        segs = []
        for gi, sg in enumerate(sc["segments"]):
            if gi:
                pos += gp
            if "recitation" in sg:
                pos += gr
                clip = recitation_clip(p, sg["recitation"], t)
                r_parts.append((pos, clip))
                segs.append({"type": "recitation", "cle": sg["recitation"], "debut": round(pos, 3),
                             "fin": round(pos + len(clip) / SR, 3),
                             "phrases": [{"texte": "« " + sg["traduction"].replace("'", "’") + " »",
                                          "debut": round(pos, 3), "fin": round(pos + len(clip) / SR, 3)}],
                             "or": sg.get("or", [])})
                pos += len(clip) / SR + gr
                continue
            spoken = split_sentences(sg["voix"])
            written = split_sentences(sg.get("ecrit", sg["voix"]))
            if len(spoken) != len(written):
                spoken, written = [sg["voix"]], [sg.get("ecrit", sg["voix"])]
            phrases, s0 = [], pos
            for k, (sp, wr) in enumerate(zip(spoken, written)):
                if k:
                    pos += GAP_SENTENCE
                a = voix.synth(tts_text(sp))
                v_parts.append((pos, a))
                phrases.append({"texte": wr.replace("'", "’"), "debut": round(pos, 3),
                                "fin": round(pos + len(a) / SR, 3)})
                pos += len(a) / SR
            segs.append({"type": "voix", "debut": round(s0, 3), "fin": round(pos, 3), "phrases": phrases,
                         "or": sg.get("or", [])})
        scenes.append({"id": sc["id"], "decor": sc["decor"], "segments": segs})
    total = pos + TAIL
    n = int(total * SR) + 1
    vt, rt = np.zeros(n, np.float32), np.zeros(n, np.float32)
    for st, a in v_parts:
        i = int(st * SR); vt[i:i + len(a)] += a
    vr = rms(np.concatenate([a for _, a in v_parts]))
    for st, a in r_parts:
        i = int(st * SR); rt[i:i + len(a)] += a * (vr / rms(a[np.abs(a) > 0.01]) * 0.95)
    tmp_v, tmp_r = p.build / "voix_brute.wav", p.build / "recit_brute.wav"
    for arr, f in ((vt, tmp_v), (rt, tmp_r)):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-",
                        "-c:a", "pcm_f32le", str(f)], input=arr.tobytes(), check=True)
    # voix : léger traitement « studio » (présence, chaleur, compression douce) ; récitation : intacte
    fc = ("[0:a]highpass=f=70,equalizer=f=160:t=q:w=1.0:g=2.0,equalizer=f=3200:t=q:w=1.4:g=1.5,"
          "acompressor=threshold=-21dB:ratio=2.6:attack=6:release=90:makeup=1.5,"
          "aecho=0.8:0.5:22|37:0.06|0.04[v];[v][1:a]amix=inputs=2:normalize=0,aformat=channel_layouts=stereo[o]")
    pre = p.build / "mix_pre.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp_v), "-i", str(tmp_r), "-filter_complex", fc,
                    "-map", "[o]", "-ar", str(SR), str(pre)], check=True)
    loudnorm_two_pass(pre, p.dir / "narration.wav")
    # bornes des scènes : une scène commence un peu avant sa première voix et dure jusqu'à la suivante
    for i, s in enumerate(scenes):
        s["debut"] = 0.0 if i == 0 else round(s["segments"][0]["debut"] - 0.25, 3)
    for i, s in enumerate(scenes):
        s["fin"] = scenes[i + 1]["debut"] if i + 1 < len(scenes) else round(total, 3)
    tl = {"duree": round(total, 3), "voix": c["voix"], "scenes": scenes, "sous_titres": subtitle_chunks(scenes)}
    (p.build / "chronologie.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"→ narration.wav ({total:.1f} s), build/chronologie.json")
    return tl


# ------------------------------------------------------------------ sous-titres (découpage)
def subtitle_chunks(scenes: list[dict]) -> list[dict]:
    from .flat import fit_lines
    out = []
    for sc in scenes:
        for sg in sc["segments"]:
            for ph in sg["phrases"]:
                parts = chunk_text(ph["texte"], fit_lines)
                total = sum(len(x) + 4 for x in parts)
                tt = ph["debut"]
                for x in parts:
                    d = (ph["fin"] - ph["debut"]) * (len(x) + 4) / total
                    out.append({"texte": x, "debut": round(tt, 3), "fin": round(tt + d, 3), "or": sg["or"],
                                "recitation": sg["type"] == "recitation", "scene": sc["id"]})
                    tt += d
    for i, s in enumerate(out):
        nxt = out[i + 1]["debut"] if i + 1 < len(out) else s["fin"] + 0.4
        s["fin_aff"] = round(nxt if nxt - s["fin"] < 0.45 else s["fin"] + 0.3, 3)
    return out


def chunk_text(text: str, fit, short: int = 16) -> list[str]:
    """Coupe une phrase trop longue pour deux lignes : de préférence à une ponctuation, sinon au mot le plus
    équilibré ; jamais de bout trop court (« manière. » seul)."""
    if fit(text) <= 2:
        return [text]
    cands = []
    for mm in re.finditer(r"[,:;…] ", text):
        cands.append((mm.end(), 0))
    for mm in re.finditer(r" ", text):
        cands.append((mm.end(), 1))
    best = None
    for cut, kind in cands:
        a, b = text[:cut].strip(), text[cut:].strip()
        if len(a) < short or len(b) < short or fit(a) > 2:
            continue
        score = abs(len(a) - len(b)) + kind * 18 + (0 if fit(b) <= 2 else 40)
        if best is None or score < best[0]:
            best = (score, a, b)
    if not best:
        return [text]
    return [best[1]] + chunk_text(best[2], fit, short)


# ------------------------------------------------------------------ 4. rendu
_R = None


def _init(dossier: str):
    global _R
    from .decors import Renderer
    p = Projet(Path(dossier))
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    _R = Renderer(p, tl)


def _frame(n: int) -> bytes:
    return _R.frame(n / FPS)


def cmd_apercu(p: Projet, times: list[float] | None = None) -> Path:
    from PIL import Image
    _init(str(p.dir))
    tl = _R.tl
    if not times:
        times = []
        for sc in tl["scenes"]:
            for sg in sc["segments"]:
                times.append(round(sg["fin"] - 0.1, 2))
    tiles = [Image.frombytes("RGB", (W, H), _R.frame(x)).resize((W // 3, H // 3), Image.LANCZOS) for x in times]
    cols = 8
    rows = math.ceil(len(tiles) / cols)
    sheet = Image.new("RGB", (cols * W // 3, rows * H // 3), (20, 20, 20))
    for i, im in enumerate(tiles):
        sheet.paste(im, ((i % cols) * W // 3, (i // cols) * H // 3))
    out = p.build / "apercu.jpg"
    sheet.save(out, quality=86)
    print(f"→ {out}")
    return out


def cmd_rendu(p: Projet, crf: int = 17, preset: str = "slow", workers: int = 4):
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    n = int(round(tl["duree"] * FPS))
    out = p.dir / "video_finale.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(p.dir / "narration.wav"),
           "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
           "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
           "-profile:v", "high", "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-ac", "2",
           "-movflags", "+faststart", "-shortest", str(out)]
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
    for i, s in enumerate(tl["sous_titres"], 1):
        L.append(f"{i}\n{srt_time(s['debut'])} --> {srt_time(min(s['fin_aff'], s['fin'] + 0.3))}\n{s['texte']}\n")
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
    blacks = black_segments(video)
    rows = [
        (v["width"] == W and v["height"] == H, "Résolution 1080×1920", f"{v['width']}×{v['height']}"),
        (v["r_frame_rate"] == "30/1", "30 i/s", v["r_frame_rate"]),
        (v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p", "H.264 yuv420p", f"{v['codec_name']} {v['pix_fmt']}"),
        (a["codec_name"] == "aac" and a["sample_rate"] == "48000" and a["channels"] == 2, "AAC 48 kHz stéréo",
         f"{a['codec_name']} {a['sample_rate']} Hz {a['channels']} canaux"),
        (abs(dur - tl["duree"]) < 0.2, "Durée conforme à la chronologie", f"{dur:.2f} s"),
        (abs(ld["I"] + 14) <= 1, "Loudness −14 LUFS ±1", f"{ld['I']} LUFS"),
        (ld["TP"] <= -1.0, "Crête ≤ −1 dBTP", f"{ld['TP']} dBTP"),
        (not blacks, "Aucune image noire", "aucune" if not blacks else str(blacks)),
        ((p.dir / "captions.srt").exists(), "Sous-titres SRT", f"{len(tl['sous_titres'])} blocs"),
    ]
    rows += [(ok, name, note) for name, ok, note in cmd_verifier(p)]
    md = ["| | Contrôle automatique | Résultat |", "|---|---|---|"]
    md += [f"| {'✅' if ok else '❌'} | {name} | {note} |" for ok, name, note in rows]
    bad = [r for r in rows if not r[0]]
    sheet = contact_sheet(video, p.build / "planche_contact.jpg", every=2.5)
    md += ["", f"**Verdict automatique : {'CONFORME' if not bad else 'NON CONFORME (voir ❌)'}**  ·  "
               f"planche : `build/{sheet.name}`"]
    qc = p.dir / "quality_check.md"
    block = "<!-- QC-AUTO:DEBUT -->\n" + "\n".join(md) + "\n<!-- QC-AUTO:FIN -->"
    txt = qc.read_text(encoding="utf-8") if qc.exists() else "# Contrôle qualité\n\n" + block + "\n"
    txt = re.sub(r"<!-- QC-AUTO:DEBUT -->.*<!-- QC-AUTO:FIN -->", lambda _: block, txt, flags=re.S)
    qc.write_text(txt, encoding="utf-8")
    print("\n".join(md[-3:]))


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
        from .explainer_docs import cmd_docs
        cmd_docs(p)


if __name__ == "__main__":
    main()
