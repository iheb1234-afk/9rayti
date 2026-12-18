# Montage final : lit la balise de synchronisation de chaque image, pose la voix, les bruitages et la musique,
# puis encode (image recadrée à 1920×1080).
# Usage : python3 mix.py [prise] [voix] [musique.wav, ou - pour aucune] [vidéo]
#   (par défaut sortie/prise, sortie/voix, sortie/sons/musique.wav, sortie/9rayti-demo.mp4)
import json, math, os, subprocess, sys, wave
import cv2
import numpy as np
from scipy.signal import resample_poly

ICI = os.path.dirname(os.path.abspath(__file__))
arg = lambda i, defaut: sys.argv[i] if len(sys.argv) > i else defaut
take = arg(1, os.path.join(ICI, 'sortie', 'prise'))
voix = arg(2, os.path.join(ICI, 'sortie', 'voix'))
SFX = os.path.join(ICI, 'sortie', 'sons')
musique = arg(3, os.path.join(SFX, 'musique.wav'))
musique = None if musique == '-' or not os.path.exists(musique) else musique
sortie = arg(4, os.path.join(ICI, 'sortie', '9rayti-demo.mp4'))
SR = 48000
m = json.load(open(os.path.join(take, 'marks.json'))); s = m['start']
mots = json.load(open(os.path.join(voix, 'mots.json'), encoding='utf-8'))

# --- 1. Images et balise ---
lignes = open(os.path.join(take, 'frames.ffconcat')).read().rstrip('\n').split('\n')
images, instants, t = [], [], 0.0
for l in lignes:
    if l.startswith('file '): images.append(l[6:-1]); instants.append(t)
    elif l.startswith('duration '): t += float(l.split()[1])
total, instants = t, np.array(instants)

def code(chemin):
    im = cv2.imread(chemin, cv2.IMREAD_REDUCED_GRAYSCALE_2)  # 960×548 : la bande est aux lignes 540–547
    bande = im[541:547]
    return sum(1 << i for i in range(16) if bande[:, 30 + 60 * i - 12:30 + 60 * i + 12].mean() > 128)

codes = np.array([code(f) for f in images])
vu, dernier = {}, 0
for i, c in enumerate(codes):
    if dernier < c <= dernier + 40 and (i + 1 == len(codes) or codes[i + 1] >= c):
        vu[int(c)] = float(instants[i]); dernier = int(c)
beats = {b['n']: b for b in m['beats']}
connus = sorted((b['t'] - s, vu[n] - (b['t'] - s)) for n, b in beats.items() if n in vu)
xs, ys = np.array([a for a, _ in connus]), np.array([b for _, b in connus])
def instant(n):
    if n in vu: return vu[n]
    tn = beats[n]['t'] - s
    return tn + float(np.interp(tn, xs, ys))
print(f'balise : {len(vu)}/{len(beats)} événements lus dans les images, retard de {ys.min():.2f} à {ys.max():.2f} s')

