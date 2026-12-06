"""Chargement et validation d'un projet vidéo (video.yaml)."""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import yaml

W, H, FPS = 1080, 1920, 30
ROOT = Path(__file__).resolve().parent.parent
FONTS_DIR = ROOT / "fonts"
EMPH = re.compile(r"\*([^*]+)\*")


@dataclass
class Segment:
    id: str
    scene: str
    pause: float
    lang: str                      # "fr" | "ar"
    spoken: str                    # texte envoyé au moteur vocal
    subtitle: str                  # texte affiché (*mise en valeur*)
    tone: str = ""
    arabic_key: str | None = None
    # remplis au montage
    start: float = 0.0
    end: float = 0.0               # fin de la voix (pause non comprise)
    audio: Path | None = None


@dataclass
class Scene:
    id: str
    title: str
    mood: str
    motion: dict
    prompt: str
    segments: list[Segment] = field(default_factory=list)
    start: float = 0.0
    end: float = 0.0


@dataclass
class Project:
    dir: Path
    data: dict
    scenes: list[Scene]
    segments: list[Segment]

    @property
    def arabic(self) -> dict:
        return self.data["arabe"]

    @property
    def build(self) -> Path:
        p = self.dir / "build"
        p.mkdir(exist_ok=True)
        return p

    @property
    def assets(self) -> Path:
        return self.dir / "assets"

    def scene(self, sid: str) -> Scene:
        return next(s for s in self.scenes if s.id == sid)

    def segment(self, gid: str) -> Segment:
        return next(s for s in self.segments if s.id == gid)

    def image_path(self, sid: str) -> Path:
        return self.assets / "images" / f"{sid}.png"


def strip_emphasis(text: str) -> str:
    return EMPH.sub(r"\1", text)


def expand_prompt(data: dict, scene: dict) -> str:
    style = data["style"]
    prompt = scene["prompt"]
    for key, val in {**style["personnages"], **style["lieux"]}.items():
        prompt = prompt.replace("{" + key + "}", val.strip())
    return (
        f"{prompt.strip()}\n\nArt direction: {style['ancre'].strip()}\n"
        f"Constraints: {style['interdits'].strip()}"
    )


def load(project_dir: str | Path) -> Project:
    d = Path(project_dir).resolve()
    data = yaml.safe_load((d / "video.yaml").read_text(encoding="utf-8"))
    errors: list[str] = []

    scenes = [
        Scene(s["id"], s.get("titre", ""), s.get("ambiance", ""), s.get("mouvement", {"type": "static"}),
              expand_prompt(data, s))
        for s in data["scenes"]
    ]
    by_id = {s.id: s for s in scenes}

    segments: list[Segment] = []
    for n in data["narration"]:
        if n["scene"] not in by_id:
            errors.append(f"segment {n['id']}: scène inconnue {n['scene']}")
            continue
        if "arabe" in n:
            key = n["arabe"]
            if key not in data["arabe"]:
                errors.append(f"segment {n['id']}: expression arabe inconnue {key}")
                continue
            a = data["arabe"][key]
            seg = Segment(n["id"], n["scene"], float(n.get("pause", 0.5)), "ar", a["texte"],
                          a.get("sous_titre") or a["translit"], arabic_key=key)
        else:
            sub = n.get("sous_titre", n["texte"])
            seg = Segment(n["id"], n["scene"], float(n.get("pause", 0.4)), "fr", strip_emphasis(n["texte"]),
                          sub, tone=n.get("ton", ""))
            if "*" in n["texte"]:
                errors.append(f"segment {n['id']}: pas d'astérisque dans « texte » (réservé à sous_titre)")
        segments.append(seg)
        by_id[n["scene"]].segments.append(seg)

    for s in scenes:
        if not s.segments:
            errors.append(f"scène {s.id}: aucun segment de narration")
    ids = [s.id for s in segments]
    if len(ids) != len(set(ids)):
        errors.append("identifiants de segments en double")
    # ordre des scènes = ordre de la narration
    order = []
    for seg in segments:
        if seg.scene not in order:
            order.append(seg.scene)
    if order != [s.id for s in scenes if s.segments]:
        errors.append(f"les scènes ne suivent pas l'ordre de la narration : {order}")
    for c in data.get("cartons", []) + [data.get("titre_ecran") or {}]:
        for k in ("debut_segment", "fin_segment"):
            if k in c and c[k] not in ids:
                errors.append(f"carton/titre : segment inconnu {c[k]}")
    for key, a in data["arabe"].items():
        if unicodedata.normalize("NFC", a["texte"]) != a["texte"]:
            errors.append(f"arabe {key}: texte non normalisé NFC")
    for c in data.get("cartons", []):
        if unicodedata.normalize("NFC", c["arabe"]) != c["arabe"]:
            errors.append(f"carton {c['scene']}: texte arabe non normalisé NFC")
    if errors:
        raise ValueError("video.yaml invalide :\n  - " + "\n  - ".join(errors))
    return Project(d, data, scenes, segments)
