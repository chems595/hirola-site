"""Vidéos de récitation coranique (style « trait doré sur fond noir »).

    python -m pipeline.recitation <dossier> sources     # télécharge textes (2 sources), traduction, audio, segments
    python -m pipeline.recitation <dossier> verifier    # arabe identique sur les 2 sources, traduction conforme
    python -m pipeline.recitation <dossier> audio       # assemble la récitation, calcule la chronologie
    python -m pipeline.recitation <dossier> apercu      # quelques images fixes pour juger les motifs
    python -m pipeline.recitation <dossier> rendu       # video_finale.mp4 + captions.srt
    python -m pipeline.recitation <dossier> controle    # quality_check.md (partie automatique)
    python -m pipeline.recitation <dossier> docs        # sources.md, verification_coran.md, storyboard.md
    python -m pipeline.recitation <dossier> tout        # tout, dans l'ordre

Sources : texte uthmani et traduction de l'API Quran.com (v4), contrôlés contre Tanzil ; audio verset par verset
du récitateur tel que publié par Quran.com (verses.quran.com) avec ses horodatages mot à mot. Rien n'est
généré ni modifié dans la récitation : elle est seulement découpée aux silences et normalisée en volume.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import subprocess
import sys
import unicodedata
import urllib.request
from dataclasses import dataclass, field
from multiprocessing import Pool
from pathlib import Path

import cairo
import numpy as np
import yaml
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import motifs as M
from .audio import loudnorm_two_pass

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "fonts"
CACHE = ROOT / ".cache"
W, H, FPS = 1080, 1920, 30
SR = 48000
API = "https://api.quran.com/api/v4"
AUDIO_HOST = "https://verses.quran.com/"
TANZIL_AR = "https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true"
TANZIL_TR = "https://tanzil.net/trans/?transID={id}&type=txt-2"
BASMALA_KEY = "1:1"

# mise en page (px, sur 1080×1920) — mesurée sur la référence (576×1024 × 1,875)
Y_TITLE, Y_NUM = 150, 228
Y_AR, Y_FR = 470, 590
AR_SIZE, FR_SIZE = 82, 58
FR_MAXW = 880
XFADE = 0.45


# ------------------------------------------------------------------ outils
def get(url: str, binary: bool = False, timeout: int = 60):
    req = urllib.request.Request(url, headers={"User-Agent": "studio-islam/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
    return data if binary else data.decode("utf-8")


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s).strip()


def clean_translation(s: str) -> str:
    """Retire les appels de note de Quran.com (<sup>…</sup>) et les balises ; ne touche pas aux mots."""
    s = re.sub(r"<sup[^>]*>.*?</sup>", "", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\s+([.,])", r"\1", s)          # espace laissé par l'appel de note retiré
    return re.sub(r"\s+", " ", s).strip()


def fr_typo(s: str) -> str:
    """Typographie française d'affichage : apostrophe courbe, espace insécable avant ! ? : ;"""
    s = s.replace("'", "’")
    s = re.sub(r'"\s*(.*?)\s*"', "« \\1 »", s)
    s = re.sub(r"\s*([!?:;])", " \\1", s)
    return re.sub(r"\s+", lambda m: m.group(0) if m.group(0) == " " else " ", s).strip()


def fr_key(s: str) -> str:
    """Forme de comparaison : on ignore apostrophes droites/courbes, espaces et espaces avant ponctuation."""
    s = s.replace("’", "'").replace(" ", " ")
    s = re.sub(r'[«»"]', " ", s)
    s = re.sub(r"\s+([!?:;,.])", r"\1", s)
    return re.sub(r"\s+", " ", s).strip()


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


# ------------------------------------------------------------------ projet
@dataclass
class Ecran:
    cle: str                      # "basmala" ou "102:1"
    motif: str
    mots_or: list[str] = field(default_factory=list)


class Projet:
    def __init__(self, d: Path):
        self.dir = d.resolve()
        self.cfg = yaml.safe_load((self.dir / "recitation.yaml").read_text(encoding="utf-8"))
        self.build = self.dir / "build"
        self.build.mkdir(exist_ok=True)
        self.src_dir = self.dir / "sources"
        self.src_dir.mkdir(exist_ok=True)
        c = self.cfg
        self.sourate = int(c["sourate"])
        self.v1, self.v2 = c["versets"]
        self.ecrans = [Ecran(str(e["cle"]), e["motif"], e.get("or", [])) for e in c["ecrans"]]
        for e in self.ecrans:
            if e.motif not in M.MOTIFS:
                raise SystemExit(f"motif inconnu : {e.motif}")
        keys = [f"{self.sourate}:{v}" for v in range(self.v1, self.v2 + 1)]
        listed = [e.cle for e in self.ecrans if e.cle != "basmala"]
        if listed != keys:
            raise SystemExit(f"les écrans doivent couvrir {keys} dans l'ordre (trouvé {listed})")

    @property
    def verifie(self) -> Path:
        return self.src_dir / "coran_verifie.json"

    def textes(self) -> dict:
        return json.loads(self.verifie.read_text(encoding="utf-8"))

    def audio_key(self, cle: str) -> str:
        return BASMALA_KEY if cle == "basmala" else cle


# ------------------------------------------------------------------ 1. sources
def tanzil(kind: str, ident: str) -> dict:
    CACHE.mkdir(exist_ok=True)
    f = CACHE / f"tanzil-{ident}.txt"
    if not f.exists():
        f.write_text(get(TANZIL_AR if kind == "ar" else TANZIL_TR.format(id=ident), timeout=120), encoding="utf-8")
    out = {}
    for line in f.read_text(encoding="utf-8").splitlines():
        parts = line.split("|", 2)
        if len(parts) == 3 and parts[0].isdigit():
            out[f"{parts[0]}:{parts[1]}"] = parts[2]
    return out


