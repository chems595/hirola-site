"""Motifs animés « trait doré sur fond noir » pour les vidéos de récitation.

Chaque motif est une fonction `motif(ctx, p, u, s)` :
  ctx : contexte cairo (1080×1920, fond transparent) ;
  p   : avancement du plan, de 0 à 1 (borné) ;
  u   : temps local en secondes (continue après la fin du plan, pour les mouvements perpétuels) ;
  s   : dict d'options (centre, graine…).
Le halo lumineux est ajouté ensuite par le moteur de rendu (flou de la couche de traits) : ici, on ne dessine
que des traits nets et quelques aplats sombres.

Règles : aucun être humain identifiable (silhouettes génériques sans visage), aucun prophète, aucun ange, aucune
représentation d'Allah, aucun texte ni lettre arabe dessinés (l'arabe vient uniquement des textes vérifiés).
"""
from __future__ import annotations

import math
import random

import cairo

GOLD = (0.93, 0.76, 0.45)
GOLD_PALE = (1.0, 0.90, 0.68)
FIRE = (1.0, 0.52, 0.20)
DARK = (0.035, 0.035, 0.05)
CX, CY = 540, 1190          # centre de la zone d'illustration (sous le texte)


# ---------------------------------------------------------------- utilitaires
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def seg(p, a, b):
    return clamp((p - a) / (b - a)) if b > a else float(p >= b)


def ease(x):                        # in-out cubique
    x = clamp(x)
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def path_length(ctx) -> float:
    L, x0, y0, sx, sy = 0.0, 0.0, 0.0, 0.0, 0.0
    for kind, pts in ctx.copy_path_flat():
        if kind == cairo.PATH_MOVE_TO:
            x0, y0 = pts
            sx, sy = pts
        elif kind == cairo.PATH_LINE_TO:
            L += math.hypot(pts[0] - x0, pts[1] - y0)
            x0, y0 = pts
        elif kind == cairo.PATH_CLOSE_PATH:
            L += math.hypot(sx - x0, sy - y0)
            x0, y0 = sx, sy
    return L


def stroke(ctx, w=4.0, a=1.0, col=GOLD, draw=1.0, keep=False):
    """Trace le chemin courant ; `draw` < 1 le dessine partiellement (effet « tracé à la main »)."""
    if a <= 0.003 or draw <= 0.001:
        ctx.new_path()
        return
    ctx.set_source_rgba(*col, a)
    ctx.set_line_width(w)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    if draw < 0.999:
        L = path_length(ctx)
        ctx.set_dash([max(0.01, L * draw), L + 50])
    (ctx.stroke_preserve if keep else ctx.stroke)()
    ctx.set_dash([])


def fill(ctx, col, a, keep=True):
    ctx.set_source_rgba(*col, a)
    (ctx.fill_preserve if keep else ctx.fill)()


def dot(ctx, x, y, r, a=1.0, col=GOLD_PALE):
    if a <= 0.003:
        return
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.set_source_rgba(*col, a)
    ctx.fill()


def soft_light(ctx, x, y, r, a, col=GOLD):
    if a <= 0.003:
        return
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *col, a)
    g.add_color_stop_rgba(0.35, *col, a * 0.35)
    g.add_color_stop_rgba(1, *col, 0)
    ctx.set_source(g)
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.fill()


def ground(ctx, y=1520, x0=120, x1=960, a=0.55, draw=1.0):
    ctx.move_to(x0, y)
    ctx.line_to(x1, y)
    stroke(ctx, 3, a, draw=draw)


def figure(ctx, x, feet, a=1.0, s=1.0, draw=1.0):
    """Silhouette générique (tête ronde, manteau), sans visage : comme la référence."""
    if a <= 0.003:
        return
    h = 250 * s
    head_r = 30 * s
    hy = feet - h + head_r
    ctx.arc(x, hy, head_r, 0, 2 * math.pi)
    fill(ctx, DARK, 0.95 * a)
    stroke(ctx, 3.5, a, draw=draw)
    top = hy + head_r + 8 * s
    ctx.move_to(x - 18 * s, top)
    ctx.curve_to(x - 58 * s, top + 6 * s, x - 62 * s, top + 40 * s, x - 60 * s, top + 80 * s)
    ctx.line_to(x - 54 * s, feet - 10 * s)
    ctx.line_to(x + 54 * s, feet - 10 * s)
    ctx.line_to(x + 60 * s, top + 80 * s)
    ctx.curve_to(x + 62 * s, top + 40 * s, x + 58 * s, top + 6 * s, x + 18 * s, top)
    ctx.close_path()
    fill(ctx, DARK, 0.95 * a)
    stroke(ctx, 3.5, a, draw=draw)
    for dx in (-24, 24):
        ctx.move_to(x + (dx - 12) * s, feet - 2 * s)
        ctx.line_to(x + (dx + 12) * s, feet - 2 * s)
        stroke(ctx, 6 * s, a * 0.9, draw=draw)


def coin(ctx, x, y, rx=50, ry=13, a=1.0):
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ry / rx)
    ctx.arc(0, 0, rx, 0, 2 * math.pi)
    ctx.restore()
    fill(ctx, (0.10, 0.08, 0.04), 0.96 * a)
    stroke(ctx, 3, a)
    ctx.save()
    ctx.translate(x, y - 1)
    ctx.scale(1, ry / rx)
    ctx.arc(0, 0, rx * 0.72, 0, 2 * math.pi)
    ctx.restore()
    stroke(ctx, 1.6, a * 0.55)


def rng(seed):
    return random.Random(seed)


# ---------------------------------------------------------------- motifs
def lumiere(ctx, p, u, s):
    """Basmala : des points de lumière convergent et forment un anneau."""
    r0 = rng(s.get("graine", 1))
    cx, cy = CX, CY - 20
    ring = 150
    k = ease(seg(p, 0.0, 0.8))
    for i in range(110):
        ang0 = r0.uniform(0, 2 * math.pi)
        rad0 = r0.uniform(300, 620)
        ang_t = 2 * math.pi * i / 110
        ang = ang0 + (ang_t - ang0 + 2 * math.pi * 1.0) * k
        rad = rad0 + (ring - rad0) * k
        tw = 0.6 + 0.4 * math.sin(u * 3 + i)
        dot(ctx, cx + rad * math.cos(ang), cy + rad * math.sin(ang), 2.2 + 1.2 * k, a=(0.35 + 0.6 * k) * tw)
    ctx.arc(cx, cy, ring + 22, -math.pi / 2, 1.5 * math.pi)
    stroke(ctx, 3, 0.9, draw=ease(seg(p, 0.45, 1.0)))
    soft_light(ctx, cx, cy, 260, 0.30 * ease(seg(p, 0.3, 1.0)))
    dot(ctx, cx, cy, 10 + 2 * math.sin(u * 2), a=0.9 * ease(seg(p, 0.5, 1.0)))


