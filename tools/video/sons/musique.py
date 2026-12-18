# Musique de fond lo-fi (8 mesures, en boucle), synthétisée : piano électrique FM, basse, batterie, souffle de vinyle.
import os, numpy as np, wave
from scipy.signal import butter, sosfilt

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sortie', 'sons')
os.makedirs(SORTIE, exist_ok=True)

SR, BPM = 48000, 88
BEAT = 60 / BPM; BAR = 4 * BEAT; NB = 8
N = int(NB * BAR * SR)
rng = np.random.default_rng(4)
L = np.zeros(N); R = np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
filt = lambda x, f, kind, o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)

def add(x, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR); j = min(N, i + len(x))
    if j <= i: return
    l, r = np.sqrt((1 - pan) / 2) * 1.414, np.sqrt((1 + pan) / 2) * 1.414
    L[i:j] += x[:j - i] * gain * l; R[i:j] += x[:j - i] * gain * r

def ep(f, dur, vel):  # piano électrique : FM 1:1, brillance qui retombe
    t = np.arange(int((dur + 1.2) * SR)) / SR
    idx = 1.6 * np.exp(-t / 0.22) + 0.25
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t)) + 0.12 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.3)
    env = np.minimum(t / 0.006, 1) * np.exp(-t / 1.6) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.18))
    return x * env * vel

CHORDS = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]]
BASS = [41, 40, 38, 36]
for bar in range(NB):
    c, b0 = CHORDS[bar % 4], bar * BAR
    for pos, dur, vel in [(0, 1.5, 0.55), (1.5, 1.1, 0.38), (3.25, 0.6, 0.25)]:
        for k, m in enumerate(c):
            f = hz(m) * 2 ** (rng.uniform(-3, 3) / 1200)
            add(ep(f, dur * BEAT, vel * (0.9 if k else 1.0)), b0 + pos * BEAT + k * 0.008 + rng.uniform(0, 0.012), 0.16, pan=-0.35 + 0.17 * k)
    # basse
    for pos, dur, m in [(0, 1.4, BASS[bar % 4]), (2.5, 0.9, BASS[bar % 4]), (3.5, 0.45, BASS[bar % 4] + 7)]:
        t = np.arange(int((dur * BEAT + 0.15) * SR)) / SR; f = hz(m)
        x = (np.sin(2 * np.pi * f * t) + 0.28 * np.sin(4 * np.pi * f * t)) * np.minimum(t / 0.01, 1) * np.exp(-t / 0.7) * np.where(t < dur * BEAT, 1, np.exp(-(t - dur * BEAT) / 0.05))
        add(np.tanh(1.5 * x), b0 + pos * BEAT, 0.34)
    # batterie
    kicks = [0, 2, 2.5] if bar % 2 else [0, 1.75, 2]
    for pos in kicks:
        t = np.arange(int(0.35 * SR)) / SR; f = 46 + 80 * np.exp(-t / 0.035)
        add(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18), b0 + pos * BEAT, 0.5)
    for pos in (1, 3):
        t = np.arange(int(0.25 * SR)) / SR
        x = filt(rng.standard_normal(len(t)), [900, 5200], 'bandpass') * np.exp(-t / 0.09) + 0.5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05)
        add(filt(x, 6000, 'lowpass'), b0 + pos * BEAT + rng.uniform(0, 0.01), 0.24)
    for e in range(8):
        pos = e * 0.5 + (0.09 if e % 2 else 0)  # croches swinguées
        t = np.arange(int(0.06 * SR)) / SR
        add(filt(rng.standard_normal(len(t)), 7000, 'highpass') * np.exp(-t / 0.018), b0 + pos * BEAT, 0.07 * (1.0 if e % 2 == 0 else 0.6) * rng.uniform(0.8, 1.1), pan=0.3)
# souffle et craquements de vinyle
hiss = filt(rng.standard_normal(N), 5000, 'lowpass') * 0.006
crack = np.zeros(N); idx = rng.integers(0, N, int(NB * BAR * 6)); crack[idx] = rng.uniform(-1, 1, len(idx)) * 0.25
crack = filt(crack, 1500, 'highpass')
L += hiss + crack; R += hiss + crack
mix = np.stack([L, R], 1)
mix = filt(mix.T, 8500, 'lowpass').T
mix = np.tanh(1.3 * mix / np.abs(mix).max()) 
mix = mix / np.abs(mix).max() * 0.89
f = int(0.01 * SR); mix[:f] *= np.linspace(0, 1, f)[:, None]; mix[-f:] *= np.linspace(1, 0, f)[:, None]
with wave.open(os.path.join(SORTIE, 'musique.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print(f'{NB} mesures, {NB * BAR:.1f} s')
