# Variante hors ligne : Piper (https://github.com/rhasspy/piper), voix française fr_FR-siwis-medium (CC BY 4.0).
# Piper ne donne pas l'instant des mots : on l'estime au prorata des lettres, ponctuation comptée comme une pause.
# Usage : PIPER=…/piper VOIX=…/fr_FR-siwis-medium.onnx python3 voix/lire_piper.py
import json, os, subprocess, wave
import numpy as np
from tts import a_lire, coupe_silences, mots as mots_de, sous_titre

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'sortie', 'voix'); os.makedirs(SORTIE, exist_ok=True)
durees, mots = {}, {}
for e in json.load(open(os.path.join(ICI, 'script.json'), encoding='utf-8')):
    texte, _ = a_lire(e, 'piper', balises=False)
    wav = os.path.join(SORTIE, f"{e['k']}.wav")
    subprocess.run([os.environ.get('PIPER', 'piper'), '-m', os.environ['VOIX'], '-f', wav, '--sentence_silence', '0.2', '--length_scale', '0.92'],
                   input=texte.encode(), check=True, capture_output=True)
    with wave.open(wav) as w:
        sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float)
    env = np.convolve(np.abs(x), np.ones(sr // 50) / (sr // 50), 'same'); v = np.where(env > env.max() * 0.06)[0]
    t0, t1 = v[0] / sr, v[-1] / sr
    poids = [len(b) + 2 + (5 if b[-1:] in ',;:' else 9 if b[-1:] in '.!?…' else 0) for b, _ in mots_de(e['text'])]
    c = np.concatenate([[0], np.cumsum(poids)])[:-1] / sum(poids)
    durees[e['k']], mots[e['k']] = 0, sous_titre(e, t0 + c * (t1 - t0))
coupe_silences(SORTIE, durees, mots)
json.dump(durees, open(os.path.join(SORTIE, 'durees.json'), 'w'), indent=0)
json.dump(mots, open(os.path.join(SORTIE, 'mots.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print(f'{len(durees)} phrases, {sum(durees.values()):.1f} s de voix')