def pieces(ctx, p, u, s):
    """102:1 — la course aux richesses : les piles de pièces montent, un homme ne les quitte pas des yeux."""
    base = 1520
    ground(ctx, base, draw=ease(seg(p, 0, 0.25)))
    figure(ctx, 290, base, a=ease(seg(p, 0.0, 0.25)), draw=ease(seg(p, 0, 0.3)))
    stacks = [(560, 7), (690, 11), (820, 15)]
    for i, (x, n) in enumerate(stacks):
        for k in range(n):
            tk = 0.10 + 0.05 * i + 0.78 * (k + 1) / n
            e = seg(p, tk - 0.10, tk)
            if e <= 0:
                continue
            y = base - 16 - k * 17 - 320 * (1 - ease_out(e)) ** 2
            coin(ctx, x, y, a=ease(e * 1.5))
        top_y = base - 16 - n * 17 * ease(seg(p, 0.1, 0.95))
        glint = 0.5 + 0.5 * math.sin(u * 4 + i * 2)
        dot(ctx, x + 22, top_y - 8, 3.5, a=0.8 * glint * seg(p, 0.3, 0.6))
    soft_light(ctx, 690, base - 120, 300, 0.10 + 0.12 * ease(seg(p, 0.3, 1)))


def tombes(ctx, p, u, s):
    """102:2 — jusqu'à visiter les tombes : un cimetière sous le croissant ; l'homme s'efface, les pièces restent."""
    base = 1520
    ground(ctx, base)
    # croissant de lune (disque moins un disque décalé)
    mx, my, mr = 800, 880, 58
    a_m = ease(seg(p, 0.05, 0.4))
    soft_light(ctx, mx, my, 210, 0.18 * a_m)
    ctx.push_group()
    ctx.arc(mx, my, mr, 0, 2 * math.pi)
    fill(ctx, GOLD_PALE, 0.9, keep=False)
    ctx.set_operator(cairo.OPERATOR_DEST_OUT)
    ctx.arc(mx + 30, my - 18, mr * 0.86, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0, 0, 1)
    ctx.fill()
    ctx.set_operator(cairo.OPERATOR_OVER)
    ctx.pop_group_to_source()
    ctx.paint_with_alpha(a_m)
    ground(ctx, 1452, x0=430, x1=960, a=0.22 * ease(seg(p, 0.05, 0.3)))
    # tombes vues de face : pierre dressée derrière un tertre bas ; deux rangées
    graves = [(545, 1450, 0.6), (700, 1445, 0.58), (850, 1450, 0.6), (610, 1514, 0.95), (800, 1514, 0.95)]
    for i, (x, y, sc) in enumerate(graves):
        d = ease(seg(p, 0.08 + 0.09 * i, 0.45 + 0.09 * i))
        if d <= 0:
            continue
        w, h = 200 * sc, 28 * sc
        sw, sh = 38 * sc, 118 * sc
        ctx.move_to(x - sw / 2, y - h * 0.4)
        ctx.line_to(x - sw / 2, y - sh)
        ctx.curve_to(x - sw / 2, y - sh - sw * 0.35, x + sw / 2, y - sh - sw * 0.35, x + sw / 2, y - sh)
        ctx.line_to(x + sw / 2, y - h * 0.4)
        fill(ctx, DARK, 0.97 * d)
        stroke(ctx, 3, 0.9, draw=d)
        ctx.move_to(x - w / 2, y)
        ctx.curve_to(x - w / 2 + 8, y - h * 1.25, x + w / 2 - 8, y - h * 1.25, x + w / 2, y)
        ctx.close_path()
        fill(ctx, DARK, 0.97 * d)
        stroke(ctx, 3, 0.9, draw=d)
    # pièces abandonnées au sol
    for j, (x, k) in enumerate([(170, 0), (205, 1), (240, 0)]):
        coin(ctx, x, base - 10 - k * 15, rx=26, ry=7, a=0.75)
    # l'homme avance puis s'efface
    fx = 290 + 90 * ease(seg(p, 0.0, 0.6))
    figure(ctx, fx, base, a=1.0 - 0.9 * ease(seg(p, 0.45, 1.0)))


def _hourglass(ctx, cx, cy, top_level, bot_level, flowing, u, a=1.0, draw=1.0, speed=1.0):
    H, W, neck = 470, 250, 11
    yt, yb = cy - H / 2, cy + H / 2

    def glass():
        ctx.move_to(cx - W / 2, yt)
        ctx.curve_to(cx - W / 2, yt + H * 0.30, cx - neck - 4, cy - 42, cx - neck, cy)
        ctx.curve_to(cx - neck - 4, cy + 42, cx - W / 2, yb - H * 0.30, cx - W / 2, yb)
        ctx.line_to(cx + W / 2, yb)
        ctx.curve_to(cx + W / 2, yb - H * 0.30, cx + neck + 4, cy + 42, cx + neck, cy)
        ctx.curve_to(cx + neck + 4, cy - 42, cx + W / 2, yt + H * 0.30, cx + W / 2, yt)
        ctx.close_path()

    # sable
    ctx.save()
    glass()
    ctx.clip()
    if top_level > 0.002:
        ctx.rectangle(cx - W, cy - (H / 2 - 6) * top_level, 2 * W, (H / 2 - 6) * top_level)
        fill(ctx, GOLD, 0.75 * a, keep=False)
    if bot_level > 0.002:
        lv = (H / 2 - 6) * bot_level
        mound = 34 * (1 - bot_level) * min(1, bot_level * 6)
        ctx.move_to(cx - W, yb)
        ctx.line_to(cx - W, yb - lv + mound)
        ctx.curve_to(cx - W / 3, yb - lv + mound, cx - 30, yb - lv - mound * 0.2, cx, yb - lv - mound * 0.2)
        ctx.curve_to(cx + 30, yb - lv - mound * 0.2, cx + W / 3, yb - lv + mound, cx + W, yb - lv + mound)
        ctx.line_to(cx + W, yb)
        ctx.close_path()
        fill(ctx, GOLD, 0.75 * a, keep=False)
    ctx.restore()
    if flowing > 0.01:
        surf = yb - (H / 2 - 6) * bot_level
        ctx.move_to(cx, cy)
        ctx.line_to(cx, surf)
        stroke(ctx, 3, 0.8 * a * flowing, col=GOLD_PALE)
        for i in range(7):
            f = ((u * 1.6 * speed) + i / 7) % 1.0
            dot(ctx, cx + math.sin(i * 7.3) * 2, cy + (surf - cy) * f, 2.4, a=0.9 * a * flowing)
    glass()
    stroke(ctx, 3.5, a, draw=draw)
    for y in (yt - 12, yb + 12):
        ctx.move_to(cx - W / 2 - 40, y)
        ctx.line_to(cx + W / 2 + 40, y)
        stroke(ctx, 7, a, draw=draw)
    for x in (cx - W / 2 - 28, cx + W / 2 + 28):
        ctx.move_to(x, yt - 12)
        ctx.line_to(x, yb + 12)
        stroke(ctx, 4, a * 0.9, draw=draw)


def sablier(ctx, p, u, s):
    """102:3 — « vous saurez bientôt » : le temps s'écoule."""
    d = ease(seg(p, 0, 0.3))
    k = ease(seg(p, 0.15, 1.0))
    _hourglass(ctx, CX, CY, 1 - k, k, flowing=seg(p, 0.15, 0.25) * (1 - seg(p, 0.97, 1.0)), u=u, draw=d)
    soft_light(ctx, CX, CY + 160, 260, 0.12 * k)


