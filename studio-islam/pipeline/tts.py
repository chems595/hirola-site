"""Moteurs vocaux. Chaque segment de narration est synthétisé séparément (contrôle du rythme et des pauses).

Ordre de priorité pour l'arabe : enregistrement humain (assets/audio/arabe/) > moteur réellement
compatible arabe (ElevenLabs multilingue, Gemini) > rien (silence marqué « à enregistrer »).
Une voix française ne lit JAMAIS une translittération de l'arabe.
"""
from __future__ import annotations

import base64
import json
import os
import subprocess
import wave
from pathlib import Path

from . import http
from .project import Project, Segment

STYLE_FR = (
    "Tu es un narrateur de documentaire français, chaleureux, cultivé et passionné. Voix posée, naturelle, "
    "jamais théâtrale. Articulation parfaite. Tu prends ton temps, tu respires entre les idées, tu "
    "appuies légèrement les mots importants. Consigne pour ce passage : {ton}."
)
STYLE_AR = (
    "Prononce en arabe classique (fusha), lentement, avec une articulation exacte de chaque lettre "
    "(ح pharyngale, ص emphatique, ع), voyelles telles qu'écrites, ton doux et respectueux."
)


def to_wav48(src: Path, dst: Path) -> Path:
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src),
                    "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(dst)], check=True)
    return dst


def pcm_to_wav(pcm: bytes, rate: int, dst: Path) -> Path:
    tmp = dst.with_suffix(".raw.wav")
    with wave.open(str(tmp), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(pcm)
    to_wav48(tmp, dst); tmp.unlink()
    return dst


class Engine:
    name = "base"
    supports_arabic = False

    def synth(self, seg: Segment, out: Path, prev: str = "", nxt: str = "") -> Path | None:
        raise NotImplementedError


class OpenAITTS(Engine):
    name = "openai"
    supports_arabic = False  # utilisable, mais prononciation arabe non garantie : désactivé par défaut

    def __init__(self, voice: str | None = None):
        self.voice = voice or os.environ.get("OPENAI_TTS_VOICE", "onyx")
        self.model = os.environ.get("OPENAI_TTS_MODEL", "gpt-4o-mini-tts")

    def synth(self, seg, out, prev="", nxt=""):
        if seg.lang != "fr":
            return None
        raw = http.post("https://api.openai.com/v1/audio/speech",
                        {"Authorization": f"Bearer {http.key('OPENAI_API_KEY')}"},
                        {"model": self.model, "voice": self.voice, "input": seg.spoken,
                         "instructions": STYLE_FR.format(ton=seg.tone or "naturel"), "response_format": "wav"})
        tmp = out.with_suffix(".src.wav"); tmp.write_bytes(raw)
        to_wav48(tmp, out); tmp.unlink()
        return out


class ElevenLabsTTS(Engine):
    """Meilleur rendu attendu pour la narration française ; modèle multilingue => arabe pris en charge.
    previous_text / next_text assurent la continuité d'intonation entre segments."""
    name = "elevenlabs"
    supports_arabic = True

    def __init__(self, voice: str | None = None):
        self.voice = voice or os.environ.get("ELEVENLABS_VOICE_ID", "")
        self.model = os.environ.get("ELEVENLABS_MODEL", "eleven_multilingual_v2")
        if not self.voice:
            raise RuntimeError("ELEVENLABS_VOICE_ID manquant (choisir la voix après la commande « voix »).")

    def synth(self, seg, out, prev="", nxt=""):
        payload = {"text": seg.spoken, "model_id": self.model,
                   "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.25,
                                      "use_speaker_boost": True},
                   "previous_text": prev, "next_text": nxt,
                   "language_code": "ar" if seg.lang == "ar" else "fr"}
        raw = http.post(f"https://api.elevenlabs.io/v1/text-to-speech/{self.voice}?output_format=pcm_44100",
                        {"xi-api-key": http.key("ELEVENLABS_API_KEY")}, payload)
        return pcm_to_wav(raw, 44100, out)


class GeminiTTS(Engine):
    name = "gemini"
    supports_arabic = True

    def __init__(self, voice: str | None = None):
        self.voice = voice or os.environ.get("GEMINI_TTS_VOICE", "Charon")
        self.model = os.environ.get("GEMINI_TTS_MODEL", "gemini-2.5-pro-preview-tts")

    def synth(self, seg, out, prev="", nxt=""):
        direction = STYLE_AR if seg.lang == "ar" else STYLE_FR.format(ton=seg.tone or "naturel")
        payload = {"contents": [{"parts": [{"text": f"{direction}\n\nTexte à dire :\n{seg.spoken}"}]}],
                   "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {
                       "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": self.voice}}}}}
        raw = http.post(f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent",
                        {"x-goog-api-key": http.key("GEMINI_API_KEY")}, payload)
        data = json.loads(raw)
        part = data["candidates"][0]["content"]["parts"][0]["inlineData"]
        return pcm_to_wav(base64.b64decode(part["data"]), 24000, out)


class KokoroLocal(Engine):
    """Voix locale gratuite (Kokoro 82M, voix ff_siwis). Qualité NON professionnelle :
    réservée à l'animatique (calage du rythme et du montage). Ne prend pas en charge l'arabe."""
    name = "kokoro"

    def __init__(self, voice: str = "ff_siwis"):
        from kokoro_onnx import Kokoro
        mdir = Path(os.environ.get("KOKORO_DIR", Path(__file__).resolve().parent.parent / "models"))
        self.k = Kokoro(str(mdir / "kokoro-v1.0.onnx"), str(mdir / "voices-v1.0.bin"))
        self.voice = voice

    def synth(self, seg, out, prev="", nxt=""):
        if seg.lang != "fr":
            return None
        import soundfile as sf
        samples, sr = self.k.create(seg.spoken.replace("…", ","), voice=self.voice, speed=0.92, lang="fr-fr")
        tmp = out.with_suffix(".src.wav"); sf.write(str(tmp), samples, sr)
        to_wav48(tmp, out); tmp.unlink()
        return out


ENGINES = {"openai": OpenAITTS, "elevenlabs": ElevenLabsTTS, "gemini": GeminiTTS, "kokoro": KokoroLocal}


def human_recording(project: Project, seg: Segment) -> Path | None:
    if seg.lang != "ar":
        return None
    name = project.arabic[seg.arabic_key].get("enregistrement")
    p = project.assets / "audio" / "arabe" / (name or "")
    return p if name and p.exists() else None


def trim_silence(src: Path, dst: Path) -> Path:
    """Retire les silences de tête/queue produits par les moteurs (les pauses sont gérées par le montage)."""
    f = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,"
         "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08,areverse")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-af", f,
                    "-ar", "48000", "-ac", "1", str(dst)], check=True)
    return dst
