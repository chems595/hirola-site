"""Narration (segments + pauses), musique d'ambiance originale et mixage."""
from __future__ import annotations

import hashlib
import json
import math
import re
import subprocess
import wave
from pathlib import Path

import numpy as np

from . import tts
from .project import Project

SR = 48000
LEAD_IN = 0.7     # silence avant la première phrase
TAIL = 1.2        # silence après la dernière


def read_wav(p: Path) -> np.ndarray:
    with wave.open(str(p)) as w:
        assert w.getframerate() == SR and w.getsampwidth() == 2
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        return a.reshape(-1, w.getnchannels()).mean(axis=1)


def write_wav(p: Path, a: np.ndarray, channels: int = 1) -> Path:
    a = np.clip(a, -1, 1)
    data = (a * 32767).astype(np.int16)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(channels); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())
    return p


def build_voice(project: Project, engine_name: str, arabic_engine: str | None = None) -> dict:
    """Synthétise chaque segment (avec cache), calcule la chronologie et écrit voiceover.wav."""
    engine = tts.ENGINES[engine_name]()
    ar_engine = tts.ENGINES[arabic_engine]() if arabic_engine else None
    cache = project.build / "voix" / engine_name
    cache.mkdir(parents=True, exist_ok=True)
    segs = project.segments
    pieces, report = [], []
    t = LEAD_IN
    for i, seg in enumerate(segs):
        prev = segs[i - 1].spoken if i else ""
        nxt = segs[i + 1].spoken if i + 1 < len(segs) else ""
        source = None
        h = hashlib.sha1(f"{seg.spoken}|{seg.tone}|{getattr(engine, 'voice', '')}".encode()).hexdigest()[:10]
        out = cache / f"{seg.id}_{h}.wav"
        if seg.lang == "ar":
            rec = tts.human_recording(project, seg)
            if rec:
                tts.trim_silence(tts.to_wav48(rec, cache / f"{seg.id}_rec.wav"), out)
                source = f"enregistrement humain ({rec.name})"
            elif ar_engine and ar_engine.supports_arabic:
                raw = cache / f"{seg.id}_{ar_engine.name}_raw.wav"
                if not out.exists():
                    ar_engine.synth(seg, raw, prev, nxt); tts.trim_silence(raw, out)
                source = f"synthèse {ar_engine.name} (À FAIRE VALIDER par un arabophone)"
        else:
            if not out.exists():
                raw = cache / f"{seg.id}_raw.wav"
                if engine.synth(seg, raw, prev, nxt):
                    tts.trim_silence(raw, out); raw.unlink()
            source = f"synthèse {engine_name}"
        if out.exists():
            a = read_wav(out)
        else:  # arabe sans enregistrement ni moteur compatible : silence réservé, signalé au contrôle qualité
            dur = 0.7 + 0.075 * len(re.sub(r"[ً-ْٰ\s]", "", seg.spoken))
            a = np.zeros(int(dur * SR), np.float32)
            source = "MANQUANT — silence réservé (enregistrement arabe à fournir)"
        a = a * np.r_[np.linspace(0, 1, 96), np.ones(max(0, len(a) - 192)), np.linspace(1, 0, 96)][: len(a)]
        seg.start, seg.end, seg.audio = t, t + len(a) / SR, out if out.exists() else None
        pieces.append((int(t * SR), a))
        rms = 20 * math.log10(float(np.sqrt(np.mean(a ** 2))) + 1e-9)
        report.append({"id": seg.id, "lang": seg.lang, "scene": seg.scene, "start": round(seg.start, 3),
                       "end": round(seg.end, 3), "pause": seg.pause, "rms_db": round(rms, 1), "source": source})
        t = seg.end + seg.pause
    total = t + TAIL
    mix = np.zeros(int(total * SR) + 1, np.float32)
    for start, a in pieces:
        mix[start:start + len(a)] += a
    write_wav(project.dir / "voiceover.wav", mix)
    for sc in project.scenes:
        sc.start = sc.segments[0].start
        sc.end = sc.segments[-1].end + sc.segments[-1].pause
    project.scenes[0].start = 0.0
    project.scenes[-1].end = total
    timeline = {"engine": engine_name, "arabic_engine": arabic_engine, "duration": round(total, 3),
                "segments": report,
                "scenes": [{"id": s.id, "start": round(s.start, 3), "end": round(s.end, 3)} for s in project.scenes]}
    (project.build / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=1))
    return timeline