def sablier_retourne(ctx, p, u, s):
    """102:4 — « encore une fois » : le sablier se retourne, le temps repart, plus vite."""
    f = ease(seg(p, 0.02, 0.22))
    if f < 1:
        ctx.save()
        ctx.translate(CX, CY)
        ctx.rotate(math.pi * f)
        ctx.translate(-CX, -CY)
        _hourglass(ctx, CX, CY, 0.0, 1.0, flowing=0, u=u)
        ctx.restore()
    else:
        k = ease(seg(p, 0.24, 1.0)) * 0.85
        _hourglass(ctx, CX, CY, 1 - k, k, flowing=seg(p, 0.24, 0.3), u=u, speed=1.8)
    soft_light(ctx, CX, CY, 330, 0.10 + 0.08 * math.sin(u * 3) ** 2)


def voile(ctx, p, u, s):
    """102:5 — la science certaine : un voile s'ouvre sur une lumière."""
    o = ease(seg(p, 0.12, 0.85))
    light = 0.25 + 0.75 * o
    soft_light(ctx, CX, CY, 420, 0.55 * light)
    ctx.arc(CX, CY, 110, 0, 2 * math.pi)
    fill(ctx, GOLD_PALE, 0.25 + 0.5 * light, keep=True)
    stroke(ctx, 3, 0.9)
    for i in range(32):
        ang = 2 * math.pi * i / 32 + u * 0.05
        r1, r2 = 140, 140 + (90 + 60 * (i % 2)) * light
        ctx.move_to(CX + r1 * math.cos(ang), CY + r1 * math.sin(ang))
        ctx.line_to(CX + r2 * math.cos(ang), CY + r2 * math.sin(ang))
        stroke(ctx, 2.2, 0.75 * light)
    top, bot = 840, 1560
    ctx.move_to(150, top - 10)
    ctx.line_to(930, top - 10)
    stroke(ctx, 6, 0.9)
    for side in (-1, 1):
        inner = CX + side * (8 + 380 * o)
        outer = CX + side * 400
        ctx.move_to(outer, top)
        ctx.line_to(inner, top)
        for j in range(6):
            y = top + (bot - top) * (j + 1) / 6
            ctx.line_to(inner + side * 14 * math.sin(j * 1.7 + u * 1.2), y)
        ctx.line_to(outer, bot)
        ctx.close_path()
        fill(ctx, DARK, 0.97, keep=True)
        stroke(ctx, 3, 0.85)
        n = 6
        for j in range(1, n):
            x = inner + (outer - inner) * j / n
            ctx.move_to(x, top)
            ctx.curve_to(x + side * 10, top + 220, x - side * 12, bot - 220, x + side * 6 * math.sin(u + j), bot)
            stroke(ctx, 2, 0.45)


def _flame(ctx, x, base, w, h, sway):
    ctx.move_to(x - w / 2, base)
    ctx.curve_to(x - w / 2, base - h * 0.45, x - w * 0.1 + sway * 0.5, base - h * 0.6, x + sway, base - h)
    ctx.curve_to(x + w * 0.15 + sway * 0.5, base - h * 0.62, x + w / 2, base - h * 0.42, x + w / 2, base)
    ctx.close_path()


def fournaise(ctx, p, u, s):
    """102:6 — vous verrez la Fournaise : des flammes montent, des braises s'élèvent."""
    base = 1530
    g = ease(seg(p, 0.0, 0.4))
    soft_light(ctx, CX, base, 520, 0.35 * g, col=FIRE)
    flames = [(300, 120, 260, 0.0), (420, 150, 380, 1.3), (540, 180, 470, 2.1), (660, 150, 400, 0.7), (780, 120, 280, 2.8)]
    for x, w, h, ph in flames:
        hh = h * g * (1 + 0.06 * math.sin(u * 7 + ph) + 0.04 * math.sin(u * 11.3 + ph * 2))
        sway = 22 * math.sin(u * 2.6 + ph) * g
        _flame(ctx, x, base, w, hh, sway)
        fill(ctx, FIRE, 0.10, keep=True)
        stroke(ctx, 3.5, 0.95, col=FIRE)
        _flame(ctx, x, base, w * 0.5, hh * 0.6, sway * 0.6)
        stroke(ctx, 2.5, 0.9, col=GOLD_PALE)
    r0 = rng(6)
    for i in range(70):
        life = (u * r0.uniform(0.25, 0.5) + r0.random()) % 1.0
        x = r0.uniform(220, 860) + 25 * math.sin(u * 1.5 + i)
        y = base - 40 - life * 650
        dot(ctx, x, y, r0.uniform(1.5, 3.2), a=g * (1 - life) * 0.9, col=FIRE if i % 3 else GOLD_PALE)
    ground(ctx, base, a=0.6)


def oeil(ctx, p, u, s):
    """102:7 — l'œil de la certitude : un œil s'ouvre, la flamme s'y reflète."""
    o = ease(seg(p, 0.05, 0.45))
    W = 300
    up, lo = 230 * o + 4, 170 * o + 4

    def lids():
        ctx.move_to(CX - W, CY)
        ctx.curve_to(CX - W * 0.45, CY - up, CX + W * 0.45, CY - up, CX + W, CY)
        ctx.curve_to(CX + W * 0.45, CY + lo, CX - W * 0.45, CY + lo, CX - W, CY)
        ctx.close_path()

    soft_light(ctx, CX, CY, 420, 0.12 + 0.12 * o, col=FIRE)
    ctx.save()
    lids()
    ctx.clip()
    ctx.arc(CX, CY, 108, 0, 2 * math.pi)
    fill(ctx, (0.16, 0.11, 0.05), 1.0)
    stroke(ctx, 3, 0.9)
    for i in range(28):
        ang = 2 * math.pi * i / 28
        ctx.move_to(CX + 50 * math.cos(ang), CY + 50 * math.sin(ang))
        ctx.line_to(CX + 100 * math.cos(ang), CY + 100 * math.sin(ang))
        stroke(ctx, 1.6, 0.55)
    ctx.arc(CX, CY, 46, 0, 2 * math.pi)
    fill(ctx, (0.0, 0.0, 0.0), 1.0, keep=False)
    fl = ease(seg(p, 0.35, 0.7))
    hh = 52 * fl * (1 + 0.08 * math.sin(u * 8))
    _flame(ctx, CX, CY + 22, 30, hh, 4 * math.sin(u * 3))
    fill(ctx, FIRE, 0.5 * fl, keep=True)
    stroke(ctx, 2.5, fl, col=FIRE)
    dot(ctx, CX + 30, CY - 30, 9, a=0.7 * o, col=(1, 1, 1))
    ctx.restore()
    lids()
    stroke(ctx, 4, 1.0)
    for i in range(9):
        t = 0.15 + 0.7 * i / 8
        x = (1 - t) ** 3 * (CX - W) + 3 * (1 - t) ** 2 * t * (CX - W * 0.45) + 3 * (1 - t) * t ** 2 * (CX + W * 0.45) + t ** 3 * (CX + W)
        y = (1 - t) ** 3 * CY + 3 * (1 - t) ** 2 * t * (CY - up) + 3 * (1 - t) * t ** 2 * (CY - up) + t ** 3 * CY
        ang = -math.pi / 2 + (t - 0.5) * 1.6
        ctx.move_to(x, y)
        ctx.line_to(x + 40 * math.cos(ang) * o, y + 40 * math.sin(ang) * o)
        stroke(ctx, 3, 0.85 * o)


