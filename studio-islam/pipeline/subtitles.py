"""Sous-titres progressifs (ASS, karaoké mot à mot), incrustations arabes, cartons, titre, et export SRT."""
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from .project import EMPH, H, W, Project, Segment

GOLD = "&H007AC7E8&"      # #E8C77A (ASS = BGR)
WHITE = "&H00FFFFFF&"
MAX_CHARS, MAX_WORDS = 30, 6
SUB_Y = 1330               # bas de la zone utile, au-dessus de l'interface TikTok/Reels

HEADER = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Poppins,62,&H00FFFFFF,&H55FFFFFF,&H00141414,&H96000000,-1,0,0,0,100,100,0,0,1,2.2,3,5,90,90,0,1
Style: Translit,Poppins,58,{GOLD.rstrip('&')},{GOLD.rstrip('&')},&H00141414,&H96000000,-1,-1,0,0,100,100,0,0,1,2.2,3,5,90,90,0,1
Style: Arabic,Amiri,150,{GOLD.rstrip('&')},{GOLD.rstrip('&')},&H00101010,&H8C000000,-1,0,0,0,100,100,0,0,1,1.5,5,5,60,60,0,1
Style: Quote,Amiri,96,{GOLD.rstrip('&')},{GOLD.rstrip('&')},&H00101010,&H8C000000,-1,0,0,0,100,100,0,0,1,1.4,4,5,70,70,0,1
Style: Ref,Poppins,34,&H00E6EEF2,&H00E6EEF2,&H00141414,&H96000000,0,0,0,0,100,100,1,0,1,1.5,2,5,70,70,0,1
Style: Title,Poppins,84,&H00FFFFFF,&H00FFFFFF,&H00141414,&H96000000,-1,0,0,0,100,100,1,0,1,3,4,5,70,70,0,1
Style: Tag,Poppins,28,&H00B4DCFF,&H00B4DCFF,&H00000000,&H96000000,-1,0,0,0,100,100,1,0,1,1.5,0,8,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


@dataclass
class Chunk:
    start: float
    end: float
    words: list[tuple[str, bool, float]]   # (mot, mis en valeur, durée)
    style: str = "Sub"

    @property
    def plain(self) -> str:
        return " ".join(w for w, _, _ in self.words)


def ts(t: float) -> str:
    t = max(0.0, t)
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def ts_srt(t: float) -> str:
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _words(sub: str) -> list[tuple[str, bool]]:
    out = []
    pos = 0
    for m in EMPH.finditer(sub):
        out += [(w, False) for w in sub[pos:m.start()].split()]
        out += [(w, True) for w in m.group(1).split()]
        pos = m.end()
    out += [(w, False) for w in sub[pos:].split()]
    # rattache la ponctuation isolée (« : », « ? », « » ») au mot précédent
    merged: list[tuple[str, bool]] = []
    for w, e in out:
        if merged and re.fullmatch(r"[:;?!»…]+", w):
            merged[-1] = (merged[-1][0] + " " + w, merged[-1][1])
        elif merged and merged[-1][0] == "«":
            merged[-1] = ("« " + w, e)
        else:
            merged.append((w, e))
    return merged


def _weight(w: str) -> float:
    base = len(re.sub(r"[^\wÀ-ÿ']", "", w)) + 1.5
    if re.search(r"[.!?…]$", w): base += 5   # le moteur marque une pause après ces signes
    elif re.search(r"[,:;]$", w): base += 2.5
    return base


def chunk_segment(seg: Segment) -> list[Chunk]:
    words = _words(seg.subtitle)
    groups: list[list[tuple[str, bool]]] = [[]]
    for w in words:
        cur = groups[-1]
        length = sum(len(x) + 1 for x, _ in cur) + len(w[0])
        if cur and (length > MAX_CHARS or len(cur) >= MAX_WORDS):
            groups.append([])
        groups[-1].append(w)
        if re.search(r"[.!?…:]$", w[0]) and len(groups[-1]) >= 2:
            groups.append([])
    groups = [g for g in groups if g]
    # évite une dernière ligne d'un seul mot
    if len(groups) > 1 and len(groups[-1]) == 1 and len(groups[-2]) < MAX_WORDS:
        last = groups.pop()
        groups[-1] += last
    total_w = sum(_weight(w) for w, _ in words) or 1
    dur = seg.end - seg.start
    t = seg.start
    chunks = []
    for g in groups:
        timed = [(w, e, dur * _weight(w) / total_w) for w, e in g]
        d = sum(x[2] for x in timed)
        chunks.append(Chunk(t, t + d, timed))
        t += d
    # fusionne les lignes trop brèves (< 0,8 s) avec leur voisine si la ligne obtenue reste courte
    merged: list[Chunk] = []
    for c in chunks:
        if merged and ((c.end - c.start) < 0.8 or (merged[-1].end - merged[-1].start) < 0.8) \
                and len(merged[-1].plain) + len(c.plain) + 1 <= MAX_CHARS + 10:
            merged[-1] = Chunk(merged[-1].start, c.end, merged[-1].words + c.words)
        else:
            merged.append(c)
    chunks = merged
    # chaque ligne reste affichée jusqu'à la suivante (ou un peu après la fin de la phrase)
    for a, b in zip(chunks, chunks[1:]):
        a.end = b.start
    if chunks:
        chunks[-1].end = seg.end + min(seg.pause, 0.35)
    return chunks