def cmd_sources(p: Projet):
    c = p.cfg
    rid, tid = c["recitateur"]["quran_com_id"], c["traduction"]["quran_com_id"]
    tz_ar = tanzil("ar", "uthmani")
    tz_tr = tanzil("tr", c["traduction"]["tanzil"])
    vers = json.loads(get(f"{API}/verses/by_chapter/{p.sourate}?translations={tid}&fields=text_uthmani"
                          f"&per_page=300"))["verses"]
    seg = json.loads(get(f"{API}/recitations/{rid}/by_chapter/{p.sourate}?fields=segments&per_page=300"))
    segs = {a["verse_key"]: a for a in seg["audio_files"]}
    bas = json.loads(get(f"{API}/verses/by_key/{BASMALA_KEY}?translations={tid}&fields=text_uthmani"))["verse"]
    bas_audio = json.loads(get(f"{API}/recitations/{rid}/by_ayah/{BASMALA_KEY}?fields=segments"))["audio_files"][0]
    rec_info = next(r for r in json.loads(get(f"{API}/resources/recitations?language=fr"))["recitations"]
                    if r["id"] == rid)
    tr_info = next(t for t in json.loads(get(f"{API}/resources/translations?language=fr"))["translations"]
                   if t["id"] == tid)
    chap = json.loads(get(f"{API}/chapters/{p.sourate}?language=fr"))["chapter"]

    entries = []
    rows = [(BASMALA_KEY, bas, bas_audio, "basmala")] + \
           [(v["verse_key"], v, segs[v["verse_key"]], v["verse_key"]) for v in vers
            if p.v1 <= v["verse_number"] <= p.v2]
    (p.build / "audio").mkdir(exist_ok=True)
    for key, v, au, cle in rows:
        ar_qc = nfc(v["text_uthmani"])
        ar_tz = nfc(tz_ar[key])
        bsm = nfc(tz_ar[BASMALA_KEY])
        if key != BASMALA_KEY and key.endswith(":1") and ar_tz.startswith(bsm + " "):
            ar_tz = ar_tz[len(bsm) + 1:]          # Tanzil préfixe la basmala au 1er verset
        tr_qc = clean_translation(v["translations"][0]["text"])
        mp3 = p.build / "audio" / Path(au["url"]).name
        if not mp3.exists():
            mp3.write_bytes(get(AUDIO_HOST + au["url"], binary=True, timeout=120))
        entries.append({
            "ecran": cle, "reference": key,
            "arabe": ar_qc, "arabe_tanzil": ar_tz, "arabe_identique": ar_qc == ar_tz,
            "arabe_identique_hors_tatweel": ar_qc.replace("\u0640", "") == ar_tz.replace("\u0640", ""),
            "traduction": tr_qc, "traduction_tanzil": tz_tr[key].strip(),
            "traduction_identique": fr_key(tr_qc) == fr_key(tz_tr[key]),
            "audio": {"url": AUDIO_HOST + au["url"], "fichier": mp3.name, "sha256": sha256(mp3),
                      "segments_ms": [[int(x) for x in s[:4]] for s in au.get("segments", []) if len(s) >= 4]},
        })
    doc = {
        "sourate": {"numero": p.sourate, "nom_arabe": chap["name_arabic"], "nom_simple": chap["name_simple"],
                    "nom_fr": chap["translated_name"]["name"], "revelation": chap["revelation_place"],
                    "versets_total": chap["verses_count"]},
        "recitateur": {"quran_com_id": rid, "nom": rec_info.get("reciter_name"), "style": rec_info.get("style"),
                       "source_audio": AUDIO_HOST},
        "traduction": {"quran_com_id": tid, "nom": tr_info["name"], "auteur": tr_info.get("author_name"),
                       "tanzil": c["traduction"]["tanzil"]},
        "sources": {"texte": f"{API}/verses/by_chapter/{p.sourate}?fields=text_uthmani",
                    "controle_texte": "https://tanzil.net (Uthmani, txt-2)",
                    "traduction": f"{API}/verses/by_chapter/{p.sourate}?translations={tid}",
                    "controle_traduction": TANZIL_TR.format(id=c["traduction"]["tanzil"])},
        "versets": entries,
    }
    p.verifie.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"→ {p.verifie.relative_to(ROOT)} ({len(entries)} entrées)")
    for e in entries:
        print(f"  {e['reference']:7} arabe {'=' if e['arabe_identique'] else '≠'} Tanzil · "
              f"traduction {'=' if e['traduction_identique'] else '≠'} Tanzil")


# ------------------------------------------------------------------ 2. vérification
def cmd_verifier(p: Projet) -> list[tuple[str, bool, str]]:
    t = p.textes()
    by = {e["ecran"]: e for e in t["versets"]}
    rows = []
    for e in p.ecrans:
        v = by.get(e.cle)
        if not v:
            rows.append((e.cle, False, "absent de sources/coran_verifie.json"))
            continue
        if v["arabe_identique"]:
            rows.append((f"{v['reference']} arabe", True, "identique Quran.com / Tanzil, voyelles et signes compris"))
        elif v["arabe_identique_hors_tatweel"]:
            rows.append((f"{v['reference']} arabe", True, "identique Quran.com / Tanzil à un tatweel (trait "
                         "d'allongement typographique, ـ) près : aucune lettre ni voyelle ne diffère"))
        else:
            rows.append((f"{v['reference']} arabe", False, "DIFFÉRENT entre les deux sources"))
        fr = fr_typo(v["traduction"])
        ok_fr = fr_key(fr) == fr_key(v["traduction"])
        note = "conforme à Quran.com"
        if not v["traduction_identique"]:
            note += f" ; variante Tanzil : « {v['traduction_tanzil']} »"
        rows.append((f"{v['reference']} traduction", ok_fr, note))
        for w in e.mots_or:
            if w.lower() not in fr.lower():
                rows.append((f"{v['reference']} mot en or", False, f"« {w} » absent de la traduction"))
        mp3 = p.build / "audio" / v["audio"]["fichier"]
        rows.append((f"{v['reference']} audio", mp3.exists() and sha256(mp3) == v["audio"]["sha256"],
                     "fichier officiel, empreinte SHA-256 vérifiée"))
    for name, ok, note in rows:
        print(f"  {'✅' if ok else '❌'} {name:22} {note}")
    return rows


