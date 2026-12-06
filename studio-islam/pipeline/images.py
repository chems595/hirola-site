"""Génération des illustrations et cartons provisoires.

Fournisseurs réels : OpenAI (gpt-image) et Google (Imagen 4, format 9:16 natif).
Fournisseur « carton » : cartes de storyboard locales pour l'animatique (jamais publiées).
"""
from __future__ import annotations

import base64
import json
import os
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import http
from .project import FONTS_DIR, H, W, Project, Scene


class OpenAIImages:
    name = "openai"

    def generate(self, prompt: str, out: Path) -> Path:
        model = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-1")
        raw = http.post("https://api.openai.com/v1/images/generations",
                        {"Authorization": f"Bearer {http.key('OPENAI_API_KEY')}"},
                        {"model": model, "prompt": prompt, "size": "1024x1536", "quality": "high", "n": 1},
                        timeout=600)
        out.write_bytes(base64.b64decode(json.loads(raw)["data"][0]["b64_json"]))
        return out


class ImagenImages:
    name = "imagen"

    def generate(self, prompt: str, out: Path) -> Path:
        model = os.environ.get("IMAGEN_MODEL", "imagen-4.0-ultra-generate-001")
        raw = http.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:predict",
                        {"x-goog-api-key": http.key("GEMINI_API_KEY")},
                        {"instances": [{"prompt": prompt}],
                         "parameters": {"sampleCount": 1, "aspectRatio": "9:16", "personGeneration": "allow_adult"}},
                        timeout=600)
        out.write_bytes(base64.b64decode(json.loads(raw)["predictions"][0]["bytesBase64Encoded"]))
        return out


PALETTES = {  # teintes indicatives par ambiance (pour les cartons provisoires uniquement)
    "ambre": ((58, 34, 14), (196, 128, 52)), "or": ((70, 46, 20), (214, 164, 84)),
    "nuit": ((14, 12, 20), (120, 78, 36)), "pénombre": ((28, 22, 16), (150, 112, 64)),
    "midi": ((92, 78, 56), (226, 206, 160)), "aube": ((20, 52, 56), (214, 186, 120)),
    "bibliothèque": ((20, 24, 40), (170, 110, 50)), "crépuscule": ((16, 24, 56), (210, 140, 70)),
    "lumière": ((40, 30, 18), (220, 180, 110)), "visage": ((34, 26, 18), (190, 140, 90)),
    "contre-jour": ((52, 32, 12), (240, 180, 90)), "chaleur": ((60, 34, 18), (210, 140, 80)),
}


def _palette(mood: str):
    for k, v in PALETTES.items():
        if mood.lower().startswith(k):
            return v
    return (30, 26, 22), (180, 140, 90)


class PlaceholderCards:
    """Carte de storyboard : dégradé d'ambiance + description. Sert uniquement à caler le montage."""
    name = "carton"

    def make(self, scene: Scene, out: Path) -> Path:
        dark, light = _palette(scene.mood)
        import numpy as np
        t = ((1 - np.arange(H) / H) ** 1.6 * 0.85)[:, None, None]
        grad = np.array(dark)[None, None, :] + (np.array(light) - np.array(dark))[None, None, :] * t
        img = Image.fromarray(np.broadcast_to(grad, (H, W, 3)).astype("uint8"), "RGB")
        glow = Image.new("L", (W, H), 0)
        ImageDraw.Draw(glow).ellipse((W * 0.15, H * 0.12, W * 0.85, H * 0.55), fill=120)
        glow = glow.filter(ImageFilter.GaussianBlur(160))
        img = Image.composite(Image.new("RGB", (W, H), light), img, glow)
        d = ImageDraw.Draw(img)
        # mise en page hors des zones réservées : titres/arabe (380–740 px) et sous-titres (1250–1420 px)
        big = ImageFont.truetype(str(FONTS_DIR / "Poppins-ExtraBold.ttf"), 96)
        mid = ImageFont.truetype(str(FONTS_DIR / "Poppins-SemiBold.ttf"), 44)
        small = ImageFont.truetype(str(FONTS_DIR / "Poppins-SemiBold.ttf"), 30)
        dim = (235, 215, 185)
        d.text((W / 2, 150), scene.id, font=big, fill=(255, 245, 225), anchor="mm")
        d.text((W / 2, 245), scene.title, font=mid, fill=(255, 236, 200), anchor="mm")
        d.text((W / 2, 300), scene.mood, font=small, fill=dim, anchor="mm")
        desc = scene.prompt.split("\n\n")[0]
        y = 1500
        for line in textwrap.wrap(desc, 52)[:6]:
            d.text((W / 2, y), line, font=small, fill=dim, anchor="mm")
            y += 42
        d.text((W / 2, H - 90), "IMAGE PROVISOIRE — ANIMATIQUE", font=small, fill=(255, 210, 150), anchor="mm")
        img.save(out)
        return out


PROVIDERS = {"openai": OpenAIImages, "imagen": ImagenImages}


def comparison_sheet(project: Project, scene_ids: list[str], refs_dir: Path | None, out: Path) -> Path:
    """Planche « images de test » vs « images de référence » pour valider la direction artistique."""
    tiles = [Image.open(project.image_path(s)).convert("RGB") for s in scene_ids if project.image_path(s).exists()]
    refs = sorted(refs_dir.glob("*.png"))[:3] if refs_dir and refs_dir.exists() else []
    tiles += [Image.open(r).convert("RGB") for r in refs]
    th, tw = 960, 540
    sheet = Image.new("RGB", (tw * max(3, len(tiles) // 2 + len(tiles) % 2), th * (2 if refs else 1)), (12, 12, 12))
    for i, t in enumerate(tiles):
        t = t.resize((tw, th))
        row, col = (0, i) if i < len(scene_ids) else (1, i - len(scene_ids))
        sheet.paste(t, (col * tw, row * th))
    sheet.save(out)
    return out
