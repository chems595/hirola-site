"""Scènes du style « nuit » : personnage générique encapuchonné (sans visage), décors nocturnes, lumière dorée.

Règles : aucun prophète, aucun ange, aucune représentation d'Allah (ni silhouette, ni astre, ni lumière
personnifiée) ; aucun texte ni lettre dans les dessins. Chaque scène est une fonction (ctx, s) où s donne le
temps (s.t global, s.lt local), la progression s.k (0→1 sur l'écran) et s.ka(x0, x1) (progression pendant la
voix, de x0 à x1 de la phrase récitée).
"""
from __future__ import annotations

import math

import cairo
import numpy as np

W, H = 1080, 1920
GY = 1720                                   # sol

GOLD = (0.96, 0.73, 0.34)
GOLD_L = (1.0, 0.88, 0.62)
RED = (0.86, 0.20, 0.18)
HOOD = (0.30, 0.32, 0.38)
HOOD_L = (0.42, 0.44, 0.51)
HOOD_D = (0.17, 0.18, 0.22)
SLEEVE = (0.26, 0.275, 0.33)
PANTS = (0.10, 0.105, 0.13)
SHOE = (0.88, 0.88, 0.86)
VOID = (0.012, 0.012, 0.018)
NIGHT = ((0.018, 0.022, 0.040), (0.060, 0.072, 0.115))
DUSK = ((0.030, 0.026, 0.028), (0.170, 0.105, 0.055))
EMBER = ((0.022, 0.020, 0.022), (0.090, 0.068, 0.050))


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def ease(x):
    x = clamp(x)
    return 3 * x * x - 2 * x * x * x


