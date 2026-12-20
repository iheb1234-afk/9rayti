# 9rayti · قرايتي

**Tutorat entre étudiants, partout en Tunisie.** Un étudiant qui a réussi une matière donne des cours en direct à d'autres étudiants, de son école ou d'ailleurs. La plateforme est la salle de cours : visio, PDF et replay restent au même endroit, ce qui protège l'étudiant (remboursé si le cours n'a pas lieu) et garde le tuteur sur 9rayti.

Projet Web, SUP'COM, encadré par Dr. Maroua Nouioua. **Livrable final** : code source complet (frontend Angular, backend NestJS, base PostgreSQL), vidéo de démonstration et présentation. Le projet s'est construit en quatre objectifs : vision, conception, implémentation, puis finalisation du frontend et optimisation.
Groupe 9rayti : Iheb Attia.

| | |
|---|---|
| **Démo en ligne** (sans installation, données simulées dans le navigateur) | https://iheb1234-afk.github.io/9rayti/ |
| **Vidéo de démonstration** (4 min, commentée en voix off) : front ↔ API ↔ PostgreSQL, requête par requête | https://iheb1234-afk.github.io/9rayti/video/ |
| **Présentation dynamique** (24 diapositives, démos en direct) | https://iheb1234-afk.github.io/9rayti/presentation/ |
| **Code** | https://github.com/iheb1234-afk/9rayti · archive du code sans les vidéos : bouton « Code », puis « Download ZIP » |
| **Suivi des tâches** | [Issues](https://github.com/iheb1234-afk/9rayti/issues?q=is%3Aissue), jalons [« Objectif 3 »](https://github.com/iheb1234-afk/9rayti/milestone/1) et [« Objectif 4 »](https://github.com/iheb1234-afk/9rayti/milestone/2) |
| **Vidéo des animations** (42 s) | [docs/9rayti-animations.mp4](docs/9rayti-animations.mp4) |
| **Architecture en schémas** (couches, réservation, états, modèle de données, sécurité) | [docs/architecture.md](docs/architecture.md) |
| **Documentation de l'API** (une fois lancée) | http://localhost:3000/api/docs |

<p align="center"><img src="docs/captures/objectif4/porte.gif" width="300" alt="La porte bleue de Sidi Bou Saïd s'ouvre sur la plateforme"> <img src="docs/captures/objectif4/accueil.png" width="520" alt="Accueil"></p>

---

## Pour l'évaluation

> **En 5 minutes, sans rien installer :** ouvrir la [démo en ligne](https://iheb1234-afk.github.io/9rayti/), cliquer « Étudiante » sur la page de connexion et réserver un cours, puis se reconnecter en « Tutrice » pour l'accepter.
> **Avec la vraie base :** lancer le projet ([section 1](#1-lancer-le-projet)), puis `npm run db:watch` dans un quatrième terminal : chaque ligne que le site écrit dans PostgreSQL s'affiche pendant qu'on clique.

| Livrable demandé | Où le trouver |
|---|---|
| **Code source** (front et back) | `frontend/` (Angular 20) et `backend/` (NestJS 11, PostgreSQL 16). Vérifié à chaque push par GitHub Actions : ESLint, Prettier, **565 tests automatisés** et 10 parcours Playwright sur 4 navigateurs. |
| **Vidéo** front ↔ back ↔ base | [La vidéo (4 min)](https://iheb1234-afk.github.io/9rayti/video/) : chaque requête HTTP, le SQL envoyé à PostgreSQL et la ligne écrite, avec des chapitres cliquables. |
| **Présentation** | [La présentation dynamique](https://iheb1234-afk.github.io/9rayti/presentation/) (24 diapositives, 7 démonstrations en direct qui exécutent le code du serveur ; aussi en un seul fichier hors ligne : [docs/presentation/index.html](docs/presentation/index.html)), et la version PowerPoint / PDF envoyée avec le livrable. Projet, fonctionnalités, technologies, difficultés et solutions, compétences. |

### Voir la base évoluer en direct

Une seule commande, sans phpMyAdmin ni autre outil : elle relit la base chaque seconde et met en **vert** chaque ligne ajoutée, en **jaune** chaque valeur modifiée (ancienne → nouvelle valeur), avec un journal des changements.

```bash
cd backend
npm run db:watch          # base et API lancées (section 1) ; Ctrl+C pour quitter
```

<p align="center"><img src="docs/captures/objectif4/db-watch.png" width="760" alt="npm run db:watch pendant une réservation : demande acceptée, heure réservée, paiement en crédits, message masqué et notifications"></p>

| Dans le site | Ce qui s'écrit dans PostgreSQL |
|---|---|
| Omar (`omar@9rayti.tn`) recharge 50 DT de crédits | `mouvement_credit` : recharge +50 DT, solde 50 DT |
| Omar réserve Sarra en Probabilités et paie en crédits | `demande` : nouvelle ligne `en_attente` · `creneau` : réservée non → oui · `mouvement_credit` : paiement −23 DT (20 DT + 3 DT de frais) · `notification` : `demande_recue` pour Sarra |
| Sarra (`sarra@9rayti.tn`) accepte | `demande` : `en_attente` → `acceptee` · `notification` : `demande_acceptee` pour Omar |
| Omar écrit « Mon numéro : 22 345 678 » | `message` : texte enregistré « Mon numéro : ••• », masqué = oui : le numéro n'arrive jamais dans la base |
| Un autre étudiant tente la même heure | rien n'est écrit : réponse 409, grâce à la transaction et au verrou sur l'heure |

Pour voir en plus chaque requête SQL envoyée : `DB_LOGGING=true npm run start:dev` (journal de l'API).

### Où regarder dans le code

| Point fort | Fichier |
|---|---|
| Réservation sans double réservation (transaction, `SELECT … FOR UPDATE`) | `backend/src/requests/requests.service.ts` |
| États d'une demande, en fonctions pures testées à part | `backend/src/requests/request-state.ts` |
| Masquage des coordonnées (57 cas de contournement testés) | `backend/src/messages/contact-masking.ts` |
| Notifications en direct (Server-Sent Events) | `backend/src/notifications/notifications.service.ts` |
| Conseiller IA : Gemini, réponse vérifiée, règles de secours | `backend/src/advisor/` |
| Droits par rôle : 25 routes appelées en anonyme, étudiant, tuteur et admin | `backend/src/common/roles.ts`, `backend/test/acces.e2e-spec.ts` |
| Schéma de la base : 16 tables, migrations versionnées | `backend/src/database/migrations/` |
| Front : pages, API typée, démo sans serveur | `frontend/src/app/pages/`, `frontend/src/app/core/api/`, `frontend/src/app/demo/` |

---

## Sommaire

0. [**Pour l'évaluation**](#pour-lévaluation) : livrables, base en direct, où regarder dans le code
1. [Lancer le projet](#1-lancer-le-projet)
2. [Choix des frameworks](#2-choix-des-frameworks)
3. [Fonctionnalités développées](#3-fonctionnalités-développées) — et [ce qu'apporte l'Objectif 4](#objectif-4--ce-qui-a-changé)
4. [Architecture](#4-architecture)
5. [Règles métier](#5-règles-métier)
6. [API REST](#6-api-rest)
7. [Qualité : tests, accessibilité, performance](#7-qualité--tests-accessibilité-performance)
8. [Méthode de travail (Git, tâches)](#8-méthode-de-travail)
9. [Captures](#9-captures)
10. [Limites et suite](#10-limites-et-suite)

---

## 1. Lancer le projet

**Prérequis :** Node.js 20.19+ ou 22 (LTS) et npm. Rien d'autre : la base PostgreSQL est fournie par `npm run db:local` (pas besoin de Docker ni d'installer PostgreSQL).

```bash
git clone https://github.com/iheb1234-afk/9rayti.git
cd 9rayti
```

**Terminal 1 — base de données PostgreSQL** (port 5433)

```bash
cd backend
npm install
npm run db:local          # télécharge et démarre un PostgreSQL embarqué (dossier backend/.pgdata)
```

> Alternative : `docker compose up -d` à la racine, ou n'importe quel PostgreSQL en réglant `DATABASE_URL` (voir `backend/.env.example`).
> Sous Linux, `db:local` refuse de tourner en root (sécurité de PostgreSQL) : lancer avec un utilisateur normal.

**Terminal 2 — API NestJS** (port 3000)

```bash
cd backend
npm run start:dev         # applique les migrations (16 tables) et crée les données de démonstration au premier démarrage
```

> Le schéma de la base vient des **migrations versionnées** (`backend/src/database/migrations`), exécutées à chaque démarrage. Après un changement d'entité : `npm run migration:generate -- src/database/migrations/NomDuChangement`, puis ajouter la classe dans `src/database/migrations/index.ts`. Une base créée avant les migrations (schéma synchronisé) se vide une fois avec `DROP SCHEMA public CASCADE; CREATE SCHEMA public;`.
>
> Pour voir chaque requête SQL envoyée à PostgreSQL : `DB_LOGGING=true npm run start:dev` (c'est ce journal qu'affiche la [vidéo de démonstration](https://iheb1234-afk.github.io/9rayti/video/), tournée par les scripts de [tools/video](tools/video/README.md)).

**Terminal 3 — application Angular** (port 4200)

```bash
cd frontend
npm install
npm start                 # puis ouvrir http://localhost:4200
```

**Terminal 4 (facultatif) — la base en direct**

```bash
cd backend
npm run db:watch          # chaque ligne ajoutée ou modifiée par le site, en couleur
```

**Redis (facultatif) :** pour lancer plusieurs instances de l'API qui partagent la limite de requêtes et les notifications en direct, démarrer Redis (`docker compose up -d redis`, ou un Redis local) et lancer l'API avec `REDIS_URL=redis://localhost:6379`. `GET /api/health` affiche alors `"redis": "ok"`. Sans Redis, tout reste en mémoire.

**Conseiller IA (facultatif) :** sans clé, il répond avec ses règles locales. Pour qu'il interroge Gemini, mettre une clé gratuite de [Google AI Studio](https://aistudio.google.com/apikey) dans `backend/.env` : `GEMINI_API_KEY=…`.

**Comptes de démonstration** (mot de passe `demo1234` pour tous, aussi accessibles en un clic sur la page de connexion) :

| Rôle | E-mail | Pour voir |
|---|---|---|
| Étudiante | `yasmine@9rayti.tn` | demandes dans tous les états, crédits, salle de cours, avis |
| Étudiant | `omar@9rayti.tn` | paiement par carte, session d'examen réservée |
| Tutrice | `sarra@9rayti.tn` | demandes à accepter, cours, heures libres, gains |
| Tuteurs | `youssef@`, `amira@` (profil « Nouveau »), `mehdi@9rayti.tn` | |
| Tutrice en attente | `nour@9rayti.tn` | profil pas encore vérifié |
| Admin | `admin@9rayti.tn` | validation des tuteurs, activité |

Les dates des données de démonstration sont calculées à partir du jour du lancement : il y a toujours des cours à venir.

**Autres commandes**

```bash
cd backend  && npm test            # 349 tests unitaires (états, délais, argent, classement, masquage, conseiller, gardes, validation) ;
                                   # les 5 du compteur Redis tournent avec REDIS_URL (en CI)
cd backend  && npm run test:e2e    # 64 tests de bout en bout : matrice des droits, réservations simultanées, conseiller ;
                                   # les 4 « deux instances derrière Redis » tournent avec REDIS_TEST_URL (en CI)
cd frontend && npm run test:ci     # 152 tests Angular (Chrome headless)
cd frontend && npm run build:demo  # build GitHub Pages (mode démo, sans serveur)
cd frontend && npm run e2e         # 10 parcours Playwright sur le build démo (Chromium, Firefox, WebKit, mobile)
```

---

## 2. Choix des frameworks

| Couche | Choix | Pourquoi |
|---|---|---|
| Front | **Angular 20** (standalone components, signals, nouveau control flow `@if/@for`) | Imposé par le cours, et adapté : application à plusieurs espaces (étudiant, tuteur, admin) avec formulaires, routes protégées et beaucoup d'état. Angular fournit tout cela de base (routeur, formulaires réactifs, HttpClient, intercepteurs) sans assembler dix bibliothèques. Les **signals** rendent l'état (session, filtres, onglets) simple et performant. |
| Traductions | **Transloco** | Changement de langue **à chaud** (sans recharger ni builder une version par langue, contrairement à l'i18n native d'Angular), indispensable pour basculer FR / AR / EN et le sens RTL depuis l'en-tête. |
| API | **NestJS 11** (TypeScript) | Même langage et mêmes idées qu'Angular (modules, décorateurs, injection de dépendances) : un seul langage pour tout le projet. Validation des entrées par DTO, gardes par rôle, tâches planifiées (expiration 12 h, versement 24 h) et documentation **Swagger** générée automatiquement. |
| Base | **PostgreSQL** + **TypeORM** | Base relationnelle SQL demandée depuis l'Objectif 1. Les **transactions et verrous** de PostgreSQL empêchent deux étudiants de réserver la même heure ; TypeORM traduit le modèle de données de l'Objectif 2 en entités. |
| Visio | **Jitsi Meet** (intégré en iframe) | Gratuit, chiffré, sans compte pour l'étudiant, une salle privée par cours générée par le serveur. |
| Style | **SCSS** + charte « Sidi Bou Saïd » | Charte de l'Objectif 2 (bleu des portes, chaux, olivier, soleil, police Readex Pro qui couvre l'arabe et le latin), sans framework CSS : pages légères et identité propre. |

Versions : Angular 20.3, NestJS 11, TypeORM 0.3, PostgreSQL 16+, TypeScript 5.9.

---

## 3. Fonctionnalités développées

**20 pages** (tout le plan du site de l'Objectif 2, les sous-pages des espaces étant des onglets), toutes branchées sur l'API, en **trois langues** (français, arabe en droite-à-gauche, anglais), en **thème clair ou sombre**, du mobile au grand écran.

### Objectif 4 : ce qui a changé

| | |
|---|---|
| **Pages ajoutées** | Comment ça marche (parcours étudiant / tuteur avec téléphone animé), Devenir tuteur (simulateur de gains), À propos, Contact (formulaire enregistré, traité par l'admin), CGU (sommaire qui suit la lecture), détail d'une session d'examen, Messages, Notifications, Mon profil, 404 animée. |
| **Conseiller IA** | En haut de la recherche, l'étudiant décrit son besoin en une phrase (« DS de probas jeudi, moins de 25 DT, en arabe si possible ») : **Gemini** choisit trois tuteurs **dans la base** et explique chaque choix (note, avis, prix, prochaine heure libre). La réponse est vérifiée par l'API (tuteurs et matières qui existent vraiment) ; sans clé, ou si Gemini ne répond pas, des règles locales en français, arabe et anglais prennent le relais. |
| **Fonctionnalités** | Messagerie étudiant ↔ tuteur avec **coordonnées masquées** (numéros, e-mails, liens, réseaux, chiffres arabes), **notifications en direct** (Server-Sent Events) et du navigateur, **favoris**, **recherche rapide Ctrl K**, **partage du profil** (lien, WhatsApp, QR code), photo de profil, compte rendu du tuteur en fin de cours, sessions d'examen créées par le tuteur, **revenus** sur 12 semaines, administration complète (signalements à trancher, cours et paiements paginés, matières, messages de contact). |
| **Composants réutilisables** | 21 composants (`components/`), 5 directives d'animation (`directives/`), 4 pipes, services par domaine (`core/`) ; une page = un dossier `.ts` / `.html` / `.scss`. |
| **Animations** | Porte de Sidi Bou Saïd qui s'ouvre (CSS), pétales de bougainvillier, parallaxe des cartes, titres lettre par lettre et effets au défilement (GSAP, chargé seulement au premier défilement), démo du masquage des numéros, transitions entre pages et avatar qui « voyage » de la carte au profil (View Transitions), changement de thème en cercle, confettis à la réservation, boutons magnétiques, cartes en relief. Tout respecte `prefers-reduced-motion`. |
| **Performance** | Sections de l'accueil différées (`@defer`), GSAP et confettis chargés à la demande, Angular sans zone.js, une seule langue téléchargée, démo hors-ligne chargée à part. Mesures Lighthouse avant / après : [docs/performance.md](docs/performance.md). |
| **Tests** | **565 tests automatisés** : 152 unitaires front, 349 unitaires et 64 e2e côté API, et **10 parcours Playwright** joués à chaque push sur **Chromium, Firefox, WebKit (Safari) et un téléphone**. |

<p align="center"><img src="docs/captures/objectif4/anim-porte.png" alt="La porte s'ouvre : cinq images de l'animation"></p>
<p align="center"><img src="docs/captures/objectif4/anim-anti-fuite.png" alt="Démo anti-fuite : le numéro envoyé est masqué"></p>

### Visiteur
- **Accueil** : recherche par matière, sessions d'examen à venir (données réelles), engagements de la plateforme.
- **Conseiller IA** : une phrase libre, trois tuteurs choisis par Gemini avec la raison de chaque choix.
- **Recherche des tuteurs** : filtres matière, prix maximum, note minimum, disponibilité (ce soir, cette semaine, week-end), langue du cours ; tri pertinence / prix / note. Les filtres vivent **dans l'URL** (une recherche se partage et survit au rechargement).
- **Profil du tuteur** : note (affichée à partir de 5 avis, sinon badge « Nouveau »), heures données, taux de réponse, langues, matières et prix, avis des étudiants, heures libres.
- **Sessions d'examen en groupe** : places prises / minimum / maximum, prix par place.
- **Inscription** étudiant ou tuteur (comptes séparés, un rôle chacun) et **connexion** commune.
- **Comment ça marche**, **Devenir tuteur** (simulateur de gains), **À propos**, **Contact**, **CGU**, page **404**.

### Étudiant
- **Demande de cours** depuis le profil : heure libre, pièce jointe, message, paiement par **crédits 9rayti** ou carte (simulée), récapitulatif avec les **3 DT de frais de réservation**.
- **Mon espace** : prochain cours, solde de crédits, demandes en attente avec **compte à rebours des 12 h**, historique, remboursements affichés, annulation tant que le tuteur n'a pas répondu.
- **Noter** un cours terminé, **signaler** un problème dans les 24 h (le versement au tuteur est suspendu).
- **Crédits** : solde, mouvements (recharge, paiement, remboursement), recharge simulée.
- **Réserver une place** dans une session d'examen.
- **Favoris**, **messages** aux tuteurs (coordonnées masquées), **notifications** en direct, **profil** (photo, informations, mot de passe, langue, thème).

### Tuteur
- **Demandes** à accepter ou refuser (délai restant, pièce jointe, message, montant reçu).
- **Cours** : entrer dans la salle, terminer le cours (déclenche le versement à 24 h), annuler (l'étudiant est remboursé).
- **Heures libres** : semaine visuelle, ajout et suppression.
- **Tarifs** : un prix par matière.
- Gains du mois, versements en attente, réputation ; bandeau tant que le profil n'est pas vérifié.
- **Sessions d'examen** : création (minimum et maximum d'inscrits, prix par place, programme) et liste des inscrits.
- **Revenus** : graphique des 12 dernières semaines (versé / en attente), historique des paiements.
- **Compte rendu** laissé à l'étudiant en terminant le cours ; partage du profil par lien ou QR code.

### Salle de cours (étudiant et tuteur)
- Ouverte seulement aux deux participants, une fois la demande acceptée.
- **Visio Jitsi intégrée** (chargée au clic : pas de caméra ni de script tiers tant qu'on n'a pas rejoint).
- **Documents du cours** : le tuteur partage PDF et replay, ils restent jusqu'à l'examen.

### Administration
- Valider les tuteurs (une seule fois ; le relevé de notes n'est pas conservé), activité par état et volume.
- **Trancher les signalements** (rembourser l'étudiant ou payer le tuteur, avec une note visible des deux), **cours et paiements** (filtre par état, recherche, pagination), **matières** (ajout et traduction), **messages de contact**.

---

## 4. Architecture

Schémas détaillés (réservation de bout en bout, états d'une demande, modèle de données, sécurité) : [docs/architecture.md](docs/architecture.md).

```mermaid
flowchart LR
  subgraph Navigateur
    A[Angular 20 sans zone.js<br/>pages en lazy loading, @defer<br/>signals + Transloco + GSAP]
  end
  subgraph Serveur
    B[NestJS 11<br/>DTO validés · gardes JWT par rôle<br/>tâche planifiée chaque minute<br/>notifications SSE]
    C[(PostgreSQL<br/>16 tables)]
    R[(Redis, facultatif<br/>limite et événements<br/>partagés entre instances)]
  end
  J[Jitsi Meet]
  G[Google Gemini<br/>conseiller IA]
  A -- REST JSON + jeton JWT --> B
  B -. notifications en direct (SSE) .-> A
  B -- TypeORM, transactions, verrous --> C
  B -. si REDIS_URL .-> R
  A -- iframe de la salle --> J
  B -- besoin + tuteurs, réponse vérifiée --> G
```

```
9rayti/
├── backend/                 API NestJS
│   ├── src/
│   │   ├── auth/            inscription, connexion, profil (JWT)
│   │   ├── catalog/         matières, tuteurs, recherche, heures libres, tarifs
│   │   ├── advisor/         conseiller IA (Gemini, réponse vérifiée, règles de secours)
│   │   ├── requests/        demandes de cours, machine à états, salle, avis
│   │   ├── credits/         crédits 9rayti (solde = somme des mouvements)
│   │   ├── exam-sessions/   sessions d'examen en groupe
│   │   ├── messages/        messagerie et masquage des coordonnées
│   │   ├── notifications/   notifications stockées + flux en direct (SSE)
│   │   ├── redis/           Redis facultatif : limite et événements partagés entre instances
│   │   ├── favorites/       tuteurs favoris
│   │   ├── contact/         formulaire de contact
│   │   ├── users/           photos de profil
│   │   ├── admin/           validation, signalements, paiements, matières, contact
│   │   ├── seed/            données de démonstration
│   │   ├── database/        migrations du schéma et source de données de la CLI TypeORM
│   │   ├── common/          rôles, gardes, argent (millimes)
│   │   ├── devtools/        npm run db:watch : la base en direct dans un terminal
│   │   ├── app.setup.ts     réglages communs : préfixe, helmet, CORS, validation
│   │   └── main.ts          démarrage et documentation Swagger
│   ├── test/                tests e2e
│   └── scripts/local-db.mjs PostgreSQL embarqué
├── frontend/                application Angular
│   ├── src/app/
│   │   ├── core/            API typée, session, gardes, langue, thème, notifications, animations
│   │   ├── components/      21 composants réutilisables (onglets, fenêtre modale, graphique, conseiller…)
│   │   ├── directives/      apparition, relief, bouton magnétique, compteur, titre animé
│   │   ├── pipes/           montants, dates (heure de Tunis), matières, nombres
│   │   ├── layout/          en-tête, pied de page, notifications à l'écran
│   │   ├── pages/           20 pages chargées à la demande
│   │   └── demo/            faux serveur en mémoire pour la démo GitHub Pages (chargé à part)
│   ├── e2e/                 parcours Playwright
│   └── public/i18n/         fr.json · ar.json · en.json (780 clés chacun)
├── docs/                    architecture, performance, accessibilité, recherche, captures, vidéo
├── tools/video/             tournage de la vidéo de démonstration (Playwright, scène, voix, sons, montage)
├── tools/presentation/      présentation dynamique (build.mjs compile le code du serveur dans les démos)
└── .github/workflows/       CI (tests) et déploiement de la démo
```

**Modèle de données** (issu de l'Objectif 2) : `compte`, `profil_tuteur`, `matiere`, `tarif` (un prix par tuteur et par matière), `creneau`, `demande`, `document`, `avis`, `mouvement_credit`, `session_examen`, `place`. Les montants sont stockés en **millimes entiers** (1 DT = 1000) pour éviter les erreurs d'arrondi.

**Mode démo** : la version GitHub Pages n'a pas de serveur. Un intercepteur HTTP (`frontend/src/app/demo`) remplace l'API par un petit serveur en mémoire qui applique les mêmes règles (12 h, remboursements, une réservation par heure…) sur des données capturées depuis la vraie API (`npm run demo:capture`). Le reste du code est identique.

---

## 5. Règles métier

```mermaid
stateDiagram-v2
  [*] --> en_attente: l'étudiant envoie la demande (paiement bloqué)
  en_attente --> acceptee: le tuteur accepte
  en_attente --> refusee: le tuteur refuse
  en_attente --> expiree: 12 h sans réponse
  en_attente --> annulee: l'étudiant annule
  acceptee --> faite: le tuteur termine le cours
  acceptee --> annulee_tuteur: le tuteur annule
  faite --> versee: 24 h sans signalement
  faite --> signalee: l'étudiant signale
  refusee --> [*]: remboursé en crédits
  expiree --> [*]: remboursé en crédits
  annulee --> [*]: remboursé en crédits
  annulee_tuteur --> [*]: remboursé en crédits
```

- Une fois la demande acceptée, l'étudiant ne peut plus annuler ; seul le tuteur le peut, et l'étudiant est remboursé.
- Remboursement **toujours en crédits 9rayti** (modèle choisi à l'Objectif 2), réutilisables pour un autre cours.
- Le **classement** (pertinence) combine la note et le **taux de réponse** : un tuteur qui refuse ou laisse expirer descend.
- La note publique n'apparaît qu'à partir de **5 avis** ; avant, le tuteur est « Nouveau ».
- Recherche par **matière générale** (Probabilités, Réseaux…), sans filtre par école : un étudiant de SUP'COM peut aider un étudiant d'ESPRIT.
- La machine à états est écrite en **fonctions pures** (`backend/src/requests/request-state.ts`) et testée à part.
- Toute action qui touche à l'argent ou à une heure libre se fait **dans une transaction avec verrou** (`SELECT … FOR UPDATE`) : deux demandes simultanées sur la même heure donnent une seule réservation et une erreur 409 claire.

---

## 6. API REST

Préfixe `/api`, JSON, jeton `Authorization: Bearer …`. Documentation interactive complète : **http://localhost:3000/api/docs** (Swagger).

| Domaine | Routes principales |
|---|---|
| Comptes | `POST /auth/register` · `POST /auth/login` · `GET /auth/me` · `PATCH /auth/me/lang` |
| Catalogue | `GET /subjects` · `GET /tutors?subject=&maxPrice=&minRating=&lang=&when=&sort=` · `GET /tutors/:id` |
| Conseiller IA | `POST /advisor` `{ need, lang }` → trois tuteurs avec la raison de chaque choix (8 demandes par minute) |
| Demandes (étudiant) | `POST /requests` · `GET /requests/mine` · `POST /requests/:id/cancel` · `/report` · `/review` |
| Demandes (tuteur) | `GET /tutor/requests` · `GET /tutor/dashboard` · `POST /requests/:id/accept` · `/refuse` · `/tutor-cancel` · `/complete` |
| Espace tuteur | `GET/POST /tutor/slots` · `DELETE /tutor/slots/:id` · `GET/PUT /tutor/rates` |
| Salle de cours | `GET /classroom/:id` · `POST /classroom/:id/documents` |
| Crédits | `GET /credits/me` · `POST /credits/recharge` |
| Sessions d'examen | `GET /exam-sessions` · `GET /exam-sessions/mine` · `POST /exam-sessions/:id/book` |
| Admin | `GET /admin/overview` · `GET /admin/tutors/pending` · `POST /admin/tutors/:id/validate` |
| Santé | `GET /health` |

Les erreurs sont renvoyées en clair, en français, et affichées telles quelles (ex. « Solde de crédits insuffisant : recharge ou paie par carte. »). Tout champ inconnu dans une requête est refusé (`forbidNonWhitelisted`).

---

## 7. Qualité : tests, accessibilité, performance

| Aspect | Ce qui est fait |
|---|---|
| **Tests** | **565 tests automatisés.** API : **349 tests unitaires** (toutes les transitions d'une demande, délais, argent en millimes, classement bayésien, 57 cas de contournement du masquage, conseiller IA avec Gemini simulé et règles en trois langues, compteur de la limite sur un vrai Redis, base en direct, garde d'accès, validation de chaque formulaire) + **64 tests e2e** sur une vraie base PostgreSQL (dont la **matrice des droits** : chaque route appelée en anonyme, étudiant, tuteur et admin ; **dix réservations simultanées de la même heure, une seule passe** ; **deux instances de l'API derrière Redis** ; les en-têtes de sécurité et les limites). Front : **152 tests unitaires** (pipes, gardes, intercepteur, session, conseiller, masquage et règles de la démo identiques à l'API, onglets au clavier et en arabe, détection de WebKit) et **10 parcours Playwright** (réservation, messagerie masquée, tuteur, admin, contact, arabe, thème, Ctrl K, menu mobile). Tout est lancé à chaque push par **GitHub Actions**. |
| **Accessibilité** | Audit **axe-core** (WCAG 2.1 A et AA) sur **27 vues** (dont la réponse du conseiller IA), chaque page parcourue jusqu'en bas : **0 violation** ([rapport](docs/accessibilite.md), script `frontend/scripts/a11y-audit.mjs`) ; Lighthouse accessibilité 100. Lien « Aller au contenu », focus visible, onglets `tablist` pilotables au clavier (flèches inversées en arabe), dialogues natifs `<dialog>`, recherche rapide en `combobox`, notifications `aria-live`, titres animés lus en entier (`aria-label`), contrastes vérifiés en clair et en sombre, `prefers-reduced-motion` respecté par toutes les animations. Règles d'accessibilité d'angular-eslint actives. |
| **Responsive** | Du téléphone (360 px) au grand écran : menu plein écran animé, en-tête qui se replie selon la place, grilles qui passent en une colonne, onglets qui défilent, propriétés CSS logiques pour l'arabe. Vérifié par un script : **23 pages × 5 largeurs (360 à 1440 px), aucun débordement horizontal** ([rapport](docs/responsive.md), script `frontend/scripts/responsive-check.mjs`). |
| **Multi-navigateurs** | Parcours Playwright exécutés en CI sur **Chromium, Firefox, WebKit (moteur de Safari)** et un **téléphone Android émulé** (`frontend/playwright.config.ts`). Les effets récents (View Transitions) ont un repli simple quand le navigateur ne les connaît pas. |
| **Performance** | Lighthouse sur la démo compressée comme sur GitHub Pages (médiane de 3 passages) : **ordinateur 99** sur l'accueil, la recherche, les sessions et Comment ça marche, **accessibilité, bonnes pratiques et SEO à 100 sur toutes les pages** ; mobile 83 à 89 (accueil **57 → 83** depuis l'Objectif 3). L'accueil ne bouge plus pendant le chargement : CLS **0,677 → 0** sur mobile, **0,048 → 0,001** sur ordinateur ([détails](docs/performance.md)). Lazy loading de chaque page, sections de l'accueil en `@defer`, GSAP chargé au premier défilement, Angular **sans zone.js**, `OnPush` et signals partout, polices auto-hébergées, une seule langue téléchargée, mode démo séparé du site. |
| **Qualité du code** | TypeScript strict des deux côtés, types partagés (`core/models.ts`), une responsabilité par module, DTO validés, ESLint et Prettier (API), messages de commit conventionnels. |
| **Sécurité** | Mots de passe hachés (bcrypt), JWT signé, rôles vérifiés côté serveur, participants vérifiés pour chaque demande et chaque salle, validation stricte des entrées, CORS limité au front, en-têtes de sécurité HTTP (helmet), connexion et inscription limitées à 10 essais par minute et par adresse, compteur partagé dans Redis quand plusieurs instances tournent. Détail : [docs/architecture.md](docs/architecture.md#5-sécurité). |

---

## 8. Méthode de travail

- **Une branche par fonctionnalité**, fusionnée par **pull request** : `feature/api`, `feature/front-socle`, `feature/front-catalogue`, `feature/front-espaces`, `feature/demo-pages`… ([historique des PR](https://github.com/iheb1234-afk/9rayti/pulls?q=is%3Apr)).
- **Commits clairs** au format *Conventional Commits* (`feat(api): …`, `feat(front): …`, `test: …`, `ci: …`), qui citent l'issue concernée.
- **Suivi des tâches** : [issues](https://github.com/iheb1234-afk/9rayti/issues?q=is%3Aissue) étiquetées (`backend`, `frontend`, `qualité`, `docs`) dans les jalons [« Objectif 3 »](https://github.com/iheb1234-afk/9rayti/milestone/1) et [« Objectif 4 »](https://github.com/iheb1234-afk/9rayti/milestone/2), fermées automatiquement par les PR.
- **Recherche de projets similaires** avant l'Objectif 4 : 11 dépôts GitHub de tutorat étudiés, ce qu'on a repris et ce qu'on fait mieux ([docs/recherche-projets-similaires.md](docs/recherche-projets-similaires.md)).
- **Intégration continue** : ESLint, Prettier, tests de l'API (avec un service PostgreSQL), tests du front et parcours Playwright sur trois moteurs à chaque push ; la démo est republiée sur GitHub Pages à chaque fusion sur `main`.

---

## 9. Captures

| | |
|---|---|
| ![Accueil sombre](docs/captures/objectif4/accueil-sombre.png) Accueil, thème sombre | ![Arabe](docs/captures/objectif4/accueil-arabe.png) Arabe, de droite à gauche |
| ![Comment ça marche](docs/captures/objectif4/comment-ca-marche.png) Comment ça marche | ![Devenir tuteur](docs/captures/objectif4/devenir-tuteur.png) Devenir tuteur, simulateur |
| ![Profil](docs/captures/objectif4/profil-tuteur.png) Profil et demande de cours | ![Espace étudiant](docs/captures/objectif4/espace-etudiant.png) Espace étudiant |
| ![Messages](docs/captures/objectif4/messages.png) Messages, numéro masqué | ![Salle](docs/captures/objectif4/salle.png) Salle de cours et compte rendu |
| ![Revenus](docs/captures/objectif4/espace-tuteur-revenus.png) Revenus du tuteur | ![Admin](docs/captures/objectif4/admin-cours.png) Administration : cours et paiements |
| ![Thème](docs/captures/objectif4/anim-theme.png) Changement de thème en cercle | ![404](docs/captures/objectif4/page-404.png) Page 404 |

<p align="center"><img src="docs/captures/objectif4/mobile.png" alt="Accueil, menu, espace étudiant et messages sur téléphone"></p>

---

## 10. Limites et suite

Ce qui est volontairement **simulé** dans ce prototype, et ce qu'il faudrait pour la production :

- **Paiement** : la carte et la recharge de crédits sont simulées → brancher un prestataire tunisien (Konnect, Flouci, paiement par carte via la SMT).
- **Pièce jointe** : seul le nom du fichier est enregistré → stockage d'objets (S3 ou équivalent) avec antivirus.
- **Vérification des tuteurs** : validée à la main par l'admin, relevé non stocké → téléversement temporaire du relevé, puis suppression.
- **Visio** : serveur public `meet.jit.si` (il peut demander à l'organisateur de se connecter) → instance Jitsi propre à 9rayti avec jetons JWT, enregistrement du replay automatique.
- **Notifications** : en direct dans le site et dans le navigateur, partagées entre plusieurs instances de l'API par Redis → ajouter l'e-mail et le SMS.
- **Pré-rendu** (Angular SSR en mode statique) : envoyer le HTML du premier écran déjà prêt, pour passer le LCP mobile d'environ 3,5 s sous 2 s ([mesures](docs/performance.md)).

---

*Groupe 9rayti · Projet Web · SUP'COM · 2026–2027*