def _ass_text(chunk: Chunk) -> str:
    parts = []
    for w, emph, d in chunk.words:
        cs = max(1, int(round(d * 100)))
        w = w.replace("{", "(").replace("}", ")").replace("ﷺ", "{\\fnAmiri}ﷺ{\\fnPoppins}")
        parts.append(f"{{\\kf{cs}}}{{\\1c{GOLD}}}{w}{{\\1c{WHITE}}}" if emph else f"{{\\kf{cs}}}{w}")
    return " ".join(parts)


def build(project: Project, animatic: bool = False) -> tuple[Path, Path]:
    events: list[str] = []
    srt: list[tuple[float, float, str]] = []
    fade = "{\\fad(220,220)}"
    for seg in project.segments:
        if seg.lang == "ar":
            a = project.arabic[seg.arabic_key]
            end = seg.end + min(seg.pause, 0.6)
            events.append(f"Dialogue: 2,{ts(seg.start - 0.15)},{ts(end)},Arabic,,0,0,0,,"
                          f"{{\\fad(350,300)\\pos({W // 2},560)\\blur0.6}}{a['texte']}")
            label = a.get("sous_titre") or a["translit"]
            events.append(f"Dialogue: 1,{ts(seg.start)},{ts(end)},Translit,,0,0,0,,{fade}{{\\pos({W // 2},{SUB_Y})}}{label}")
            srt.append((seg.start, end, f"{label} — {a['texte']}\n({a['traduction']})"))
            continue
        for c in chunk_segment(seg):
            events.append(f"Dialogue: 1,{ts(c.start)},{ts(c.end)},Sub,,0,0,0,,"
                          f"{{\\fad(120,80)\\pos({W // 2},{SUB_Y})}}{_ass_text(c)}")
            srt.append((c.start, c.end, c.plain.replace(" ", " ")))
    for c in project.data.get("cartons", []):
        s, e = project.segment(c["debut_segment"]).start, project.segment(c["fin_segment"]).end
        e += 0.5
        events.append(f"Dialogue: 2,{ts(s - 0.2)},{ts(e)},Quote,,0,0,0,,{{\\fad(450,400)\\pos({W // 2},470)}}{c['arabe']}")
        events.append(f"Dialogue: 2,{ts(s)},{ts(e)},Ref,,0,0,0,,{{\\fad(450,400)\\pos({W // 2},590)}}{c['reference']}")
    te = project.data.get("titre_ecran")
    if te:
        s, e = project.segment(te["debut_segment"]).start, project.segment(te["fin_segment"]).end + 0.6
        lines = te["texte"].split("\n")
        styled = "\\N".join(f"{{\\1c{GOLD}}}{l}{{\\1c{WHITE}}}" if "HAMDOU" in l else l for l in lines)
        events.append(f"Dialogue: 3,{ts(s)},{ts(e)},Title,,0,0,0,,{{\\fad(500,400)\\pos({W // 2},560)}}{styled}")
    if animatic:
        events.append(f"Dialogue: 4,{ts(0)},{ts(project.scenes[-1].end)},Tag,,0,0,0,,"
                      "ANIMATIQUE · voix témoin locale · images provisoires · non publiable")
    ass = project.build / "sous-titres.ass"
    ass.write_text(HEADER + "\n".join(events) + "\n", encoding="utf-8")
    srt_path = project.dir / "captions.srt"
    srt.sort()
    srt_path.write_text("\n".join(f"{i}\n{ts_srt(a)} --> {ts_srt(b)}\n{t}\n" for i, (a, b, t) in enumerate(srt, 1)),
                        encoding="utf-8")
    return ass, srt_path


def reading_speed_issues(project: Project, max_cps: float = 20.0, min_dur: float = 0.7) -> list[str]:
    issues = []
    for seg in project.segments:
        if seg.lang != "fr":
            continue
        for c in chunk_segment(seg):
            d = c.end - c.start
            cps = len(c.plain) / max(d, 0.01)
            if cps > max_cps:
                issues.append(f"{seg.id} « {c.plain} » : {cps:.1f} car./s (> {max_cps})")
            if d < min_dur:
                issues.append(f"{seg.id} « {c.plain} » : affiché {d:.2f} s (< {min_dur})")
    return issues
