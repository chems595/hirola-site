"""Décors (scènes) du format « explication illustrée » et moteur d'images.

Chaque décor est une fonction (ctx, S, t) : S donne les instants de la voix (S.s(i) début du segment i,
S.w(i, "mots") instant estimé où ces mots sont prononcés). Règles : aucune représentation d'Allah, des
prophètes ou des anges ; silhouettes génériques sans visage ; l'arabe affiché vient des textes vérifiés.
"""
from __future__ import annotations

import math

import cairo
import numpy as np

from .flat import (BRICK, CARD, GY, INK, NAVY, OLIVE, SUB_Y, AR, Subtitle, T, W, H, arrow, book, box, bubble,
                   clamp, dashed_ellipse, dots, draw_ar, eio, eo, fade, fence, footprint, ground, heart_shape,
                   leader, outline_tag, paper_surface, person, phone, pin, pop, rays, sheep, stamp, tag, tree, xf)

XF = 0.32


class Scn:
    def __init__(self, d: dict, cfg: dict, tx: dict):
        self.t0, self.t1 = d["debut"], d["fin"]
        self.segs, self.cfg, self.tx = d["segments"], cfg, tx

    def s(self, i):
        return self.segs[i]["debut"]

    def e(self, i):
        return self.segs[i]["fin"]

    def w(self, i, phrase, end=False):
        key = phrase.lower().replace("'", "’")
        for ph in self.segs[i]["phrases"]:
            txt = ph["texte"].lower().replace("'", "’")
            k = txt.find(key)
            if k >= 0:
                frac = (k + (len(key) if end else 0)) / max(1, len(txt))
                return ph["debut"] + (ph["fin"] - ph["debut"]) * frac
        return self.s(i)

    def frag(self, key):
        return self.tx["fragments"][key]["arabe"]

    def cit(self, key):
        return self.tx["citations"][key]["arabe"]


def ar_card(ctx, text, cx, cy, a=1.0, s=1.0, kind="coran", size=72, maxw=800, ref=None, ref_bg=None, minw=0):
    """Carte crème avec texte arabe (une ligne si possible, sinon plusieurs) et étiquette de référence."""
    if a <= 0.003:
        return 0
    lines = AR(text, kind, size, maxw)
    fs = lines[0].h / (1.78 if kind == "coran" else 1.78)
    lh = size * (1.5 if kind == "coran" else 1.45)
    w = max(minw, max(l.w for l in lines) + 100)
    h = lh * len(lines) + 56
    with xf(ctx, cx, cy, s):
        box(ctx, -w / 2, -h / 2, w, h, 16, CARD, a)
        draw_ar(ctx, lines, 0, 4, a, lh=lh)
        if ref:
            tag(ctx, ref, 0, -h / 2, a, bg=ref_bg or (0.215, 0.185, 0.165), size=20)
    return h


# ------------------------------------------------------------------ S01
def accroche(ctx, S, t):
    end1 = S.s(2) - 0.15
    o = 1 - clamp((t - end1) / 0.3)
    a, s = pop(t, S.t0 + 0.02)
    T("LA TOUTE PREMIÈRE", "mono", 32, INK, 5).draw(ctx, W / 2, 470, a * o)
    a, s = pop(t, S.t0 + 0.2)
    T("INTERDICTION", "titre", 156, BRICK).draw(ctx, W / 2, 590, a * o, s)
    a, s = pop(t, S.t0 + 0.4)
    T("FAITE À L’ÊTRE HUMAIN", "mono", 32, INK, 5).draw(ctx, W / 2, 712, a * o)
    stamp(ctx, "NE MANGE PAS", W / 2, 880, t, S.w(0, "ne mange pas") - 0.1, rot=-0.06, col=INK, size=84,
          strike=S.s(1) + 0.05, t1=end1)
    a, s = pop(t, S.w(1, "n’approchez pas") - 0.05, t1=end1)
    T("N’APPROCHEZ PAS", "titre", 128, BRICK).draw(ctx, W / 2, 1060, a, s)
    # « 1 mot »
    a, s = pop(t, S.s(2) - 0.05, d=0.45)
    T("1 MOT", "titre", 300, BRICK).draw(ctx, W / 2, 700, a, s)
    a2, _ = pop(t, S.w(2, "change") - 0.1)
    T("QUI CHANGE TA FAÇON", "mono", 34, INK, 5).draw(ctx, W / 2, 900, a2)
    T("DE VOIR LE PÉCHÉ", "mono", 34, INK, 5).draw(ctx, W / 2, 950, a2)