# icônes des bienfaits (dans un cercle de rayon 72)
def _ic_eau(ctx, x, y, d):
    ctx.move_to(x, y - 40)
    ctx.curve_to(x + 10, y - 20, x + 30, y, x + 30, y + 14)
    ctx.curve_to(x + 30, y + 32, x + 16, y + 42, x, y + 42)
    ctx.curve_to(x - 16, y + 42, x - 30, y + 32, x - 30, y + 14)
    ctx.curve_to(x - 30, y, x - 10, y - 20, x, y - 40)
    stroke(ctx, 3, 1, draw=d)


def _ic_dattes(ctx, x, y, d):
    ctx.move_to(x, y - 44)
    ctx.curve_to(x - 4, y - 20, x - 2, y - 10, x, y - 6)
    stroke(ctx, 3, 1, draw=d)
    for dx, dy in [(-18, 4), (0, 10), (18, 4), (-9, 30), (9, 30)]:
        ctx.save()
        ctx.translate(x + dx, y + dy)
        ctx.scale(0.62, 1)
        ctx.arc(0, 0, 14, 0, 2 * math.pi)
        ctx.restore()
        stroke(ctx, 2.6, 1, draw=d)


def _ic_ble(ctx, x, y, d):
    ctx.move_to(x, y + 46)
    ctx.line_to(x, y - 44)
    stroke(ctx, 3, 1, draw=d)
    for i in range(4):
        yy = y - 30 + i * 16
        for side in (-1, 1):
            ctx.save()
            ctx.translate(x + side * 9, yy)
            ctx.rotate(side * 0.6)
            ctx.scale(0.45, 1)
            ctx.arc(0, 0, 12, 0, 2 * math.pi)
            ctx.restore()
            stroke(ctx, 2.4, 1, draw=d)


def _ic_soleil(ctx, x, y, d):
    ctx.arc(x, y, 20, 0, 2 * math.pi)
    stroke(ctx, 3, 1, draw=d)
    for i in range(10):
        a = 2 * math.pi * i / 10
        ctx.move_to(x + 30 * math.cos(a), y + 30 * math.sin(a))
        ctx.line_to(x + 42 * math.cos(a), y + 42 * math.sin(a))
        stroke(ctx, 2.6, 1, draw=d)


def _ic_maison(ctx, x, y, d):
    ctx.move_to(x - 36, y - 2)
    ctx.line_to(x, y - 36)
    ctx.line_to(x + 36, y - 2)
    ctx.move_to(x - 28, y - 8)
    ctx.line_to(x - 28, y + 38)
    ctx.line_to(x + 28, y + 38)
    ctx.line_to(x + 28, y - 8)
    ctx.move_to(x - 9, y + 38)
    ctx.line_to(x - 9, y + 12)
    ctx.line_to(x + 9, y + 12)
    ctx.line_to(x + 9, y + 38)
    stroke(ctx, 3, 1, draw=d)


def _ic_palmier(ctx, x, y, d):
    ctx.move_to(x + 4, y + 46)
    ctx.curve_to(x + 2, y + 20, x - 4, y - 4, x, y - 22)
    stroke(ctx, 3.4, 1, draw=d)
    for a, l in [(-2.6, 40), (-2.1, 44), (-1.0, 44), (-0.5, 40), (-1.57, 34)]:
        ctx.move_to(x, y - 22)
        ctx.curve_to(x + l * 0.5 * math.cos(a), y - 22 + l * 0.7 * math.sin(a) - 8,
                     x + l * math.cos(a), y - 22 + l * math.sin(a),
                     x + l * 1.05 * math.cos(a), y - 22 + l * math.sin(a) + 14)
        stroke(ctx, 2.6, 1, draw=d)


ICONES = [_ic_eau, _ic_dattes, _ic_ble, _ic_soleil, _ic_maison, _ic_palmier]


def _question_points():
    pts = []
    cx, cy, r = CX, CY - 60, 82
    for i in range(30):
        a = math.radians(200 + (450 - 200) * i / 29)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    x0, y0 = pts[-1]
    for i in range(1, 6):
        pts.append((x0, y0 + i * 14))
    for i in range(4):
        pts.append((CX + 5 * math.cos(i * math.pi / 2), CY + 120 + 5 * math.sin(i * math.pi / 2)))
    return pts


def delices(ctx, p, u, s):
    """102:8 — interrogés sur les délices : les bienfaits apparaissent, puis la question se forme."""
    R = 300
    q = ease(seg(p, 0.55, 0.85))
    ctx.arc(CX, CY, R, -math.pi / 2, 1.5 * math.pi)
    stroke(ctx, 1.5, 0.3, draw=ease(seg(p, 0, 0.35)))
    for i, ic in enumerate(ICONES):
        ang = -math.pi / 2 + 2 * math.pi * i / len(ICONES) + u * 0.04
        x, y = CX + R * math.cos(ang), CY + R * math.sin(ang)
        d = ease(seg(p, 0.0 + i * 0.065, 0.14 + i * 0.065))
        if d <= 0:
            continue
        ctx.push_group()
        ctx.arc(x, y, 72, -math.pi / 2, 1.5 * math.pi)
        fill(ctx, DARK, 0.9, keep=True)
        stroke(ctx, 3, 0.95, draw=d)
        ic(ctx, x, y, d)
        ctx.pop_group_to_source()
        ctx.paint_with_alpha(1.0 - 0.45 * q)
    pts = _question_points()
    r0 = rng(8)
    for i, (tx, ty) in enumerate(pts):
        ang = r0.uniform(0, 2 * math.pi)
        sx, sy = CX + R * math.cos(ang), CY + R * math.sin(ang)
        k = ease(seg(p, 0.52 + 0.004 * i, 0.82 + 0.004 * i))
        if k <= 0:
            continue
        x = sx + (tx - sx) * k + (1 - k) * 30 * math.sin(u * 2 + i)
        y = sy + (ty - sy) * k
        dot(ctx, x, y, 4.2 if i < len(pts) - 4 else 5.5, a=0.25 + 0.75 * k)
    soft_light(ctx, CX, CY, 260, 0.10 + 0.14 * q)


def galaxie(ctx, p, u, s):
    """Fin : une spirale d'étoiles tourne lentement (comme la référence)."""
    r0 = rng(11)
    a = ease(seg(p, 0, 0.3))
    soft_light(ctx, CX, CY, 260, 0.55 * a, col=GOLD_PALE)
    for i in range(520):
        arm = i % 2
        t = r0.random() ** 0.7
        rad = 30 + 330 * t
        ang = arm * math.pi + t * 4.2 + u * 0.18 + r0.gauss(0, 0.22)
        x = CX + rad * math.cos(ang)
        y = CY + rad * math.sin(ang) * 0.82
        dot(ctx, x, y, r0.uniform(0.8, 2.4), a=a * r0.uniform(0.3, 0.95) * (1 - 0.6 * t))




# ================================================================ sourate 91 (Ash-Shams)
HORIZON = 1460
NIGHT = (0.018, 0.019, 0.028)   # couleur du fond (pour les voiles opaques)