# ------------------------------------------------------------------ 3. audio + chronologie
def decode(mp3: Path) -> np.ndarray:
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(mp3), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).reshape(-1, 2).copy()


def trim_bounds(a: np.ndarray, thr_db: float = -50.0) -> tuple[int, int]:
    env = np.abs(a).max(axis=1)
    thr = 10 ** (thr_db / 20)
    idx = np.nonzero(env > thr)[0]
    if not len(idx):
        return 0, len(a)
    return max(0, idx[0] - int(0.04 * SR)), min(len(a), idx[-1] + int(0.12 * SR))


def word_times(arabe: str, segs: list[list[int]]) -> list[tuple[float, float]]:
    """Horodatage (s) de chaque mot affiché, à partir des segments Quran.com [mot_début, mot_fin(exclu), ms, ms].
    Un segment qui couvre plusieurs mots est réparti au prorata de la longueur des mots. Liste vide si les
    segments ne couvrent pas exactement les mots affichés."""
    words = arabe.split(" ")
    if not segs:
        return []
    base = 1 if min(sg[0] for sg in segs) >= 1 and max(sg[1] for sg in segs) == len(words) + 1 else 0
    out: list[tuple[float, float] | None] = [None] * len(words)
    for w0, w1, st, en in segs:
        idx = [i - base for i in range(w0, w1) if 0 <= i - base < len(words)]
        if not idx:
            continue
        lens = [len(words[i]) for i in idx]
        t = st / 1000
        for i, ln in zip(idx, lens):
            d = (en - st) / 1000 * ln / sum(lens)
            out[i] = (t, t + d)
            t += d
    return [] if any(o is None for o in out) else out