# ------------------------------------------------------------------ S02
def arbre(ctx, S, t):
    ga = fade(t, S.t0, 0.4)
    ground(ctx, ga)
    hl = fade(t, S.w(2, "Sauf un arbre"), 0.3)
    for i, (x, sc, dy) in enumerate([(230, 0.55, -6), (880, 0.55, -6), (110, 0.72, 10), (330, 0.8, 14),
                                     (770, 0.8, 14), (975, 0.72, 10)]):
        ai, si = pop(t, S.s(2) + 0.1 * i)
        tree(ctx, x, GY + dy, sc * si, ai * (1 - 0.45 * hl))
    a, s = pop(t, S.t0 + 0.1, d=0.5)
    tree(ctx, 540, GY + 18, 1.3 * s, a, fruit=hl)
    t_app = S.w(3, "n’en approchez", end=False)
    p = eo((t - t_app) / 0.9)
    dashed_ellipse(ctx, 540, GY - 130, 250, 240, p, ga)
    leader(ctx, "SAUF UN ARBRE", 540, 640, 540, GY - 330, t, S.w(2, "Sauf un arbre") - 0.1, col=BRICK, size=26,
           t1=S.s(3) - 0.1)
    stamp(ctx, "N’EN MANGEZ PAS", W / 2, 640, t, S.w(3, "n’en mangez pas") - 0.1, rot=-0.05, col=INK, size=72,
          strike=S.w(3, "Il leur a dit"), t1=t_app)
    a, s = pop(t, t_app, t1=S.s(4) - 0.1)
    tag(ctx, "N’EN APPROCHEZ PAS", W / 2, 680, a, s, bg=BRICK, size=30)
    # verset (récité)
    a, s = pop(t, S.s(0) + 0.15, t1=S.s(2) - 0.05)
    ar_card(ctx, S.frag("2:35#11-14"), W / 2, 560, a, s, size=80, ref="AL-BAQARA · 2:35")
    # racine
    a, s = pop(t, S.s(4) - 0.05)
    ar_card(ctx, S.frag(S.cfg["racine"]), W / 2, 500, a, s, size=84, ref="EN ARABE", minw=330)
    a2, s2 = pop(t, S.w(4, "racine") - 0.1)
    outline_tag(ctx, "RACINE  Q · R · B", W / 2, 640, a2, s2, size=24)
    a3, s3 = pop(t, S.w(4, "la proximité") - 0.15)
    tag(ctx, "« QURB » = LA PROXIMITÉ", W / 2, 700, a3, s3, bg=BRICK, size=26)


# ------------------------------------------------------------------ S03
def cartes_versets(ctx, S, t):
    a, s = pop(t, S.t0 + 0.05, t1=S.s(1) - 0.35)
    T("LE MÊME MOT", "mono", 34, INK, 5).draw(ctx, W / 2, 600, a)
    T("POUR LES PIRES", "titre", 120, INK).draw(ctx, W / 2, 720, a, s)
    T("INTERDITS", "titre", 150, BRICK).draw(ctx, W / 2, 870, a, s)
    cartes = S.cfg["cartes"]
    starts = [S.s(1) - 0.2, S.s(2) - 0.05, S.s(3) - 0.05]
    active = max([i for i, st in enumerate(starts) if t >= st] or [0])
    for i, (c, st, y) in enumerate(zip(cartes, starts, (520, 780, 1040))):
        a, s = pop(t, st)
        dim = 1.0 if i == active else 0.55
        ar_card(ctx, S.frag(c["arabe"]), W / 2, y, a * dim, s, size=66, maxw=820, minw=880,
                ref=f"{i + 1} · {c['ref']}", ref_bg=BRICK if i == active else None)