def eo(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def rng(seed):
    return np.random.default_rng(seed)


# ------------------------------------------------------------------ fonds
_R0 = np.random.default_rng(11)
_STARS = list(zip(_R0.uniform(0, W, 260), _R0.uniform(0, 1650, 260), _R0.uniform(0.6, 2.2, 260),
                  _R0.uniform(0, 6.28, 260), _R0.uniform(0.5, 2.0, 260)))


def sky(ctx, pal, t, stars=1.0, horizon_glow=None):
    top, bot = pal
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgb(0, *top)
    g.add_color_stop_rgb(0.62, *[a * 0.55 + b * 0.45 for a, b in zip(top, bot)])
    g.add_color_stop_rgb(1, *bot)
    ctx.set_source(g)
    ctx.paint()
    if horizon_glow:
        col, a, cy, r = horizon_glow
        rg = cairo.RadialGradient(W / 2, cy, 10, W / 2, cy, r)
        rg.add_color_stop_rgba(0, *col, a)
        rg.add_color_stop_rgba(1, *col, 0)
        ctx.set_source(rg)
        ctx.paint()
    if stars > 0:
        for x, y, r, ph, sp in _STARS:
            a = stars * (0.25 + 0.5 * (0.5 + 0.5 * math.sin(t * sp + ph))) * (1 - y / 1900)
            ctx.arc(x, y, r, 0, 2 * math.pi)
            ctx.set_source_rgba(0.95, 0.93, 0.88, a)
            ctx.fill()


def hills(ctx, y=GY, col=(0.028, 0.026, 0.032), rim=None, far=None):
    if far:
        fc, fy = far
        ctx.move_to(0, fy + 40)
        for i in range(9):
            x = i * W / 8
            ctx.line_to(x, fy + 30 * math.sin(i * 1.7) - 10 * (i % 2))
        ctx.line_to(W, fy + 60)
        ctx.line_to(W, H)
        ctx.line_to(0, H)
        ctx.close_path()
        ctx.set_source_rgb(*fc)
        ctx.fill()
    ctx.move_to(-10, y - 18)
    ctx.curve_to(260, y - 50, 520, y + 8, 700, y - 12)
    ctx.curve_to(860, y - 28, 980, y - 40, W + 10, y - 22)
    ctx.line_to(W + 10, H)
    ctx.line_to(-10, H)
    ctx.close_path()
    ctx.set_source_rgb(*col)
    ctx.fill_preserve()
    if rim:
        rc, ra = rim
        ctx.new_path()
        ctx.move_to(-10, y - 18)
        ctx.curve_to(260, y - 50, 520, y + 8, 700, y - 12)
        ctx.curve_to(860, y - 28, 980, y - 40, W + 10, y - 22)
        ctx.set_source_rgba(*rc, ra)
        ctx.set_line_width(3)
        ctx.stroke()
    ctx.new_path()


def glow(ctx, cx, cy, r, col=GOLD, a=0.4):
    if a <= 0.003:
        return
    rg = cairo.RadialGradient(cx, cy, 0, cx, cy, r)
    rg.add_color_stop_rgba(0, *col, a)
    rg.add_color_stop_rgba(0.35, *col, a * 0.45)
    rg.add_color_stop_rgba(1, *col, 0)
    ctx.set_source(rg)
    ctx.arc(cx, cy, r, 0, 2 * math.pi)
    ctx.fill()


def beam(ctx, cx, y0, y1, w0, w1, a=0.5, col=GOLD):
    if a <= 0.003:
        return
    g = cairo.LinearGradient(0, y0, 0, y1)
    g.add_color_stop_rgba(0, *col, a)
    g.add_color_stop_rgba(0.7, *col, a * 0.35)
    g.add_color_stop_rgba(1, *col, 0)
    ctx.move_to(cx - w0 / 2, y0)
    ctx.line_to(cx + w0 / 2, y0)
    ctx.line_to(cx + w1 / 2, y1)
    ctx.line_to(cx - w1 / 2, y1)
    ctx.close_path()
    ctx.set_source(g)
    ctx.fill()
    # cœur plus clair
    g2 = cairo.LinearGradient(0, y0, 0, y1)
    g2.add_color_stop_rgba(0, *GOLD_L, a * 0.6)
    g2.add_color_stop_rgba(1, *GOLD_L, 0)
    ctx.move_to(cx - w0 / 5, y0)
    ctx.line_to(cx + w0 / 5, y0)
    ctx.line_to(cx + w1 / 5, y1)
    ctx.line_to(cx - w1 / 5, y1)
    ctx.close_path()
    ctx.set_source(g2)
    ctx.fill()


def motes(ctx, seed, n, x0, x1, y0, y1, t, col=GOLD_L, a=0.7, speed=20, r=(1.2, 3.0), up=True):
    R = rng(seed)
    xs, ys, rs, ph = R.uniform(x0, x1, n), R.uniform(y0, y1, n), R.uniform(*r, n), R.uniform(0, 6.28, n)
    for x, y, rr, p in zip(xs, ys, rs, ph):
        yy = y - ((t * speed + p * 40) % (y1 - y0)) if up else y + ((t * speed + p * 40) % (y1 - y0))
        if yy < y0:
            yy += y1 - y0
        if yy > y1:
            yy -= y1 - y0
        xx = x + 12 * math.sin(t * 0.7 + p)
        aa = a * (0.4 + 0.6 * (0.5 + 0.5 * math.sin(t * 2 + p)))
        ctx.arc(xx, yy, rr, 0, 2 * math.pi)
        ctx.set_source_rgba(*col, aa)
        ctx.fill()


def gold_line(ctx, lw=4, a=1.0, col=GOLD):
    """Trace le chemin courant en ligne dorée lumineuse (halo + cœur)."""
    path = ctx.copy_path()
    for w, al in ((lw * 6, 0.07), (lw * 3, 0.16), (lw, 1.0)):
        ctx.new_path()
        ctx.append_path(path)
        ctx.set_source_rgba(*(GOLD_L if w == lw else col), a * al)
        ctx.set_line_width(w)
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        ctx.stroke()
    ctx.new_path()


# ------------------------------------------------------------------ le personnage
POSES = {
    "debout": {"arms": [((-0.245, -0.53), (-0.25, -0.39)), ((0.245, -0.53), (0.25, -0.39))]},
    "porte": {"arms": [((-0.31, -0.86), (-0.15, -1.05)), ((0.31, -0.86), (0.15, -1.05))]},
    "dua": {"arms": [((-0.33, -0.64), (-0.31, -0.90)), ((0.33, -0.64), (0.31, -0.90))]},
    "charge": {"arms": [((-0.34, -0.70), (-0.24, -0.92)), ((0.34, -0.70), (0.24, -0.92))], "dy": 0.05,
               "legs": [((-0.085, -0.33), (-0.19, -0.18), (-0.14, -0.05)),
                        ((0.085, -0.33), (0.19, -0.18), (0.14, -0.05))]},
    "equilibre": {"arms": [((-0.36, -0.60), (-0.48, -0.66)), ((0.36, -0.60), (0.48, -0.55))],
                  "legs": [((-0.08, -0.38), (-0.14, -0.21), (-0.16, -0.05)),
                           ((0.08, -0.38), (0.13, -0.21), (0.15, -0.05))]},
    "tete": {"arms": [((-0.27, -0.66), (-0.12, -0.86)), ((0.245, -0.53), (0.25, -0.39))]},
    "livre": {"arms": [((-0.27, -0.50), (-0.12, -0.55)), ((0.27, -0.50), (0.12, -0.55))]},
}
LEGS = [((-0.075, -0.38), (-0.078, -0.21), (-0.08, -0.05)), ((0.075, -0.38), (0.078, -0.21), (0.08, -0.05))]


def figure(ctx, x, yb, h, pose="debout", back=False, rim=0.0, light=-1, a=1.0, bob=0.0):
    """Personnage encapuchonné, vu de face (capuche vide, sans visage) ou de dos ; unité = sa hauteur."""
    if a <= 0.003:
        return
    P = POSES[pose]
    dy = P.get("dy", 0.0)
    ctx.save()
    ctx.translate(x, yb)
    ctx.scale(h, h)
    if a < 1:
        ctx.push_group()
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    by = dy + bob
    # jambes
    for leg in P.get("legs", LEGS):
        ctx.move_to(*leg[0])
        for pt in leg[1:]:
            ctx.line_to(*pt)
        ctx.set_source_rgb(*PANTS)
        ctx.set_line_width(0.105)
        ctx.stroke()
        ax, ay = leg[-1]
        _rrect(ctx, ax - 0.068, -0.058, 0.136, 0.058, 0.026)
        ctx.set_source_rgb(*SHOE)
        ctx.fill()
        ctx.rectangle(ax - 0.068, -0.016, 0.136, 0.016)
        ctx.set_source_rgb(0.62, 0.62, 0.62)
        ctx.fill()
    # buste
    _torso(ctx, by)
    g = cairo.LinearGradient(-0.22, 0, 0.22, 0)
    if light < 0:
        g.add_color_stop_rgb(0, *HOOD_L); g.add_color_stop_rgb(1, *HOOD_D)
    elif light > 0:
        g.add_color_stop_rgb(0, *HOOD_D); g.add_color_stop_rgb(1, *HOOD_L)
    else:
        g.add_color_stop_rgb(0, *HOOD_D); g.add_color_stop_rgb(0.5, *HOOD_L); g.add_color_stop_rgb(1, *HOOD_D)
    ctx.set_source(g)
    ctx.fill_preserve()
    ctx.save()
    ctx.clip()
    for i in range(11):           # côtes du tricot
        yy = -0.69 + by + i * 0.03
        ctx.move_to(-0.25, yy); ctx.line_to(0.25, yy)
    ctx.set_source_rgba(0, 0, 0, 0.10)
    ctx.set_line_width(0.006)
    ctx.stroke()
    ctx.rectangle(-0.25, -0.40 + by, 0.5, 0.04)
    ctx.set_source_rgba(0, 0, 0, 0.22)
    ctx.fill()
    if not back:
        ctx.move_to(-0.11, -0.505 + by); ctx.line_to(0.11, -0.505 + by)
        ctx.line_to(0.13, -0.415 + by); ctx.line_to(-0.13, -0.415 + by); ctx.close_path()
        ctx.set_source_rgba(0, 0, 0, 0.16)
        ctx.set_line_width(0.008)
        ctx.stroke()
    ctx.restore()
    if rim:
        _torso(ctx, by)
        ctx.set_source_rgba(*GOLD, 0.55 * rim)
        ctx.set_line_width(0.008)
        ctx.stroke()
    # bras
    for i, (el, hd) in enumerate(P["arms"]):
        sx = (-0.185 if i == 0 else 0.185)
        ctx.move_to(sx, -0.675 + by)
        ctx.line_to(el[0], el[1] + by * 0.5)
        ctx.line_to(*hd)
        ctx.set_source_rgb(*SLEEVE)
        ctx.set_line_width(0.098)
        ctx.stroke()
        if rim:
            ctx.move_to(sx, -0.675 + by); ctx.line_to(el[0], el[1] + by * 0.5); ctx.line_to(*hd)
            ctx.set_source_rgba(*GOLD, 0.35 * rim)
            ctx.set_line_width(0.104)
            ctx.stroke()
            ctx.move_to(sx, -0.675 + by); ctx.line_to(el[0], el[1] + by * 0.5); ctx.line_to(*hd)
            ctx.set_source_rgb(*SLEEVE)
            ctx.set_line_width(0.094)
            ctx.stroke()
        ctx.arc(hd[0], hd[1], 0.04, 0, 2 * math.pi)
        ctx.set_source_rgb(*HOOD_D)
        ctx.fill()
    # capuche
    _hood(ctx, by)
    rg = cairo.RadialGradient(-0.05 * (1 if light <= 0 else -1), -0.93 + by, 0.02, 0, -0.85 + by, 0.2)
    rg.add_color_stop_rgb(0, *HOOD_L)
    rg.add_color_stop_rgb(1, *HOOD_D)
    ctx.set_source(rg)
    ctx.fill_preserve()
    if rim:
        ctx.set_source_rgba(*GOLD, 0.6 * rim)
        ctx.set_line_width(0.008)
        ctx.stroke()
    ctx.new_path()
    if back:
        ctx.move_to(0, -0.985 + by); ctx.curve_to(0.01, -0.86 + by, -0.01, -0.78 + by, 0, -0.715 + by)
        ctx.set_source_rgba(0, 0, 0, 0.25)
        ctx.set_line_width(0.008)
        ctx.stroke()
    else:
        ctx.save()
        ctx.translate(0, -0.835 + by)
        ctx.scale(0.088, 0.102)
        ctx.arc(0, 0, 1, 0, 2 * math.pi)
        ctx.restore()
        ctx.set_source_rgb(*VOID)
        ctx.fill_preserve()
        ctx.set_source_rgb(*HOOD_D)
        ctx.set_line_width(0.014)
        ctx.stroke()
        for sx in (-0.035, 0.035):           # cordons
            ctx.move_to(sx, -0.735 + by)
            ctx.line_to(sx * 1.15, -0.615 + by)
            ctx.set_source_rgb(0.80, 0.80, 0.78)
            ctx.set_line_width(0.009)
            ctx.stroke()
            ctx.arc(sx * 1.15, -0.61 + by, 0.009, 0, 2 * math.pi)
            ctx.fill()
    if a < 1:
        ctx.pop_group_to_source()
        ctx.paint_with_alpha(a)
    ctx.restore()


def _rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()


def _torso(ctx, by):
    ctx.move_to(-0.15, -0.715 + by)
    ctx.curve_to(-0.20, -0.71 + by, -0.218, -0.68 + by, -0.222, -0.62 + by)
    ctx.line_to(-0.205, -0.37 + by)
    ctx.curve_to(-0.10, -0.352 + by, 0.10, -0.352 + by, 0.205, -0.37 + by)
    ctx.line_to(0.222, -0.62 + by)
    ctx.curve_to(0.218, -0.68 + by, 0.20, -0.71 + by, 0.15, -0.715 + by)
    ctx.close_path()


def _hood(ctx, by):
    ctx.move_to(-0.15, -0.70 + by)
    ctx.curve_to(-0.20, -0.80 + by, -0.175, -0.975 + by, 0, -1.0 + by)
    ctx.curve_to(0.175, -0.975 + by, 0.20, -0.80 + by, 0.15, -0.70 + by)
    ctx.curve_to(0.08, -0.675 + by, -0.08, -0.675 + by, -0.15, -0.70 + by)
    ctx.close_path()


def prosterne(ctx, x, yb, h, outline=1.0, a=1.0):
    """Personnage en prosternation, vu de profil (tourné vers la droite), contour doré."""
    ctx.save()
    ctx.translate(x, yb)
    ctx.scale(h, h)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    shapes = []

    def shin():
        _rrect(ctx, -0.47, -0.075, 0.34, 0.075, 0.035)

    def shoe():
        _rrect(ctx, -0.52, -0.06, 0.09, 0.06, 0.02)

    def thigh():
        ctx.move_to(-0.17, -0.05); ctx.line_to(-0.25, -0.34)

    def body():
        ctx.move_to(-0.32, -0.42)
        ctx.curve_to(-0.18, -0.50, 0.04, -0.40, 0.17, -0.22)
        ctx.curve_to(0.21, -0.15, 0.17, -0.08, 0.10, -0.08)
        ctx.curve_to(0.0, -0.10, -0.12, -0.20, -0.18, -0.26)
        ctx.curve_to(-0.24, -0.30, -0.30, -0.33, -0.32, -0.42)
        ctx.close_path()

    def head():
        ctx.save(); ctx.translate(0.25, -0.095); ctx.rotate(0.35); ctx.scale(0.15, 0.12)
        ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore()

    def arm():
        ctx.move_to(0.11, -0.20); ctx.line_to(0.20, -0.06); ctx.line_to(0.40, -0.025)

    parts = ((shin, PANTS, 0), (shoe, SHOE, 0), (thigh, PANTS, 0.12), (body, HOOD, 0), (head, HOOD, 0),
             (arm, SLEEVE, 0.085))
    if outline > 0:
        # contour doré : chaque forme élargie, tracée en or sous la silhouette (épaisseurs en pixels)
        sm = ctx.get_matrix()
        for wpx, al in ((26, 0.08), (12, 0.25), (7, 1.0)):
            for fn, _, lw in parts:
                fn()
                ctx.set_line_width(lw + wpx / h)
                ctx.set_source_rgba(*(GOLD if wpx > 7 else GOLD_L), al * outline * a)
                ctx.stroke()
        ctx.set_matrix(sm)
    for fn, col, lw in parts:
        fn()
        ctx.set_source_rgba(*col, a)
        if lw:
            ctx.set_line_width(lw)
            ctx.stroke()
        else:
            ctx.fill()
    ctx.save(); ctx.translate(0.42, -0.02); ctx.scale(0.06, 0.022); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore()
    ctx.set_source_rgba(*HOOD_D, a); ctx.fill()
    ctx.restore()


# ------------------------------------------------------------------ accessoires
def rock(ctx, cx, cy, r, seed=3, gold=0.0, a=1.0, rot=0.0):
    R = rng(seed)
    n = 11
    pts = []
    for i in range(n):
        ang = rot + i * 2 * math.pi / n
        rr = r * R.uniform(0.82, 1.08)
        pts.append((cx + rr * math.cos(ang) * 1.15, cy + rr * math.sin(ang) * 0.85))
    glow(ctx, cx, cy, r * 2.2, GOLD, 0.35 * gold * a)
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        ctx.line_to(*p)
    ctx.close_path()
    g = cairo.LinearGradient(cx - r, cy - r, cx + r, cy + r)
    c1 = [0.30 + 0.45 * gold, 0.30 + 0.32 * gold, 0.33 + 0.05 * gold]
    c2 = [0.12 + 0.20 * gold, 0.12 + 0.13 * gold, 0.14]
    g.add_color_stop_rgba(0, *c1, a)
    g.add_color_stop_rgba(1, *c2, a)
    ctx.set_source(g)
    ctx.fill()
    ctx.move_to(cx - r * 0.2, cy - r * 0.55)
    ctx.line_to(cx - r * 0.05, cy - r * 0.1)
    ctx.line_to(cx - r * 0.3, cy + r * 0.2)
    ctx.move_to(cx - r * 0.05, cy - r * 0.1)
    ctx.line_to(cx + r * 0.3, cy + r * 0.05)
    if gold > 0.05:
        gold_line(ctx, 3, a * gold)
    else:
        ctx.set_source_rgba(0, 0, 0, 0.35 * a)
        ctx.set_line_width(4)
        ctx.stroke()


def balance(ctx, cx, top, s=1.0, tilt=0.0, a=1.0, left=None, right=None):
    """Balance en trait doré ; left/right = fonctions qui dessinent le contenu d'un plateau (x, y)."""
    post_h, half = 560 * s, 300 * s
    base = top + post_h
    ctx.move_to(cx, top); ctx.line_to(cx, base)
    ctx.move_to(cx - 130 * s, base); ctx.line_to(cx + 130 * s, base)
    gold_line(ctx, 4 * s, a)
    ctx.arc(cx, top - 14 * s, 12 * s, 0, 2 * math.pi)
    gold_line(ctx, 3 * s, a)
    lx, ly = cx - half * math.cos(tilt), top + half * math.sin(tilt)
    rx, ry = cx + half * math.cos(tilt), top - half * math.sin(tilt)
    ctx.move_to(lx, ly); ctx.line_to(rx, ry)
    gold_line(ctx, 4 * s, a)
    for (px, py), fn in (((lx, ly), left), ((rx, ry), right)):
        pan_y = py + 220 * s
        ctx.move_to(px, py); ctx.line_to(px - 95 * s, pan_y)
        ctx.move_to(px, py); ctx.line_to(px + 95 * s, pan_y)
        gold_line(ctx, 2 * s, a * 0.8)
        ctx.move_to(px - 110 * s, pan_y)
        ctx.curve_to(px - 80 * s, pan_y + 55 * s, px + 80 * s, pan_y + 55 * s, px + 110 * s, pan_y)
        ctx.close_path()
        ctx.set_source_rgba(*GOLD, 0.10 * a)
        ctx.fill_preserve()
        gold_line(ctx, 3.5 * s, a)
        if fn:
            fn(px, pan_y)


def cross(ctx, x, y, s, a):
    ctx.move_to(x - s, y - s); ctx.line_to(x + s, y + s)
    ctx.move_to(x + s, y - s); ctx.line_to(x - s, y + s)
    ctx.set_source_rgba(*RED, a)
    ctx.set_line_width(s * 0.32)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.stroke()


def crescent(ctx, x, y, r, a=1.0):
    glow(ctx, x, y, r * 4, GOLD_L, 0.18 * a)
    ctx.push_group()
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.set_source_rgba(1.0, 0.92, 0.72, a)
    ctx.fill()
    ctx.set_operator(cairo.OPERATOR_DEST_OUT)
    ctx.arc(x + r * 0.42, y - r * 0.22, r * 0.86, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0, 0, 1)
    ctx.fill()
    ctx.pop_group_to_source()
    ctx.paint()


def mat(ctx, cx, y, w, a=1.0):
    d = w * 0.16
    ctx.move_to(cx - w / 2, y + 30); ctx.line_to(cx + w / 2, y + 30)
    ctx.line_to(cx + w / 2 - d, y - 40); ctx.line_to(cx - w / 2 + d, y - 40); ctx.close_path()
    ctx.set_source_rgba(0.20, 0.10, 0.07, a)
    ctx.fill_preserve()
    gold_line(ctx, 3, a * 0.9)
    k = 0.82
    ctx.move_to(cx - w / 2 * k, y + 22); ctx.line_to(cx + w / 2 * k, y + 22)
    ctx.line_to(cx + (w / 2 - d) * k, y - 34); ctx.line_to(cx - (w / 2 - d) * k, y - 34); ctx.close_path()
    gold_line(ctx, 1.5, a * 0.6)


def cube(ctx, cx, cy, s, a=1.0, rim=0.6):
    """Bloc sombre (fardeau) en perspective, arêtes dorées."""
    f = [(cx - s, cy - s * 0.55), (cx + s * 0.9, cy - s * 0.65), (cx + s * 0.95, cy + s * 0.55), (cx - s * 0.98, cy + s * 0.6)]
    top = [f[0], f[1], (f[1][0] + s * 0.25, f[1][1] - s * 0.35), (f[0][0] + s * 0.25, f[0][1] - s * 0.33)]
    for poly, col in ((top, (0.30, 0.29, 0.30)), (f, (0.17, 0.165, 0.18))):
        ctx.move_to(*poly[0])
        for p in poly[1:]:
            ctx.line_to(*p)
        ctx.close_path()
        ctx.set_source_rgba(*col, a)
        ctx.fill_preserve()
        ctx.set_source_rgba(*GOLD, rim * 0.5 * a)
        ctx.set_line_width(2.5)
        ctx.stroke()
    for i in range(3):
        y = cy - s * 0.3 + i * s * 0.32
        ctx.move_to(cx - s * 0.8, y); ctx.line_to(cx + s * 0.7, y - s * 0.04)
    ctx.set_source_rgba(0, 0, 0, 0.25 * a)
    ctx.set_line_width(3)
    ctx.stroke()


def ruins(ctx, y, shift=0.0, a=1.0, col=(0.10, 0.075, 0.055)):
    ctx.set_source_rgba(*col, a)
    xs = [40, 150, 260, 420, 560, 700, 830, 960]
    for i, x in enumerate(xs):
        x += shift
        hh = [260, 340, 180, 300, 230, 360, 200, 280][i]
        w = 46 if i % 3 else 60
        ctx.rectangle(x, y - hh, w, hh)
        ctx.fill()
        ctx.rectangle(x - 8, y - hh - 14, w + 16, 16)
        ctx.fill()
        if i % 2 == 0:                          # colonne brisée
            ctx.move_to(x, y - hh); ctx.line_to(x + w * 0.4, y - hh - 30); ctx.line_to(x + w, y - hh - 8)
            ctx.close_path(); ctx.fill()
    # arche
    ax = 600 + shift
    ctx.move_to(ax - 120, y); ctx.line_to(ax - 120, y - 200)
    ctx.arc(ax, y - 200, 120, math.pi, 2 * math.pi)
    ctx.line_to(ax + 120, y); ctx.line_to(ax + 80, y); ctx.line_to(ax + 80, y - 200)
    ctx.arc_negative(ax, y - 200, 80, 2 * math.pi, math.pi)
    ctx.line_to(ax - 80, y); ctx.close_path()
    ctx.fill()
    ctx.rectangle(-10, y - 30, W + 20, 60)
    ctx.fill()


def shards(ctx, seed, cx, cy, n, k, t, a=1.0, spread=420, gold=1.0):
    R = rng(seed)
    for i in range(n):
        ang = R.uniform(0, 2 * math.pi)
        dist = spread * eo(k) * R.uniform(0.4, 1.0)
        x = cx + math.cos(ang) * dist
        y = cy + math.sin(ang) * dist - 160 * k * R.uniform(0.3, 1)
        s = R.uniform(14, 34) * (1 - 0.4 * k)
        rot = t * R.uniform(-1.5, 1.5) + ang
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot)
        ctx.move_to(-s, -s * 0.6); ctx.line_to(s * 0.8, -s * 0.8); ctx.line_to(s, s * 0.7); ctx.line_to(-s * 0.7, s)
        ctx.close_path()
        ctx.restore()
        c = [0.25 + 0.7 * gold, 0.25 + 0.5 * gold, 0.28 + 0.06 * gold]
        ctx.set_source_rgba(*c, a * (1 - 0.6 * k))
        ctx.fill()


