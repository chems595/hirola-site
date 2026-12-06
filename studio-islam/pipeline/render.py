"""Montage image : mouvements de caméra lents (sous-pixel, sans saccade), fondus enchaînés, étalonnage léger,
incrustation des sous-titres, encodage H.264 1080×1920 30 i/s + AAC 48 kHz stéréo."""
from __future__ import annotations

import math
import subprocess
from pathlib import Path

from PIL import Image, ImageEnhance

from .project import FONTS_DIR, FPS, H, W, Project, Scene

XFADE = 0.8   # durée des fondus enchaînés (s)


def ease(p: float) -> float:
    """Mouvement presque linéaire, adouci aux extrémités (pas d'à-coups au début/à la fin des plans)."""
    p = min(1.0, max(0.0, p))
    return 0.75 * p + 0.25 * (0.5 - 0.5 * math.cos(math.pi * p))


class Shot:
    def __init__(self, scene: Scene, image: Path):
        self.scene = scene
        amp = float(scene.motion.get("amplitude", 0.06))
        self.kind = scene.motion.get("type", "static")
        self.k = 1 + max(amp, 0.0) + 0.01
        self.amp = amp
        src = Image.open(image).convert("RGB")
        sw, sh = int(W * self.k), int(H * self.k)
        scale = max(sw / src.width, sh / src.height)
        src = src.resize((math.ceil(src.width * scale), math.ceil(src.height * scale)), Image.LANCZOS)
        left, top = (src.width - sw) // 2, (src.height - sh) // 2
        src = src.crop((left, top, left + sw, top + sh))
        if scale > 1.05:   # agrandissement : on redonne un peu de piqué
            src = ImageEnhance.Sharpness(src).enhance(1.25)
        self.src = src
        self.t0 = scene.start - XFADE / 2
        self.t1 = scene.end + XFADE / 2

    def frame(self, t: float) -> Image.Image:
        p = ease((t - self.t0) / (self.t1 - self.t0))
        sw, sh = self.src.size
        tight = 1 / (1 + self.amp)                  # fraction de la source visible au plus serré
        if self.kind == "zoom_in":
            f = 1 + (tight - 1) * p
        elif self.kind == "zoom_out":
            f = tight + (1 - tight) * p
        else:
            f = tight if self.kind != "static" else 1.0
        vw, vh = sw * f, sh * f
        cx, cy = sw / 2, sh / 2
        slack_x, slack_y = (sw - vw) / 2, (sh - vh) / 2
        direction = {"pan_right": (1, 0), "pan_left": (-1, 0), "pan_down": (0, 1), "pan_up": (0, -1)}.get(self.kind)
        if direction:
            cx += direction[0] * slack_x * (2 * p - 1)
            cy += direction[1] * slack_y * (2 * p - 1)
        left, top = cx - vw / 2, cy - vh / 2
        return self.src.transform((W, H), Image.AFFINE, (vw / W, 0, left, 0, vh / H, top), resample=Image.BICUBIC)


def render(project: Project, audio: Path, ass: Path, out: Path, image_for, crf: int = 17, preset: str = "slow") -> Path:
    shots = [Shot(s, image_for(s)) for s in project.scenes]
    duration = project.scenes[-1].end
    n = int(math.ceil(duration * FPS))
    vf = (f"vignette=angle=PI/5,noise=c0s=3:c0f=t,"
          f"ass={ass}:fontsdir={FONTS_DIR},"
          f"fade=t=in:st=0:d=0.6,fade=t=out:st={max(0, duration - 1.2):.2f}:d=1.2,format=yuv420p")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", str(audio), "-vf", vf, "-map", "0:v", "-map", "1:a",
           "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-profile:v", "high", "-level", "4.2",
           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
           "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
           "-t", f"{duration:.3f}", "-movflags", "+faststart", str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for i in range(n):
            t = i / FPS
            active = [s for s in shots if s.t0 <= t < s.t1] or [shots[-1] if t >= shots[-1].t0 else shots[0]]
            img = active[0].frame(t)
            if len(active) > 1:   # fondu enchaîné
                b = active[1]
                alpha = min(1, max(0, (t - b.t0) / XFADE))
                img = Image.blend(img, b.frame(t), alpha)
            proc.stdin.write(img.tobytes())
    finally:
        proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError("échec de l'encodage FFmpeg")
    return out
