"""Rendu image par image du style « nuit » : scène (avec fondu enchaîné et lente avancée de caméra) + textes.

Textes : arabe (Amiri Quran, mot récité en or, synchronisé sur les segments du récitateur), traduction
française (Oswald, apparition mot à mot pendant la phrase récitée, mots-clés en or), accroche au début,
en-tête « SOURATE … » et carton final. Aucun logo, aucun filigrane.
"""
from __future__ import annotations

import math
from functools import lru_cache

import cairo
import numpy as np
from PIL import Image, ImageDraw

from . import flat
from .nuit_scenes import SCENES, clamp, eo, ease

W, H = 1080, 1920
XF = 0.55                  # fondu enchaîné entre scènes (s)
WHITE = (0.97, 0.96, 0.94)
GOLDT = (0.96, 0.74, 0.36)
SHADOW = (0.0, 0.0, 0.0)
AR_SIZE, AR_MAXW = 80, 960
FR_SIZE, FR_MAXW, FR_LH = 58, 940, 74
_probe = ImageDraw.Draw(Image.new("RGBA", (4, 4)))
_AR_KW = {"direction": "rtl", "language": "ar"}


@lru_cache(4096)
def word(text, kind, size, col, rtl=False):
    return flat.Txt([(text, flat.c255(col))], flat.font(kind, size), rtl=rtl)


def shadowed(ctx, txt_fn, x, y, a, align="c", s=1.0):
    """txt_fn(col) -> Txt ; ombre portée douce puis texte."""
    if a <= 0.003:
        return
    sh = txt_fn(SHADOW)
    for dx, dy, al in ((0, 5, 0.55), (3, 7, 0.30), (-3, 7, 0.30), (0, 10, 0.2)):
        sh.draw(ctx, x + dx, y + dy, a * al, s, align=align, valign="box")
    txt_fn(None).draw(ctx, x, y, a, s, align=align, valign="box")


class Scene:
    """État passé à une scène : t (global), lt (local), k (progression de l'écran), ka(x0, x1) (progression
    pendant la phrase récitée), fade_end(x)."""

    def __init__(self, e, t):
        self.t, self.e = t, e
        self.lt = t - e["debut"]
        span = max(0.1, e["fin_scene"] - e["debut"])
        self.k = clamp(self.lt / span)
        self.a0, self.a1 = e["audio_debut"], e["audio_fin"]

    def ka(self, x0, x1):
        d = self.a1 - self.a0
        return clamp((self.t - (self.a0 + x0 * d)) / max(0.05, (x1 - x0) * d))

    def fade_end(self, x):
        t0 = self.a0 + x * (self.a1 - self.a0)
        return clamp((self.t - t0) / max(0.4, self.e["fin_scene"] - t0))


class ArabicBlock:
    def __init__(self, e):
        words = e["arabe"].split(" ")
        self.times = e["mots_t"]
        self.sync = len(words) == len(self.times)
        size = AR_SIZE
        sp_w = lambda sz: _probe.textlength(" ", font=flat.font("coran", sz), **_AR_KW)  # noqa: E731
        while True:
            f = flat.font("coran", size)
            widths = [_probe.textlength(w, font=f, **_AR_KW) for w in words]
            total = sum(widths) + sp_w(size) * (len(words) - 1)
            nlines = math.ceil(total / AR_MAXW)
            if nlines <= 1 or size <= 60:
                break
            size -= 2
        sp = sp_w(size) * 1.05
        # répartition en lignes équilibrées (de droite à gauche)
        lines, cur, cw = [], [], 0.0
        target = total / max(1, nlines) + 1
        for i, wd in enumerate(widths):
            if cur and (cw + sp + wd > AR_MAXW or (len(lines) < nlines - 1 and cw + sp + wd / 2 > target)):
                lines.append(cur); cur, cw = [], 0.0
            cur.append(i)
            cw += (sp if len(cur) > 1 else 0) + wd
        lines.append(cur)
        self.words, self.size, self.lines, self.widths, self.sp = words, size, lines, widths, sp
        self.lh = size * 1.55
        self.height = self.lh * len(lines)

    def draw(self, ctx, top, t, a):
        y = top + self.lh / 2
        for ln in self.lines:
            lw = sum(self.widths[i] for i in ln) + self.sp * (len(ln) - 1)
            x = W / 2 + lw / 2                       # bord droit
            for i in ln:
                wd = self.widths[i]
                cx = x - wd / 2
                g = 0.0
                if self.sync:
                    w0, w1 = self.times[i]
                    nxt = self.times[i + 1][0] if i + 1 < len(self.times) else w1 + 0.25
                    g = clamp((t - w0 + 0.06) / 0.12) * (1 - clamp((t - max(w1, nxt) + 0.02) / 0.22))
                txt = self.words[i]
                shadowed(ctx, lambda c, txt=txt: word(txt, "coran", self.size, c or WHITE, True), cx, y, a)
                if g > 0:
                    word(txt, "coran", self.size, GOLDT, True).draw(ctx, cx, y, a * g, valign="box")
                x -= wd + self.sp
            y += self.lh


