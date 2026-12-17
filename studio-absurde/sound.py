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

def ring(dur=0.45):
    t = np.arange(int(dur * SR)) / SR
    x = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * (np.sin(2 * np.pi * 20 * t) > 0)
    return x * env(len(t), 0.005, 0.05)
def beep(f, dur=0.09):
    t = np.arange(int(dur * SR)) / SR
    return np.sin(2 * np.pi * f * t) * env(len(t), 0.003, 0.02)
def scratch():
    t = np.arange(int(0.35 * SR)) / SR
    f = 300 + 1800 * np.abs(np.sin(2 * np.pi * 4.5 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + norm(bp_noise(0.35, 400, 4000)) * 0.8
    return x * env(len(t), 0.005, 0.05)
def zip_(dur=0.12, lo=1500, hi=7000):
    x = norm(bp_noise(dur, lo, hi)); return x * np.linspace(1, 0.2, len(x))
def crunch():
    t = np.arange(int(0.09 * SR)) / SR
    return norm(lp(rng.standard_normal(len(t)), 0.25)) * np.exp(-t * 45)
def squeak():
    t = np.arange(int(0.22 * SR)) / SR
    f = 900 + 700 * np.sin(np.pi * t / 0.22)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.22)
def shutter():
    out = np.zeros(int(0.15 * SR)); t = np.arange(int(0.03 * SR)) / SR
    c = norm(bp_noise(0.03, 2000, 9000)) * np.exp(-t * 120)
    put(out, 0, c, 1); put(out, 0.07, c, 0.7); return out
def sizzle(dur):
    n = int(dur * SR); x = np.zeros(n)
    for k in range(int(dur * 60)): i = rng.integers(0, n - 400); x[i:i + 400] += norm(rng.standard_normal(400)) * np.exp(-np.arange(400) / 60) * rng.uniform(0.2, 1)
    return x
def drumroll(dur):
    n = int(dur * SR); x = np.zeros(n); t = 0.0; k = 0
    while t < dur - 0.05:
        hit = norm(bp_noise(0.05, 150, 3000)) * np.exp(-np.arange(int(0.05 * SR)) / SR * 60)
        put(x, t, hit, 0.5 + 0.5 * t / dur); t += 0.045 - 0.015 * t / dur; k += 1
    return x
def crash():
    t = np.arange(int(2.0 * SR)) / SR
    return norm(bp_noise(2.0, 3000, 12000)) * np.exp(-t * 2.2) + norm(bp_noise(2.0, 400, 2000)) * np.exp(-t * 8) * 0.5
def applause(dur):
    n = int(dur * SR); x = np.zeros(n)
    for k in range(int(dur * 260)):
        i = rng.integers(0, n - 600); c = norm(bp_noise(0.0125, 800, 5000)) * np.exp(-np.arange(600) / 90)
        x[i:i + 600] += c[:600] * rng.uniform(0.3, 1)
    e = np.ones(n); a = int(0.3 * SR); e[:a] = np.linspace(0, 1, a); r = int(0.8 * SR); e[-r:] = np.linspace(1, 0, r)
    return x * e
def bells(dur):
    """grelots de traîneau (bruit métallique pulsé)"""
    n = int(dur * SR); x = np.zeros(n); t = 0.0
    while t < dur - 0.2:
        tt = np.arange(int(0.18 * SR)) / SR
        b = sum(np.sin(2 * np.pi * f * tt) for f in (5200, 6400, 7900)) * np.exp(-tt * 25) + norm(bp_noise(0.18, 6000, 11000)) * np.exp(-tt * 35)
        put(x, t, b, 0.5); t += 60 / 124 / 2
    return x

EP = sys.argv[2] if len(sys.argv) > 2 else 'ep1'
sfx = np.zeros(N)
# extraits sonores (sons tendance fournis par l'utilisateur) posés là où tts.py a laissé un blanc
CLIPFX = {'ep4': ['crowd', 'reverb'], 'ep5': ['reverb', 'crowd']}
def load(path):
    x, r = sf.read(path)
    if x.ndim > 1: x = x.mean(1)
    return np.interp(np.arange(int(len(x) * SR / r)) / SR, np.arange(len(x)) / r, x)
def reverb(x, dec=1.6, mixw=0.45):
    n = int(dec * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / dec)
    ir = lp(ir, 0.35); y = np.convolve(x, ir)[: len(x) + n]
    out = np.zeros(len(y)); out[: len(x)] = x
    return out + norm(y) * np.abs(x).max() * mixw
def crowd(x):  # toute la classe crie : copies décalées / légèrement transposées
    out = np.zeros(len(x) + int(0.12 * SR)); out[: len(x)] += x
    for d, r, g in [(0.021, 1.04, 0.5), (0.047, 0.95, 0.45), (0.083, 1.08, 0.35), (0.06, 0.9, 0.35)]:
        y = np.interp(np.arange(int(len(x) / r)) * r, np.arange(len(x)), x)
        put(out, d, y, g)
    return out
def tick():
    return norm(bp_noise(0.02, 2500, 6000)) * np.exp(-np.arange(int(0.02 * SR)) / SR * 250)
def scrub(dur):
    n = int(dur * SR); t = np.arange(n) / SR
    return norm(bp_noise(dur, 900, 4500)) * (0.35 + 0.65 * np.abs(np.sin(2 * np.pi * 7 * t))) * env(n, 0.02, 0.05)
def motor(dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = 95 + 10 * np.sin(2 * np.pi * 0.7 * t)
    ph = np.cumsum(2 * np.pi * f / SR)
    return (np.sign(np.sin(ph)) * 0.3 + np.sin(ph * 2) * 0.5 + norm(bp_noise(dur, 300, 1500)) * 0.3) * env(n, 0.3, 0.4)
def rattle(dur):
    """objet qui vibre : bourdonnement + cliquetis"""
    n = int(dur * SR); t = np.arange(n) / SR
    buzz = np.sign(np.sin(2 * np.pi * 110 * t)) * 0.4 + np.sin(2 * np.pi * 55 * t) * 0.6
    clat = norm(bp_noise(dur, 800, 5000)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 28 * t)))
    return (buzz * 0.6 + clat * 0.5) * env(n, 0.01, 0.08)
