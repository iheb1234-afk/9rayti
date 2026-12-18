# Texte à lire et découpage en mots pour les sous-titres mot par mot.
import html, re

# Prononciation : le sous-titre garde l'orthographe, la voix reçoit ces graphies.
COMMUN = [(r'9rayti', 'Krayti'), (r'PostgreSQL', 'Postgres'), (r'profil_tuteur', 'profil tuteur'),
          (r'en_attente', 'en attente'), (r'\bacceptee\b', 'acceptée'), (r'100\u00a0%', 'cent pour cent'),
          (r'\bGET\b', 'get'), (r'\bDS\b', 'D S'), (r'bcrypt', 'B crypt')]
EPELE = [(r'NestJS', 'Nest J S'), (r'TypeORM', 'Type O R M'), (r'\bSQL\b', 'S Q L'), (r'\bJWT\b', 'J W T'), (r'\bAPI\b', 'A P I')]
MOTEURS = {'piper': COMMUN + EPELE, 'elevenlabs': COMMUN + EPELE}

def mots(text):
    """Découpe le texte (avec <b>) aux espaces normales : [(texte brut, gras)]."""
    out, gras = [], False
    for brut in text.split(' '):
        if not brut:
            continue
        debut = '<b>' in brut
        fin = '</b>' in brut
        out.append((re.sub(r'</?b>', '', brut), gras or debut))
        gras = (gras or debut) and not fin
    return out

def a_lire(e, moteur, balises=True):
    """Texte envoyé à la synthèse, et position de chaque mot du sous-titre dans ce texte."""
    pre = f"[{e['tag']}] " if balises and e.get('tag') else ''
    morceaux, pos, s = [], [], pre
    for brut, _ in mots(e['text']):
        lu = brut
        for motif, rempl in MOTEURS[moteur]:
            lu = re.sub(motif, rempl, lu)
        pos.append(len(s))
        s += lu + ' '
    return s.rstrip(), pos

def sous_titre(e, debuts):
    """Mots du sous-titre pour la scène : texte HTML échappé, gras, instant de début (s)."""
    return [{'h': html.escape(brut, quote=False), 'b': gras, 't': round(t, 3)} for (brut, gras), t in zip(mots(e['text']), debuts)]

def coupe_silences(dossier, durees, mots_json):
    """Coupe le silence au début et à la fin de chaque phrase (garde 0,05 s avant, 0,25 s après) et recale les mots."""
    import wave
    import numpy as np
    for k in durees:
        chemin = f'{dossier}/{k}.wav'
        with wave.open(chemin) as w:
            sr, nc = w.getframerate(), w.getnchannels()
            x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, nc).astype(np.float32)
        env = np.convolve(np.abs(x[:, 0]), np.ones(sr // 50) / (sr // 50), 'same')
        v = np.where(env > env.max() * 0.05)[0]
        a, b = max(0, v[0] - int(0.05 * sr)), min(len(x), v[-1] + int(0.25 * sr))
        y = x[a:b].copy(); f = int(0.08 * sr); y[-f:] *= np.linspace(1, 0, f)[:, None]
        with wave.open(chemin, 'wb') as w:
            w.setnchannels(nc); w.setsampwidth(2); w.setframerate(sr); w.writeframes(np.clip(y, -32768, 32767).astype('<i2').tobytes())
        durees[k] = round(len(y) / sr, 2)
        for mot in mots_json.get(k, []):
            mot['t'] = round(max(0.0, mot['t'] - a / sr), 3)