class FrenchBlock:
    def __init__(self, e, text_start):
        toks = e["traduction"].split()
        self.mask = flat.color_mask(toks, e.get("or", []))
        f = flat.font("titre_m", FR_SIZE)
        self.lines = flat.wrap(toks, f, FR_MAXW)
        self.toks = toks
        self.widths = [_probe.textlength(tk, font=f) for tk in toks]
        self.sp = _probe.textlength(" ", font=f)
        n = len(toks)
        r0 = max(text_start, e["audio_debut"])
        r1 = max(r0 + 0.25 * n, e["audio_debut"] + 0.86 * (e["audio_fin"] - e["audio_debut"]))
        r1 = min(r1, e["audio_fin"])
        if r1 <= r0:
            r1 = r0 + 0.6
        self.reveal = [r0 + (r1 - r0) * (j / max(1, n - 1)) ** 1.0 for j in range(n)]
        self.height = FR_LH * len(self.lines)

    def draw(self, ctx, top, t, a):
        y = top + FR_LH / 2
        for ln in self.lines:
            lw = sum(self.widths[i] for i in ln) + self.sp * (len(ln) - 1)
            x = W / 2 - lw / 2
            for i in ln:
                k = clamp((t - self.reveal[i]) / 0.22)
                if k > 0:
                    col = GOLDT if self.mask[i] else WHITE
                    tk = self.toks[i]
                    shadowed(ctx, lambda c, tk=tk, col=col: word(tk, "titre_m", FR_SIZE, c or col),
                             x, y + 14 * (1 - eo(k)), a * eo(k), align="l")
                x += self.widths[i] + self.sp
            y += FR_LH