def crescent(ctx, x, y, r, a=1.0, col=GOLD_PALE):
    if a <= 0.003:
        return
    ctx.push_group()
    ctx.arc(x, y, r, 0, 2 * math.pi)
    fill(ctx, col, 0.92, keep=False)
    ctx.set_operator(cairo.OPERATOR_DEST_OUT)
    ctx.arc(x + r * 0.52, y - r * 0.31, r * 0.86, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0, 0, 1)
    ctx.fill()
    ctx.set_operator(cairo.OPERATOR_OVER)
    ctx.pop_group_to_source()
    ctx.paint_with_alpha(a)


def sun(ctx, x, y, r, rays=1.0, u=0.0, a=1.0):
    soft_light(ctx, x, y, r * 4.2, 0.42 * a)
    ctx.arc(x, y, r, 0, 2 * math.pi)
    fill(ctx, GOLD_PALE, 0.85 * a, keep=True)
    stroke(ctx, 3, a)
    for i in range(24):
        ang = 2 * math.pi * i / 24 + u * 0.06
        r1 = r + 22
        r2 = r1 + (34 + 26 * (i % 2)) * rays
        ctx.move_to(x + r1 * math.cos(ang), y + r1 * math.sin(ang))
        ctx.line_to(x + r2 * math.cos(ang), y + r2 * math.sin(ang))
        stroke(ctx, 2.6, 0.85 * a * min(1, rays * 2))


def dunes(ctx, a=1.0, draw=1.0, y=HORIZON):
    ctx.move_to(90, y)
    ctx.line_to(990, y)
    stroke(ctx, 3, 0.6 * a, draw=draw)
    ctx.move_to(90, y + 40)
    ctx.curve_to(300, y - 10, 420, y + 60, 620, y + 30)
    ctx.curve_to(780, y + 5, 880, y + 70, 990, y + 40)
    stroke(ctx, 2.4, 0.5 * a, draw=draw)
    ctx.move_to(90, y + 110)
    ctx.curve_to(260, y + 70, 470, y + 140, 700, y + 100)
    ctx.curve_to(840, y + 80, 920, y + 120, 990, y + 115)
    stroke(ctx, 2, 0.35 * a, draw=draw)


def palm(ctx, x, base, s=1.0, a=1.0, draw=1.0, sway=0.0):
    tx, ty = x + 14 * s + sway, base - 230 * s
    ctx.move_to(x, base)
    ctx.curve_to(x + 2 * s, base - 90 * s, x + 12 * s, base - 160 * s, tx, ty)
    stroke(ctx, 4 * s + 1, a, draw=draw)
    for k in range(6):
        y0 = base - k * 36 * s - 20 * s
        ctx.move_to(x + (k * 2.2) * s - 7 * s, y0)
        ctx.line_to(x + (k * 2.2) * s + 7 * s, y0 - 6 * s)
        stroke(ctx, 1.6, 0.6 * a, draw=draw)
    for ang, l in [(-2.75, 120), (-2.3, 130), (-1.85, 95), (-1.25, 95), (-0.8, 130), (-0.35, 120)]:
        l *= s
        ex, ey = tx + l * math.cos(ang), ty + l * math.sin(ang) + 70 * s
        ctx.move_to(tx, ty)
        ctx.curve_to(tx + l * 0.45 * math.cos(ang), ty + l * 0.6 * math.sin(ang) - 30 * s,
                     tx + l * 0.9 * math.cos(ang), ty + l * math.sin(ang) - 5 * s, ex, ey)
        stroke(ctx, 2.6, a, draw=draw)


def landscape(ctx, a=1.0, draw=1.0, u=0.0):
    dunes(ctx, a, draw)
    palm(ctx, 250, HORIZON + 30, 1.0, a, draw, 4 * math.sin(u * 0.9))
    palm(ctx, 330, HORIZON + 20, 0.72, a, draw, 3 * math.sin(u * 0.9 + 1))
    palm(ctx, 820, HORIZON + 25, 0.85, a, draw, 4 * math.sin(u * 0.9 + 2))


def soleil(ctx, p, u, s):
    """91:1 — par le soleil et sa clarté : le soleil se lève, ses rayons s'étendent."""
    k = ease(seg(p, 0.0, 0.75))
    ctx.save()
    ctx.rectangle(0, 0, W_, HORIZON)
    ctx.clip()
    sun(ctx, CX, HORIZON + 80 - 330 * k, 78, rays=ease(seg(p, 0.3, 1.0)), u=u)
    ctx.restore()
    dunes(ctx, draw=ease(seg(p, 0, 0.3)))


def lune_suit(ctx, p, u, s):
    """91:2 — par la lune quand elle le suit : le soleil se couche, la lune monte derrière lui."""
    k = ease(seg(p, 0.0, 1.0))
    ctx.save()
    ctx.rectangle(0, 0, W_, HORIZON)
    ctx.clip()
    sun(ctx, CX - 230 * k, HORIZON - 250 + 360 * k, 78 - 12 * k, rays=1 - k, u=u, a=1 - 0.4 * k)
    mx, my = 760 - 150 * k, HORIZON + 60 - 420 * ease(seg(p, 0.15, 1.0))
    crescent(ctx, mx, my, 52)
    soft_light(ctx, mx, my, 190, 0.2)
    ctx.restore()
    for i in range(40):
        r0 = rng(100 + i)
        dot(ctx, r0.uniform(120, 960), r0.uniform(860, HORIZON - 60), r0.uniform(1, 2.2),
            a=ease(seg(p, 0.4, 1.0)) * (0.4 + 0.4 * math.sin(u * 2 + i)))
    dunes(ctx)


def jour(ctx, p, u, s):
    """91:3 — par le jour quand il l'éclaire : la lumière balaie le paysage et le révèle."""
    k = ease(seg(p, 0.0, 0.8))
    sun(ctx, CX, 930, 52, rays=0.6 + 0.4 * k, u=u, a=0.9)
    edge = -80 + (W_ + 160) * k
    ctx.save()
    ctx.rectangle(0, 0, edge, H_)
    ctx.clip()
    landscape(ctx, u=u)
    ctx.restore()
    landscape(ctx, a=0.12, u=u)
    soft_light(ctx, edge, HORIZON - 60, 260, 0.16 * (1 - k))


def nuit(ctx, p, u, s):
    """91:4 — par la nuit quand elle l'enveloppe : un voile d'ombre descend et recouvre tout."""
    landscape(ctx, u=u)
    k = ease(seg(p, 0.05, 0.9))
    yb = 800 + 900 * k
    g = cairo.LinearGradient(0, yb - 260, 0, yb)
    g.add_color_stop_rgba(0, *NIGHT, 0.86)
    g.add_color_stop_rgba(1, *NIGHT, 0)
    ctx.set_source(g)
    ctx.rectangle(0, yb - 260, W_, 260)
    ctx.fill()
    ctx.set_source_rgba(*NIGHT, 0.86)
    ctx.rectangle(0, 0, W_, max(0, yb - 260))
    ctx.fill()
    r0 = rng(44)
    for i in range(90):
        x, y = r0.uniform(80, 1000), r0.uniform(820, 1600)
        if y < yb - 120:
            dot(ctx, x, y, r0.uniform(1.0, 2.8), a=0.45 + 0.5 * (0.5 + 0.5 * math.sin(u * 2.3 + i)))
    crescent(ctx, 780, 900, 44, a=ease(seg(p, 0.3, 0.7)))
    soft_light(ctx, 780, 900, 220, 0.2 * ease(seg(p, 0.3, 0.7)))