def milky_way(ctx, t, a=1.0):
    R = rng(21)
    ctx.save()
    ctx.translate(W / 2, 800); ctx.rotate(-0.55 + t * 0.004)
    g = cairo.LinearGradient(0, -260, 0, 260)
    g.add_color_stop_rgba(0, 0.5, 0.55, 0.75, 0)
    g.add_color_stop_rgba(0.5, 0.75, 0.70, 0.62, 0.13 * a)
    g.add_color_stop_rgba(1, 0.5, 0.55, 0.75, 0)
    ctx.rectangle(-1400, -260, 2800, 520)
    ctx.set_source(g)
    ctx.fill()
    for _ in range(700):
        x, y = R.uniform(-1300, 1300), R.normal(0, 110)
        r = R.uniform(0.5, 1.8)
        ph = R.uniform(0, 6.28)
        ctx.arc(x, y, r, 0, 2 * math.pi)
        ctx.set_source_rgba(1, 0.96, 0.9, a * (0.3 + 0.5 * (0.5 + 0.5 * math.sin(t * 1.3 + ph))))
        ctx.fill()
    ctx.restore()


def sun(ctx, cy, r, t, a=1.0):
    for i in range(28):
        ang = math.pi + i * math.pi / 27 + 0.03 * math.sin(t * 0.4)
        ctx.move_to(W / 2, cy)
        ctx.line_to(W / 2 + 1500 * math.cos(ang - 0.025), cy + 1500 * math.sin(ang - 0.025))
        ctx.line_to(W / 2 + 1500 * math.cos(ang + 0.025), cy + 1500 * math.sin(ang + 0.025))
        ctx.close_path()
    rg = cairo.RadialGradient(W / 2, cy, r, W / 2, cy, 1300)
    rg.add_color_stop_rgba(0, *GOLD, 0.30 * a)
    rg.add_color_stop_rgba(1, *GOLD, 0)
    ctx.set_source(rg)
    ctx.fill()
    glow(ctx, W / 2, cy, r * 4.5, GOLD, 0.55 * a)
    ctx.arc(W / 2, cy, r, 0, 2 * math.pi)
    rg2 = cairo.RadialGradient(W / 2, cy, 0, W / 2, cy, r)
    rg2.add_color_stop_rgba(0, 1, 0.97, 0.85, a)
    rg2.add_color_stop_rgba(1, 1, 0.80, 0.45, a)
    ctx.set_source(rg2)
    ctx.fill()


