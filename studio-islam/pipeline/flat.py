"""Rendu « explication illustrée » : aplats sur papier beige, silhouettes sans visage, cartes, étiquettes.

Tout est dessiné par programme (cairo) ; les textes sont composés par Pillow + HarfBuzz (arabe compris) puis
posés comme images. Aucune image tierce, aucun logo. Les scènes sont pilotées par la chronologie de la voix.
"""
from __future__ import annotations

import math
import re
from contextlib import contextmanager
from functools import lru_cache

import cairo
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from .recitation import FONTS, H, W

# ------------------------------------------------------------------ palette (0–1)
PAPER = (0.925, 0.886, 0.806)
PAPER_EDGE = (0.80, 0.735, 0.62)
INK = (0.165, 0.145, 0.135)
NAVY = (0.192, 0.243, 0.373)
BRICK = (0.702, 0.290, 0.204)
SAND = (0.855, 0.765, 0.600)
SAND2 = (0.800, 0.690, 0.505)
SAND_LINE = (0.690, 0.575, 0.400)
CARD = (0.978, 0.962, 0.930)
CARD_EDGE = (0.770, 0.710, 0.600)
OLIVE = (0.455, 0.490, 0.330)
OLIVE2 = (0.380, 0.420, 0.270)
BARK = (0.420, 0.310, 0.230)
TAGBG = (0.215, 0.185, 0.165)
WOOL = (0.975, 0.960, 0.925)
GY = 1130            # ligne d'horizon (sol)
SUB_Y = 1360         # centre de la boîte de sous-titres
SUB_W = 840
SUB_SIZE = 46


def c255(c, a=1.0):
    return tuple(int(round(v * 255)) for v in c) + (int(round(a * 255)),)


# ------------------------------------------------------------------ animation
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def eo(x):  # ease-out cubic
    x = clamp(x)
    return 1 - (1 - x) ** 3


def eio(x):
    x = clamp(x)
    return 3 * x * x - 2 * x * x * x


def back(x, k=1.7):
    x = clamp(x)
    return 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2


def pop(t, t0, d=0.38, t1=None, out=0.25):
    """(alpha, échelle) d'un élément qui apparaît à t0 (et disparaît à t1)."""
    if t < t0:
        return 0.0, 0.86
    k = (t - t0) / d
    a = clamp(k * 1.6)
    s = 0.86 + 0.14 * back(k)
    if t1 is not None and t > t1:
        a *= 1 - clamp((t - t1) / out)
    return a, s


def fade(t, t0, d=0.3, t1=None, out=0.3):
    a = clamp((t - t0) / d)
    if t1 is not None:
        a *= 1 - clamp((t - t1) / out)
    return a


# ------------------------------------------------------------------ textes
@lru_cache(None)
def F(name: str, size: int, var: str | None = None):
    f = ImageFont.truetype(str(FONTS / name), size, layout_engine=ImageFont.Layout.RAQM)
    if var:
        f.set_variation_by_name(var)
    return f


FONT = {
    "titre": ("Oswald-VF.ttf", "Bold"), "titre_m": ("Oswald-VF.ttf", "SemiBold"),
    "mono": ("IBMPlexMono-SemiBold.ttf", None), "sous": ("Poppins-SemiBold.ttf", None),
    "sous_b": ("Poppins-Bold.ttf", None), "coran": ("AmiriQuran-Regular.ttf", None),
    "ar": ("Amiri-Regular.ttf", None), "ar_b": ("Amiri-Bold.ttf", None),
}


def font(kind: str, size: int):
    name, var = FONT[kind]
    return F(name, size, var)


