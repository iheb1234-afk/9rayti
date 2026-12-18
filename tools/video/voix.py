# Lit chaque phrase de voix/script.json avec Piper et note sa durée : sortie/voix/<clé>.wav et durees.json.
# record.mjs règle son rythme sur ces durées : chaque action attend la fin de la phrase qui l'explique.
# Prérequis : Piper (https://github.com/rhasspy/piper) et la voix française fr_FR-siwis-medium (CC BY 4.0).
# Usage : PIPER=/chemin/vers/piper VOIX=/chemin/vers/fr_FR-siwis-medium.onnx python3 voix.py
import json, os, subprocess, wave

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, 'sortie', 'voix')
os.makedirs(SORTIE, exist_ok=True)
piper, modele = os.environ.get('PIPER', 'piper'), os.environ['VOIX']
durees = {}
for e in json.load(open(os.path.join(ICI, 'voix', 'script.json'), encoding='utf-8')):
    wav = os.path.join(SORTIE, f"{e['k']}.wav")
    # « tts » est le texte lu (sigles épelés, « 9rayti » prononcé « Krayti ») ; « cap », le sous-titre affiché.
    subprocess.run([piper, '-m', modele, '-f', wav, '--sentence_silence', '0.25'],
                   input=e['tts'].encode(), check=True, capture_output=True)
    with wave.open(wav) as w:
        durees[e['k']] = round(w.getnframes() / w.getframerate(), 2)
json.dump(durees, open(os.path.join(SORTIE, 'durees.json'), 'w'), indent=0)
print(f'{len(durees)} phrases, {sum(durees.values()):.1f} s de voix')