# ------------------------------------------------------------------ S04
def tafsir(ctx, S, t):
    a, s = pop(t, S.t0 + 0.05, t1=S.s(1) - 0.2)
    book(ctx, W / 2, 720, 660, 440, a, s, left=T("TAYSÎR", "titre", 52, INK), right=T("17:32", "titre", 64, BRICK))
    stamp(ctx, "AS-SA’DÎ", 830, 470, t, S.w(0, "As-Sa’dî") - 0.05, rot=0.08, size=56, t1=S.s(1) - 0.2)
    a, s = pop(t, S.s(1) - 0.15)
    ar_card(ctx, S.cit("saadi_17_32"), W / 2, 540, a, s, kind="ar", size=50, maxw=820, minw=900,
            ref="AS-SA’DÎ · TAFSIR 17:32")
    a, s = pop(t, S.w(1, "plus fort") - 0.6)
    with xf(ctx, W / 2, 800, s):
        box(ctx, -380, -95, 760, 190, 14, CARD, a)
        T("INTERDIRE D’APPROCHER", "titre", 64, INK).draw(ctx, 0, -38, a)
        T("= PLUS FORT", "titre", 76, BRICK).draw(ctx, 0, 44, a)
    stamp(ctx, "AS-SA’DÎ", 880, 690, t, S.w(1, "plus fort"), rot=0.1, size=34)
    a, s = pop(t, S.s(2) - 0.05)
    with xf(ctx, W / 2, 1065, s):
        box(ctx, -380, -100, 760, 200, 14, CARD, a)
        T("INTERDIT AUSSI", "mono", 26, BRICK, 3).draw(ctx, 0, -62, a)
        T("CE QUI Y MÈNE", "titre", 62, INK).draw(ctx, 0, -6, a)
        a2 = fade(t, S.w(2, "y pousse") - 0.2, 0.25) * a
        T("CE QUI Y POUSSE", "titre", 62, INK).draw(ctx, 0, 60, a2)