clips = [w for w in W if w.get('clip')]
for k, w in enumerate(clips):
    x = load(w['clip']); x = x / np.abs(x).max() * 0.85
    x = (crowd if CLIPFX.get(EP, ['crowd', 'reverb'])[k % 2] == 'crowd' else reverb)(x)
    x = x / np.abs(x).max() * 0.85
    vsil = np.zeros(N); put(vsil, w['start'], x)
    voice = np.concatenate([voice, np.zeros(max(0, N - len(voice)))])[:N] + vsil

if EP == 'ep1':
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

elif EP == 'ep2':

    cuts = [T(i) for i in (15, 27, 30, 40, 52, 57, 64, 72)]
    for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.09)
    # salon : feu de cheminée qui crépite
    put(sfx, 0, sizzle(T(40)) * 0.6, 0.035)
    # A : sonnerie sur « Allô », puis « paw paw »
    put(sfx, T(10) - 0.5, ring(0.4), 0.05)
    for k in range(4): put(sfx, T(11) + 0.15 + k * 0.24, thud(), 0.12)
    # B : numérotation sur la banane
    for k, f in enumerate([697, 1209, 852, 1336]): put(sfx, T(21) - 0.05 + k * 0.11, beep(f), 0.035)
    # C : scratch, épluchage
    put(sfx, T(27) - 0.02, scratch(), 0.16)
    for k in range(3): put(sfx, T(27) + 0.2 + k * 0.09, zip_(), 0.12)
    put(sfx, T(27) + 0.5, pop(), 0.18)
    # D : bonnet posé, radiateur content
    tRel = T(39) - 0.02
    put(sfx, tRel, pop(), 0.25); put(sfx, tRel + 0.12, boing(260, 620, 0.4), 0.16); put(sfx, tRel + 0.25, hiss(0.6), 0.05)
    # E : pas dans la neige, échange du calendrier, petit cri du pingouin
    for k in range(9): put(sfx, T(40) + k * (np.pi / 9) * 0.98, crunch(), 0.1)
    put(sfx, T(48) - 0.2, whoosh(0.3, 800, 5000), 0.1); put(sfx, T(48) + 0.25, squeak(), 0.1)
    # F1 : « six seven » — deux coups de basse
    for k in range(4): put(sfx, T(55) - 0.1 + k * 0.19, thud(), 0.22 if k % 2 == 0 else 0.15)
    # F2 : jongle + foule
    for k in range(5): put(sfx, T(57) + k * 0.52, punch()[: int(0.12 * SR)], 0.12)
    put(sfx, T(57), applause(T(64) - T(57)) * 0.4, 0.05)
    # G : flashs, signature, raclette qui grésille
    for f in (0.25, 1.05, 1.6, 2.3): put(sfx, T(64) + f, shutter(), 0.18)
    put(sfx, T(65) - 0.1, scribble(), 0.12); put(sfx, T(64), sizzle(T(72) - T(64)), 0.04)
    # H : roulement, cymbale, applaudissements
    put(sfx, T(72), drumroll(T(78) - T(72) - 0.15), 0.13)
    put(sfx, T(78) - 0.12, crash(), 0.22); put(sfx, T(78) - 0.1, applause(END - T(78) + 0.1), 0.12)
    put(sfx, T(78) - 0.1, sparkle(), 0.1)

