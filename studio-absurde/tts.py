"""Voix off : Kokoro (ff_siwis) + timings mot à mot (répartition phonémique + pauses détectées)."""
import json, sys, re, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
M = sys.argv[1]; OUT = sys.argv[2]
cfg = json.load(open(sys.argv[3] if len(sys.argv) > 3 else 'script.json'))
k = Kokoro(M + '/kokoro-v1.0.onnx', M + '/voices-v1.0.bin')
SR = 24000
audio, words, t0 = [], [], 0.0

# corrections de prononciation (espeak fr se trompe sur ces mots)
FIX = {'(en)kˈəʊtʃ(fr)': 'kˈoːtʃ', 'ʃˈɛk': 'tʃˈɛk', 'fˈɛlyˌi': 'fˈɛlɥˈi', **cfg.get('fix', {})}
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

# ---------- alignement mot à mot par DTW ----------
# chaque mot est synthétisé seul (même voix, même vitesse) ; on aligne la suite de mots isolés
# sur la phrase complète par DTW sur des log-mel : les frontières de mots se projettent sur la phrase.
HOP = 240  # 10 ms
def logmel(x, n_fft=1024, n_mel=40):
    if len(x) < n_fft: x = np.pad(x, (0, n_fft - len(x)))
    fr = np.lib.stride_tricks.sliding_window_view(x, n_fft)[::HOP] * np.hanning(n_fft)
    S = np.abs(np.fft.rfft(fr, axis=1)) ** 2
    f = np.fft.rfftfreq(n_fft, 1 / SR); mel = lambda h: 2595 * np.log10(1 + h / 700)
    pts = 700 * (10 ** (np.linspace(mel(60), mel(8000), n_mel + 2) / 2595) - 1)
    fb = np.zeros((n_mel, len(f)))
    for m in range(n_mel):
        l, c, r = pts[m], pts[m + 1], pts[m + 2]
        fb[m] = np.clip(np.minimum((f - l) / (c - l), (r - f) / (r - c)), 0, None)
    M = np.log(S @ fb.T + 1e-8)
    return (M - M.mean(0)) / (M.std(0) + 1e-6)

def dtw_path(A, B):
    n, m = len(A), len(B)
    C = ((A[:, None, :] - B[None, :, :]) ** 2).sum(-1)
    D = np.full((n + 1, m + 1), np.inf); D[0, 0] = 0
    for i in range(1, n + 1):
        row = D[i]; prev = D[i - 1]; c = C[i - 1]
        diag_up = np.minimum(prev[:-1], prev[1:])  # (i-1,j-1) et (i-1,j)
        for j in range(1, m + 1):
            row[j] = c[j - 1] + min(diag_up[j - 1], row[j - 1])
    i, j, path = n, m, []
    while i > 0 and j > 0:
        path.append((i - 1, j - 1))
        k = np.argmin([D[i - 1, j - 1], D[i - 1, j], D[i, j - 1]])
        if k == 0: i, j = i - 1, j - 1
        elif k == 1: i -= 1
        else: j -= 1
    return path[::-1]

def align(full, toks):
    pieces, bounds, pos = [], [], 0
    for tk in toks:
        w = re.sub(r"[^\w'\-àâäéèêëîïôöùûüç]", '', tk) or tk
        ph = fix(k.tokenizer.phonemize(w, 'fr-fr'))
        x, _ = k.create(ph, voice=cfg['voice'], speed=cfg['speed'], lang='fr-fr', is_phonemes=True)
        x = trim(x); x = x[: max(len(x) - 1500, len(x) // 2)]
        pieces.append(x); bounds.append((pos, pos + len(x))); pos += len(x)
    ref = np.concatenate(pieces)
    A, B = logmel(ref), logmel(full)
    path = dtw_path(A, B)
    amap = np.zeros(len(A), int)
    for ia, ib in path: amap[ia] = max(amap[ia], ib)  # dernière trame de B associée
    first = np.full(len(A), -1)
    for ia, ib in path:
        if first[ia] < 0: first[ia] = ib
    out = []
    for s0, s1 in bounds:
        fa, fb = min(s0 // HOP, len(A) - 1), min(max(s1 // HOP - 1, 0), len(A) - 1)
        out.append((first[fa] * HOP / SR, (amap[fb] + 1) * HOP / SR))
    # mots consécutifs : début = max(début, fin précédente) pour éviter les chevauchements
    for i in range(1, len(out)):
        if out[i][0] < out[i - 1][1]: out[i] = (out[i - 1][1], max(out[i][1], out[i - 1][1] + 0.05))
    return out

for li, line in enumerate(cfg['lines']):
    if isinstance(line, dict):  # extrait sonore inséré tel quel (ex. un son tendance)
        clip, csr = sf.read(line['clip'])
        if clip.ndim > 1: clip = clip.mean(1)
        clip = np.interp(np.arange(int(len(clip) * SR / csr)) / SR, np.arange(len(clip)) / csr, clip)
        clip = clip / np.abs(clip).max() * 0.6
        dur = len(clip) / SR
        words.append({'w': line.get('label', ''), 'start': round(t0, 3), 'end': round(t0 + dur, 3), 'line': li, 'clip': line['clip']})
        audio.append(np.zeros(len(clip)) if line.get('separate', True) else clip); t0 += dur
        if li < len(cfg['lines']) - 1: audio.append(np.zeros(int(cfg['gap'] * SR))); t0 += cfg['gap']
        print(li, round(dur, 2), '[extrait]', line['clip']); continue
    ph = fix(k.tokenizer.phonemize(line, 'fr-fr'))
    a, sr = k.create(ph, voice=cfg['voice'], speed=cfg['speed'], lang='fr-fr', is_phonemes=True)
    a = trim(a); dur = len(a) / SR
    print('  ', ph)
    toks = line.split()
    for tk, (st, en) in zip(toks, align(a, toks)):
        words.append({'w': tk, 'start': round(t0 + st, 3), 'end': round(t0 + en, 3), 'line': li})
    audio.append(a); t0 += dur
    if li < len(cfg['lines']) - 1:
        audio.append(np.zeros(int(cfg['gap'] * SR))); t0 += cfg['gap']
    print(li, round(dur, 2), line)
full = np.concatenate(audio)
sf.write(OUT + '/voice.wav', full, SR)
json.dump({'duration': round(len(full) / SR, 3), 'words': words}, open(OUT + '/timing.json', 'w'), ensure_ascii=False, indent=1)
print('total', len(full) / SR)