# ------------------------------------------------------------------ S05
def deux_limites(ctx, S, t):
    a, s = pop(t, S.t0 + 0.05, t1=S.s(1) - 0.2)
    ar_card(ctx, S.cit("saadi_2_187"), W / 2, 640, a, s, kind="ar", size=54, maxw=820, ref="AS-SA’DÎ · TAFSIR 2:187")
    T("UN DÉTAIL PLUS FIN", "mono", 34, BRICK, 5).draw(ctx, W / 2, 820, a)
    # panneau A : les ordres
    aA, sA = pop(t, S.s(1) - 0.1)
    if aA > 0:
        outline_tag(ctx, "LES ORDRES", 190, 450, aA, sA, size=24)
        ctx.move_to(90, 770); ctx.line_to(990, 770)
        ctx.set_source_rgba(*INK, aA * 0.6); ctx.set_line_width(3); ctx.stroke()
        ctx.move_to(720, 650); ctx.line_to(720, 780)
        ctx.set_source_rgba(*BRICK, aA); ctx.set_line_width(5); ctx.stroke()
        person(ctx, 668, 770, 110, NAVY, aA)
        a2 = fade(t, S.w(5, "ne le dépasses pas") - 0.2, 0.25) * aA
        T("NE DÉPASSE PAS", "mono", 24, BRICK, 3).draw(ctx, 720, 800, a2)
    a, s = pop(t, S.s(2) - 0.1)
    ar_card(ctx, S.frag("2:229#34-38"), 590, 555, a, s, size=56, maxw=640, ref="AL-BAQARA · 2:229")
    # panneau B : les interdits
    aB, sB = pop(t, S.s(3) - 0.1)
    if aB > 0:
        outline_tag(ctx, "LES INTERDITS", 205, 870, aB, sB, size=24)
        ctx.rectangle(720, 1040, 270, 140)
        ctx.set_source_rgba(*BRICK, aB * 0.14); ctx.fill()
        for k in range(8):
            ctx.move_to(720 + k * 36, 1180); ctx.line_to(760 + k * 36, 1040)
        ctx.set_source_rgba(*BRICK, aB * 0.35); ctx.set_line_width(2); ctx.stroke()
        ctx.move_to(90, 1180); ctx.line_to(990, 1180)
        ctx.set_source_rgba(*INK, aB * 0.6); ctx.set_line_width(3); ctx.stroke()
        ctx.move_to(720, 1040); ctx.line_to(720, 1190)
        ctx.set_source_rgba(*BRICK, aB); ctx.set_line_width(5); ctx.stroke()
        person(ctx, 200, 1180, 120, NAVY, aB)
        ta = S.w(5, "tu t’en éloignes") - 0.2
        p = eo((t - ta) / 0.6)
        if p > 0:
            arrow(ctx, 270, 1120, 270 + (430) * p, 1120, aB)
            T("AUTANT QUE TU PEUX", "mono", 22, BRICK, 3).draw(ctx, 485, 1085, aB * fade(t, ta + 0.3, 0.3))
    a, s = pop(t, S.s(4) - 0.1)
    ar_card(ctx, S.frag("2:187#53-57"), 590, 965, a, s, size=56, maxw=640, ref="AL-BAQARA · 2:187", ref_bg=BRICK)


# ------------------------------------------------------------------ S06
def berger(ctx, S, t):
    ga = fade(t, S.t0, 0.3)
    ground(ctx, ga)
    # domaine protégé
    ctx.rectangle(700, GY - 170, 400, 175)
    ctx.set_source_rgba(*OLIVE, ga * 0.30); ctx.fill()
    for k in range(12):
        x = 712 + k * 32
        ctx.move_to(x, GY + 2); ctx.line_to(x + 8, GY - 22)
    ctx.set_source_rgba(*OLIVE, ga * 0.7); ctx.set_line_width(3); ctx.stroke()
    fence(ctx, 700, 1060, GY + 6, ga)
    person(ctx, 140, GY + 12, 170, NAVY, ga, staff=True)
    move = eio((t - S.s(2) + 0.1) / 1.4)
    for i, x in enumerate((300, 425, 545)):
        bob = 3 * math.sin(t * 2.2 + i * 1.7)
        xx = x + (100 * move if i == 2 else 12 * math.sin(t * 0.5 + i))
        sheep(ctx, xx, GY + 14 + bob * 0.3, 1.0, ga)
    a, s = pop(t, S.t0 + 0.1, t1=S.s(1) - 0.25)
    outline_tag(ctx, "HADITH AUTHENTIQUE", W / 2, 540, a, s, size=26)
    a, s = pop(t, S.s(1) - 0.1, t1=S.s(3) - 0.15)
    ar_card(ctx, S.cit("bukhari_52_berger"), W / 2, 540, a, s, kind="ar", size=56, maxw=820,
            ref="AL-BOUKHÂRÎ 52 · MOUSLIM 1599")
    a, s = pop(t, S.s(3) - 0.05)
    ar_card(ctx, S.cit("bukhari_52_hima"), W / 2, 540, a, s, kind="ar", size=58, maxw=820,
            ref="AL-BOUKHÂRÎ 52 · MOUSLIM 1599", ref_bg=BRICK)
    leader(ctx, "LE BERGER", 180, 800, 140, GY - 190, t, S.w(1, "berger") - 0.1, size=24)
    leader(ctx, "DOMAINE PROTÉGÉ", 860, 760, 880, GY - 110, t, S.w(1, "domaine protégé") - 0.1, size=24,
           t1=S.s(3))
    a, s = pop(t, S.s(2), t1=S.s(3) - 0.1)
    if a > 0:
        tag(ctx, "SUR LE POINT D’Y ENTRER", 560, 880, a, s, bg=BRICK, size=24)
        ctx.move_to(560, 900); ctx.line_to(640, GY - 70)
        ctx.set_source_rgba(*BRICK, a * 0.8); ctx.set_line_width(2); ctx.stroke()
    stamp(ctx, "= SES INTERDITS", 860, 800, t, S.w(3, "Ses interdits") - 0.1, rot=-0.05, size=60)