def cracks(ctx, seed, cx, y, k, a=1.0, n=5, length=460):
    R = rng(seed)
    for j in range(n):
        x, yy = cx + R.uniform(-60, 60), y + R.uniform(10, 60)
        ang = R.uniform(-0.25, 0.25) + (0 if j % 2 else math.pi)
        pts = [(x, yy)]
        steps = 9
        for i in range(int(steps * clamp(k * 1.2 - j * 0.05)) + 1):
            x += math.cos(ang) * length / steps * R.uniform(0.6, 1.2)
            yy += R.uniform(-1, 1) * 18 + 9
            pts.append((x, yy))
        if len(pts) < 2:
            continue
        ctx.move_to(*pts[0])
        for p in pts[1:]:
            ctx.line_to(*p)
        path = ctx.copy_path()
        ctx.set_source_rgba(0, 0, 0, a)
        ctx.set_line_width(9)
        ctx.stroke()
        ctx.append_path(path)
        gold_line(ctx, 2.5, a * 0.85, col=(1.0, 0.55, 0.2))


def footprint(ctx, x, y, s, a, col=GOLD):
    for dx, dy in ((-9, 0), (9, -13)):
        ctx.save(); ctx.translate(x + dx * s, y + dy * s); ctx.scale(0.45 * s, 0.9 * s)
        ctx.arc(0, 0, 12, 0, 2 * math.pi); ctx.restore()
        ctx.set_source_rgba(*col, a)
        ctx.fill()