elif EP == 'ep3':
    def rattle(dur):
        """micro-ondes qui vibre : bourdonnement + cliquetis"""
        n = int(dur * SR); t = np.arange(n) / SR
        buzz = np.sign(np.sin(2 * np.pi * 110 * t)) * 0.4 + np.sin(2 * np.pi * 55 * t) * 0.6
        clat = norm(bp_noise(dur, 800, 5000)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 28 * t)))
        return (buzz * 0.6 + clat * 0.5) * env(n, 0.01, 0.08)
    def wind(dur):
        n = int(dur * SR); x = norm(bp_noise(dur, 150, 900)); t = np.arange(n) / SR
        return x * (0.6 + 0.4 * np.sin(2 * np.pi * 0.35 * t)) * env(n, 0.4, 0.4)
    cuts = [T(i) for i in (12, 18, 23, 26, 35, 42, 47, 55, 63, 70)]
    for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.09)
    # A : l'escabeau grince à chaque bascule
    for k, tt in enumerate([0.35, 1.7, 3.05]): put(sfx, tt, squeak(), 0.035)
    # B1 : on compose le numéro sur la baguette ; B2 : sonnerie à l'Élysée
    for k, f in enumerate([697, 1209, 852, 1336]): put(sfx, T(17) - 0.05 + k * 0.1, beep(f), 0.035)
    put(sfx, T(18) - 0.02, ring(0.35), 0.045)
    # C : scratch + la baguette craque
    put(sfx, T(23) - 0.02, scratch(), 0.16)
    for k in range(3): put(sfx, T(23) + 0.28 + k * 0.035, crunch(), 0.3)
    # D : bip du micro-ondes, vibrations du « brrr », ding final
    put(sfx, T(26) + 0.05, beep(1850, 0.12), 0.06)
    put(sfx, T(31) - 0.02, rattle(T(32) + 0.5 - T(31)), 0.07)
    put(sfx, T(35) - 0.35, ding(), 0.1)
    # E : le frigo tremble, la porte s'ouvre (souffle froid), Jul sort
    put(sfx, T(35), rumble(T(37) - T(35)) * 0.6, 0.05)
    put(sfx, T(37) - 0.15, pop(), 0.1); put(sfx, T(40), hiss(0.7), 0.035)
    for k in range(4): put(sfx, T(39) - 0.05 + k * 0.31, step(), 0.08)
    # E2 : le signe — deux coups de basse + étincelles
    tS = T(46) - 0.25
    put(sfx, tS, thud(), 0.24); put(sfx, tS + 0.2, thud(), 0.16); put(sfx, tS + 0.05, sparkle(), 0.1)
    # F : vent de Moscou, lancer de carte, roucoulement, battements d'ailes
    put(sfx, T(47), wind(T(55) - T(47)), 0.035)
    put(sfx, T(49) - 0.15, whoosh(0.3, 1200, 7000), 0.1); put(sfx, T(49) + 0.17, pop(), 0.15)
    put(sfx, T(50) + 0.1, coo(), 0.16)
    for k in range(8): put(sfx, T(53) - 0.1 + k * 0.185, whoosh(0.14, 700, 5000), 0.06)
    # G : stade, carte posée, la foule à « PSG »
    put(sfx, T(55), applause(T(63) - T(55)) * 0.35, 0.05)
    put(sfx, T(60) - 0.05, pop(), 0.22); put(sfx, T(60), boing(260, 600, 0.35), 0.1)
    put(sfx, T(62) - 0.1, applause(1.2), 0.1)
    # H : frappe, ballon qui file, arrêt du chat, sifflet + foule
    put(sfx, T(63) + 0.2, punch(), 0.3); put(sfx, T(63) + 0.25, whoosh(1.0, 400, 3500), 0.08)
    put(sfx, T(69) - 0.05, thud(), 0.4); put(sfx, T(69), whistle(0.45), 0.08); put(sfx, T(69), applause(T(70) - T(69) + 0.5), 0.12)
    # I : roulement, cymbale, applaudissements, flashs
    put(sfx, T(70), drumroll(T(75) - T(70) - 0.15), 0.13)
    put(sfx, T(75) - 0.12, crash(), 0.22); put(sfx, T(75) - 0.1, applause(END - T(75) + 0.1), 0.12)
    put(sfx, T(75) - 0.1, sparkle(), 0.1)
    for f in (0.0, 0.45, 0.9, 1.6): put(sfx, T(75) + f, shutter(), 0.15)