# ------------------------------------------------------------------ S07
def premiers_pas(ctx, S, t):
    edge = 860
    glow = fade(t, S.s(4), 0.4)
    ground(ctx, fade(t, S.t0, 0.3), edge=edge, edge_glow=glow)
    person(ctx, 110, GY + 10, 140, NAVY, fade(t, S.t0, 0.3))
    cits = S.cfg["citations"]
    labels = ("REGARD", "PAROLE", "DÉSIR", "…")
    for i, x in enumerate((240, 400, 560, 720)):
        a = fade(t, S.s(i + 1) - 0.05, 0.25)
        if a > 0:
            footprint(ctx, x, GY + 45, a, BRICK if i < 3 else INK)
            T(labels[i], "mono", 20, INK, 2).draw(ctx, x, GY + 92, a)
    leader(ctx, "LE BORD", 930, 960, edge + 6, GY, t, S.s(4) + 0.2, col=BRICK, size=24)
    # carte centrale
    a0, s0 = pop(t, S.t0 + 0.05)
    k = sum(1 for i in range(1, 5) if t >= S.s(i) - 0.05)
    with xf(ctx, W / 2, 610, s0):
        box(ctx, -390, -170, 780, 340, 16, CARD, a0)
        if k == 0:
            T("AL-BOUKHÂRÎ · MOUSLIM", "mono", 30, INK, 4).draw(ctx, 0, -40, a0)
            T("LES PREMIERS PAS", "titre", 76, BRICK).draw(ctx, 0, 40, a0)
        elif k <= 3:
            c = cits[k - 1]
            st = S.s(k) - 0.05
            a, s = pop(t, st)
            tag(ctx, c["num"], 0, -170, a0 * a, bg=BRICK, size=22)
            T(c["fr"], "titre", 116, INK).draw(ctx, 0, -48, a0 * a, s)
            draw_ar(ctx, AR(S.cit(c["arabe"]), "ar", 58, 700), 0, 82, a0 * a)
            if k == 3:
                heart_shape(ctx, 300, -60, 26 * (1 + 0.08 * math.sin(t * 6)), BRICK, a0 * a)
        else:
            a, s = pop(t, S.s(4) - 0.05)
            T("ET LE RESTE", "mono", 32, INK, 4).draw(ctx, 0, -70, a0 * a)
            T("CONFIRME…", "titre", 92, INK).draw(ctx, 0, 10, a0 * a, s)
            a2 = fade(t, S.w(4, "démentir") - 0.2, 0.25)
            T("OU DÉMENT", "titre", 92, BRICK).draw(ctx, 0, 100, a0 * a * a2, s)
    dots(ctx, 3, min(3, k), W / 2, 830, a0 * (1 - fade(t, S.s(4), 0.2)))