def ciel(ctx, p, u, s):
    """91:5 — par le ciel et Celui qui l'a construit : la voûte s'élève, arc après arc."""
    cy0 = 1560
    n = 7
    for i in range(n):
        r = 140 + i * 72
        d = ease(seg(p, 0.0 + i * 0.1, 0.16 + i * 0.1))
        if d <= 0:
            continue
        ctx.arc_negative(CX, cy0, r, -0.0001, -math.pi)
        ctx.new_path()
        ctx.arc(CX, cy0, r, math.pi, 2 * math.pi)
        stroke(ctx, 3, 0.95 - i * 0.06, draw=d)
        for j in range(5 + i * 2):
            ang = math.pi + math.pi * (j + 0.5) / (5 + i * 2)
            if (j + 0.5) / (5 + i * 2) > d:
                continue
            x, y = CX + r * math.cos(ang), cy0 + r * math.sin(ang)
            ctx.move_to(x, y)
            ctx.line_to(x + 12 * math.cos(ang), y + 12 * math.sin(ang))
            stroke(ctx, 2, 0.6)
    r0 = rng(55)
    for i in range(70):
        ang = r0.uniform(math.pi, 2 * math.pi)
        rr = r0.uniform(120, 620)
        dot(ctx, CX + rr * math.cos(ang), cy0 + rr * math.sin(ang), r0.uniform(1, 2.4),
            a=(0.35 + 0.65 * ease(seg(p, 0.3, 1.0))) * (0.4 + 0.4 * math.sin(u * 2 + i)))
    soft_light(ctx, CX, cy0, 520, 0.12)
    ctx.move_to(100, cy0)
    ctx.line_to(980, cy0)
    stroke(ctx, 3, 0.6)


def terre(ctx, p, u, s):
    """91:6 — par la terre et Celui qui l'a étendue : l'horizon s'étire, le sol se déploie."""
    k = ease(seg(p, 0.0, 0.55))
    hy = 1260
    ctx.move_to(CX - 470 * k, hy)
    ctx.line_to(CX + 470 * k, hy)
    stroke(ctx, 3.5, 1)
    g = ease(seg(p, 0.25, 0.9))
    for i in range(-9, 10):
        x_end = CX + i * 140
        ctx.move_to(CX + i * 12, hy)
        ctx.line_to(CX + (x_end - CX) * 1.0, hy + 340)
        stroke(ctx, 1.8, 0.45, draw=g)
    for j in range(1, 7):
        t = (j / 7) ** 1.8
        y = hy + 340 * t
        half = 120 + (1150 - 120) * t
        ctx.move_to(CX - half * g, y)
        ctx.line_to(CX + half * g, y)
        stroke(ctx, 1.6, 0.4)
    m = ease(seg(p, 0.45, 1.0))
    for x, h, w in [(260, 90, 120), (360, 140, 160), (720, 120, 150), (840, 70, 110)]:
        ctx.move_to(x - w / 2, hy)
        ctx.line_to(x, hy - h * m)
        ctx.line_to(x + w / 2, hy)
        fill(ctx, DARK, 0.95)
        stroke(ctx, 2.6, 0.85 * m)
    soft_light(ctx, CX, hy, 380, 0.14 * k)


def body_path(ctx, x, top, s=1.0):
    """Silhouette humaine générique de face (contour), sans visage."""
    S = lambda dx, dy: (x + dx * s, top + dy * s)
    ctx.move_to(*S(-22, 118))
    ctx.curve_to(*S(-40, 124), *S(-80, 122), *S(-96, 140))
    ctx.curve_to(*S(-112, 160), *S(-118, 250), *S(-120, 330))
    ctx.curve_to(*S(-121, 346), *S(-100, 350), *S(-98, 332))
    ctx.line_to(*S(-86, 200))
    ctx.curve_to(*S(-82, 260), *S(-80, 330), *S(-74, 380))
    ctx.line_to(*S(-66, 560))
    ctx.curve_to(*S(-66, 578), *S(-28, 578), *S(-26, 560))
    ctx.line_to(*S(-6, 400))
    ctx.line_to(*S(6, 400))
    ctx.line_to(*S(26, 560))
    ctx.curve_to(*S(28, 578), *S(66, 578), *S(66, 560))
    ctx.line_to(*S(74, 380))
    ctx.curve_to(*S(80, 330), *S(82, 260), *S(86, 200))
    ctx.line_to(*S(98, 332))
    ctx.curve_to(*S(100, 350), *S(121, 346), *S(120, 330))
    ctx.curve_to(*S(118, 250), *S(112, 160), *S(96, 140))
    ctx.curve_to(*S(80, 122), *S(40, 124), *S(22, 118))
    ctx.close_path()


def person(ctx, x=CX, top=905, s=1.0, a=1.0, draw=1.0, inner=0.0, col=GOLD, u=0.0, inner_col=GOLD_PALE):
    ctx.arc(x, top + 58 * s, 50 * s, -math.pi / 2, 1.5 * math.pi)
    fill(ctx, DARK, 0.9 * a)
    stroke(ctx, 3.5, a, col=col, draw=draw)
    body_path(ctx, x, top, s)
    fill(ctx, DARK, 0.9 * a)
    stroke(ctx, 3.5, a, col=col, draw=draw)
    if inner > 0.003:
        cy = top + 225 * s
        soft_light(ctx, x, cy, 150 * s * (0.6 + inner), 0.55 * inner, col=inner_col)
        dot(ctx, x, cy, (10 + 8 * inner + 1.5 * math.sin(u * 3)) * s, a=min(1, inner * 1.4), col=inner_col)


def ame(ctx, p, u, s):
    """91:7 — l'âme harmonieusement façonnée : le contour se trace, une lumière naît au cœur."""
    person(ctx, draw=ease(seg(p, 0.0, 0.55)), inner=ease(seg(p, 0.45, 0.9)), u=u)
    h = ease(seg(p, 0.55, 1.0))
    for i in range(3):
        ctx.arc(CX, 1130, 330 + i * 46, -math.pi / 2, 1.5 * math.pi)
        stroke(ctx, 1.6, 0.35 - i * 0.08, draw=h)


def deux_chemins(ctx, p, u, s):
    """91:8 — inspiré son immoralité et sa piété : deux chemins, l'un vers l'ombre, l'autre vers la lumière."""
    fx, fy = CX, 1470
    dl = ease(seg(p, 0.05, 0.5))
    dr = ease(seg(p, 0.4, 0.9))
    grey = (0.55, 0.52, 0.5)
    ctx.move_to(fx - 70, 1620)
    ctx.line_to(fx - 14, fy)
    ctx.move_to(fx + 70, 1620)
    ctx.line_to(fx + 14, fy)
    stroke(ctx, 3, 0.9)
    for side, d, col, al in ((-1, dl, grey, 0.6), (1, dr, GOLD, 1.0)):
        ctx.move_to(fx + side * 14, fy)
        ctx.curve_to(fx + side * 60, fy - 120, fx + side * 220, fy - 260, fx + side * 290, 980)
        ctx.move_to(fx - side * 14 + side * 2, fy - 2)
        ctx.curve_to(fx + side * 20, fy - 150, fx + side * 180, fy - 300, fx + side * 250, 990)
        stroke(ctx, 3, al, col=col, draw=d)
    if dl > 0:
        r0 = rng(81)
        for i in range(40):
            life = (u * 0.3 + r0.random()) % 1
            x = fx - 270 + r0.gauss(0, 50) + 30 * math.sin(u + i)
            y = 990 - life * 120
            dot(ctx, x, y, r0.uniform(3, 9), a=0.18 * dl * (1 - life), col=(0.4, 0.38, 0.38))
    soft_light(ctx, fx + 270, 980, 230, 0.55 * dr, col=GOLD_PALE)
    dot(ctx, fx + 270, 980, 12, a=dr)
    dot(ctx, fx, fy + 40, 8 + 1.5 * math.sin(u * 3), a=0.9)
    soft_light(ctx, fx, fy + 40, 90, 0.4)


