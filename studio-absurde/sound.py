"""Bande son : petite musique pizzicato (Karplus-Strong) + bruitages synthétisés, calés sur timing.json.
usage : python3 sound.py build   → build/mix.wav (48 kHz stéréo)"""
import json, sys, numpy as np, soundfile as sf

OUT = sys.argv[1]
SR = 48000
tm = json.load(open(f'{OUT}/timing.json'))
W = tm['words']; T = lambda i: W[i]['start']
END = tm['duration'] + 1.3
N = int(END * SR)
rng = np.random.default_rng(7)

voice, vsr = sf.read(f'{OUT}/voice.wav')
voice = np.interp(np.arange(int(len(voice) * SR / vsr)) / SR, np.arange(len(voice)) / vsr, voice)
voice = voice / np.abs(voice).max() * 0.89

def env(n, a=0.005, r=None):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    if r: nr = min(n, int(r * SR)); e[-nr:] *= np.linspace(1, 0, nr)
    return e
def put(buf, t, x, g=1.0):
    i = int(t * SR); j = min(len(buf), i + len(x))
    if i < len(buf): buf[i:j] += x[: j - i] * g
def lp(x, a):  # passe-bas 1 pôle
    y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s += a * (v - s); y[i] = s
    return y
def bp_noise(dur, f0, f1, q=0.15):
    n = int(dur * SR); x = rng.standard_normal(n)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); fc = np.sqrt(f0 * f1)
    X *= np.exp(-0.5 * (np.log(np.maximum(f, 1) / fc) / (np.log(f1 / f0) / 2 + q)) ** 2)
    return np.fft.irfft(X, n)
def norm(x): return x / (np.abs(x).max() + 1e-9)

# ---------- bruitages ----------
def whoosh(dur=0.32, lo=500, hi=4000):
    x = norm(bp_noise(dur, lo, hi)); n = len(x); t = np.linspace(0, 1, n)
    return x * np.sin(np.pi * t) ** 2
def ding():
    t = np.arange(int(1.0 * SR)) / SR
    return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in [(2093, 1, 4), (4186, .35, 7), (5274, .2, 9), (6280, .12, 12)])
def boom():
    t = np.arange(int(1.4 * SR)) / SR
    low = np.sin(2 * np.pi * (90 * t - 30 * t ** 2)) * np.exp(-t * 3.5)
    n = norm(lp(rng.standard_normal(len(t)), 0.08)) * np.exp(-t * 4)
    crack = norm(rng.standard_normal(len(t))) * np.exp(-t * 30) * 0.5
    return norm(low * 1.0 + n * 0.9 + crack) * env(len(t), 0.002)
def boing(f0=180, f1=420, dur=0.45):
    t = np.arange(int(dur * SR)) / SR
    f = f0 + (f1 - f0) * (1 - np.exp(-t * 18)) + 25 * np.sin(2 * np.pi * 14 * t) * np.exp(-t * 3)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) * env(len(t), 0.003)
def pop():
    t = np.arange(int(0.12 * SR)) / SR
    f = 900 * np.exp(-t * 25) + 300
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35)
def punch():
    t = np.arange(int(0.35 * SR)) / SR
    return norm(np.sin(2 * np.pi * (140 * t - 80 * t ** 2)) * np.exp(-t * 14) + norm(rng.standard_normal(len(t))) * np.exp(-t * 60) * 0.7)
def sparkle():
    out = np.zeros(int(0.8 * SR))
    for k, f in enumerate([2637, 3136, 3951, 5274]):
        t = np.arange(int(0.5 * SR)) / SR
        put(out, k * 0.06, np.sin(2 * np.pi * f * t) * np.exp(-t * 10), 0.6)
    return out