elif EP == 'ep4':
    cuts = [T(i) for i in (9, 16, 24, 27, 40, 48, 57, 64, 70, 82)]
    for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.08)
    # A : horloge qui fait tic-tac, la coche au crayon
    for k in range(int(T(9) / 0.5)): put(sfx, 0.1 + k * 0.5, tick(), 0.05)
    put(sfx, T(5) - 0.15, scribble()[: int((T(8) - T(5) + 0.2) * SR)], 0.1)
    # A2 : battements de cœur pendant que la classe se retourne
    for k in range(3): put(sfx, T(9) + 0.15 + k * 0.42, thud(), 0.2); put(sfx, T(9) + 0.3 + k * 0.42, thud(), 0.12)
    # B : explosion + cris
    put(sfx, T(15) - 0.03, boom(), 0.3); put(sfx, T(15), applause(1.9) * 0.5, 0.07)
    # C : on gomme frénétiquement
    put(sfx, T(16) + 0.05, scrub(T(24) - T(16) - 0.15), 0.06)
    # D : scratch, la gomme s'émiette
    put(sfx, T(24) - 0.02, scratch(), 0.16); put(sfx, T(24) + 0.33, crunch(), 0.25)
    # E : pas jusqu'au bureau, feutre qui couine sur le crâne
    for k in range(2): put(sfx, T(27) + 0.1 + k * 0.25, step(), 0.08)
    tA0, tA1 = T(27) + 0.75, T(39) - 0.25
    for k in range(3): put(sfx, tA0 + (tA1 - tA0) * k / 3 + 0.05, squeak(), 0.08)
    # F : les cloches poussent
    put(sfx, T(43) - 0.1, pop(), 0.22); put(sfx, T(43) - 0.05, boing(200, 520, 0.4), 0.14)
    # G : la tête sonne (cloche métallique sous le « chiki brrr »)
    put(sfx, T(47), ring(2.0), 0.05)
    # H : moteur de trottinette + copies qui s'envolent
    put(sfx, T(48), motor(T(57) - T(48)), 0.05)
    for k in range(8): put(sfx, T(48) + 0.7 + k * 0.8, whoosh(0.18, 1500, 7000), 0.05)
    # I : stylo rouge
    for k in range(3): put(sfx, T(60) - 0.1 + k * 0.33, scribble(), 0.1)
    # J1 : 20/20
    put(sfx, T(64) + 0.05, ding(), 0.12); put(sfx, T(64) + 0.1, sparkle(), 0.1)
    # J2 : tiraillé entre deux clubs : foule, sifflet, chaussures qui couinent
    put(sfx, T(70), applause(T(82) - T(70)) * 0.35, 0.05); put(sfx, T(71) - 0.1, whistle(0.45), 0.06)
    for k in range(6): put(sfx, T(70) + 0.3 + k * 0.55, squeak(), 0.04)
    # K : roulement, cymbale, applaudissements, flashs
    put(sfx, T(82), drumroll(T(88) - T(82) - 0.3), 0.12)
    put(sfx, T(88) - 0.3, crash(), 0.22); put(sfx, T(88) - 0.28, applause(END - T(88) + 0.3), 0.12)
    put(sfx, T(88) - 0.28, sparkle(), 0.1)
    for f in (0.0, 0.45, 0.9): put(sfx, T(88) + f, shutter(), 0.12)

