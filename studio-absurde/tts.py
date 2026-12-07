"""Voix off : Kokoro (ff_siwis) + timings mot à mot (répartition phonémique + pauses détectées)."""
import json, sys, re, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
M = sys.argv[1]; OUT = sys.argv[2]
cfg = json.load(open('script.json'))
k = Kokoro(M + '/kokoro-v1.0.onnx', M + '/voices-v1.0.bin')
SR = 24000
audio, words, t0 = [], [], 0.0

# corrections de prononciation (espeak fr se trompe sur ces mots)
FIX = {'(en)kˈəʊtʃ(fr)': 'kˈoːtʃ', 'ʃˈɛk': 'tʃˈɛk', 'fˈɛlyˌi': 'fˈɛlɥˈi'}
def fix(ph):
    for a_, b_ in FIX.items(): ph = ph.replace(a_, b_)
    return ph

def trim(a, thr=0.004):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(idx[0] - 240, 0): idx[-1] + 1800]

def silences(a, win=240, thr=0.012, minlen=0.07):
    """intervalles de silence internes (s)."""
    e = np.sqrt(np.convolve(a ** 2, np.ones(win) / win, 'same'))
    quiet = e < thr; res = []; i = 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if (j - i) / SR >= minlen and i > 0 and j < len(quiet): res.append((i / SR, j / SR))
            i = j
        else: i += 1
    return res

for li, line in enumerate(cfg['lines']):
    ph = fix(k.tokenizer.phonemize(line, 'fr-fr'))
    a, sr = k.create(ph, voice=cfg['voice'], speed=cfg['speed'], lang='fr-fr', is_phonemes=True)
    a = trim(a); dur = len(a) / SR
    print('  ', ph)
    toks = line.split()
    # poids = nb de phonèmes espeak de chaque mot
    w = []
    for tk in toks:
        ph = fix(k.tokenizer.phonemize(re.sub(r"[^\w'\-àâäéèêëîïôöùûüç]", '', tk.lower()) or tk, 'fr-fr'))
        w.append(max(len(ph.replace(' ', '')), 1))
    # pauses de ponctuation : on découpe aux virgules/points en alignant sur les plus longs silences
    breaks = [i for i, tk in enumerate(toks[:-1]) if tk.endswith((',', '.'))]
    sil = sorted(silences(a), key=lambda s: s[1] - s[0], reverse=True)[:len(breaks)]
    sil = sorted(sil)
    segs, start, si = [], 0, 0
    bounds = []
    for b in breaks:
        if si < len(sil): bounds.append((b, sil[si])); si += 1
    cur_t, cur_i = 0.0, 0
    for b, (s0, s1) in bounds + [(len(toks) - 1, (dur, dur))]:
        seg = list(range(cur_i, b + 1)); tot = sum(w[i] for i in seg); t = cur_t
        for i in seg:
            d = (s0 - cur_t) * w[i] / tot
            words.append({'w': toks[i], 'start': round(t0 + t, 3), 'end': round(t0 + t + d, 3), 'line': li})
            t += d
        cur_t, cur_i = s1, b + 1
    audio.append(a); t0 += dur
    if li < len(cfg['lines']) - 1:
        audio.append(np.zeros(int(cfg['gap'] * SR))); t0 += cfg['gap']
    print(li, round(dur, 2), line)
full = np.concatenate(audio)
sf.write(OUT + '/voice.wav', full, SR)
json.dump({'duration': round(len(full) / SR, 3), 'words': words}, open(OUT + '/timing.json', 'w'), ensure_ascii=False, indent=1)
print('total', len(full) / SR)
