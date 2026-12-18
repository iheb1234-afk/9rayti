# Tournage de la vidéo de démonstration

La vidéo publiée sur https://iheb1234-afk.github.io/9rayti/video/ est filmée par ces scripts, sur la vraie API et une vraie base PostgreSQL. Rien n'est monté à la main : Playwright pilote l'application, et le screencast de Chrome capture chaque image.

## Ce que montre l'image

- **La fenêtre** : l'application Angular (build de production) dans un iframe. La caméra zoome sur l'élément cliqué, puis revient.
- **Le panneau de droite**, qui s'ouvre quand une requête compte :
  1. **Requête HTTP** : les appels d'Angular à l'API, relevés par Playwright, avec leur corps et leur durée.
  2. **SQL exécuté** : les requêtes que TypeORM envoie à PostgreSQL. Elles sont lues dans le journal de l'API (`DB_LOGGING=true`), horodaté ligne par ligne, et rattachées à leur requête HTTP par l'horloge du navigateur.
  3. **Dans la base** : des lignes relues directement dans PostgreSQL après l'action.
- **Les cartes de chapitre**, les sous-titres et le curseur appartiennent à la page de mise en scène (`stage/index.html`).

## Tourner

Prérequis : PostgreSQL sur le port 5433 (`npm run db:local` dans `backend/`), `ffmpeg`, et les dépendances des deux projets installées.

```bash
cd backend  && npm run build                       # l'API compilée, lancée par run-api.mjs
cd frontend && npx ng build                         # le build de production (base « / »)
cd tools/video
./reset.sh                                          # base neuve, API avec journal SQL, serveur sur :8092
DRY=1 node record.mjs                               # répétition sans capture (une image par scène dans sortie/prise)
./reset.sh && node record.mjs                       # la prise (environ 3 minutes)
./encode.sh                                         # sortie/9rayti-demo.mp4 et l'image d'affiche
```

`reset.sh` vide la base avant chaque prise : l'API recrée le schéma par les migrations et les données de démonstration, dont les dates suivent le jour du tournage. Le dossier `sortie/` n'est pas versionné.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `record.mjs` | Le scénario : 9 chapitres, actions dans l'application, requêtes et tables montrées dans le panneau |
| `stage/index.html` | La page de mise en scène : fenêtre, caméra, panneau, chapitres, sous-titres, curseur |
| `run-api.mjs` | Lance l'API compilée avec le journal SQL et horodate chaque ligne |
| `serve.mjs` | Sert l'application, la scène et la documentation Swagger relayée (même origine que l'iframe) |
| `reset.sh`, `encode.sh` | Préparer une prise, assembler les images en MP4 H.264 à 30 images par seconde |

Polices : Readex Pro et JetBrains Mono, sous licence SIL Open Font License.