elif EP == 'ep5':
    cuts = [T(i) for i in (9, 15, 18, 30, 44, 54, 62)]
    for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.08)
    # A : la baguette vibre et sonne
    for k in range(2): put(sfx, 0.15 + k * 1.0, ring(0.6), 0.04)
    for k in range(6): put(sfx, 0.1 + k * 0.33, rattle(0.18), 0.03)
    put(sfx, T(8) + 0.05, sparkle(), 0.08)
    # B : décroche, coeurs
    put(sfx, T(9) + 0.05, pop(), 0.15); put(sfx, T(10), sparkle(), 0.06)
    # C : scratch
    put(sfx, T(15) - 0.02, scratch(), 0.16)
    # D : pas, roucoulement, la baguette happée
    for k in range(3): put(sfx, T(18) + 0.1 + k * 0.3, step(), 0.07)
    put(sfx, T(24) - 0.3, coo(), 0.12); put(sfx, T(24) - 0.05, pop(), 0.2)
    # E : explosion + battements d'ailes sous le « chiki brrr »
    put(sfx, T(29) - 0.03, boom(), 0.28)
    for k in range(10): put(sfx, T(29) + 0.1 + k * 0.2, whoosh(0.12, 700, 5000), 0.05)
    # F : sifflement de chute, impact sur le camion, saut et « siuuu »
    put(sfx, T(30) + 0.1, whistle(T(35) - T(30) - 0.2), 0.05)
    put(sfx, T(35) - 0.06, thud(), 0.35); put(sfx, T(35) - 0.05, crash(), 0.12)
    for k in range(4): put(sfx, T(35) + 0.1 + k * 0.12, pop(), 0.06)
    put(sfx, T(41) + 0.05, whoosh(0.5, 400, 3000), 0.1); put(sfx, T(42) - 0.06, thud(), 0.3); put(sfx, T(42) - 0.05, applause(1.2), 0.1)
    # G : trottinette électrique
    put(sfx, T(44), motor(T(54) - T(44)), 0.035)
    # H : la tour Eiffel danse (grosse basse qui rebondit)
    for k in range(int((T(62) - T(54)) / 0.4545)): put(sfx, T(54) + k * 0.4545, thud(), 0.12)
    # I : cloches de mariage, bisou
    put(sfx, T(62), bells(T(71) - T(62)), 0.05)
    put(sfx, T(70) - 0.05, pop(), 0.15); put(sfx, T(70), sparkle(), 0.1)
    # J : cris, applaudissements, confettis
    put(sfx, T(71) - 0.03, crash(), 0.2); put(sfx, T(71), applause(END - T(71)), 0.12)

