# Présentation dynamique

Une seule page HTML autonome (polices, captures, données et code embarqués) : elle s'ouvre hors ligne et elle est publiée sur GitHub Pages sous [`/9rayti/presentation/`](https://iheb1234-afk.github.io/9rayti/presentation/).

```bash
cd frontend && npm install      # typescript et qrcode servent à la construction
cd .. && node tools/presentation/build.mjs   # écrit docs/presentation/index.html
```

| Fichier | Rôle |
|---|---|
| `deck.html` | Les 24 diapositives et leur style (canevas 1600 × 900 mis à l'échelle de la fenêtre) |
| `deck.js` | Navigation (flèches, Espace, N commentaire, O vue d'ensemble, F plein écran, lien `#n` par diapositive) et démonstrations |
| `build.mjs` | Compile en JavaScript **le vrai code du serveur** utilisé par les démos (`request-state.ts`, `contact-masking.ts`, `advisor-rules.ts`), lit les 16 tables dans la migration et les textes dans les fichiers de traduction, embarque polices et captures, génère les QR codes |
| `chiffres.json` | Les chiffres affichés (tests, Lighthouse, dépôt) |
| `data.json` | Les tuteurs de démonstration, relevés sur `GET /api/tutors` |

Démonstrations en direct : machine à états d'une demande, masquage des coordonnées, conseiller IA (règles de secours), langues et thèmes, architecture requête par requête, colonnes et liens des 16 tables, deux réservations au même instant. Impression en PDF : une diapositive par page (Ctrl+P, format 1600 × 900).
