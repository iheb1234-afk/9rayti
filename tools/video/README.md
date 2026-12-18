# Tournage de la vidéo de démonstration

La vidéo publiée sur https://iheb1234-afk.github.io/9rayti/video/ est filmée par ces scripts, sur la vraie API et une vraie base PostgreSQL. Rien n'est monté à la main : Playwright pilote l'application, le screencast de Chrome capture chaque image, une voix de synthèse lit le commentaire, et un script pose la voix, les bruitages et la musique sur l'image.

## Ce que montre l'image

- **La fenêtre** : l'application Angular (build de production) dans un iframe. La caméra zoome sur l'élément cliqué, puis revient.
- **Le panneau de droite**, qui s'ouvre quand une requête compte :
  1. **Requête HTTP** : les appels d'Angular à l'API, relevés par Playwright, avec leur corps et leur durée.
  2. **SQL exécuté** : les requêtes que TypeORM envoie à PostgreSQL. Elles sont lues dans le journal de l'API (`DB_LOGGING=true`), horodaté ligne par ligne, et rattachées à leur requête HTTP par l'horloge du navigateur.
  3. **Dans la base** : des lignes relues directement dans PostgreSQL après l'action.
- **La mise en scène** (`stage/index.html`) : cartes de chapitre amenées par un volet jaune et bleu, sous-titres qui s'allument mot par mot au rythme de la voix, curseur.

## La voix off

Le commentaire est écrit phrase par phrase dans `voix/script.json` : `text` est la phrase, telle qu'elle s'affiche en sous-titre, `tag` une émotion pour la voix (`excited`, `laughs`, `whispers`…). `voix/tts.py` en tire le texte lu (« 9rayti » devient « Krayti », les sigles sont épelés).

- **ElevenLabs** (`voix/lire_elevenlabs.py`), la voix de la vidéo publiée : modèle v3, qui joue les émotions, voix « Liam ». L'API renvoie aussi l'instant de chaque lettre prononcée : c'est ce qui allume les sous-titres mot par mot. Il faut une clé ElevenLabs (le compte gratuit suffit pour les 31 phrases).
- **Piper** (`voix/lire_piper.py`), variante libre qui tourne hors ligne, avec la voix française `fr_FR-siwis-medium` (CC BY 4.0). L'instant des mots y est estimé.

Le tournage suit la voix : `record.mjs` allume le sous-titre quand la phrase commence, et l'action suivante attend qu'elle soit finie.

## Le son

- **Bruitages** (`sons/bruitages.py`), tous synthétisés, sans fichier téléchargé : whoosh des transitions, clics, frappe au clavier, apparition des tableaux, carillon de réussite, ding de notification. D'autres tombent sur un mot du commentaire : verrou sur « verrouillée », buzzer sur « Raté ! », caisse enregistreuse sur « argent », tampon sur « Affaire classée ».
- **Musique** (`sons/musique.py`) : une boucle lo-fi de 8 mesures, synthétisée elle aussi (piano électrique, basse, batterie, souffle de vinyle). `mix.py` la baisse quand la voix parle.

## La synchronisation

Quand la machine est chargée, le navigateur affiche les changements un peu après que le script les a demandés, et l'écart grandit au fil de la prise. Pour poser chaque son sur la bonne image, chaque événement (phrase, clic, transition) reçoit un numéro, que la scène affiche en binaire dans une bande de 16 pixels sous l'image : la capture fait 1920 × 1096. `mix.py` lit ce numéro dans chaque image, y pose le son correspondant, puis recadre l'image en 1920 × 1080.

## Tourner

Prérequis : PostgreSQL sur le port 5433 (`npm run db:local` dans `backend/`), `ffmpeg`, Python 3 avec NumPy, SciPy, OpenCV et Requests, et les dépendances des deux projets installées.

```bash
cd backend  && npm run build                       # l'API compilée, lancée par run-api.mjs
cd frontend && npx ng build                         # le build de production (base « / »)
cd tools/video
python3 voix/lire_elevenlabs.py TX3LPaxmHKxFdv7VOQHJ   # les 31 phrases, leurs durées et l'instant des mots (sortie/voix)
python3 sons/bruitages.py && python3 sons/musique.py   # bruitages et musique (sortie/sons)
./reset.sh                                          # base neuve, API avec journal SQL, serveur sur :8092
DRY=1 node record.mjs                               # répétition sans capture (une image par scène dans sortie/prise)
./reset.sh && node record.mjs                       # la prise, au rythme de la voix (environ 4 minutes)
python3 mix.py                                      # sortie/9rayti-demo.mp4 et l'image d'affiche
```

La clé ElevenLabs se met dans la variable `ELEVENLABS_API_KEY`, ou dans un fichier `tools/video/.env` (ligne `ELEVENLABS_API_KEY=…`), qui n'est pas versionné. Sans clé : `PIPER=…/piper VOIX=…/fr_FR-siwis-medium.onnx python3 voix/lire_piper.py`.

`reset.sh` vide la base avant chaque prise : l'API recrée le schéma par les migrations et les données de démonstration, dont les dates suivent le jour du tournage. Le dossier `sortie/` n'est pas versionné.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `record.mjs` | Le scénario : 9 chapitres, actions dans l'application, requêtes et tables montrées dans le panneau, au rythme de la voix |
| `voix/script.json`, `voix/tts.py` | Le commentaire, le texte lu et le découpage en mots |
| `voix/lire_elevenlabs.py`, `voix/lire_piper.py` | La lecture du commentaire par ElevenLabs, ou par Piper |
| `sons/bruitages.py`, `sons/musique.py` | Les bruitages et la musique, synthétisés |
| `mix.py` | Lit la bande de synchronisation, pose voix, bruitages et musique, encode la vidéo finale |
| `stage/index.html` | La page de mise en scène : fenêtre, caméra, panneau, chapitres, volet, sous-titres, curseur |
| `run-api.mjs` | Lance l'API compilée avec le journal SQL et horodate chaque ligne |
| `serve.mjs` | Sert l'application, la scène et la documentation Swagger relayée (même origine que l'iframe) |
| `reset.sh` | Prépare une prise |

Voix off : ElevenLabs (elevenlabs.io). Polices : Readex Pro et JetBrains Mono, sous licence SIL Open Font License.