def book(ctx, cx, cy, s, a, k):
    glow(ctx, cx, cy, 300 * s, GOLD, 0.45 * a)
    for side in (-1, 1):
        ctx.move_to(cx, cy + 20 * s)
        ctx.curve_to(cx + side * 60 * s, cy - 10 * s, cx + side * 140 * s, cy - 10 * s, cx + side * 190 * s, cy)
        ctx.line_to(cx + side * 190 * s, cy - 120 * s)
        ctx.curve_to(cx + side * 140 * s, cy - 130 * s, cx + side * 60 * s, cy - 130 * s, cx, cy - 100 * s)
        ctx.close_path()
        ctx.set_source_rgba(0.98, 0.90, 0.70, 0.18 * a)
        ctx.fill_preserve()
        gold_line(ctx, 3 * s, a)
        for i in range(5):
            yy = cy - 95 * s + i * 20 * s
            ctx.move_to(cx + side * 30 * s, yy + 6 * s)
            ctx.line_to(cx + side * (30 + 130 * clamp(k * 2 - i * 0.15)) * s, yy)
        gold_line(ctx, 1.4 * s, a * 0.8)


# ------------------------------------------------------------------ scènes — Al-Baqara 2:286
def rocher(ctx, s):
    """Rocher porté à bout de bras ; il s'allège et s'illumine (« selon sa capacité »)."""
    k = s.ka(0.35, 1.0)
    sky(ctx, EMBER, s.t, stars=0.6, horizon_glow=(GOLD, 0.12 + 0.25 * k, 1050, 900))
    hills(ctx, rim=(GOLD, 0.25))
    strain = (1 - k) * 4 * math.sin(s.t * 9)
    figure(ctx, W / 2, GY, 560, "porte", rim=0.3 + 0.6 * k, light=0, bob=strain / 560)
    rock(ctx, W / 2, GY - 560 * 1.17 + strain, 175 * (1 - 0.22 * k), seed=4, gold=k)