class Txt:
    """Ligne de texte (éventuellement multicolore, multipolice) prête à poser, centrée sur (cx, cy).
    runs : [(texte, couleur)] ou [(texte, couleur, police)]."""

    def __init__(self, runs, fnt, rtl=False, spacing=0.0):
        kw = {"direction": "rtl", "language": "ar"} if rtl else {}
        probe = ImageDraw.Draw(Image.new("RGBA", (4, 4)))
        asc, desc = fnt.getmetrics()
        pieces, x = [], 0.0
        bl, bt, br, bb = 0, 0, 0, asc + desc
        for run in runs:
            text, col = run[0], run[1]
            f = run[2] if len(run) > 2 else fnt
            chunks = list(text) if spacing else [text]
            for ch in chunks:
                l, t, r, b = probe.textbbox((x, asc), ch, font=f, anchor="ls", **kw)
                bl, bt, br, bb = min(bl, l), min(bt, t), max(br, r), max(bb, b)
                pieces.append((x, ch, col, f))
                adv = probe.textlength(ch, font=f, **kw)
                x = (max(x + adv, r + 4) if f is not fnt and not spacing else x + adv) + spacing
        if spacing:
            x -= spacing
        # encre (pour centrer verticalement) : police principale
        full = "".join(r[0] for r in runs)
        l, t, r, b = probe.textbbox((0, 0), full, font=fnt, anchor="la", **kw)
        self.ink = (t, b)
        pad = 6
        left, top = int(math.floor(bl)), int(math.floor(bt))
        img = Image.new("RGBA", (int(math.ceil(max(br, x))) - left + 2 * pad, int(math.ceil(bb)) - top + 2 * pad),
                        (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        for px, text, col, f in pieces:
            d.text((pad - left + px, pad - top + asc), text, font=f, fill=col, anchor="ls", **kw)
        self.w, self.h = x, asc + desc
        self.ox, self.oy = pad - left, pad - top
        a = np.asarray(img, np.float32) / 255.0
        pm = a[..., :3] * a[..., 3:4]
        bgra = np.empty(a.shape, np.uint8)
        bgra[..., 0] = (pm[..., 2] * 255 + 0.5).astype(np.uint8)
        bgra[..., 1] = (pm[..., 1] * 255 + 0.5).astype(np.uint8)
        bgra[..., 2] = (pm[..., 0] * 255 + 0.5).astype(np.uint8)
        bgra[..., 3] = (a[..., 3] * 255 + 0.5).astype(np.uint8)
        self._data = bytearray(bgra.tobytes())
        self.surf = cairo.ImageSurface.create_for_data(self._data, cairo.FORMAT_ARGB32, img.width, img.height,
                                                       img.width * 4)

    def draw(self, ctx, cx, cy, a=1.0, s=1.0, rot=0.0, align="c", valign="ink"):
        if a <= 0.003:
            return
        ctx.save()
        ctx.translate(cx, cy)
        if rot:
            ctx.rotate(rot)
        if s != 1:
            ctx.scale(s, s)
        x = -self.w / 2 if align == "c" else (0 if align == "l" else -self.w)
        yc = (self.ink[0] + self.ink[1]) / 2 if valign == "ink" else self.h / 2
        ctx.set_source_surface(self.surf, x - self.ox, -yc - self.oy)
        ctx.paint_with_alpha(a)
        ctx.restore()


@lru_cache(4096)
def T(text: str, kind: str, size: int, col=INK, spacing: float = 0.0, rtl: bool = False) -> Txt:
    return Txt([(text, c255(col))], font(kind, size), rtl=rtl, spacing=spacing)


@lru_cache(None)
def AR(text: str, kind: str = "coran", size: int = 72, maxw: int = 820, col=INK) -> list[Txt]:
    """Texte arabe, réduit puis coupé en lignes (de droite à gauche) pour tenir dans maxw."""
    probe = ImageDraw.Draw(Image.new("RGBA", (4, 4)))
    kw = {"direction": "rtl", "language": "ar"}
    while size > 46 and probe.textlength(text, font=font(kind, size), **kw) > maxw:
        size -= 2
    f = font(kind, size)
    words, lines, cur = text.split(" "), [], []
    for w in words:
        test = " ".join(cur + [w])
        if cur and probe.textlength(test, font=f, **kw) > maxw:
            lines.append(" ".join(cur)); cur = [w]
        else:
            cur.append(w)
    lines.append(" ".join(cur))
    return [Txt([(ln, c255(col))], f, rtl=True) for ln in lines]


def draw_ar(ctx, lines: list[Txt], cx, cy, a=1.0, s=1.0, lh=None):
    lh = lh or lines[0].h * 0.92
    y0 = cy - lh * (len(lines) - 1) / 2
    for i, ln in enumerate(lines):
        ln.draw(ctx, cx, y0 + i * lh, a, s)


# ------------------------------------------------------------------ sous-titres
_probe = ImageDraw.Draw(Image.new("RGBA", (4, 4)))


def _norm_tok(w):
    return re.sub(r"[^\wœæ’-]", "", w.lower().replace("'", "’"))


def color_mask(tokens, phrases):
    norm = [_norm_tok(t) for t in tokens]
    mask = [False] * len(tokens)
    for ph in phrases:
        pw = [_norm_tok(w) for w in ph.split()]
        for i in range(len(norm) - len(pw) + 1):
            if norm[i:i + len(pw)] == pw:
                for k in range(i, i + len(pw)):
                    mask[k] = True
    return mask


def wrap(tokens, fnt, maxw):
    sp = _probe.textlength(" ", font=fnt)
    lines, cur, cw = [], [], 0.0
    for i, tk in enumerate(tokens):
        tw = _probe.textlength(tk, font=fnt)
        if cur and cw + sp + tw > maxw:
            lines.append(cur); cur, cw = [], 0.0
        cur.append(i)
        cw += (sp if len(cur) > 1 else 0) + tw
    if cur:
        lines.append(cur)
    # équilibre deux lignes : déplace des mots tant que la 1re est nettement plus longue
    if len(lines) == 2:
        def width(ix):
            return _probe.textlength(" ".join(tokens[i] for i in ix), font=fnt)
        while len(lines[0]) > 1 and width(lines[0][:-1]) > width([lines[0][-1]] + lines[1]):
            lines[1].insert(0, lines[0].pop())
    return lines


def fit_lines(text: str) -> int:
    return len(wrap(text.split(), font("sous", SUB_SIZE), SUB_W - 70))


class Subtitle:
    def __init__(self, text, colored, recitation=False):
        fnt = font("sous", SUB_SIZE)
        toks = text.split()
        mask = color_mask(toks, colored)
        lines = wrap(toks, fnt, SUB_W - 70)
        self.lines = []
        for ln in lines:
            runs = []
            for j, i in enumerate(ln):
                col = c255(BRICK) if mask[i] else c255(INK)
                tok = toks[i] + (" " if j < len(ln) - 1 else "")
                if "ﷺ" in tok:
                    runs.append(("ﷺ", col, font("ar", int(SUB_SIZE * 1.15))))
                    rest = tok.replace("ﷺ", "")
                    if rest:
                        runs.append((rest, col))
                elif runs and runs[-1][1] == col and len(runs[-1]) == 2:
                    runs[-1] = (runs[-1][0] + tok, col)
                else:
                    runs.append((tok, col))
            self.lines.append(Txt(runs, fnt))
        self.lh = SUB_SIZE * 1.32
        self.w = max(l.w for l in self.lines) + 64
        self.h = self.lh * len(self.lines) + 38
        self.recitation = recitation

    def draw(self, ctx, a, s):
        if a <= 0.003:
            return
        ctx.save()
        ctx.translate(W / 2, SUB_Y)
        ctx.scale(s, s)
        box(ctx, -self.w / 2, -self.h / 2, self.w, self.h, 22, CARD, a, shadow=0.22, edge=None)
        y0 = -self.lh * (len(self.lines) - 1) / 2
        for i, ln in enumerate(self.lines):
            ln.draw(ctx, 0, y0 + i * self.lh, a, valign="box")
        if self.recitation:
            T("TRADUCTION DU SENS · HAMIDULLAH", "mono", 21, INK, 2.0).draw(ctx, 0, self.h / 2 + 30, a * 0.62)
        ctx.restore()


# ------------------------------------------------------------------ primitives
def rrect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()


def box(ctx, x, y, w, h, r, fill, a=1.0, shadow=0.18, edge=CARD_EDGE, lw=2.0):
    if a <= 0.003:
        return
    if shadow:
        for k in range(6):
            g = 2 + k * 3
            rrect(ctx, x - g * 0.6, y - g * 0.3 + 6, w + g * 1.2, h + g * 1.0, r + g)
            ctx.set_source_rgba(0.25, 0.18, 0.10, shadow * a / 7)
            ctx.fill()
    rrect(ctx, x, y, w, h, r)
    ctx.set_source_rgba(*fill, a)
    if edge:
        ctx.fill_preserve()
        ctx.set_source_rgba(*edge, a)
        ctx.set_line_width(lw)
        ctx.stroke()
    else:
        ctx.fill()


@contextmanager
def xf(ctx, cx, cy, s=1.0, rot=0.0):
    ctx.save()
    ctx.translate(cx, cy)
    if rot:
        ctx.rotate(rot)
    if s != 1:
        ctx.scale(s, s)
    try:
        yield
    finally:
        ctx.restore()


def tag(ctx, text, cx, cy, a=1.0, s=1.0, bg=TAGBG, fg=(0.95, 0.92, 0.86), size=24, rot=0.0):
    """Étiquette rectangulaire (fond sombre ou brique, texte mono espacé)."""
    if a <= 0.003:
        return
    t = T(text, "mono", size, fg, 2.6)
    with xf(ctx, cx, cy, s, rot):
        w, h = t.w + 30, size * 1.6
        ctx.rectangle(-w / 2, -h / 2, w, h)
        ctx.set_source_rgba(*bg, a)
        ctx.fill()
        t.draw(ctx, 0, 0, a)


def outline_tag(ctx, text, cx, cy, a=1.0, s=1.0, col=INK, size=22):
    if a <= 0.003:
        return
    t = T(text, "mono", size, col, 2.4)
    with xf(ctx, cx, cy, s):
        w, h = t.w + 26, size * 1.55
        ctx.rectangle(-w / 2, -h / 2, w, h)
        ctx.set_source_rgba(*CARD, a * 0.9)
        ctx.fill_preserve()
        ctx.set_source_rgba(*col, a * 0.85)
        ctx.set_line_width(2)
        ctx.stroke()
        t.draw(ctx, 0, 0, a)


def stamp(ctx, text, cx, cy, t, t0, rot=-0.07, col=BRICK, size=74, strike=None, t1=None):
    """Tampon : arrive en s'écrasant (échelle 1,5 → 1), cadre et texte brique ; barré à `strike`."""
    if t < t0:
        return
    k = clamp((t - t0) / 0.2)
    s = 1.5 - 0.5 * eo(k)
    a = clamp(k * 1.4) * 0.92
    if t1 is not None:
        a *= 1 - clamp((t - t1) / 0.3)
    if a <= 0.003:
        return
    tx = T(text, "titre", size, col)
    with xf(ctx, cx, cy, s, rot):
        w, h = tx.w + 44, size * 1.25
        rrect(ctx, -w / 2, -h / 2, w, h, 6)
        ctx.set_source_rgba(*col, a * 0.08)
        ctx.fill_preserve()
        ctx.set_source_rgba(*col, a)
        ctx.set_line_width(5)
        ctx.stroke()
        tx.draw(ctx, 0, 0, a)
        if strike is not None and t > strike:
            p = eo((t - strike) / 0.3)
            ctx.move_to(-w / 2 - 12, 4)
            ctx.line_to(-w / 2 - 12 + (w + 24) * p, -4)
            ctx.set_source_rgba(*INK, a)
            ctx.set_line_width(7)
            ctx.stroke()


def leader(ctx, text, lx, ly, px, py, t, t0, col=INK, size=22, t1=None, boxed=False):
    """Étiquette mono reliée par un trait fin au point désigné (le trait se trace)."""
    if t < t0:
        return
    a = fade(t, t0, 0.25, t1)
    if a <= 0.003:
        return
    p = eo((t - t0 - 0.1) / 0.45)
    if boxed:
        tag(ctx, text, lx, ly, a, bg=col, size=size)
    else:
        T(text, "mono", size, col, 2.4).draw(ctx, lx, ly, a)
    y0 = ly + size * 0.9
    ctx.move_to(lx, y0)
    ctx.line_to(lx + (px - lx) * p, y0 + (py - y0) * p)
    ctx.set_source_rgba(*col, a * 0.8)
    ctx.set_line_width(2)
    ctx.stroke()
    if p > 0.98:
        ctx.arc(px, py, 5, 0, 2 * math.pi)
        ctx.fill()


def dots(ctx, n, k, cx, cy, a=1.0):
    for i in range(n):
        x = cx + (i - (n - 1) / 2) * 30
        ctx.arc(x, cy, 8, 0, 2 * math.pi)
        if i < k:
            ctx.set_source_rgba(*BRICK, a)
            ctx.fill()
        else:
            ctx.set_source_rgba(*INK, a * 0.55)
            ctx.set_line_width(2)
            ctx.stroke()


def ground(ctx, a=1.0, edge=None, edge_glow=0.0):
    """Sol de sable (dunes douces) ; `edge` = abscisse du bord, au-delà : le vide (aplat bleu nuit)."""
    if a <= 0.003:
        return
    xe = edge if edge else W + 10
    ctx.move_to(-10, GY)
    ctx.curve_to(200, GY - 10, 380, GY + 6, 560, GY - 4)
    ctx.curve_to(720, GY - 12, 860, GY + 2, xe, GY)
    ctx.line_to(xe, GY + 330)
    ctx.line_to(-10, GY + 330)
    ctx.close_path()
    g = cairo.LinearGradient(0, GY, 0, GY + 330)
    g.add_color_stop_rgba(0, *SAND, a)
    g.add_color_stop_rgba(0.45, *SAND, a * 0.85)
    g.add_color_stop_rgba(1, *SAND, 0)
    ctx.set_source(g)
    ctx.fill()
    # rides
    for (x0, y0, w0) in ((60, GY + 40, 180), (420, GY + 26, 230), (760, GY + 60, 160), (240, GY + 95, 200),
                         (600, GY + 120, 150)):
        if x0 + w0 > xe - 20:
            continue
        ctx.move_to(x0, y0)
        ctx.curve_to(x0 + w0 * 0.3, y0 - 9, x0 + w0 * 0.7, y0 - 9, x0 + w0, y0)
        ctx.set_source_rgba(*SAND_LINE, a * 0.45)
        ctx.set_line_width(2.5)
        ctx.stroke()
    ctx.move_to(-10, GY)
    ctx.curve_to(200, GY - 10, 380, GY + 6, 560, GY - 4)
    ctx.curve_to(720, GY - 12, 860, GY + 2, xe, GY)
    ctx.set_source_rgba(*SAND_LINE, a * 0.9)
    ctx.set_line_width(3)
    ctx.stroke()
    if edge:
        ctx.move_to(xe, GY)
        ctx.line_to(W + 10, GY)
        ctx.line_to(W + 10, GY + 120)
        ctx.line_to(xe + 34, GY + 120)
        ctx.close_path()
        ctx.set_source_rgba(*NAVY, a)
        ctx.fill()
        if edge_glow > 0:
            ctx.move_to(xe, GY)
            ctx.line_to(xe + 34, GY + 120)
            ctx.set_source_rgba(*BRICK, a * edge_glow)
            ctx.set_line_width(6)
            ctx.stroke()


def person(ctx, x, yb, h=150, col=NAVY, a=1.0, heart=0.0, staff=False):
    """Silhouette générique sans visage (tête ronde, buste arrondi)."""
    if a <= 0.003:
        return
    r = 0.15 * h
    hy = yb - h + r
    ctx.arc(x, hy, r, 0, 2 * math.pi)
    ctx.set_source_rgba(*col, a)
    ctx.fill()
    top = hy + r + 0.06 * h
    bw, sw = 0.50 * h, 0.40 * h
    ctx.move_to(x - bw / 2, yb)
    ctx.line_to(x - sw / 2, top + 0.16 * h)
    ctx.curve_to(x - sw / 2, top - 0.02 * h, x - sw * 0.2, top, x, top)
    ctx.curve_to(x + sw * 0.2, top, x + sw / 2, top - 0.02 * h, x + sw / 2, top + 0.16 * h)
    ctx.line_to(x + bw / 2, yb)
    ctx.close_path()
    ctx.fill()
    if staff:
        ctx.move_to(x + sw * 0.62, yb)
        ctx.line_to(x + sw * 0.62, yb - h * 1.08)
        ctx.curve_to(x + sw * 0.62, yb - h * 1.22, x + sw * 0.95, yb - h * 1.22, x + sw * 0.95, yb - h * 1.1)
        ctx.set_line_width(max(3, h * 0.035))
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.stroke()
        ctx.set_line_cap(cairo.LINE_CAP_BUTT)
    if heart > 0:
        heart_shape(ctx, x, top + 0.3 * h, 0.17 * h * heart, BRICK, a)


def heart_shape(ctx, cx, cy, s, col=BRICK, a=1.0):
    ctx.move_to(cx, cy + s * 0.9)
    ctx.curve_to(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 0.9, cx, cy - s * 0.35)
    ctx.curve_to(cx + s * 0.9, cy - s * 0.9, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9)
    ctx.close_path()
    ctx.set_source_rgba(*col, a)
    ctx.fill()


def tree(ctx, x, yb, s=1.0, a=1.0, fruit=0.0, col=OLIVE):
    if a <= 0.003:
        return
    ctx.rectangle(x - 9 * s, yb - 95 * s, 18 * s, 95 * s)
    ctx.set_source_rgba(*BARK, a)
    ctx.fill()
    for dx, dy, r, c in ((0, -175, 82, col), (-58, -140, 58, col), (58, -140, 58, col), (-30, -205, 52, OLIVE2),
                         (34, -200, 50, OLIVE2)):
        ctx.arc(x + dx * s, yb + dy * s, r * s, 0, 2 * math.pi)
        ctx.set_source_rgba(*c, a)
        ctx.fill()
    if fruit > 0:
        for dx, dy in ((-40, -150), (25, -185), (55, -130), (-10, -120), (-55, -195), (10, -220)):
            ctx.arc(x + dx * s, yb + dy * s, 10 * s * fruit, 0, 2 * math.pi)
            ctx.set_source_rgba(*BRICK, a)
            ctx.fill()


def sheep(ctx, x, yb, s=1.0, a=1.0, face=1):
    if a <= 0.003:
        return
    ctx.set_source_rgba(*INK, a)
    ctx.set_line_width(5 * s)
    for dx in (-18, 16):
        ctx.move_to(x + dx * s, yb - 22 * s)
        ctx.line_to(x + dx * s, yb)
        ctx.stroke()
    for dx, dy, r in ((-22, -42, 20), (0, -50, 23), (22, -42, 20), (-10, -32, 18), (12, -32, 18)):
        ctx.arc(x + dx * s, yb + dy * s, r * s, 0, 2 * math.pi)
        ctx.set_source_rgba(*WOOL, a)
        ctx.fill()
    ctx.save()
    ctx.translate(x + face * 42 * s, yb - 46 * s)
    ctx.scale(1.0, 0.75)
    ctx.arc(0, 0, 14 * s, 0, 2 * math.pi)
    ctx.restore()
    ctx.set_source_rgba(*INK, a)
    ctx.fill()


def fence(ctx, x0, x1, yb, a=1.0, h=80):
    ctx.set_source_rgba(0.33, 0.25, 0.20, a)
    n = int((x1 - x0) / 46) + 1
    for i in range(n):
        x = x0 + i * (x1 - x0) / (n - 1)
        ctx.rectangle(x - 5, yb - h, 10, h)
        ctx.fill()
    for yy in (yb - h * 0.75, yb - h * 0.35):
        ctx.rectangle(x0 - 6, yy - 4, x1 - x0 + 12, 8)
        ctx.fill()


def footprint(ctx, x, y, a=1.0, col=INK, s=1.0):
    for dx, dy in ((-9, 0), (9, -14)):
        ctx.save()
        ctx.translate(x + dx * s, y + dy * s)
        ctx.scale(0.55, 1.0)
        ctx.arc(0, 0, 11 * s, 0, 2 * math.pi)
        ctx.restore()
        ctx.set_source_rgba(*col, a * 0.75)
        ctx.fill()


def book(ctx, cx, cy, w, h, a=1.0, s=1.0, left=None, right=None):
    if a <= 0.003:
        return
    with xf(ctx, cx, cy, s):
        box(ctx, -w / 2 - 14, -h / 2 - 10, w + 28, h + 24, 8, NAVY, a, shadow=0.2, edge=None)
        for side in (-1, 1):
            x = -w / 2 if side < 0 else 4
            ctx.rectangle(x, -h / 2, w / 2 - 4, h)
            ctx.set_source_rgba(*CARD, a)
            ctx.fill()
            for i in range(9):
                y = -h / 2 + 120 + i * (h - 160) / 9
                if side > 0 and right and i < 2:
                    continue
                ctx.rectangle(x + 30, y, w / 2 - 70 - (30 if i % 3 == 2 else 0), 5)
                ctx.set_source_rgba(*CARD_EDGE, a)
                ctx.fill()
        ctx.move_to(0, -h / 2)
        ctx.line_to(0, h / 2)
        ctx.set_source_rgba(*INK, a * 0.6)
        ctx.set_line_width(2)
        ctx.stroke()
        if left:
            left.draw(ctx, -w / 4, -h / 2 + 62, a)
        if right:
            right.draw(ctx, w / 4, -h / 2 + 66, a)


def phone(ctx, cx, cy, a=1.0, s=1.0, glow=0.0):
    with xf(ctx, cx, cy, s):
        box(ctx, -62, -112, 124, 224, 18, NAVY, a, shadow=0.2, edge=None)
        rrect(ctx, -52, -96, 104, 188, 8)
        ctx.set_source_rgba(0.93 + 0.05 * glow, 0.90, 0.84, a)
        ctx.fill()
        ctx.arc(0, -6, 26, 0, 2 * math.pi)
        ctx.set_source_rgba(*BRICK, a * (0.5 + 0.5 * glow))
        ctx.fill()


def bubble(ctx, cx, cy, w, h, a=1.0, s=1.0):
    with xf(ctx, cx, cy, s):
        box(ctx, -w / 2, -h / 2, w, h, 14, CARD, a, shadow=0.2)
        ctx.move_to(-w / 2 + 30, h / 2 - 1)
        ctx.line_to(-w / 2 + 18, h / 2 + 22)
        ctx.line_to(-w / 2 + 52, h / 2 - 1)
        ctx.set_source_rgba(*CARD, a)
        ctx.fill()


def pin(ctx, cx, cy, a=1.0, s=1.0):
    with xf(ctx, cx, cy, s):
        ctx.move_to(0, 46)
        ctx.curve_to(-30, 8, -40, -6, -40, -22)
        ctx.arc(0, -22, 40, math.pi, 2 * math.pi)
        ctx.curve_to(40, -6, 30, 8, 0, 46)
        ctx.close_path()
        ctx.set_source_rgba(*BRICK, a)
        ctx.fill()
        ctx.arc(0, -22, 15, 0, 2 * math.pi)
        ctx.set_source_rgba(*CARD, a)
        ctx.fill()


def rays(ctx, cx, cy, r0, r1, a, n=18, rot=0.0):
    for i in range(n):
        ang = rot + i * 2 * math.pi / n
        ctx.move_to(cx + r0 * math.cos(ang), cy + r0 * math.sin(ang))
        ctx.line_to(cx + r1 * math.cos(ang), cy + r1 * math.sin(ang))
    ctx.set_source_rgba(*BRICK, a)
    ctx.set_line_width(3)
    ctx.stroke()


def arrow(ctx, x0, y0, x1, y1, a=1.0, col=BRICK, both=True, lw=4):
    ctx.move_to(x0, y0)
    ctx.line_to(x1, y1)
    ctx.set_source_rgba(*col, a)
    ctx.set_line_width(lw)
    ctx.stroke()
    ang = math.atan2(y1 - y0, x1 - x0)
    for (x, y, d) in ((x1, y1, ang),) + (((x0, y0, ang + math.pi),) if both else ()):
        ctx.move_to(x, y)
        ctx.line_to(x - 18 * math.cos(d - 0.45), y - 18 * math.sin(d - 0.45))
        ctx.move_to(x, y)
        ctx.line_to(x - 18 * math.cos(d + 0.45), y - 18 * math.sin(d + 0.45))
        ctx.stroke()


def dashed_ellipse(ctx, cx, cy, rx, ry, p, a, col=BRICK):
    if p <= 0:
        return
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    ctx.arc(0, 0, 1, -math.pi / 2, -math.pi / 2 + 2 * math.pi * p)
    ctx.restore()
    ctx.set_dash([14, 10])
    ctx.set_source_rgba(*col, a)
    ctx.set_line_width(4)
    ctx.stroke()
    ctx.set_dash([])


# ------------------------------------------------------------------ fond papier
def paper_surface():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H * 0.46) / (H * 0.62)) ** 2)
    v = np.clip(d, 0, 1.25) ** 2.2
    c0, c1 = np.array(PAPER, np.float32), np.array(PAPER_EDGE, np.float32)
    img = c0 * (1 - v[..., None] * 0.8) + c1 * (v[..., None] * 0.8)
    rng = np.random.default_rng(5)
    grain = rng.normal(0, 0.010, (H // 2, W // 2)).astype(np.float32)
    grain = np.asarray(Image.fromarray(((grain + 0.5) * 255).clip(0, 255).astype(np.uint8)).resize((W, H),
                       Image.BILINEAR).filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255 - 0.5
    fib = rng.normal(0, 1, (H // 8, W // 8)).astype(np.float32)
    fib = np.asarray(Image.fromarray(((fib * 0.1 + 0.5) * 255).clip(0, 255).astype(np.uint8)).resize((W, H),
                     Image.BICUBIC).filter(ImageFilter.GaussianBlur(6)), np.float32) / 255 - 0.5
    img = img + grain[..., None] * 0.9 + fib[..., None] * 0.05
    rgb = (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
    bgra = np.dstack([rgb[..., 2], rgb[..., 1], rgb[..., 0], np.full((H, W), 255, np.uint8)])
    data = bytearray(bgra.tobytes())
    return cairo.ImageSurface.create_for_data(data, cairo.FORMAT_ARGB32, W, H, W * 4), data