def apply_timeline(project: Project) -> dict:
    tl = json.loads((project.build / "timeline.json").read_text())
    for r in tl["segments"]:
        s = project.segment(r["id"]); s.start, s.end = r["start"], r["end"]
    for r in tl["scenes"]:
        s = project.scene(r["id"]); s.start, s.end = r["start"], r["end"]
    return tl


def ambient_music(duration: float, out: Path, seed: int = 7) -> Path:
    """Nappe d'ambiance originale générée par calcul (aucun droit tiers) : bourdon de ré,
    accords lents i–VI–III–VII, souffle filtré évoquant le vent. Très discrète par conception."""
    rng = np.random.default_rng(seed)
    n = int(duration * SR)
    t = np.arange(n) / SR
    chords = [[38, 45, 50, 53], [34, 41, 46, 50], [41, 48, 53, 57], [36, 43, 48, 52]]  # MIDI
    period = 12.0
    out_l = np.zeros(n, np.float32); out_r = np.zeros(n, np.float32)
    for ci in range(int(duration // period) + 2):
        chord = chords[ci % 4]
        c0 = ci * period - 3
        env = np.clip(1 - np.abs((t - (c0 + period / 2 + 1.5)) / (period / 2 + 3)), 0, 1) ** 1.5
        if not env.any():
            continue
        for k, m in enumerate(chord):
            f = 440 * 2 ** ((m - 69) / 12)
            for det, pan in ((-0.6, 0.3), (0.6, 0.7)):
                ph = rng.uniform(0, 2 * np.pi)
                lfo = 1 + 0.002 * np.sin(2 * np.pi * 0.07 * t + ph)
                w = (np.sin(2 * np.pi * (f + det) * lfo * t + ph) + 0.25 * np.sin(4 * np.pi * (f + det) * t + ph))
                w *= env * (0.9 if k == 0 else 0.5)
                out_l += w * (1 - pan); out_r += w * pan
    st = np.stack([out_l, out_r], axis=1)
    st /= np.abs(st).max() + 1e-9
    fade = np.minimum(1, np.minimum(t / 3, (duration - t) / 4))[:, None]
    pad = out.with_suffix(".pad.wav")
    write_wav(pad, (st * fade * 0.5).reshape(-1), channels=2)
    # souffle de vent : bruit brun filtré, lentement modulé ; puis adoucissement global
    fc = (f"anoisesrc=color=brown:amplitude=0.5:sample_rate={SR}:duration={duration:.2f},lowpass=f=420,"
          f"tremolo=f=0.1:d=0.5,volume=-9dB,aformat=channel_layouts=stereo[w];"
          f"[0:a][w]amix=inputs=2:normalize=0,lowpass=f=1900,"
          f"afade=t=in:d=3,afade=t=out:st={max(0, duration - 4):.2f}:d=4[o]")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(pad),
                    "-filter_complex", fc, "-map", "[o]", "-ar", str(SR), str(out)], check=True)
    pad.unlink()
    return out


def loudnorm_two_pass(src: Path, dst: Path, target: float = -14.0, tp: float = -1.5) -> dict:
    f1 = f"loudnorm=I={target}:TP={tp}:LRA=11:print_format=json"
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(src), "-af", f1, "-f", "null", "-"],
                       capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rindex("{"):])
    f2 = (f"loudnorm=I={target}:TP={tp}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-af", f2,
                    "-ar", "48000", "-ac", "2", str(dst)], check=True)
    return m


def mix(project: Project, music: bool = True, music_db: float = -24.0) -> Path:
    voice = project.dir / "voiceover.wav"
    pre = project.build / "mix_pre.wav"
    if music:
        dur = len(read_wav(voice)) / SR
        mus = ambient_music(dur, project.build / "musique.wav")
        fc = (f"[0:a]aformat=channel_layouts=stereo,asplit=2[v][key];"
              f"[1:a]volume={music_db}dB[m];"
              f"[m][key]sidechaincompress=threshold=0.015:ratio=5:attack=80:release=900[md];"
              f"[v][md]amix=inputs=2:normalize=0:duration=first[out]")
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(voice), "-i", str(mus),
                        "-filter_complex", fc, "-map", "[out]", "-ar", "48000", str(pre)], check=True)
    else:
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(voice), "-ac", "2",
                        "-ar", "48000", str(pre)], check=True)
    out = project.build / "mix.wav"
    loudnorm_two_pass(pre, out)
    return out