# --- 2. Sons ---
def charge(chemin):
    with wave.open(chemin) as w:
        sr, nc = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
    x = x.reshape(-1, nc)
    if nc == 1: x = np.repeat(x, 2, 1)
    if sr != SR:
        g = math.gcd(SR, sr); x = resample_poly(x, SR // g, sr // g, axis=0).astype(np.float32)
    return x

N = int((total + 6) * SR)
piste_voix, piste_fx = np.zeros((N, 2), np.float32), np.zeros((N, 2), np.float32)
def pose(piste, x, t, db=0.0):
    i = int(max(0, t) * SR); j = min(N, i + len(x))
    if j > i: piste[i:j] += x[:j - i] * (10 ** (db / 20))

fin_son = 0.0
for v in m['voice']:
    x = charge(os.path.join(voix, f"{v['k']}.wav")); t0 = instant(v['n'])
    pose(piste_voix, x, t0); fin_son = max(fin_son, t0 + len(x) / SR)

GAIN = {'whoosh': -13, 'swish': -18, 'click': -21, 'pop': -19, 'chime': -16, 'bell': -11, 'intro': -9, 'outro': -11}
FICHIER = {'bell': 'ding'}
debut_frappe = None
for n, b in sorted(beats.items()):
    k, t0 = b['kind'], instant(n)
    if k == 'type+': debut_frappe = t0
    elif k == 'type-' and debut_frappe is not None:
        x = charge(os.path.join(SFX, 'typing.wav'))[:int((t0 - debut_frappe) * SR)].copy()
        f = min(len(x), 2880); x[-f:] *= np.linspace(1, 0, f)[:, None]
        pose(piste_fx, x, debut_frappe, -23); debut_frappe = None
    elif k in GAIN:
        decal = {'pop': 0.05, 'bell': 0.12, 'outro': 0.25}.get(k, 0.0)
        x = charge(os.path.join(SFX, FICHIER.get(k, k) + '.wav')); pose(piste_fx, x, t0 + decal, GAIN[k])
        fin_son = max(fin_son, t0 + decal + len(x) / SR)
# bruitages calés sur un mot prononcé
SUR_MOT = [('b2', 'verrouill', 'lock', -13), ('m2', 'Raté', 'rate', -15), ('ch7', 'argent', 'cash', -11), ('d3', 'classée', 'stamp', -12)]
debut_phrase = {v['k']: instant(v['n']) for v in m['voice']}
for k, debut, nom, db in SUR_MOT:
    w = next((w for w in mots.get(k, []) if w['h'].startswith(debut)), None)
    if w and k in debut_phrase:
        pose(piste_fx, charge(os.path.join(SFX, nom + '.wav')), debut_phrase[k] + w['t'] + 0.05, db)

# Musique : en boucle, baissée sous la voix.
if musique:
    x = charge(musique); rep = int(math.ceil(N / len(x))); mu = np.tile(x, (rep, 1))[:N]
    env = np.abs(piste_voix).max(1); k = int(0.05 * SR)
    env = np.convolve(env, np.ones(k) / k, 'same')
    actif = (env > 0.01).astype(np.float32)
    k2 = int(0.35 * SR); actif = np.convolve(actif, np.ones(k2) / k2, 'same')
    g = 10 ** ((-16 - 6 * np.clip(actif * 1.5, 0, 1)) / 20)
    fade = np.clip(np.arange(N) / (1.5 * SR), 0, 1) * np.clip((fin_son + 1.0 - np.arange(N) / SR) / 2.0, 0, 1)
    piste_fx += mu * (g * fade)[:, None]

fin = max(total, fin_son + 0.8)
def ecrit(chemin, x):
    x = np.clip(x[:int(fin * SR)], -1, 1)
    with wave.open(chemin, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
ecrit(os.path.join(take, 'voix.wav'), piste_voix); ecrit(os.path.join(take, 'fx.wav'), piste_fx)

# --- 3. Image : la dernière image tient jusqu'à la fin du son ; recadrage de la bande ---
i = max(j for j, l in enumerate(lignes) if l.startswith('duration '))
lignes[i] = f'duration {float(lignes[i].split()[1]) + max(0.0, fin - total):.4f}'
liste = os.path.join(take, 'final.ffconcat'); nouveau = '\n'.join(lignes) + '\n'
image = os.path.join(take, 'image.mp4')
deja = os.path.exists(image) and os.path.exists(liste) and open(liste).read() == nouveau
open(liste, 'w').write(nouveau)
if not deja: subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', liste, '-vf', 'crop=1920:1080:0:0,fps=30,format=yuv420p',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-tune', 'stillimage', '-movflags', '+faststart', image], check=True)

# --- 4. Mixage : voix compressée et éclaircie, bruitages et musique, volume final -15 LUFS ---
graphe = ('[0:a]highpass=f=80,acompressor=threshold=-22dB:ratio=3:attack=4:release=150:makeup=2,'
          'equalizer=f=3200:t=q:w=1.2:g=2.5[v];[v][1:a]amix=inputs=2:normalize=0,'
          'loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[son]')
son = os.path.join(take, 'son.wav')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', os.path.join(take, 'voix.wav'), '-i', os.path.join(take, 'fx.wav'),
                '-filter_complex', graphe, '-map', '[son]', '-c:a', 'pcm_s16le', son], check=True)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', image, '-i', son, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac',
                '-b:a', '160k', '-shortest', '-movflags', '+faststart', sortie + '.tmp.mp4'], check=True)
os.replace(sortie + '.tmp.mp4', sortie)
b2 = next(v for v in m['voice'] if v['k'] == 'b2')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f"{instant(b2['n']) + 3.5:.2f}", '-i', sortie, '-frames:v', '1', '-vf', 'scale=1280:720',
                '-q:v', '3', os.path.join(os.path.dirname(sortie), 'poster.jpg')], check=True)
whoosh = [instant(n) for n, b in sorted(beats.items()) if b['kind'] == 'whoosh']
print(f'{sortie} : {fin:.1f} s ; chapitres (s) : {[round(x) for x in whoosh]}')