def balance_sc(ctx, s):
    """Balance dorée : un orbe de lumière (le bien) et une pierre sombre (le mal)."""
    kb, km = s.ka(0.05, 0.40), s.ka(0.55, 0.95)
    sky(ctx, EMBER, s.t, stars=0.5, horizon_glow=(GOLD, 0.16, 1250, 800))
    hills(ctx, rim=(GOLD, 0.2))
    tilt = 0.10 * ease(kb) - 0.10 * ease(km) + 0.015 * math.sin(s.t * 1.3)

    def good(x, y):
        if kb > 0:
            glow(ctx, x, y - 26, 90, GOLD_L, 0.7 * kb)
            ctx.arc(x, y - 26, 22 * eo(kb), 0, 2 * math.pi)
            ctx.set_source_rgba(1, 0.95, 0.8, kb)
            ctx.fill()

    def bad(x, y):
        if km > 0:
            rock(ctx, x, y - 24, 26 * eo(km), seed=9, a=km)

    balance(ctx, W / 2, 1030, 1.0, tilt, 1.0, good, bad)
    figure(ctx, 210, GY, 230, "debout", back=True, rim=0.5)


def tapis(ctx, s):
    """Nuit étoilée, croissant de lune ; le personnage debout sur un tapis de prière. Des croix rouges
    (l'oubli, l'erreur) apparaissent puis se dissipent en poussière dorée."""
    ke = s.ka(0.45, 0.9)
    sky(ctx, NIGHT, s.t, stars=1.0)
    crescent(ctx, 820, 880, 46)
    hills(ctx, col=(0.02, 0.022, 0.032), rim=((0.6, 0.65, 0.8), 0.15))
    mat(ctx, W / 2, GY - 10, 520)
    figure(ctx, W / 2, GY - 10, 540, "debout", rim=0.25, light=1)
    R = rng(5)
    for i in range(9):
        ang = i * 2 * math.pi / 9 + 0.3
        x, y = W / 2 + 300 * math.cos(ang), GY - 330 + 250 * math.sin(ang)
        ti = clamp(ke * 1.6 - i * 0.07)
        fade = 1 - s.fade_end(0.9)
        cross(ctx, x, y, 26 * eo(ti), ti * fade * 0.9)
    if s.fade_end(0.9) > 0:
        motes(ctx, 33, 40, 200, 880, GY - 600, GY - 80, s.t, a=0.8 * s.fade_end(0.9), speed=40)


def fardeau(ctx, s):
    """Un bloc lourd posé sur les épaules ; le personnage plie les genoux."""
    k = s.k
    sky(ctx, DUSK, s.t, stars=0.3, horizon_glow=(GOLD, 0.18, 1650, 700))
    hills(ctx, rim=(GOLD, 0.3))
    sway = 5 * math.sin(s.t * 2.2)
    figure(ctx, W / 2 + sway, GY, 560, "charge", rim=0.5, light=-1)
    sz = 165 + 20 * k
    cube(ctx, W / 2 + sway, GY - 560 * 0.90 - sz * 0.62, sz, rim=0.5)
    motes(ctx, 7, 14, 300, 780, GY - 40, GY, s.t, col=(0.6, 0.5, 0.4), a=0.5, speed=8, up=True)


def ruines(ctx, s):
    """Ruines de cités anciennes à l'horizon (« ceux qui vécurent avant nous ») ; le personnage de dos."""
    sky(ctx, DUSK, s.t, stars=0.25, horizon_glow=(GOLD, 0.22, 1500, 800))
    ruins(ctx, 1560, shift=-20 * s.k, a=1.0)
    motes(ctx, 12, 30, 0, W, 1100, 1600, s.t, col=(0.9, 0.7, 0.45), a=0.35, speed=6)
    hills(ctx, col=(0.035, 0.03, 0.03), rim=(GOLD, 0.22))
    figure(ctx, W / 2 + 60, GY + 30, 600, "debout", back=True, rim=0.55, light=0)


def dua(ctx, s):
    """Mains levées ; le rocher sombre au-dessus éclate en éclats dorés, une lumière descend."""
    kb = s.ka(0.30, 0.95)
    sky(ctx, EMBER, s.t, stars=0.5)
    beam(ctx, W / 2, 0, GY, 180, 760, 0.12 + 0.35 * kb)
    hills(ctx, rim=(GOLD, 0.3))
    if kb < 0.12:
        rock(ctx, W / 2, 960, 170, seed=6, a=1 - kb / 0.12)
    shards(ctx, 2, W / 2, 960, 18, kb, s.t, a=1.0, gold=kb)
    motes(ctx, 3, 40, 340, 740, 300, GY - 100, s.t, a=0.6 * kb, speed=30, up=False)
    figure(ctx, W / 2, GY, 560, "dua", rim=0.4 + 0.5 * kb, light=0)