class Renderer:
    def __init__(self, p, tl):
        self.p, self.tl = p, tl
        c = p.cfg
        self.cfg = c
        ecr = tl["ecrans"]
        for i, e in enumerate(ecr):
            e["fin_scene"] = e["fin"]
            e["fin_texte"] = e["fin"] if i + 1 < len(ecr) else tl["fin_recitation"] + 0.15
            e["ar"] = ArabicBlock(e)
            e["fr"] = FrenchBlock(e, e["texte_debut"])
        self.ecr = ecr
        hook = c.get("accroche", {})
        self.hook_d = tl.get("accroche", 0.0)
        self.hook = self._rich_lines(hook.get("texte", ""), hook.get("or", []), "titre", 86, 900) if self.hook_d else []
        self.outro = self._rich_lines(c.get("fin", {}).get("texte", ""), [], "titre", 64, 900)
        self.head1 = c["nom_ecran"]
        self.head2 = c["numero_ecran"]
        self.vignette = self._vignette()

    # -------------------------------------------------------------- utilitaires
    @staticmethod
    def _rich_lines(text, phrases, kind, size, maxw):
        toks = text.split()
        mask = flat.color_mask(toks, phrases)
        f = flat.font(kind, size)
        out = []
        for ln in flat.wrap(toks, f, maxw):
            runs = []
            for i in ln:
                col = GOLDT if mask[i] else WHITE
                if runs and runs[-1][1] == col:
                    runs[-1][0] += " " + toks[i]
                else:
                    if runs:
                        runs[-1][0] += " "
                    runs.append([toks[i], col])
            plain = " ".join(toks[i] for i in ln)
            out.append((flat.Txt([(r[0], flat.c255(r[1])) for r in runs], f),
                        flat.Txt([(plain, flat.c255(SHADOW))], f)))
        return out

    @staticmethod
    def _vignette():
        surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        ctx = cairo.Context(surf)
        rg = cairo.RadialGradient(W / 2, H * 0.55, 300, W / 2, H * 0.55, 1250)
        rg.add_color_stop_rgba(0, 0, 0, 0, 0)
        rg.add_color_stop_rgba(1, 0, 0, 0, 0.55)
        ctx.set_source(rg)
        ctx.paint()
        g = cairo.LinearGradient(0, 0, 0, 900)              # assombrit le haut pour la lisibilité des textes
        g.add_color_stop_rgba(0, 0, 0, 0, 0.45)
        g.add_color_stop_rgba(1, 0, 0, 0, 0)
        ctx.set_source(g)
        ctx.paint()
        return surf

    def _lines(self, ctx, lines, cy, lh, a, s=1.0):
        y0 = cy - lh * (len(lines) - 1) / 2
        for i, (txt, sh) in enumerate(lines):
            y = y0 + i * lh
            for dx, dy, al in ((0, 6, 0.55), (3, 8, 0.3), (-3, 8, 0.3)):
                sh.draw(ctx, W / 2 + dx, y + dy, a * al, s)
            txt.draw(ctx, W / 2, y, a, s)

    def _scene(self, ctx, e, t):
        ctx.save()
        z = 1.0 + 0.04 * ease((t - e["debut"]) / max(1.0, e["fin_scene"] - e["debut"] + XF))
        ctx.translate(W / 2, H * 0.62)
        ctx.scale(z, z)
        ctx.translate(-W / 2, -H * 0.62)
        SCENES[e["scene"]](ctx, Scene(e, t))
        ctx.restore()

    # -------------------------------------------------------------- image
    def frame(self, t: float) -> bytes:
        surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
        ctx = cairo.Context(surf)
        ecr = self.ecr
        i = 0
        while i + 1 < len(ecr) and t >= ecr[i + 1]["debut"]:
            i += 1
        e = ecr[i]
        self._scene(ctx, e, t)
        if i > 0 and t < e["debut"] + XF:                       # fondu enchaîné depuis la scène précédente
            ctx.push_group()
            self._scene(ctx, ecr[i - 1], t)
            ctx.pop_group_to_source()
            ctx.paint_with_alpha(1 - ease((t - e["debut"]) / XF))
        if t < 0.6:                                             # ouverture au noir
            ctx.set_source_rgba(0, 0, 0, 1 - eo(t / 0.6))
            ctx.paint()
        ctx.set_source_surface(self.vignette, 0, 0)
        ctx.paint()

        # en-tête : début et fin
        rec_end = self.tl["fin_recitation"]
        t_head_out = ecr[min(1, len(ecr) - 1)]["fin"]
        ha = clamp((t - 0.25) / 0.5) * (1 - clamp((t - t_head_out + 0.3) / 0.4)) + clamp((t - rec_end - 0.2) / 0.6)
        if ha > 0.003:
            shadowed(ctx, lambda c: word(self.head1, "titre", 66, c or WHITE), W / 2, 160, ha)
            shadowed(ctx, lambda c: flat.T(self.head2, "titre_m", 40, c or GOLDT, spacing=6.0), W / 2, 232, ha)

        # accroche
        if self.hook and t < self.hook_d + 0.35:
            a = clamp((t - 0.15) / 0.35) * (1 - clamp((t - self.hook_d + 0.05) / 0.3))
            s = 0.94 + 0.06 * eo((t - 0.15) / 0.5)
            self._lines(ctx, self.hook, 560, 104, a, s)

        # textes de l'écran courant (et sortie du précédent)
        for j in (i - 1, i):
            if j < 0:
                continue
            ej = ecr[j]
            a_in = clamp((t - ej["texte_debut"]) / 0.3)
            a_out = 1 - clamp((t - ej["fin_texte"] + 0.12) / 0.25)
            a = a_in * a_out
            if a <= 0.003:
                continue
            ar, fr = ej["ar"], ej["fr"]
            top = 400 if ar.height < 150 else 340
            ar.draw(ctx, top, t, a)
            fr.draw(ctx, top + ar.height + 30, t, a)

        # carton final
        if t > rec_end:
            a = clamp((t - rec_end - 0.35) / 0.5)
            self._lines(ctx, self.outro, 900, 84, a, 0.96 + 0.04 * eo((t - rec_end - 0.35) / 0.6))
        if t > self.tl["duree"] - 0.5:                          # fermeture au noir
            ctx.set_source_rgba(0, 0, 0, eo((t - self.tl["duree"] + 0.5) / 0.5))
            ctx.paint()

        surf.flush()
        buf = np.frombuffer(surf.get_data(), np.uint8).reshape(H, W, 4)
        return np.ascontiguousarray(buf[..., [2, 1, 0]]).tobytes()