def purifie(ctx, p, u, s):
    """91:9 — réussi celui qui la purifie : la lumière descend et la lumière intérieure grandit."""
    k = ease(seg(p, 0.1, 0.9))
    person(ctx, inner=0.35 + 0.65 * k, u=u, a=0.85 + 0.15 * k)
    r0 = rng(91)
    for i in range(60):
        life = (u * r0.uniform(0.35, 0.6) + r0.random()) % 1
        x = CX + r0.uniform(-260, 260)
        y = 800 + life * 420
        dot(ctx, x, y, r0.uniform(1.4, 3), a=0.8 * k * math.sin(math.pi * life))
    for i in range(16):
        ang = 2 * math.pi * i / 16 + u * 0.05
        r1, r2 = 70, 70 + 90 * k
        ctx.move_to(CX + r1 * math.cos(ang), 1130 + r1 * math.sin(ang))
        ctx.line_to(CX + r2 * math.cos(ang), 1130 + r2 * math.sin(ang))
        stroke(ctx, 2, 0.6 * k, col=GOLD_PALE)


def corrompt(ctx, p, u, s):
    """91:10 — perdu celui qui la corrompt : une fumée sombre l'entoure, la lumière s'éteint."""
    k = ease(seg(p, 0.1, 0.85))
    flick = 0.7 + 0.3 * math.sin(u * 17) * math.sin(u * 7)
    grey = (0.55 + 0.38 * (1 - k), 0.5 + 0.26 * (1 - k), 0.45)
    person(ctx, inner=max(0.0, (1 - k) * flick), u=u, a=1 - 0.55 * k, col=grey)
    r0 = rng(101)
    for i in range(70):
        life = (u * r0.uniform(0.15, 0.3) + r0.random()) % 1
        ang = r0.uniform(0, 2 * math.pi) + u * 0.3
        rr = 380 - 260 * k * r0.random()
        x = CX + rr * math.cos(ang) * 0.7
        y = 1180 + rr * math.sin(ang) - life * 60
        dot(ctx, x, y, r0.uniform(6, 16), a=0.10 * k * math.sin(math.pi * life), col=(0.35, 0.33, 0.33))


def _rock(ctx, x, w, h, base, seed, carve=True, a=1.0, draw=1.0, flat=1.0):
    r0 = rng(seed)
    h *= flat
    pts = [(x - w / 2, base)]
    n = 7
    for i in range(1, n):
        t = i / n
        px = x - w / 2 + w * t
        bump = math.sin(math.pi * t) ** 0.6
        pts.append((px + r0.uniform(-10, 10), base - h * bump * r0.uniform(0.85, 1.05)))
    pts.append((x + w / 2, base))
    ctx.move_to(*pts[0])
    for pt in pts[1:]:
        ctx.line_to(*pt)
    fill(ctx, DARK, 0.97 * a)
    stroke(ctx, 3, a, draw=draw)
    if carve and flat > 0.6:
        dw, dh = w * 0.16, h * 0.34
        dx0 = x - dw / 2
        ctx.rectangle(dx0, base - dh, dw, dh)
        stroke(ctx, 2.4, 0.9 * a, draw=draw)
        for k in range(3):
            yy = base - dh - 12 - k * 12
            ctx.move_to(dx0 - 10 + k * 8, yy)
            ctx.line_to(dx0 + dw + 10 - k * 8, yy)
            stroke(ctx, 2, 0.7 * a, draw=draw)
        ctx.rectangle(dx0 + dw * 0.3, base - dh * 0.55, dw * 0.4, dh * 0.55)
        fill(ctx, (0, 0, 0), 0.9 * a, keep=True)
        stroke(ctx, 1.6, 0.7 * a, draw=draw)


ROCKS = [(250, 300, 420, 5), (560, 380, 560, 6), (860, 300, 380, 7)]


def thamoud(ctx, p, u, s, a=1.0, flat=1.0, shake=0.0):
    """91:11 — les Thamûd : des demeures taillées dans la montagne."""
    base = 1500
    for i, (x, w, h, sd) in enumerate(ROCKS):
        d = ease(seg(p, 0.05 + i * 0.12, 0.55 + i * 0.12)) if s.get("dessin", True) else 1.0
        ox = shake * math.sin(u * 60 + i) * 8
        _rock(ctx, x + ox, w, h, base, sd, a=a, draw=d, flat=flat)
    ctx.move_to(80, base)
    ctx.line_to(1000, base)
    stroke(ctx, 3, 0.6 * a)
    t = ease(seg(p, 0.4, 1.0)) if s.get("dessin", True) else 1.0
    soft_light(ctx, CX, base - 100, 500, 0.12 * t, col=FIRE)


def miserable(ctx, p, u, s):
    """91:12 — le plus misérable d'entre eux se leva : une silhouette se dresse, menaçante."""
    thamoud(ctx, 1.0, u, {"dessin": False}, a=0.35)
    k = ease(seg(p, 0.1, 0.7))
    ember = (0.85, 0.35, 0.22)
    ctx.save()
    ctx.translate(CX, 1500)
    ctx.scale(1, 0.55 + 0.45 * k)
    ctx.translate(-CX, -1500)
    figure(ctx, CX, 1500, a=1.0, s=1.25)
    ctx.restore()
    soft_light(ctx, CX, 1460, 260, 0.25 * k, col=ember)
    ctx.move_to(CX, 1500)
    ctx.line_to(CX - 380 * k, 1560)
    stroke(ctx, 6, 0.35 * k, col=ember)