def sujud(ctx, s):
    """Prosternation sous un faisceau de lumière ; des particules sombres (les fautes) s'élèvent et
    s'effacent."""
    k = s.ka(0.0, 1.0)
    sky(ctx, EMBER, s.t, stars=0.4)
    beam(ctx, W / 2, 0, GY + 40, 160, 820, 0.42)
    hills(ctx, rim=(GOLD, 0.35))
    glow(ctx, W / 2, GY - 60, 380, GOLD, 0.25)
    R = rng(8)
    for i in range(60):
        x0, ph, sp = R.uniform(260, 820), R.uniform(0, 1), R.uniform(0.6, 1.4)
        life = (s.lt * 0.28 * sp + ph) % 1.0
        y = GY - 120 - life * 700
        r = R.uniform(3, 9) * (1 - life)
        a = (1 - life) * (1 - 0.7 * k)
        ctx.arc(x0 + 30 * math.sin(life * 6 + ph * 9), y, r, 0, 2 * math.pi)
        ctx.set_source_rgba(0.05, 0.04, 0.04, a)
        ctx.fill()
    motes(ctx, 18, 30, 260, 820, 400, GY - 80, s.t, a=0.5 + 0.4 * k, speed=25, up=False)
    prosterne(ctx, W / 2 + 10, GY - 4, 560, outline=1.0)


def cosmos(ctx, s):
    """Immensité du ciel étoilé ; un tout petit personnage debout, de dos."""
    sky(ctx, NIGHT, s.t, stars=1.0)
    milky_way(ctx, s.t)
    hills(ctx, col=(0.015, 0.016, 0.022), rim=((0.6, 0.65, 0.8), 0.18))
    figure(ctx, W / 2, GY - 22, 150, "debout", back=True, rim=0.3)


def aube(ctx, s):
    """Le soleil se lève derrière les collines ; le personnage de dos face à la lumière."""
    k = s.k
    sky(ctx, ((0.05, 0.035, 0.03), (0.40, 0.22, 0.09)), s.t, stars=0.15 * (1 - k))
    sun(ctx, GY - 30 - 60 * ease(k), 150, s.t)
    hills(ctx, col=(0.04, 0.03, 0.03), rim=(GOLD_L, 0.5),
          far=((0.11, 0.07, 0.05), GY - 140))
    figure(ctx, W / 2, GY + 30, 560, "debout", back=True, rim=0.9, light=0)


# ------------------------------------------------------------------ scènes — Az-Zalzala (99)
def etoiles(ctx, s):
    """Ciel étoilé paisible ; le personnage, petit, de dos, regarde l'horizon."""
    sky(ctx, NIGHT, s.t, stars=1.0, horizon_glow=((0.5, 0.55, 0.8), 0.10, GY, 700))
    milky_way(ctx, s.t, a=0.6)
    hills(ctx, col=(0.016, 0.017, 0.024), rim=((0.6, 0.65, 0.8), 0.2))
    figure(ctx, W / 2, GY - 20, 230, "debout", back=True, rim=0.25)


def _shake(ctx, s, amp):
    ctx.translate(amp * math.sin(s.t * 47) * math.sin(s.t * 3.1), amp * 0.6 * math.sin(s.t * 39 + 1))


def seisme(ctx, s):
    """La terre tremble : l'image vibre, le sol se fissure, des pierres tombent ; le personnage cherche
    l'équilibre."""
    k = s.ka(0.0, 1.0)
    amp = 16 * (0.4 + 0.6 * k)
    ctx.save()
    _shake(ctx, s, amp)
    sky(ctx, EMBER, s.t, stars=0.4, horizon_glow=((1.0, 0.45, 0.2), 0.10 + 0.15 * k, GY, 800))
    hills(ctx, rim=((1.0, 0.5, 0.2), 0.3))
    cracks(ctx, 4, W / 2, GY - 10, k)
    R = rng(14)
    for i in range(16):
        x, ph, sz = R.uniform(60, 1020), R.uniform(0, 1), R.uniform(6, 16)
        y = ((s.lt * 0.9 + ph) % 1.0) * (GY - 300) + 200
        ctx.arc(x, y, sz, 0, 2 * math.pi)
        ctx.set_source_rgba(0.2, 0.18, 0.18, 0.9)
        ctx.fill()
    figure(ctx, W / 2, GY + 10, 540, "equilibre", rim=0.35, light=0, bob=0.01 * math.sin(s.t * 13))
    ctx.restore()


def fardeaux(ctx, s):
    """Le sol s'ouvre et laisse sortir ce qu'il porte : des formes sombres s'élèvent dans une poussière d'or."""
    k = s.ka(0.0, 1.0)
    ctx.save()
    _shake(ctx, s, 6)
    sky(ctx, EMBER, s.t, stars=0.4, horizon_glow=((1.0, 0.5, 0.2), 0.18, GY, 700))
    hills(ctx, rim=((1.0, 0.5, 0.2), 0.3))
    cracks(ctx, 4, W / 2, GY - 10, 1.0)
    R = rng(31)
    for i in range(9):
        x, d, sz = R.uniform(140, 940), R.uniform(0, 0.5), R.uniform(30, 70)
        p = ease(clamp((k - d) / 0.6))
        y = GY + 20 - p * R.uniform(300, 700)
        if p > 0:
            glow(ctx, x, y + sz, sz * 3, (1.0, 0.6, 0.25), 0.25 * p)
            rock(ctx, x, y, sz, seed=40 + i, gold=0.15, rot=s.t * 0.3 * (1 if i % 2 else -1))
    motes(ctx, 44, 50, 100, 980, 900, GY, s.t, col=(1.0, 0.75, 0.4), a=0.6, speed=50)
    figure(ctx, 170, GY + 10, 300, "debout", rim=0.3, light=1)
    ctx.restore()


def question(ctx, s):
    """L'homme, une main sur la capuche, regarde autour de lui ; des ondes traversent le sol."""
    ctx.save()
    _shake(ctx, s, 4)
    sky(ctx, EMBER, s.t, stars=0.5, horizon_glow=((1.0, 0.5, 0.2), 0.12, GY, 700))
    hills(ctx, rim=((1.0, 0.5, 0.2), 0.25))
    cracks(ctx, 4, W / 2, GY - 10, 1.0, a=0.7)
    for i in range(4):
        r = ((s.lt * 140 + i * 160) % 640)
        ctx.save(); ctx.translate(W / 2, GY + 10); ctx.scale(1, 0.18)
        ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.restore()
        ctx.set_source_rgba(1.0, 0.65, 0.3, 0.35 * (1 - r / 640))
        ctx.set_line_width(3)
        ctx.stroke()
    turn = 0.6 * math.sin(s.lt * 1.3)
    figure(ctx, W / 2, GY + 10, 560, "tete", rim=0.4, light=-1 if turn < 0 else 1)
    ctx.restore()