elif EP == 'ep6':
    cuts = [T(i) for i in (11, 25, 28, 41, 52, 58, 65, 73)]
    for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.08)
    # A : arrosage (eau qui coule) + petits « pop » des croissants qui poussent
    put(sfx, 0.1, hiss(T(11) - 0.2) * 0.6, 0.03)
    for k in range(3): put(sfx, 0.6 + k * 0.8, pop(), 0.08)
    # B : canapé qui frotte, aspiré dans le hublot, porte qui claque, essorage
    put(sfx, T(17) - 0.2, scratch(), 0.08); put(sfx, T(23) - 0.1, whoosh(0.4, 300, 2500), 0.1)
    put(sfx, T(24) + 0.1, thud(), 0.25); put(sfx, T(24) + 0.15, rattle(T(25) - T(24) + 0.3), 0.05)
    # C : la machine s'emballe, la mousse déborde
    put(sfx, T(25), rattle(T(28) - T(25)), 0.07)
    for k in range(8): put(sfx, T(25) + 0.15 + k * 0.12, pop(), 0.07)
    # D : lunettes posées, la boîte aux lettres devient cool
    put(sfx, T(36) - 0.05, ding(), 0.1); put(sfx, T(36), sparkle(), 0.1)
    # E : sabots, double bise
    for k in range(5): put(sfx, T(41) + k * 0.16, step(), 0.06)
    tB1 = T(44) + 0.05
    for d in (0.0, 0.5): put(sfx, tB1 + d, pop(), 0.18)
    put(sfx, tB1 + 0.25, boing(300, 700, 0.3), 0.05)
    # F : la vache rend la bise
    tB = T(57) - 0.1
    for d in (0.0, 0.5): put(sfx, tB + d, pop(), 0.2)
    put(sfx, tB + 0.2, sparkle(), 0.08)
    # G : ping-pong + sifflet du coach
    for k in range(int((T(65) - T(58)) / 0.45)): put(sfx, T(58) + 0.2 + k * 0.45, beep(1400 + (k % 2) * 300, 0.03), 0.05)
    put(sfx, T(62) - 0.1, whistle(0.5), 0.07)
    # H : trampoline qui rebondit, balle, célébration
    for k in range(int((T(73) - T(65)) / 1.111) + 1): put(sfx, T(65) + k * 1.111, boing(140, 320, 0.35), 0.07)
    for k in range(int((T(73) - T(65)) / 0.375)): put(sfx, T(65) + 0.1 + k * 0.375, beep(1500, 0.03), 0.04)
    put(sfx, T(72) - 0.2, applause(1.4), 0.08)
    # I : Eurovision — roulement, cymbale, foule, confettis
    put(sfx, T(73), drumroll(T(80) - T(73) - 0.2), 0.11)
    put(sfx, T(80) - 0.2, crash(), 0.22); put(sfx, T(80) - 0.18, applause(END - T(80) + 0.2), 0.13); put(sfx, T(80) - 0.18, sparkle(), 0.1)