def camel(ctx, x, base, s=1.0, drink=0.0, a=1.0, draw=1.0):
    """Chamelle de profil, tournée vers la gauche ; `drink` abaisse la tête vers l'eau."""
    S = lambda dx, dy: (x + dx * s, base + dy * s)
    hx, hy = -250 - 60 * drink, -470 + 335 * drink
    nx1, ny1 = -200 - 20 * drink, -380 + 120 * drink
    # pattes (pleines, effilées) : les pattes du côté éloigné d'abord
    for lx, far in [(-75, True), (125, True), (-105, False), (95, False)]:
        ctx.move_to(*S(lx - 15, -245))
        ctx.curve_to(*S(lx - 12, -190), *S(lx - 9, -140), *S(lx - 9, -118))
        ctx.line_to(*S(lx - 7, -6))
        ctx.line_to(*S(lx - 17, 0))
        ctx.line_to(*S(lx + 9, 0))
        ctx.line_to(*S(lx + 7, -6))
        ctx.line_to(*S(lx + 8, -118))
        ctx.curve_to(*S(lx + 9, -140), *S(lx + 13, -190), *S(lx + 15, -245))
        ctx.close_path()
        fill(ctx, DARK, 0.97 * a)
        stroke(ctx, 3, a * (0.6 if far else 1.0), draw=draw)
    # corps + bosse + cou + tête (un seul contour)
    ctx.move_to(*S(150, -250))
    ctx.curve_to(*S(165, -300), *S(150, -350), *S(95, -370))
    ctx.curve_to(*S(60, -450), *S(-20, -455), *S(-55, -370))
    ctx.curve_to(*S(-90, -355), *S(-125, -345), *S(-145, -330))
    ctx.curve_to(*S(nx1, ny1 + 20), *S(hx + 30, hy + 40), *S(hx + 12, hy + 6))
    ctx.curve_to(*S(hx - 2, hy - 16), *S(hx - 40, hy - 10), *S(hx - 52, hy + 8))
    ctx.curve_to(*S(hx - 58, hy + 22), *S(hx - 40, hy + 30), *S(hx - 20, hy + 30))
    ctx.curve_to(*S(hx + 20, hy + 60), *S(nx1 + 10, ny1 + 110), *S(-150, -270))
    ctx.curve_to(*S(-150, -240), *S(-110, -228), *S(-60, -232))
    ctx.curve_to(*S(0, -236), *S(80, -232), *S(150, -250))
    ctx.close_path()
    fill(ctx, DARK, 0.97 * a)
    stroke(ctx, 3.5, a, draw=draw)
    ctx.move_to(*S(152, -300))
    ctx.curve_to(*S(170, -280), *S(172, -240), *S(165, -215))
    stroke(ctx, 2.5, a, draw=draw)
    ctx.move_to(*S(hx - 30, hy + 2))
    ctx.line_to(*S(hx - 26, hy + 2))
    stroke(ctx, 4, a, draw=draw)
    ctx.move_to(*S(hx - 4, hy - 8))
    ctx.line_to(*S(hx + 4, hy - 24))
    stroke(ctx, 3, a, draw=draw)


def chamelle(ctx, p, u, s):
    """91:13 — « la chamelle d'Allah ! laissez-la boire » : la chamelle s'abreuve à la source.
    Le messager (Sâlih) n'est pas représenté : seule une lumière venue d'en haut, hors champ."""
    base = 1520
    ctx.move_to(80, base)
    ctx.line_to(1000, base)
    stroke(ctx, 3, 0.6)
    beam = ease(seg(p, 0.0, 0.4))
    g = cairo.LinearGradient(0, 900, 0, base)
    g.add_color_stop_rgba(0, *GOLD, 0.22 * beam)
    g.add_color_stop_rgba(1, *GOLD, 0.0)
    ctx.set_source(g)
    ctx.move_to(CX - 40, 900)
    ctx.line_to(CX + 40, 900)
    ctx.line_to(CX + 380, base)
    ctx.line_to(CX - 380, base)
    ctx.close_path()
    ctx.fill()
    # abreuvoir de pierre : la tête de la chamelle descend jusqu'à l'eau
    bx0, bx1, bt = 210, 370, base - 112
    ctx.move_to(bx0, base)
    ctx.line_to(bx0 + 8, bt)
    ctx.line_to(bx1 - 8, bt)
    ctx.line_to(bx1, base)
    fill(ctx, DARK, 0.97)
    stroke(ctx, 3, 0.95)
    for yy in (base - 40, base - 78):
        ctx.move_to(bx0 + 4, yy)
        ctx.line_to(bx1 - 4, yy)
        stroke(ctx, 1.6, 0.45)
    wx = (bx0 + bx1) / 2
    ctx.save()
    ctx.translate(wx, bt)
    ctx.scale(1, 0.18)
    ctx.arc(0, 0, (bx1 - bx0) / 2 - 8, 0, 2 * math.pi)
    ctx.restore()
    fill(ctx, (0.05, 0.08, 0.10), 1.0)
    stroke(ctx, 2.6, 0.95)
    for i in range(3):
        ph = (u * 0.6 + i / 3) % 1
        ctx.save()
        ctx.translate(wx, bt)
        ctx.scale(1, 0.18)
        ctx.arc(0, 0, 10 + 60 * ph, 0, 2 * math.pi)
        ctx.restore()
        stroke(ctx, 1.4, 0.7 * (1 - ph))
    camel(ctx, 660, base, 1.05, drink=ease(seg(p, 0.45, 0.85)), draw=ease(seg(p, 0.0, 0.45)))


def chatiment(ctx, p, u, s):
    """91:14 — ils la tuèrent ; leur Seigneur les détruisit et nivela tout : la terre tremble, une onde de
    choc parcourt la vallée et les demeures s'effondrent jusqu'à ne plus former qu'une ligne.
    (Le meurtre de la chamelle n'est pas montré.)"""
    shake = seg(p, 0.3, 0.45) * (1 - seg(p, 0.75, 0.9))
    flat = 1 - ease(seg(p, 0.5, 0.92))
    ctx.save()
    ctx.translate(shake * 10 * math.sin(u * 47), shake * 6 * math.sin(u * 61))
    thamoud(ctx, 1.0, u, {"dessin": False}, flat=max(0.02, flat), shake=shake)
    ctx.restore()
    w = seg(p, 0.3, 0.75)
    for i in range(3):
        r = (w - i * 0.12) * 900
        if r <= 0:
            continue
        ctx.arc(CX, 1500, r, math.pi, 2 * math.pi)
        stroke(ctx, 4 - i, 0.8 * (1 - w), col=FIRE)
    soft_light(ctx, CX, 1500, 600, 0.35 * math.sin(math.pi * seg(p, 0.3, 0.8)), col=FIRE)
    r0 = rng(141)
    for i in range(60):
        life = seg(p, 0.45, 0.95)
        x = r0.uniform(120, 960)
        y = 1500 - r0.uniform(0, 400) * (1 - life) - 40 * math.sin(u + i) * (1 - life)
        dot(ctx, x, y, r0.uniform(2, 5), a=0.5 * math.sin(math.pi * life), col=(0.5, 0.45, 0.4))


def plaine(ctx, p, u, s):
    """91:15 — et Il ne craint pas les conséquences : une plaine nue, le ciel tourne, immuable."""
    base = 1500
    ctx.move_to(80, base)
    ctx.line_to(1000, base)
    stroke(ctx, 3, 0.6)
    k = ease(seg(p, 0.0, 1.0))
    r0 = rng(151)
    px, py = CX, 1500
    for i in range(55):
        rr = r0.uniform(120, 680)
        a0 = r0.uniform(math.pi * 1.05, math.pi * 1.95)
        span = 0.05 + 0.55 * k
        ctx.arc(px, py, rr, a0, a0 + span * r0.uniform(0.6, 1.0))
        stroke(ctx, r0.uniform(1.2, 2.4), 0.55 * r0.uniform(0.4, 1.0))
    soft_light(ctx, CX, base, 420, 0.12)


W_, H_ = 1080, 1920

MOTIFS = {f.__name__: f for f in (lumiere, pieces, tombes, sablier, sablier_retourne, voile, fournaise, oeil,
                                  delices, galaxie, soleil, lune_suit, jour, nuit, ciel, terre, ame, deux_chemins,
                                  purifie, corrompt, thamoud, miserable, chamelle, chatiment, plaine)}
