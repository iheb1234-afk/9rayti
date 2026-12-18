# Assemble la vidéo finale : les images de la prise, et chaque phrase de la voix off posée sur son image.
# Usage : python3 mix.py [prise] [voix] [vidéo]   (par défaut sortie/prise, sortie/voix, sortie/9rayti-demo.mp4)
#
# Pourquoi mesurer : quand la machine est chargée, le navigateur affiche les changements un peu après que
# le script les a demandés, et ce retard grandit au fil de la prise (jusqu'à 2 s sur 4 min). Poser les
# phrases sur l'horloge du script les ferait arriver en avance. On mesure donc, dans les images mêmes,
# l'instant où chaque sous-titre apparaît, et on décale chaque phrase d'autant.
import json, os, subprocess, sys
import cv2
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
prise = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ICI, 'sortie', 'prise')
voix = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ICI, 'sortie', 'voix')
video = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ICI, 'sortie', '9rayti-demo.mp4')
m = json.load(open(os.path.join(prise, 'marks.json'))); s = m['start']
dur = json.load(open(os.path.join(voix, 'durees.json')))
avec_sous_titre = {e['k'] for e in json.load(open(os.path.join(ICI, 'voix', 'script.json'), encoding='utf-8')) if e['cap']}

# Instant de chaque image dans la vidéo, d'après la liste ffconcat (chaque image dure jusqu'à la suivante).
lignes = open(os.path.join(prise, 'frames.ffconcat')).read().rstrip('\n').split('\n')
images, instants, t = [], [], 0.0
for l in lignes:
    if l.startswith('file '):
        f = l[6:-1]; images.append(f if os.path.isabs(f) else os.path.join(prise, f)); instants.append(t)
    elif l.startswith('duration '):
        t += float(l.split()[1])
instants, total = np.array(instants), t

def bande(i):  # la bande des sous-titres, en niveaux de gris
    return cv2.imread(images[i], cv2.IMREAD_GRAYSCALE)[960:1025, 400:1520].astype(np.int16)

# 1. Retard de l'image : instant où le sous-titre est affiché, moins le délai normal de son fondu (0,62 s).
ancres = []
for v in m['voice']:
    if v['k'] not in avec_sous_titre:
        continue
    tv = v['t'] - s
    idx = np.where((instants >= tv - 0.6) & (instants <= tv + 4.0))[0]
    ref = bande(idx[-1]); d = np.array([np.abs(bande(i) - ref).mean() for i in idx])
    if d[0] >= 6:
        ancres.append((tv, instants[idx[np.argmax(d < max(2.0, 0.15 * d[0]))]] - tv - 0.62))
# Le retard ne fait que croître : on écarte les mesures faussées par un autre mouvement dans la bande.
ancres = [a for i, a in enumerate(ancres)
          if not (0 < i < len(ancres) - 1 and a[1] - max(ancres[i - 1][1], ancres[i + 1][1]) > 0.5)]
x = np.array([a[0] for a in ancres]); y = np.maximum.accumulate(np.array([a[1] for a in ancres]))
retard = lambda tv: float(np.interp(tv, x, y))

# 2. Image : la dernière image reste le temps que la dernière phrase se termine.
der = m['voice'][-1]
fin = der['t'] - s + retard(der['t'] - s) + dur[der['k']] + 1.8
extra = max(0.0, fin - total)
i = max(j for j, l in enumerate(lignes) if l.startswith('duration '))
lignes[i] = f'duration {float(lignes[i].split()[1]) + extra:.4f}'
liste = os.path.join(prise, 'final.ffconcat')
open(liste, 'w').write('\n'.join(lignes) + '\n')
image = os.path.join(prise, 'image.mp4')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', liste, '-vf', 'fps=30,format=yuv420p',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-tune', 'stillimage', '-movflags', '+faststart', image], check=True)

# 3. Son : chaque phrase à son instant, mélangées sans normalisation, puis volume homogène (-16 LUFS).
args, parts = ['ffmpeg', '-y', '-v', 'error'], []
for k, v in enumerate(m['voice']):
    tv = v['t'] - s
    args += ['-i', os.path.join(voix, f"{v['k']}.wav")]
    parts.append(f"[{k}:a]aresample=48000,adelay={round((tv + retard(tv)) * 1000)}:all=1[a{k}]")
n = len(m['voice'])
graphe = ';'.join(parts) + ';' + ''.join(f'[a{k}]' for k in range(n)) + \
    f'amix=inputs={n}:normalize=0:dropout_transition=0,highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[son]'
son = os.path.join(prise, 'voix.wav')
subprocess.run(args + ['-filter_complex', graphe, '-map', '[son]', '-ac', '2', '-t', f'{total + extra:.3f}', '-c:a', 'pcm_s16le', son], check=True)

# 4. Assemblage, et image d'affiche pendant la réservation (panneau HTTP, SQL et base ouvert).
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', image, '-i', son, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', video + '.tmp.mp4'], check=True)
os.replace(video + '.tmp.mp4', video)
b2 = next(v for v in m['voice'] if v['k'] == 'b2'); ta = b2['t'] - s + retard(b2['t'] - s) + 3.5
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{ta:.2f}', '-i', video, '-frames:v', '1', '-vf', 'scale=1280:720',
                '-q:v', '3', os.path.join(os.path.dirname(video), 'poster.jpg')], check=True)
chapitres = [(mk['label'], round(mk['t'] - s + retard(mk['t'] - s))) for mk in m['marks'][1:-1]]
print(f'{video} : {total + extra:.1f} s ; début des chapitres (s) : {chapitres}')
