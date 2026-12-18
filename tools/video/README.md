# Tournage de la vidéo de démonstration

La vidéo publiée sur https://iheb1234-afk.github.io/9rayti/video/ est filmée par ces scripts, sur la vraie API et une vraie base PostgreSQL. Rien n'est monté à la main : Playwright pilote l'application, le screencast de Chrome capture chaque image, et une voix de synthèse (Piper) lit le commentaire.

## Ce que montre l'image

- **La fenêtre** : l'application Angular (build de production) dans un iframe. La caméra zoome sur l'élément cliqué, puis revient.
- **Le panneau de droite**, qui s'ouvre quand une requête compte :
  1. **Requête HTTP** : les appels d'Angular à l'API, relevés par Playwright, avec leur corps et leur durée.
  2. **SQL exécuté** : les requêtes que TypeORM envoie à PostgreSQL. Elles sont lues dans le journal de l'API (`DB_LOGGING=true`), horodaté ligne par ligne, et rattachées à leur requête HTTP par l'horloge du navigateur.
  3. **Dans la base** : des lignes relues directement dans PostgreSQL après l'action.
- **Les cartes de chapitre**, les sous-titres et le curseur appartiennent à la page de mise en scène (`stage/index.html`).

## La voix off

Le commentaire est écrit phrase par phrase dans `voix/script.json` : `cap` est le sous-titre affiché, `tts` le texte lu (sigles épelés, « 9rayti » écrit « Krayti » pour être bien prononcé). `voix.py` fait lire chaque phrase par [Piper](https://github.com/rhasspy/piper), synthèse vocale libre qui tourne hors ligne, avec la voix française `fr_FR-siwis-medium` (licence CC BY 4.0).

Le tournage suit la voix : `record.mjs` affiche le sous-titre au moment où la phrase commence, et l'action suivante attend qu'elle soit finie. `mix.py` pose ensuite chaque phrase sur son image. Quand la machine est chargée, le navigateur affiche les changements un peu en retard, et ce retard grandit au fil de la prise : `mix.py` le mesure dans les images (l'instant où chaque sous-titre apparaît) et décale chaque phrase d'autant.

## Tourner

Prérequis : PostgreSQL sur le port 5433 (`npm run db:local` dans `backend/`), `ffmpeg`, Python 3 avec OpenCV et NumPy, Piper et sa voix `fr_FR-siwis-medium`, et les dépendances des deux projets installées.

```bash
cd backend  && npm run build                       # l'API compilée, lancée par run-api.mjs
cd frontend && npx ng build                         # le build de production (base « / »)
cd tools/video
PIPER=…/piper VOIX=…/fr_FR-siwis-medium.onnx python3 voix.py   # les 31 phrases et leurs durées (sortie/voix)
./reset.sh                                          # base neuve, API avec journal SQL, serveur sur :8092
DRY=1 node record.mjs                               # répétition sans capture (une image par scène dans sortie/prise)
./reset.sh && node record.mjs                       # la prise, au rythme de la voix (environ 4 minutes)
python3 mix.py                                      # sortie/9rayti-demo.mp4 avec la voix, et l'image d'affiche
```

`reset.sh` vide la base avant chaque prise : l'API recrée le schéma par les migrations et les données de démonstration, dont les dates suivent le jour du tournage. Le dossier `sortie/` n'est pas versionné.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `record.mjs` | Le scénario : 9 chapitres, actions dans l'application, requêtes et tables montrées dans le panneau, au rythme de la voix |
| `voix/script.json`, `voix.py` | Le commentaire (sous-titres et texte lu) et sa lecture par Piper |
| `mix.py` | Mesure le retard de l'image, pose chaque phrase sur son image, assemble la vidéo finale |
| `stage/index.html` | La page de mise en scène : fenêtre, caméra, panneau, chapitres, sous-titres, curseur |
| `run-api.mjs` | Lance l'API compilée avec le journal SQL et horodate chaque ligne |
| `serve.mjs` | Sert l'application, la scène et la documentation Swagger relayée (même origine que l'iframe) |
| `reset.sh`, `encode.sh` | Préparer une prise ; assembler les images seules, sans le son, en MP4 H.264 à 30 images par seconde |

Polices : Readex Pro et JetBrains Mono, sous licence SIL Open Font License.