elif EP == 'ep7':
    cuts = [T(i) for i in (13, 26, 29, 40, 50, 54, 61, 71)]
    for c in cuts: put(sfx, c - 0.12, whoosh(0.3), 0.08)
    # A : abdos — « hop » à chaque répétition, le compteur fait ding
    k = 1
    while k * 0.85 < T(13) - 0.1:
        put(sfx, k * 0.85 - 0.02, boing(260, 520, 0.2), 0.05); put(sfx, k * 0.85, beep(1800, 0.05), 0.05); k += 1
    # B : on pousse le Père Noël, la porte du frigo claque
    for k in range(6): put(sfx, T(18) + k * 0.18, step(), 0.06)
    put(sfx, T(19), squeak(), 0.06)
    put(sfx, T(25) + 0.25, thud(), 0.3); put(sfx, T(25) + 0.27, rattle(0.5), 0.06)
    # C : le Père Noël grelotte
    put(sfx, T(26), rattle(T(29) - T(26)), 0.05); put(sfx, T(28), boing(220, 110, 0.5), 0.07)
    # D : lunettes de ski posées, la dinde devient stylée
    put(sfx, T(36), zip_(0.25), 0.06); put(sfx, T(39) + 0.05, ding(), 0.1); put(sfx, T(39) + 0.08, sparkle(), 0.1)
    for k in range(3): put(sfx, T(39) + 0.2 + k * 0.35, pop(), 0.06)
    # E : sabots, check
    for k in range(4): put(sfx, T(40) + k * 0.12, step(), 0.06)
    put(sfx, T(43) + 0.2, punch(), 0.2); put(sfx, T(43) + 0.22, sparkle(), 0.1)
    # F : inspiration… atchoum paillettes
    put(sfx, T(50) + 0.1, whoosh(T(53) - T(50) - 0.2, 300, 1500), 0.05)
    put(sfx, T(53) - 0.05, whoosh(0.35, 800, 7000), 0.22); put(sfx, T(53), crash() * 0.4, 0.08); put(sfx, T(53), sparkle(), 0.15); put(sfx, T(53) + 0.3, sparkle(), 0.1)
    # G : patins sur la glace, sifflet du coach, pirouette
    for k in range(int((T(61) - T(54)) / 0.63)): put(sfx, T(54) + 0.1 + k * 0.63, hiss(0.35), 0.03)
    put(sfx, T(57) - 0.1, whistle(0.5), 0.07); put(sfx, T(60) - 0.1, sparkle(), 0.08)
    # H : signature, flashs, Mbappé repart avec son carton
    put(sfx, T(62), scribble(), 0.08)
    for k in range(7): put(sfx, T(64) + 0.05 + k * 0.29, shutter(), 0.06)
    put(sfx, T(66) + 0.2, boing(330, 140, 0.8), 0.06)
    # I : investiture — roulement, cymbale, foule, confettis, grelots
    put(sfx, T(71), drumroll(T(78) - T(71) - 0.1), 0.1)
    put(sfx, T(78) - 0.1, crash(), 0.22); put(sfx, T(78) - 0.08, applause(END - T(78) + 0.1), 0.13); put(sfx, T(78) - 0.08, sparkle(), 0.1)
    put(sfx, T(78), bells(END - T(78)) * 0.5, 0.06)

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
if EP in ('ep2', 'ep7'): prog = [(53, [0, 4, 7]), (50, [0, 3, 7]), (58, [0, 4, 7]), (60, [0, 4, 7])]  # F Dm Bb C (ambiance Noël)
if EP == 'ep3': prog = [(57, [0, 3, 7]), (53, [0, 4, 7]), (60, [0, 4, 7]), (55, [0, 4, 7])]  # Am F C G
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
if EP in ('ep2', 'ep7'): put(mus, 0, bells(END - 1.2) * 0.05)
if EP in ('ep3', 'ep4', 'ep5'):  # petit kick + charleston pour un groove plus « trend »
    kt = np.arange(int(0.18 * SR)) / SR
    kick = np.sin(2 * np.pi * (120 * kt - 160 * kt ** 2)) * np.exp(-kt * 22)
    hat = norm(bp_noise(0.05, 6000, 12000)) * np.exp(-np.arange(int(0.05 * SR)) / SR * 70)
    tb = 0.0
    while tb < END - 1.2:
        put(mus, tb, kick, 0.9); put(mus, tb + beat / 2, hat, 0.25); tb += beat
    mus *= fade
mus = norm(mus)

# ---------- mixage (la voix « duck » la musique) ----------
vb = np.zeros(N); vb[: len(voice)] = voice[:N]
ve = np.convolve(np.abs(vb), np.ones(int(0.05 * SR)) / int(0.05 * SR), 'same')
duck = 1 - 0.45 * np.clip(ve / 0.08, 0, 1)
mix = vb * 1.0 + mus * 0.11 * duck + sfx
mix = mix / np.abs(mix).max() * 0.95
st = np.stack([mix, mix], 1)
sf.write(f'{OUT}/mix.wav', st, SR)
# version sans musique (voix + bruitages), pour poser un son tendance dans TikTok
nm = vb * 1.0 + sfx; nm = nm / np.abs(nm).max() * 0.95
sf.write(f'{OUT}/mix_sans_musique.wav', np.stack([nm, nm], 1), SR)
print('ok', END)