def traces(ctx, s):
    """Sur le sol, des empreintes s'allument une à une : la terre raconte ce qui s'est fait sur elle."""
    k = s.ka(0.0, 1.0)
    sky(ctx, NIGHT, s.t, stars=0.8)
    hills(ctx, y=GY - 330, col=(0.03, 0.03, 0.04), rim=((0.6, 0.65, 0.8), 0.15))
    n = 14
    for i in range(n):
        p = i / (n - 1)
        x = W / 2 + 260 * math.sin(p * 3.2) * (1 - p * 0.6)
        y = H - 60 - p * 640
        sc = 2.2 - 1.5 * p
        a = clamp(k * 1.3 * n - i) if i < n else 0
        glow(ctx, x, y, 60 * sc, GOLD, 0.25 * a)
        footprint(ctx, x + (10 if i % 2 else -10) * sc, y, sc, a)
    figure(ctx, 860, GY - 330, 190, "debout", back=False, rim=0.3)


def ordre(ctx, s):
    """Une colonne de lumière descend du ciel jusqu'au sol, qui s'illumine (la terre obéit à l'ordre reçu)."""
    k = s.ka(0.0, 0.8)
    sky(ctx, NIGHT, s.t, stars=0.9)
    y1 = 200 + (GY - 200) * eo(k)
    beam(ctx, W / 2, 0, y1, 90, 260, 0.5)
    hills(ctx, col=(0.02, 0.022, 0.03), rim=(GOLD, 0.15 + 0.5 * k))
    if k > 0.8:
        kk = (k - 0.8) / 0.2
        ctx.save(); ctx.translate(W / 2, GY - 10); ctx.scale(1, 0.16)
        glow(ctx, 0, 0, 700 * kk, GOLD, 0.6)
        ctx.restore()
    motes(ctx, 51, 40, 380, 700, 100, GY, s.t, a=0.6, speed=60, up=False)
    figure(ctx, 210, GY - 10, 220, "debout", rim=0.5, light=1)


def foule(ctx, s):
    """Des personnages, en groupes épars, sortent et avancent vers l'horizon."""
    sky(ctx, DUSK, s.t, stars=0.3, horizon_glow=(GOLD, 0.2, 1300, 900))
    hills(ctx, y=1350, col=(0.06, 0.045, 0.04), rim=(GOLD, 0.25))
    ctx.rectangle(0, 1340, W, H)
    g = cairo.LinearGradient(0, 1340, 0, H)
    g.add_color_stop_rgb(0, 0.06, 0.045, 0.04)
    g.add_color_stop_rgb(1, 0.03, 0.025, 0.025)
    ctx.set_source(g)
    ctx.fill()
    R = rng(77)
    people = []
    for grp in range(7):
        gx, gy = R.uniform(120, 960), R.uniform(0.0, 1.0)
        for j in range(R.integers(2, 6)):
            people.append((gx + R.uniform(-70, 70), gy + R.uniform(-0.04, 0.04), R.uniform(0, 6)))
    for x, d, ph in sorted(people, key=lambda p: p[1]):
        depth = clamp(d - s.lt * 0.025)
        y = 1360 + depth * 520
        hh = 60 + depth * 200
        xx = W / 2 + (x - W / 2) * (0.5 + 0.7 * depth)
        figure(ctx, xx, y, hh, "debout", back=True, rim=0.6, bob=0.01 * math.sin(s.t * 5 + ph))
    motes(ctx, 61, 30, 0, W, 1200, H, s.t, col=(0.9, 0.7, 0.45), a=0.35, speed=8)


def oeuvres(ctx, s):
    """Un livre lumineux s'ouvre devant le personnage : ses œuvres lui sont montrées."""
    k = s.ka(0.0, 1.0)
    sky(ctx, EMBER, s.t, stars=0.5)
    hills(ctx, rim=(GOLD, 0.3))
    figure(ctx, W / 2, GY, 560, "livre", rim=0.4 + 0.4 * k, light=0)
    book(ctx, W / 2, GY - 300 + 6 * math.sin(s.t * 1.5), 0.75, eo(k * 2), k)
    motes(ctx, 70, 30, 300, 780, 900, GY - 200, s.t, a=0.6 * k, speed=25)


def _atome(ctx, s, good: bool):
    k = s.ka(0.05, 0.9)
    col = GOLD_L if good else (1.0, 0.35, 0.25)
    sky(ctx, EMBER if good else ((0.03, 0.02, 0.022), (0.12, 0.05, 0.045)), s.t, stars=0.5,
        horizon_glow=(col, 0.12, 1250, 800))
    hills(ctx, rim=(col, 0.2))
    tilt = (0.12 if good else -0.12) * ease(k) + 0.01 * math.sin(s.t * 1.4)

    def speck(x, y):
        a = clamp(k * 3)
        ring = 70 + 10 * math.sin(s.t * 3)
        ctx.arc(x, y - 30, ring, 0, 2 * math.pi)
        ctx.set_source_rgba(*col, 0.6 * a)
        ctx.set_line_width(2.5)
        ctx.stroke()
        ctx.move_to(x + ring * 0.7, y - 30 - ring * 0.7); ctx.line_to(x + ring * 1.4, y - 30 - ring * 1.4)
        ctx.stroke()
        glow(ctx, x, y - 30, 60, col, 0.8 * a)
        ctx.arc(x, y - 30, 4.5, 0, 2 * math.pi)
        ctx.set_source_rgba(1, 1, 1, a)
        ctx.fill()

    balance(ctx, W / 2, 1030, 1.0, tilt, 1.0, speck if good else None, None if good else speck)
    figure(ctx, 880 if good else 200, GY, 230, "debout", back=True, rim=0.5)


def atome_bien(ctx, s):
    """Balance dorée : une poussière de lumière, grosse comme un atome, fait pencher le plateau du bien."""
    _atome(ctx, s, True)


def atome_mal(ctx, s):
    """Balance : une poussière rouge, grosse comme un atome, fait pencher le plateau du mal."""
    _atome(ctx, s, False)


SCENES = {"rocher": rocher, "balance": balance_sc, "tapis": tapis, "fardeau": fardeau, "ruines": ruines, "dua": dua,
          "sujud": sujud, "cosmos": cosmos, "aube": aube, "etoiles": etoiles, "seisme": seisme,
          "fardeaux": fardeaux, "question": question, "traces": traces, "ordre": ordre, "foule": foule,
          "oeuvres": oeuvres, "atome_bien": atome_bien, "atome_mal": atome_mal}