def coo():
    t = np.arange(int(0.7 * SR)) / SR
    f = 330 + 60 * np.sin(np.pi * t / 0.7) - 40 * t
    am = 0.6 + 0.4 * np.sin(2 * np.pi * 22 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return x * am * np.sin(np.pi * t / 0.7) ** 1.5
def step():
    t = np.arange(int(0.06 * SR)) / SR
    return norm(bp_noise(0.06, 800, 3000)) * np.exp(-t * 70)
def whistle(dur=0.55):
    t = np.arange(int(dur * SR)) / SR
    f = 2900 + 180 * np.sign(np.sin(2 * np.pi * 26 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.15 * norm(bp_noise(dur, 2500, 3500))
    return x * env(len(t), 0.01, 0.08)
def hiss(dur=0.4):
    return norm(bp_noise(dur, 3000, 9000)) * np.sin(np.linspace(0, np.pi, int(dur * SR)))
def rumble(dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = norm(lp(rng.standard_normal(n), 0.03)) * 0.9 + norm(bp_noise(dur, 200, 1500)) * 0.4
    return x * np.clip(t / 0.6, 0, 1) * (1 - np.clip((t - dur + 0.6) / 0.6, 0, 1))
def scribble():
    out = np.zeros(int(0.6 * SR))
    for k in range(5): put(out, k * 0.1, norm(bp_noise(0.07, 2000, 6000)) * np.hanning(int(0.07 * SR)), 0.5)
    return out
def thud():
    t = np.arange(int(0.4 * SR)) / SR
    return np.sin(2 * np.pi * (75 * t - 20 * t ** 2)) * np.exp(-t * 10) + norm(lp(rng.standard_normal(len(t)), 0.1)) * np.exp(-t * 20) * 0.5

sfx = np.zeros(N)
cuts = [T(i) for i in (11, 23, 26, 34, 44, 49, 56, 65)]
for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.10)
# A : repassage (un souffle de vapeur par aller-retour)
for k in range(5): put(sfx, 0.25 + k * 0.6, hiss(0.35), 0.045)
# B : poussées
for k in range(8): put(sfx, T(11) + 0.4 + k * 0.45, thud(), 0.07)
# C : ding puis boum
put(sfx, T(23) + 0.05, ding(), 0.16); put(sfx, T(23) + 0.3, boom(), 0.55)
# D : la cravate saute, le frigo est content
tTie = T(31) + 0.1
put(sfx, tTie, boing(240, 520), 0.22); put(sfx, tTie + 0.32, pop(), 0.25); put(sfx, tTie + 0.45, boing(300, 700, 0.35), 0.15)
# E : pas du pigeon + roucoulement
for k in range(10): put(sfx, T(34) + k * (2 * np.pi / 11) / 2, step(), 0.05)
put(sfx, T(34) + 1.85, coo(), 0.22)
# F1 : check
put(sfx, T(48) + 0.05, punch(), 0.5); put(sfx, T(48) + 0.08, sparkle(), 0.12)
# F2 : sifflet + coups d'aile
put(sfx, T(49) + 0.05, whistle(), 0.12)
for k in range(7): put(sfx, T(49) + (k + 0.1) / 3.2, whoosh(0.16, 900, 6000), 0.055)
# G : glissade, atterrissage, coche
put(sfx, T(56) + 0.35, whoosh(1.25, 300, 2500) * np.linspace(0.3, 1, int(1.25 * SR)) ** 2, 0.09)
put(sfx, T(56) + 1.55, thud(), 0.5); put(sfx, T(56) + 1.6, boing(150, 260, 0.4), 0.12)
put(sfx, T(56) + 1.85, scribble(), 0.15)
# H : allumage et décollage
tIgn = T(67) + 0.1
ru = rumble(END - tIgn); tt = np.arange(len(ru)) / SR + tIgn
ru *= np.where(tt < tm['duration'], 0.45, 1.0); put(sfx, tIgn, ru, 0.4)
put(sfx, T(72) + 0.3, whoosh(1.2, 200, 3000), 0.25)

# ---------- musique : pizzicato Karplus-Strong ----------
def pluck(f, dur=0.5, bright=0.5):
    n = int(dur * SR); p = int(SR / f)
    buf = rng.uniform(-1, 1, p); buf = lp(buf, bright) * 2
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.994
    return out * np.exp(-np.arange(n) / SR * 5)
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
cache = {}
def pl(m, dur=0.45, b=0.5):
    k = (m, dur, b)
    if k not in cache: cache[k] = pluck(NOTE(m), dur, b)
    return cache[k]
bpm = 124; beat = 60 / bpm
prog = [(60, [0, 4, 7]), (57, [0, 3, 7]), (53, [0, 4, 7]), (55, [0, 4, 7])]  # C Am F G
melody = [12, 16, 19, 16, 14, 12, 7, 11]  # motif sautillant (demi-temps)
mus = np.zeros(N)
bar = 0; t = 0.0
while t < END - 1.0:
    root, ch = prog[bar % 4]
    for b in range(4):
        tb = t + b * beat
        if b % 2 == 0: put(mus, tb, pl(root - 12, 0.5, 0.35), 0.55)
        else: put(mus, tb, pl(root - 5, 0.4, 0.35), 0.4)
        for h in range(2):
            m = root + 12 + ch[(b * 2 + h) % 3] if (bar % 2 == 0) else root + melody[(b * 2 + h) % 8]
            put(mus, tb + h * beat / 2, pl(m, 0.3, 0.6), 0.22)
    bar += 1; t += 4 * beat
fade = np.ones(N); i0 = int((END - 1.2) * SR); fade[i0:] = np.linspace(1, 0, N - i0); mus *= fade
mus = norm(mus)

# ---------- mixage (la voix « duck » la musique) ----------
vb = np.zeros(N); vb[: len(voice)] = voice[:N]
ve = np.convolve(np.abs(vb), np.ones(int(0.05 * SR)) / int(0.05 * SR), 'same')
duck = 1 - 0.45 * np.clip(ve / 0.08, 0, 1)
mix = vb * 1.0 + mus * 0.11 * duck + sfx
mix = mix / np.abs(mix).max() * 0.95
st = np.stack([mix, mix], 1)
sf.write(f'{OUT}/mix.wav', st, SR)
print('ok', END)
