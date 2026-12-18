# Bruitages de la vidéo, synthétisés (aucun fichier téléchargé) : 48 kHz, stéréo, WAV 16 bits.
import os, numpy as np, wave
from scipy.signal import butter, sosfilt

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sortie', 'sons')
os.makedirs(SORTIE, exist_ok=True)

SR = 48000
rng = np.random.default_rng(9)
t_ = lambda d: np.arange(int(d * SR)) / SR

def save(name, x, pan=None):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        l = r = x
        if pan is not None:  # pan : tableau de -1 (gauche) à 1 (droite)
            l = x * np.sqrt((1 - pan) / 2); r = x * np.sqrt((1 + pan) / 2)
        x = np.stack([l, r], 1)
    fade = min(len(x), int(0.004 * SR))
    x[:fade] *= np.linspace(0, 1, fade)[:, None]; x[-fade:] *= np.linspace(1, 0, fade)[:, None]
    peak = np.abs(x).max() or 1
    x = x / peak * 0.89
    with wave.open(os.path.join(SORTIE, f'{name}.wav'), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())

def bp(x, lo, hi, order=4):
    return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)

def lp(x, f, order=4):
    return sosfilt(butter(order, f, 'lowpass', fs=SR, output='sos'), x)

def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'highpass', fs=SR, output='sos'), x)

def sweep_noise(d, f0, f1, q=1.2, blocks=64):
    """Bruit filtré dont la bande glisse de f0 à f1 (filtre changé par blocs, avec recouvrement)."""
    n = int(d * SR); x = rng.standard_normal(n + SR // 10); out = np.zeros(n)
    edges = np.linspace(0, n, blocks + 1).astype(int)
    for i in range(blocks):
        a, b = edges[i], edges[i + 1]
        f = f0 * (f1 / f0) ** ((a + b) / 2 / n)
        lo, hi = f / (1 + 1 / q), min(f * (1 + 1 / q), SR / 2 - 100)
        seg = bp(x[max(0, a - 2000):b], lo, hi, 2)[-(b - a):]
        out[a:b] = seg
    return out

def env(n, attack, release, shape=2.0):
    e = np.ones(n); a = int(attack * SR); r = int(release * SR)
    if a: e[:a] = np.linspace(0, 1, a) ** shape
    if r: e[-r:] *= np.linspace(1, 0, r) ** shape
    return e

def bell(d, f0, ratios, amps, decays):
    t = t_(d); x = np.zeros_like(t)
    for r, a, dc in zip(ratios, amps, decays):
        x += a * np.sin(2 * np.pi * f0 * r * t + rng.uniform(0, 6.28)) * np.exp(-t / dc)
    return x * env(len(t), 0.002, 0.02)

# 1. Whoosh des transitions : souffle qui monte puis retombe, de gauche à droite.
d = 0.8; n = int(d * SR); x = sweep_noise(d, 350, 4200, 1.0)
e = np.interp(np.arange(n), [0, n * 0.5, n * 0.62, n], [0, 1, 0.85, 0]) ** 1.6
save('whoosh', x * e, pan=np.linspace(-0.8, 0.8, n))
# 2. Whoosh court et plus aigu (sortie de carte).
d = 0.55; n = int(d * SR); x = sweep_noise(d, 900, 6000, 1.2)
e = np.interp(np.arange(n), [0, n * 0.4, n], [0, 1, 0]) ** 1.8
save('swish', x * e, pan=np.linspace(-0.5, 0.9, n))
# 3. Clic de souris : petit transitoire sec.
t = t_(0.06); x = bp(rng.standard_normal(len(t)), 2500, 7000) * np.exp(-t / 0.004) + 0.5 * np.sin(2 * np.pi * 1700 * t) * np.exp(-t / 0.006)
save('click', x)
# 4. Pop (panneau, tableau) : bulle qui descend.
t = t_(0.14); f = 950 * np.exp(-t / 0.05) + 420; ph = 2 * np.pi * np.cumsum(f) / SR
save('pop', np.sin(ph) * np.exp(-t / 0.035) * env(len(t), 0.002, 0.01))
# 5. Ding de notification (cloche).
save('ding', bell(1.8, 1568, [1, 2.0, 2.76, 5.4], [1, .35, .22, .08], [0.9, 0.45, 0.3, 0.12]))
# 6. Carillon de réussite : deux notes qui montent.
t = t_(1.1); x = np.zeros_like(t)
for k, (f, t0) in enumerate([(1318.5, 0.0), (1975.5, 0.11)]):
    m = t >= t0; tt = t[m] - t0
    x[m] += (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt / 0.32)
save('chime', x * env(len(t), 0.003, 0.05))
# 7. Caisse enregistreuse : « ka » mécanique puis « ching » métallique et quelques pièces.
t = t_(1.3); x = np.zeros_like(t)
ka = (t < 0.07); x[ka] += 0.8 * bp(rng.standard_normal(ka.sum()), 300, 2500) * np.exp(-t[ka] / 0.012)
x[ka] += 0.6 * np.sin(2 * np.pi * 140 * t[ka]) * np.exp(-t[ka] / 0.02)
m = t >= 0.09; tt = t[m] - 0.09
for f, a, dc in [(2790, 1, .5), (3650, .8, .42), (5120, .55, .3), (6380, .4, .22), (8210, .2, .12)]:
    x[m] += a * np.sin(2 * np.pi * f * tt) * np.exp(-tt / dc) * 0.55
for t0 in (0.16, 0.24, 0.31):
    m = t >= t0; tt = t[m] - t0; f = rng.uniform(4200, 7200)
    x[m] += 0.25 * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.05)