# ------------------------------------------------------------------ S08
def pas_du_diable(ctx, S, t):
    edge = 860
    ga = fade(t, S.t0, 0.3)
    ground(ctx, ga, edge=edge)
    # traces qui mènent au bord
    n = 6
    for i in range(n):
        ti = S.w(0, "des pas") + i * 0.22
        a = fade(t, ti, 0.2)
        if a > 0:
            footprint(ctx, 300 + i * 95, GY + 40 + (8 if i % 2 else 0), a * 0.85, INK, 0.9)
    t1, t2 = S.w(2, "juste un pas"), S.w(2, "Puis un autre")
    x = 150 + 105 * eio((t - t1) / 0.5) + 105 * eio((t - t2) / 0.5)
    hop = 14 * (math.sin(math.pi * clamp((t - t1) / 0.5)) + math.sin(math.pi * clamp((t - t2) / 0.5)))
    person(ctx, x, GY + 10 - hop, 140, NAVY, ga)
    a, s = pop(t, S.s(1) - 0.2)
    ar_card(ctx, S.frag("24:21#3-6"), W / 2, 560, a, s, size=76, ref="AN-NOÛR · 24:21")
    a2, s2 = pop(t, S.w(0, "des pas") - 0.1, t1=S.s(1) - 0.3)
    T("LES PAS", "titre", 160, BRICK).draw(ctx, W / 2, 600, a2, s2)
    stamp(ctx, "SAUTE !", W / 2, 820, t, S.w(2, "sauter") - 0.1, rot=-0.06, col=INK, size=80,
          strike=S.w(2, "sauter") + 0.45, t1=t1)
    a, s = pop(t, t1)
    tag(ctx, "1 PAS", 255, GY - 210, a, s, bg=BRICK, size=26)
    a, s = pop(t, t2)
    tag(ctx, "+ 1", 360, GY - 250, a, s, bg=BRICK, size=26)


# ------------------------------------------------------------------ S09
def aujourdhui(ctx, S, t):
    a0, s0 = pop(t, S.t0 + 0.05, d=0.5)
    beat = 1 + 0.06 * max(0, math.sin(t * 5.5)) ** 8
    with xf(ctx, W / 2, 1190, s0):
        person(ctx, 0, 0, 540, NAVY, a0, heart=beat)
    a, s = pop(t, S.t0 + 0.3)
    outline_tag(ctx, "TOI", W / 2, 610, a, s, size=26)
    a, s = pop(t, S.w(0, "le pas d’avant") - 0.1, t1=S.s(1) - 0.1)
    tag(ctx, "LE PAS D’AVANT", W / 2, 470, a, s, bg=BRICK, size=30)
    a, s = pop(t, S.s(1) - 0.05)
    phone(ctx, 200, 700, a, s * 0.95, glow=0.5 + 0.5 * math.sin(t * 3))
    tag(ctx, "UNE SECONDE DE TROP", 230, 860, a, s, bg=BRICK, size=20)
    a, s = pop(t, S.s(2) - 0.05)
    if a > 0:
        bubble(ctx, 830, 520, 330, 140, a, s)
        with xf(ctx, 830, 520, s):
            T("MESSAGE · 23:48", "mono", 20, INK, 2).draw(ctx, 0, -34, a * 0.8)
            T("un peu trop doux…", "sous", 30, BRICK).draw(ctx, 0, 18, a)
    a, s = pop(t, S.s(3) - 0.05)
    pin(ctx, 880, 790, a, s)
    tag(ctx, "CET ENDROIT-LÀ", 870, 880, a, s, bg=INK, size=20)


