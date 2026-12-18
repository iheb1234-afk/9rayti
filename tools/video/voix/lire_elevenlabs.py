# Fait lire chaque phrase de script.json par ElevenLabs (modèle v3, balises d'émotion comme [excited]),
# avec l'instant de chaque mot pour les sous-titres mot par mot : sortie/voix/<clé>.wav, durees.json, mots.json.
# Clé : variable ELEVENLABS_API_KEY, ou ligne ELEVENLABS_API_KEY=… dans tools/video/.env (non versionné).
# Usage : python3 voix/lire_elevenlabs.py <voice_id> [stabilité : 0 créative, 0.5 naturelle, 1 stable]
import base64, json, os, subprocess, sys
import requests
from tts import a_lire, coupe_silences, sous_titre

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'sortie', 'voix'); os.makedirs(SORTIE, exist_ok=True)
ENV = os.path.join(ICI, '..', '.env')
CLE = os.environ.get('ELEVENLABS_API_KEY') or next(l.split('=', 1)[1].strip() for l in open(ENV) if l.startswith('ELEVENLABS_API_KEY='))
voix, stab = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0.5

def parle(texte):
    r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{voix}/with-timestamps?output_format=mp3_44100_128',
                      headers={'xi-api-key': CLE}, timeout=180,
                      json={'text': texte, 'model_id': 'eleven_v3', 'language_code': 'fr', 'voice_settings': {'stability': stab}})
    if r.status_code >= 400:
        raise SystemExit(f'ElevenLabs {r.status_code} : {r.text[:300]}')
    return r.json()

def instants(rep, texte, pos):
    """Début de chaque mot du sous-titre, d'après l'alignement caractère par caractère renvoyé par l'API."""
    al = rep.get('alignment') or {}
    chaine, deb = ''.join(al.get('characters', [])), al.get('character_start_times_seconds', [])
    out, curseur = [], 0
    for i, p in enumerate(pos):
        lu = texte[p:(pos[i + 1] if i + 1 < len(pos) else len(texte))].strip().split(' ')[0][:6]
        j = chaine.find(lu, curseur) if lu else -1
        if j >= 0:
            out.append(deb[j]); curseur = j + len(lu)
        else:
            out.append(out[-1] + 0.25 if out else 0.0)
    return out

durees, mots = {}, {}
for e in json.load(open(os.path.join(ICI, 'script.json'), encoding='utf-8')):
    texte, pos = a_lire(e, 'elevenlabs')
    rep = parle(texte)
    mp3, wav = os.path.join(SORTIE, f"{e['k']}.mp3"), os.path.join(SORTIE, f"{e['k']}.wav")
    open(mp3, 'wb').write(base64.b64decode(rep['audio_base64']))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp3, '-ar', '48000', '-ac', '2', wav], check=True)
    durees[e['k']], mots[e['k']] = 0, sous_titre(e, instants(rep, texte, pos))
    print(e['k'], flush=True)
coupe_silences(SORTIE, durees, mots)
json.dump(durees, open(os.path.join(SORTIE, 'durees.json'), 'w'), indent=0)
json.dump(mots, open(os.path.join(SORTIE, 'mots.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print(f'{len(durees)} phrases, {sum(durees.values()):.1f} s de voix')