save('cash', x * env(len(t), 0.001, 0.08))
# 8. Verrou : « clac » grave et métallique (FOR UPDATE).
t = t_(0.4); x = np.zeros_like(t)
for t0, g in [(0.0, 1.0), (0.075, 0.6)]:
    m = t >= t0; tt = t[m] - t0
    x[m] += g * (0.9 * np.sin(2 * np.pi * 110 * tt) * np.exp(-tt / 0.03) + 0.6 * bp(rng.standard_normal(m.sum()), 1800, 4200) * np.exp(-tt / 0.012))
save('lock', x)
# 9. Raté : deux notes qui descendent, façon jeu télévisé.
t = t_(0.5); x = np.zeros_like(t)
for f0, f1, t0 in [(392, 370, 0.0), (330, 262, 0.2)]:
    m = (t >= t0) & (t < t0 + 0.28); tt = t[m] - t0
    f = f0 + (f1 - f0) * tt / 0.28; ph = 2 * np.pi * np.cumsum(f) / SR
    x[m] += np.sign(np.sin(ph)) * 0.5 * env(m.sum(), 0.01, 0.08, 1)
save('rate', lp(x, 1800))
# 10. Tampon : coup sourd (« affaire classée »).
t = t_(0.5); f = 55 + 120 * np.exp(-t / 0.03); ph = 2 * np.pi * np.cumsum(f) / SR
x = np.sin(ph) * np.exp(-t / 0.12) + 0.5 * lp(rng.standard_normal(len(t)), 900) * np.exp(-t / 0.025)
save('stamp', x)
# 11. Frappe au clavier (4 s, en boucle pendant la saisie).
t = t_(4.0); x = np.zeros_like(t); pos = 0.02
while pos < 3.95:
    i = int(pos * SR); n = int(0.025 * SR); tt = np.arange(n) / SR
    k = bp(rng.standard_normal(n), rng.uniform(1800, 3200), rng.uniform(5000, 8000)) * np.exp(-tt / 0.005)
    k += 0.3 * np.sin(2 * np.pi * rng.uniform(180, 260) * tt) * np.exp(-tt / 0.01)
    x[i:i + n] += k[:len(x[i:i + n])] * rng.uniform(0.5, 1.0)
    pos += rng.uniform(0.065, 0.15)
save('typing', x)
# 12. Ouverture : nappe qui monte vers un accord, puis impact doux.
t = t_(2.4); x = np.zeros_like(t)
riser = sweep_noise(1.6, 200, 5000, 0.8) * np.linspace(0, 1, int(1.6 * SR)) ** 2.5
x[:len(riser)] += 0.35 * riser
for f in (261.6, 329.6, 392.0, 493.9, 587.3):
    x += 0.18 * np.sin(2 * np.pi * f * t) * np.clip(t / 1.5, 0, 1) ** 2 * np.exp(-np.clip(t - 1.6, 0, None) / 0.45)
m = t >= 1.6; tt = t[m] - 1.6
fb = 50 + 60 * np.exp(-tt / 0.05); x[m] += 0.9 * np.sin(2 * np.pi * np.cumsum(fb) / SR) * np.exp(-tt / 0.35)
save('intro', x * env(len(t), 0.01, 0.3))
# 13. Fin : arpège de cloches qui monte.
t = t_(2.2); x = np.zeros_like(t)
for k, f in enumerate([523.3, 659.3, 784.0, 1046.5]):
    m = t >= k * 0.12; tt = t[m] - k * 0.12
    x[m] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt) + 0.12 * np.sin(2 * np.pi * 3.01 * f * tt)) * np.exp(-tt / 0.7)
save('outro', x * env(len(t), 0.002, 0.3))
print('ok')