# ------------------------------------------------------------------ S10
def conclusion(ctx, S, t):
    edge = 860
    ga = fade(t, S.t0, 0.3)
    ground(ctx, ga, edge=edge)
    person(ctx, 190, GY + 10, 140, NAVY, ga)
    t_end = S.e(1) + 0.35
    # question 1 (s'efface derrière la 2)
    a, s = pop(t, S.s(0) + 0.1)
    shrink = eio((t - S.s(1) + 0.1) / 0.5)
    y1 = 560 - 110 * shrink
    q1a = a * (1 - 0.55 * shrink) * (1 - fade(t, t_end, 0.35))
    with xf(ctx, W / 2, y1, s * (1 - 0.25 * shrink)):
        box(ctx, -360, -80, 720, 160, 14, CARD, q1a)
        T("« EST-CE INTERDIT ? »", "titre", 74, INK).draw(ctx, 0, 0, q1a)
    a, s = pop(t, S.s(1) - 0.05)
    o2 = 1 - fade(t, t_end, 0.35)
    with xf(ctx, W / 2, 720, s):
        box(ctx, -400, -120, 800, 240, 16, CARD, a * o2)
        T("« EST-CE QUE ÇA", "titre", 76, INK).draw(ctx, 0, -46, a * o2)
        T("M’EN RAPPROCHE ? »", "titre", 86, BRICK).draw(ctx, 0, 50, a * o2)
    p = eo((t - S.w(1, "rapproche")) / 0.7)
    if p > 0:
        arrow(ctx, 250, GY - 70, 250 + (edge - 30 - 250) * p, GY - 70, ga)
        T("LA DISTANCE", "mono", 24, BRICK, 3).draw(ctx, (250 + edge - 30) / 2, GY - 108, ga * p)
    a, s = pop(t, t_end, d=0.5)
    ar_card(ctx, S.frag(S.cfg["final"]), W / 2, 600, a, s, size=110, ref="AL-BAQARA · 2:187", ref_bg=BRICK,
            minw=520)
    a2 = fade(t, t_end + 0.5, 0.4)
    T("« N’EN APPROCHEZ PAS »", "mono", 32, INK, 4).draw(ctx, W / 2, 790, a2)
    T("CORAN · AL-BOUKHÂRÎ · MOUSLIM · TAFSIR AS-SA’DÎ", "mono", 20, INK, 2).draw(ctx, W / 2, SUB_Y, a2 * 0.75)


DECORS = {f.__name__: f for f in (accroche, arbre, cartes_versets, tafsir, deux_limites, berger, premiers_pas,
                                  pas_du_diable, aujourdhui, conclusion)}


# ------------------------------------------------------------------ moteur
class Renderer:
    def __init__(self, p, tl: dict):
        self.p, self.tl = p, tl
        tx = p.textes()
        cfg = {s["id"]: s for s in p.scenes}
        self.scenes = [(Scn(d, cfg[d["id"]], tx), DECORS[d["decor"]], cfg[d["id"]].get("etiquette"))
                       for d in tl["scenes"]]
        self.paper, self._pd = paper_surface()
        self.subs = [Subtitle(s["texte"], s["or"], s["recitation"]) for s in tl["sous_titres"]]

    def frame(self, t: float) -> bytes:
        surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        ctx = cairo.Context(surf)
        ctx.set_source_surface(self.paper)
        ctx.paint()
        for i, (S, fn, lab) in enumerate(self.scenes):
            if t < S.t0 - 0.001 or t > S.t1 + XF:
                continue
            a = (clamp((t - S.t0) / XF) if i else 1.0) * (1 - clamp((t - S.t1) / XF))
            if a <= 0.003:
                continue
            ctx.push_group()
            fn(ctx, S, t)
            if lab:
                al, sl = pop(t, S.t0 + 0.02)
                tag(ctx, lab, W / 2, 300, al, sl, size=24)
            ctx.pop_group_to_source()
            ctx.paint_with_alpha(a)
        for s, sub in zip(self.tl["sous_titres"], self.subs):
            if s["debut"] - 0.06 <= t <= s["fin_aff"] + 0.15:
                a, sc = pop(t, s["debut"] - 0.06, d=0.22, t1=s["fin_aff"], out=0.12)
                sub.draw(ctx, a, 0.97 + 0.03 * sc / 1.0 if sc < 1 else 1.0)
        end = self.tl["duree"]
        if t > end - 0.5:
            ctx.set_source_surface(self.paper)
            ctx.paint_with_alpha(clamp((t - (end - 0.5)) / 0.5))
        surf.flush()
        buf = np.ndarray((H, W, 4), np.uint8, surf.get_data())
        return buf[..., [2, 1, 0]].tobytes()