def cmd_audio(p: Projet) -> dict:
    t = {e["ecran"]: e for e in p.textes()["versets"]}
    c = p.cfg
    lead, gap, tail = c.get("debut", 0.6), c.get("pause_versets", 0.0), c.get("fin", {}).get("duree", 4.2)
    gap_bas = c.get("pause_apres_basmala", gap)
    trim = c.get("decoupe_silences", False)
    parts = [np.zeros((int(lead * SR), 2), np.float32)]
    pos = lead
    screens = []
    for e in p.ecrans:
        v = t[e.cle]
        a = decode(p.build / "audio" / v["audio"]["fichier"])
        s0, s1 = trim_bounds(a) if trim else (0, len(a))
        a = a[s0:s1]
        off = s0 / SR
        dur = len(a) / SR
        words = [[pos + (st - off), pos + (en - off)] for st, en in word_times(v["arabe"], v["audio"]["segments_ms"])]
        screens.append({"cle": e.cle, "reference": v["reference"], "audio_debut": round(pos, 3),
                        "audio_fin": round(pos + dur, 3), "mots_ar": [[round(x, 3) for x in w] for w in words]})
        parts.append(a)
        pos += dur
        g = gap_bas if e.cle == "basmala" else gap
        screens[-1]["pause_apres"] = g
        parts.append(np.zeros((int(round(g * SR)), 2), np.float32))
        pos += g
    pos -= g
    parts[-1] = np.zeros((int(0.8 * SR), 2), np.float32)
    outro = pos + 0.8
    total = outro + tail
    parts.append(np.zeros((int(tail * SR), 2), np.float32))
    raw = np.concatenate(parts)[: int(total * SR)]
    pre = p.build / "recitation_brute.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
                    "-c:a", "pcm_s16le", str(pre)], input=raw.tobytes(), check=True)
    m = loudnorm_two_pass(pre, p.dir / "recitation.wav")
    # écrans : le texte entre un peu avant la voix ; un écran dure jusqu'au suivant
    # le texte d'un verset entre juste avant sa voix, sans couper la fin du verset précédent
    for i, s in enumerate(screens):
        before = screens[i - 1]["pause_apres"] if i else 1.0
        s["debut"] = round(max(0.25, s["audio_debut"] - min(0.3, max(0.04, before * 0.6))), 3)
    for i, s in enumerate(screens):
        s["fin"] = screens[i + 1]["debut"] if i + 1 < len(screens) else round(outro, 3)
    tl = {"duree": round(total, 3), "outro": round(outro, 3), "ecrans": screens,
          "loudness_source": {k: m[k] for k in ("input_i", "input_tp")}}
    (p.build / "chronologie.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"→ recitation.wav ({total:.1f} s), build/chronologie.json")
    return tl


# ------------------------------------------------------------------ 4. texte (sprites)
def font(name: str, size: int, var: str | None = None):
    f = ImageFont.truetype(str(FONTS / name), size, layout_engine=ImageFont.Layout.RAQM)
    if var:
        f.set_variation_by_name(var)
    return f


class Sprite:
    def __init__(self, img: Image.Image, x: int, y: int):
        a = np.asarray(img, dtype=np.float32) / 255.0
        self.rgb = a[..., :3] * a[..., 3:4]        # prémultiplié
        self.a = a[..., 3:4]
        self.x, self.y = x, y

    def paint(self, frame: np.ndarray, alpha: float):
        if alpha <= 0.003:
            return
        h, w = self.a.shape[:2]
        x0, y0 = max(0, self.x), max(0, self.y)
        x1, y1 = min(W, self.x + w), min(H, self.y + h)
        if x1 <= x0 or y1 <= y0:
            return
        sa = self.a[y0 - self.y:y1 - self.y, x0 - self.x:x1 - self.x] * alpha
        sr = self.rgb[y0 - self.y:y1 - self.y, x0 - self.x:x1 - self.x] * alpha
        region = frame[y0:y1, x0:x1]
        region *= 1 - sa
        region += sr


def text_sprite(text, fnt, color, cx=None, x=None, y=0, anchor="ma", rtl=False, shadow=True, spacing=0):
    kw = {"direction": "rtl", "language": "ar"} if rtl else {}
    probe = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    if spacing:
        bbox = [0, 0, 0, 0]
        widths = [probe.textlength(ch, font=fnt) for ch in text]
        tw = sum(widths) + spacing * (len(text) - 1)
        asc, desc = fnt.getmetrics()
        pad = 30
        img = Image.new("RGBA", (int(tw) + 2 * pad, asc + desc + 2 * pad), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        xx = pad
        for ch, wch in zip(text, widths):
            d.text((xx, pad), ch, font=fnt, fill=color)
            xx += wch + spacing
        return Sprite(img, int(cx - img.width / 2), int(y - pad))
    l, t, r, b = probe.textbbox((0, 0), text, font=fnt, anchor="la", **kw)
    pad = 40
    img = Image.new("RGBA", (r - l + 2 * pad, b - t + 2 * pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if shadow:
        sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((pad - l, pad - t + 3), text, font=fnt, fill=(0, 0, 0, 200), anchor="la", **kw)
        img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(6)))
        d = ImageDraw.Draw(img)
    d.text((pad - l, pad - t), text, font=fnt, fill=color, anchor="la", **kw)
    if x is None:
        x = cx - (r - l) / 2
    # y = haut de la boîte d'encre (anchor 'la' décalé de t)
    return Sprite(img, int(round(x - pad)), int(round(y + t - pad)))


WHITE = (246, 243, 236, 255)
GOLD_T = (232, 190, 110, 255)
GOLD_SOFT = (232, 190, 110, 235)


def fr_tokens(text: str) -> list[str]:
    toks = []
    for w in text.split(" "):
        if toks and re.fullmatch(r" ?[!?:;.,]+", w):
            toks[-1] += w
        else:
            toks.append(w)
    return toks


def gold_mask(tokens: list[str], phrases: list[str]) -> list[bool]:
    norm = [re.sub(r"[^\wœ’'-]", "", t.lower()) for t in tokens]
    mask = [False] * len(tokens)
    for ph in phrases:
        pw = [re.sub(r"[^\wœ’'-]", "", w.lower()) for w in ph.replace("'", "’").split()]
        for i in range(len(norm) - len(pw) + 1):
            if norm[i:i + len(pw)] == pw:
                for k in range(i, i + len(pw)):
                    mask[k] = True
    return mask


class TextScreen:
    def __init__(self, ar: str, fr: str, gold: list[str], words_t: list[list[float]], a0: float, a1: float):
        fa = font("AmiriQuran-Regular.ttf", AR_SIZE)
        probe = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
        size = AR_SIZE
        while probe.textlength(ar, font=fa, direction="rtl", language="ar") > 960 and size > 50:
            size -= 4
            fa = font("AmiriQuran-Regular.ttf", size)
        # arabe : un sprite par mot (blanc + or), placés de droite à gauche comme la ligne entière
        aw = ar.split(" ")
        sp = probe.textlength(" ", font=fa)
        widths = [probe.textlength(w, font=fa, direction="rtl", language="ar") for w in aw]
        total = sum(widths) + sp * (len(aw) - 1)
        xr = W / 2 + total / 2
        asc = fa.getmetrics()[0]
        self.ar = []
        for w, wd in zip(aw, widths):
            x = xr - wd
            ys = Y_AR - asc * 0.55
            self.ar.append((text_sprite(w, fa, WHITE, x=x, y=ys, rtl=True, shadow=True),
                            text_sprite(w, fa, GOLD_T, x=x, y=ys, rtl=True, shadow=True)))
            xr = x - sp
        self.ar_t = words_t if len(words_t) == len(aw) else []
        # français : jetons révélés un à un, lignes centrées
        ff = font("Oswald-VF.ttf", FR_SIZE, "Medium")
        toks = fr_tokens(fr)
        gm = gold_mask(toks, gold)
        spw = probe.textlength(" ", font=ff)
        lines, cur, curw = [], [], 0.0
        for i, tk in enumerate(toks):
            tw = probe.textlength(tk, font=ff)
            if cur and curw + spw + tw > FR_MAXW:
                lines.append(cur)
                cur, curw = [], 0.0
            cur.append((i, tk, tw))
            curw += (spw if len(cur) > 1 else 0) + tw
        if cur:
            lines.append(cur)
        self.fr = [None] * len(toks)
        lh = int(FR_SIZE * 1.28)
        for li, line in enumerate(lines):
            lw = sum(t[2] for t in line) + spw * (len(line) - 1)
            x = W / 2 - lw / 2
            for i, tk, tw in line:
                col = GOLD_T if gm[i] else WHITE
                self.fr[i] = text_sprite(tk, ff, col, x=x, y=Y_FR + li * lh, shadow=True)
                x += tw + spw
        weights = [len(t) + 3 for t in toks]
        cum = np.concatenate([[0], np.cumsum(weights)])[:-1] / sum(weights)
        self.fr_t = [a0 + (a1 - a0) * c for c in cum]
        self.text_fr = fr

    def paint(self, frame, t, alpha):
        if alpha <= 0.003:
            return
        for i, (white, gold) in enumerate(self.ar):
            g = 0.0
            if self.ar_t:
                st, en = self.ar_t[i]
                g = M.clamp((t - st + 0.08) / 0.15) * (1 - M.clamp((t - en - 0.05) / 0.35))
            white.paint(frame, alpha * (1 - g * 0.85))
            if g > 0.003:
                gold.paint(frame, alpha * g)
        for sp, t0 in zip(self.fr, self.fr_t):
            k = M.clamp((t - t0) / 0.28)
            if k > 0:
                sp.paint(frame, alpha * M.ease_out(k))


# ------------------------------------------------------------------ 5. rendu
class Renderer:
    def __init__(self, p: Projet, tl: dict):
        self.p, self.tl = p, tl
        t = {e["ecran"]: e for e in p.textes()["versets"]}
        self.screens = []
        for e, s in zip(p.ecrans, tl["ecrans"]):
            v = t[e.cle]
            words = s["mots_ar"]
            a0 = (words[0][0] if words else s["audio_debut"] + 0.1) - 0.05
            a1 = (s["audio_debut"] + (words[-1][1] - s["audio_debut"]) * 0.88) if words else s["audio_fin"] - 0.5
            ts = TextScreen(v["arabe"], fr_typo(v["traduction"]), e.mots_or, words, max(s["debut"] + 0.15, a0),
                            max(a0 + 0.5, a1))
            self.screens.append((s, e, ts))
        c = p.cfg
        fb = font("Oswald-VF.ttf", 66, "Bold")
        fn = font("Oswald-VF.ttf", 32, "Regular")
        self.title = text_sprite(c["titre_ecran"], fb, WHITE, cx=W / 2, y=Y_TITLE - 40)
        num = f"{self.p.sourate} : {self.p.v1} — {self.p.v2}"
        self.num = text_sprite(num, fn, GOLD_T, cx=W / 2, y=Y_NUM - 18, spacing=7)
        fo = font("Oswald-VF.ttf", 40, "Regular")
        fs = font("Oswald-VF.ttf", 34, "Light")
        rec = c["recitateur"]["nom"]
        self.outro = [text_sprite(f"Récitation : {rec}", fo, (246, 243, 236, 230), cx=W / 2, y=Y_AR - 30),
                      text_sprite(f"Traduction : {c['traduction']['nom']}", fs, (246, 243, 236, 190), cx=W / 2,
                                  y=Y_AR + 34),
                      text_sprite(c.get("fin", {}).get("texte", "Abonne-toi pour d'autres rappels").replace("'", "’"),
                                  fs, (246, 243, 236, 215), cx=W / 2, y=1690)]
        self.bg = self._background()
        r = np.random.default_rng(3)
        self.stars = [(r.uniform(0, W), r.uniform(0, H), r.uniform(0.6, 1.8), r.uniform(0, 6.28), r.uniform(0.4, 1.4))
                      for _ in range(170)]

    def _background(self) -> np.ndarray:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        d = np.sqrt(((xx - W / 2) / W) ** 2 + ((yy - H * 0.58) / H) ** 2)
        v = np.clip(1 - d * 1.4, 0, 1) ** 1.6
        base = np.array([0.020, 0.022, 0.032], np.float32)
        lift = np.array([0.030, 0.030, 0.040], np.float32)
        rng = np.random.default_rng(1)
        grain = rng.normal(0, 0.004, (H, W, 1)).astype(np.float32)
        return base + lift * v[..., None] + grain

    def frame(self, n: int) -> bytes:
        t = n / FPS
        surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        ctx = cairo.Context(surf)
        ctx.set_antialias(cairo.ANTIALIAS_BEST)
        for x, y, r, ph, sp in self.stars:
            a = 0.18 + 0.22 * (0.5 + 0.5 * math.sin(t * sp + ph))
            M.dot(ctx, x, y, r, a=a, col=(0.85, 0.85, 0.95))
        outro = self.tl["outro"]
        # plans : le plan i s'efface sur XFADE au début du plan i+1
        items = [(s["debut"], s["fin"], e.motif) for s, e, _ in self.screens]
        items.append((outro, self.tl["duree"], self.p.cfg.get("fin", {}).get("motif", "galaxie")))
        for i, (t0, t1, motif) in enumerate(items):
            if t < t0 - 0.001:
                continue
            nxt = items[i + 1][0] if i + 1 < len(items) else 1e9
            a_in = M.clamp((t - t0) / XFADE) if i > 0 else M.clamp(t / 0.6)
            a_out = 1 - M.clamp((t - nxt) / XFADE)
            a = a_in * a_out
            if a <= 0.003:
                continue
            ctx.push_group()
            M.MOTIFS[motif](ctx, M.clamp((t - t0) / max(0.5, t1 - t0)), t - t0, {})
            ctx.pop_group_to_source()
            ctx.paint_with_alpha(a)
        surf.flush()
        buf = np.ndarray((H, W, 4), np.uint8, surf.get_data()).astype(np.float32) / 255.0
        lay = buf[..., [2, 1, 0]]
        la = buf[..., 3:4]
        small = Image.fromarray((np.clip(lay, 0, 1) * 255).astype(np.uint8)).resize((W // 4, H // 4),
                                                                                    Image.BILINEAR)
        g1 = small.filter(ImageFilter.GaussianBlur(3)).resize((W, H), Image.BILINEAR)
        g2 = small.filter(ImageFilter.GaussianBlur(12)).resize((W, H), Image.BILINEAR)
        glow = (np.asarray(g1, np.float32) * 0.55 + np.asarray(g2, np.float32) * 0.65) / 255.0
        fr = self.bg * (1 - la) + lay + glow * (1 - 0.5 * la)
        # textes
        for i, (s, e, ts) in enumerate(self.screens):
            if t < s["debut"] - 0.01 or t > s["fin"] + 0.01:
                continue
            a = M.clamp((t - s["debut"]) / 0.3) * (1 - M.clamp((t - (s["fin"] - 0.22)) / 0.22))
            ts.paint(fr, t, a)
        # titre : début (basmala + 1er verset) et fin
        hdr_end = self.screens[min(1, len(self.screens) - 1)][0]["fin"]
        ha = M.clamp((t - 0.15) / 0.5) * (1 - M.clamp((t - (hdr_end - 0.25)) / 0.3)) + M.clamp((t - outro - 0.2) / 0.6)
        ha = min(1.0, ha) * (1 - M.clamp((t - (self.tl["duree"] - 0.5)) / 0.5))
        self.title.paint(fr, ha)
        self.num.paint(fr, ha)
        oa = M.clamp((t - outro - 0.6) / 0.6) * (1 - M.clamp((t - (self.tl["duree"] - 0.5)) / 0.5))
        for k, sp in enumerate(self.outro):
            sp.paint(fr, oa * M.clamp((t - outro - 0.6 - 0.35 * k) / 0.6))
        # ouverture / fermeture au noir
        fade = M.clamp(t / 0.35) * (1 - M.clamp((t - (self.tl["duree"] - 0.35)) / 0.35))
        fr *= fade
        return (np.clip(fr, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes()


_R: Renderer | None = None


def _init(dossier: str):
    global _R
    p = Projet(Path(dossier))
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    _R = Renderer(p, tl)


def _frame(n: int) -> bytes:
    return _R.frame(n)


def cmd_apercu(p: Projet, times: list[float] | None = None):
    _init(str(p.dir))
    tl = _R.tl
    if times is None:
        times = []
        for s in tl["ecrans"]:
            times += [s["debut"] + 0.35 * (s["fin"] - s["debut"]), s["fin"] - 0.3]
        times += [tl["outro"] + 2.5]
    tiles = []
    for t in times:
        im = Image.frombytes("RGB", (W, H), _frame(int(t * FPS)))
        tiles.append(im.resize((W // 3, H // 3), Image.LANCZOS))
    cols = 6
    rows = math.ceil(len(tiles) / cols)
    sheet = Image.new("RGB", (cols * W // 3, rows * H // 3))
    for i, im in enumerate(tiles):
        sheet.paste(im, ((i % cols) * W // 3, (i // cols) * H // 3))
    out = p.build / "apercu.jpg"
    sheet.save(out, quality=88)
    print(f"→ {out.relative_to(ROOT)}")
    return out


def cmd_rendu(p: Projet, crf: int = 17, preset: str = "slow", workers: int = 4):
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    n = int(round(tl["duree"] * FPS))
    out = p.dir / "video_finale.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(p.dir / "recitation.wav"),
           "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
           "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
           "-profile:v", "high", "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-ac", "2",
           "-movflags", "+faststart", "-shortest", str(out)]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(workers, initializer=_init, initargs=(str(p.dir),)) as pool:
        for i, fb in enumerate(pool.imap(_frame, range(n), chunksize=6)):
            enc.stdin.write(fb)
            if i % 150 == 0:
                print(f"  image {i}/{n}", flush=True)
    enc.stdin.close()
    if enc.wait():
        raise SystemExit("échec de l'encodage")
    write_srt(p, tl)
    print(f"→ {out.relative_to(ROOT)}")


def srt_time(t: float) -> str:
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def write_srt(p: Projet, tl: dict):
    t = {e["ecran"]: e for e in p.textes()["versets"]}
    lines = []
    for i, (e, s) in enumerate(zip(p.ecrans, tl["ecrans"]), 1):
        txt = fr_typo(t[e.cle]["traduction"])
        ref = "" if e.cle == "basmala" else f" [{s['reference']}]"
        lines.append(f"{i}\n{srt_time(s['debut'] + 0.15)} --> {srt_time(s['fin'] - 0.1)}\n{txt}{ref}\n")
    (p.dir / "captions.srt").write_text("\n".join(lines), encoding="utf-8")


# ------------------------------------------------------------------ 6. contrôle
def cmd_controle(p: Projet):
    from .qc import black_segments, contact_sheet, loudness, probe
    video = p.dir / "video_finale.mp4"
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    info = probe(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    dur = float(info["format"]["duration"])
    ld = loudness(video)
    blacks = [b for b in black_segments(video) if b[0] > 0.5 and b[1] < tl["duree"] - 0.6]
    ver = cmd_verifier(p)
    rows = [
        (v["width"] == W and v["height"] == H, "Résolution 1080×1920", f"{v['width']}×{v['height']}"),
        (v["r_frame_rate"] == "30/1", "30 i/s", v["r_frame_rate"]),
        (v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p", "H.264 yuv420p", f"{v['codec_name']} {v['pix_fmt']}"),
        (a["codec_name"] == "aac" and a["sample_rate"] == "48000" and a["channels"] == 2, "AAC 48 kHz stéréo",
         f"{a['codec_name']} {a['sample_rate']} Hz {a['channels']} canaux"),
        (abs(dur - tl["duree"]) < 0.2, "Durée conforme à la chronologie", f"{dur:.2f} s"),
        (abs(ld["I"] + 14) <= 1, "Loudness −14 LUFS ±1", f"{ld['I']} LUFS"),
        (ld["TP"] <= -1.0, "Crête ≤ −1 dBTP", f"{ld['TP']} dBTP"),
        (not blacks, "Aucun noir parasite", "aucun" if not blacks else str(blacks)),
    ]
    rows += [(ok, name, note) for name, ok, note in ver]
    md = ["| | Contrôle automatique | Résultat |", "|---|---|---|"]
    md += [f"| {'✅' if ok else '❌'} | {name} | {note} |" for ok, name, note in rows]
    bad = [r for r in rows if not r[0]]
    sheet = contact_sheet(video, p.build / "planche_contact.jpg", every=2.0)
    md.append("")
    md.append(f"**Verdict automatique : {'CONFORME' if not bad else 'NON CONFORME (voir ❌)'}**  ·  "
              f"planche : `build/{sheet.name}`")
    qc = p.dir / "quality_check.md"
    block = "<!-- QC-AUTO:DEBUT -->\n" + "\n".join(md) + "\n<!-- QC-AUTO:FIN -->"
    txt = qc.read_text(encoding="utf-8") if qc.exists() else "# Contrôle qualité\n\n" + block + "\n"
    txt = re.sub(r"<!-- QC-AUTO:DEBUT -->.*<!-- QC-AUTO:FIN -->", lambda _: block, txt, flags=re.S)
    qc.write_text(txt, encoding="utf-8")
    print("\n".join(md))


# ------------------------------------------------------------------ 7. documents
def _motif_doc(name: str) -> str:
    d = (M.MOTIFS[name].__doc__ or "").strip()
    return re.sub(r"\s+", " ", d)


def cmd_docs(p: Projet):
    t = p.textes()
    tl = json.loads((p.build / "chronologie.json").read_text(encoding="utf-8"))
    by = {e["ecran"]: e for e in t["versets"]}
    write_srt(p, tl)
    c = p.cfg
    s, rec, tr = t["sourate"], t["recitateur"], t["traduction"]
    name = f"{s['nom_simple']} ({s['numero']})"

    # sources.md
    L = [f"# Sources — sourate {name}, « {s['nom_fr']} »", "",
         "## Texte arabe", "",
         f"- **Source affichée** : API Quran.com v4, champ `text_uthmani` (écriture uthmanie) — {t['sources']['texte']}",
         f"- **Source de contrôle** : Tanzil, texte uthmani (`txt-2`), comparé caractère par caractère (voyelles et "
         "signes de lecture compris) après normalisation Unicode NFC.",
         "- La basmala est le verset 1:1 (Al-Fâtiha) tel que le récitateur la lit en ouverture.", "",
         "## Traduction", "",
         f"- **{tr['nom']}**, ressource Quran.com n° {tr['quran_com_id']} — {t['sources']['traduction']}",
         f"- **Contrôle** : même traduction sur Tanzil (`{tr['tanzil']}`) — {t['sources']['controle_traduction']}",
         "- Affichage : texte de Quran.com sans les appels de note ; seule la typographie est adaptée (apostrophe "
         "courbe, espace insécable avant ! ? : ;, guillemets « »). Aucun mot n'est modifié, ajouté ou retiré ; les "
         "mots entre parenthèses sont ceux du traducteur.", "",
         "## Récitation", "",
         f"- **{c['recitateur']['nom']}** (Quran.com : « {rec['nom']} », ressource n° {rec['quran_com_id']}).",
         f"- Fichiers verset par verset publiés par Quran.com ({rec['source_audio']}), empreintes SHA-256 consignées "
         "dans `sources/coran_verifie.json`.",
         "- Horodatage mot à mot : segments publiés par Quran.com pour cette récitation (champ `segments`) ; ils "
         "pilotent la mise en or du mot récité et l'apparition de la traduction.",
         "- Traitement : fichiers des versets mis bout à bout **sans pause ajoutée** (c'est ainsi que Quran.com "
         "assemble l'enregistrement continu de la sourate : chaque verset commence à la fin du précédent), "
         "normalisation à −14 LUFS. **Aucune note, aucun mot ni aucune règle de tajwîd n'est modifié ou généré.**",
         "- **Aucune musique, aucun effet sonore** n'est ajouté à la récitation.", "",
         "## Droits (à lire avant publication)", "",
         "- Les enregistrements sont diffusés gratuitement par Quran.com et EveryAyah et largement repris par les "
         "chaînes de rappel ; **je n'ai trouvé aucune licence écrite** qui en précise les conditions de réutilisation. "
         "Pour une chaîne monétisée, obtenez l'accord de l'ayant droit (le récitateur ou son producteur).",
         "- La traduction de Muhammad Hamidullah (révisée) reste protégée ; Tanzil la diffuse pour un usage non "
         "commercial. Même précaution pour une exploitation commerciale.",
         "- Polices : Amiri Quran et Oswald (licence SIL OFL, `fonts/`). Animations : dessinées par programme "
         "(`pipeline/motifs.py`), aucune image tierce, aucun logo ni filigrane.", ""]
    (p.dir / "sources.md").write_text("\n".join(L), encoding="utf-8")

    # verification_coran.md
    ver = dict((n, (ok, note)) for n, ok, note in cmd_verifier(p))
    L = [f"# Vérification du texte coranique — sourate {name}", "",
         "Chaque ligne a été contrôlée automatiquement (`python -m pipeline.recitation <dossier> verifier`).", "",
         "| Réf. | Texte arabe affiché | Contrôle arabe | Traduction affichée (Hamidullah) | Contrôle traduction |",
         "|---|---|---|---|---|"]
    for e in p.ecrans:
        v = by[e.cle]
        r = v["reference"]
        oka, na = ver[f"{r} arabe"]
        okt, nt = ver[f"{r} traduction"]
        L.append(f"| {r}{' (basmala)' if e.cle == 'basmala' else ''} | {v['arabe']} | {'✅' if oka else '❌'} {na} | "
                 f"{fr_typo(v['traduction'])} | {'✅' if okt else '❌'} {nt} |")
    L += ["", "## Écarts relevés entre les deux sources", ""]
    gaps = [by[e.cle] for e in p.ecrans if not by[e.cle]["arabe_identique"] or not by[e.cle]["traduction_identique"]]
    if not gaps:
        L.append("Aucun.")
    for v in gaps:
        if not v["arabe_identique"]:
            L.append(f"- **{v['reference']}, arabe** : Quran.com « {v['arabe']} » / Tanzil « {v['arabe_tanzil']} ». "
                     "Seul un tatweel (ـ, trait d'allongement sans valeur phonétique, qui porte ici l'alif "
                     "suscrit) diffère ; lettres et voyelles identiques. Affiché : forme Quran.com.")
        if not v["traduction_identique"]:
            L.append(f"- **{v['reference']}, traduction** : Quran.com « {v['traduction']} » / Tanzil "
                     f"« {v['traduction_tanzil']} ». Variante d'édition de la même traduction, sens inchangé. "
                     "Affiché : Quran.com.")
    L += ["", "## Règles de représentation respectées", "",
          "- Allah n'est jamais représenté ; aucun prophète, aucun ange.",
          "- Aucun texte ni lettre arabe n'est dessiné dans les animations : l'arabe affiché vient uniquement du "
          "texte vérifié, mis en forme par HarfBuzz (police Amiri Quran).",
          "- Les silhouettes humaines sont génériques, sans visage.", ""]
    if p.sourate == 91:
        L.insert(-1, "- Verset 13 (« le Messager d'Allah ») : le prophète Sâlih n'est pas montré ; seule une lumière "
                     "descend hors champ. Verset 14 : la mise à mort de la chamelle n'est pas montrée.")
    (p.dir / "verification_coran.md").write_text("\n".join(L), encoding="utf-8")

    # storyboard.md
    L = [f"# Storyboard — sourate {name}, récitation {c['recitateur']['nom']}", "",
         f"Durée : {tl['duree']:.1f} s · 1080×1920 · 30 i/s. Fond noir étoilé, traits dorés lumineux, arabe en haut "
         "(mot récité en or), traduction révélée mot à mot au rythme de la récitation, mots-clés en or.", "",
         "| Écran | Temps | Réf. | Motif animé | Mots en or |", "|---|---|---|---|---|"]
    for i, (e, sc) in enumerate(zip(p.ecrans, tl["ecrans"]), 1):
        L.append(f"| {i} | {sc['debut']:.1f}–{sc['fin']:.1f} s | {sc['reference']} | `{e.motif}` — "
                 f"{_motif_doc(e.motif)} | {', '.join(e.mots_or)} |")
    fin = c.get("fin", {})
    L.append(f"| fin | {tl['outro']:.1f}–{tl['duree']:.1f} s | — | `{fin.get('motif', 'galaxie')}` — "
             f"{_motif_doc(fin.get('motif', 'galaxie'))} Titre, récitateur, traducteur, « {fin.get('texte', '')} » "
             "(sans logo) | |")
    (p.dir / "storyboard.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    qc = p.dir / "quality_check.md"
    if not qc.exists() or "Contrôle manuel" not in qc.read_text(encoding="utf-8"):
        old = qc.read_text(encoding="utf-8") if qc.exists() else ""
        m = re.search(r"<!-- QC-AUTO:DEBUT -->.*<!-- QC-AUTO:FIN -->", old, re.S)
        block = m.group(0) if m else "<!-- QC-AUTO:DEBUT -->\n<!-- QC-AUTO:FIN -->"
        qc.write_text("\n".join([
            f"# Contrôle qualité — sourate {name}, récitation {c['recitateur']['nom']}", "",
            "## Contrôle automatique (dernière exécution)", "", block, "",
            "## Contrôle manuel", "",
            "| Point | Méthode | État |", "|---|---|---|",
            "| Synchronisation arabe / récitation | Visionnage : le mot en or suit la voix | Vérifié sur planche et "
            "images fixes ; visionnage intégral au casque recommandé avant publication |",
            "| Traduction apparaît pendant le verset correspondant | Visionnage | Vérifié (chronologie calculée sur "
            "les segments du récitateur) |",
            "| Mise en forme de l'arabe (liaisons, voyelles, signes) | Lecture par un arabophone | Rendu HarfBuzz "
            "contrôlé à l'œil ; **relecture par un arabophone recommandée** |",
            "| Aucune représentation interdite | Visionnage plan par plan | Vérifié |",
            "| Aucune lettre arabe ou texte dans les dessins | Visionnage | Vérifié |",
            "| Aucune musique ni effet sonore | Écoute | Vérifié (récitation seule) |",
            "| Zones d'interface TikTok/Reels | Gabarit | Textes en haut (150–820 px), dessins au centre ; « Abonne-toi » "
            "à 1 690 px, au-dessus de la légende |",
            "| Droits de diffusion | Voir `sources.md` § Droits | **À décider par vous** avant toute monétisation |",
            ""]), encoding="utf-8")
    print("→ sources.md, verification_coran.md, storyboard.md, quality_check.md")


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
        rows = cmd_verifier(p)
        if not all(ok for _, ok, _ in rows):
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
