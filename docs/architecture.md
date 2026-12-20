# Architecture de 9rayti

Ce document montre, en schémas, comment les trois couches travaillent ensemble : l'interface Angular, l'API NestJS et la base PostgreSQL. GitHub dessine les schémas directement à partir de leur texte (Mermaid).

## 1. Vue d'ensemble

```mermaid
flowchart LR
  subgraph N["Navigateur"]
    A["Application Angular 20<br/>20 pages chargées à la demande<br/>signals, Transloco (fr, ar, en)"]
  end
  subgraph S["Serveur"]
    B["API NestJS 11<br/>DTO validés, gardes JWT par rôle<br/>helmet, limite de connexions"]
    T["Tâche planifiée<br/>chaque minute : délais de 12 h et de 24 h"]
  end
  P[("PostgreSQL 16<br/>16 tables, schéma par migrations")]
  R[("Redis (facultatif)<br/>limite de requêtes et événements<br/>partagés entre instances")]
  G["Google Gemini<br/>conseiller IA"]
  J["Jitsi Meet<br/>visio de la salle de cours"]

  A -- "REST JSON + jeton JWT" --> B
  B -. "Server-Sent Events : notifications en direct" .-> A
  B -- "TypeORM : transactions et verrous" --> P
  T --> P
  B -. "si REDIS_URL : compteurs + pub/sub" .-> R
  B -- "besoin + tuteurs de la base, réponse vérifiée" --> G
  A -- "iframe de la salle" --> J
```

- **Interface** (`frontend/`) : composants autonomes, état en signals, sans zone.js. Chaque page est chargée seulement quand on l'ouvre. Les gardes de route vérifient le rôle avant d'ouvrir un espace.
- **API** (`backend/`) : un module NestJS par domaine (comptes, catalogue, demandes, crédits, sessions d'examen, messages, notifications, administration, contact). Les DTO refusent tout champ inconnu ; le serveur revérifie toujours le rôle et la participation à une demande.
- **Base** : 16 tables aux noms français. Le schéma vient des migrations versionnées de `backend/src/database/migrations`, exécutées au démarrage de l'API ; la CI vérifie qu'elles correspondent aux entités.
- **Redis, facultatif** : avec `REDIS_URL`, plusieurs instances de l'API (derrière un répartiteur de charge) partagent le compteur de la limite de requêtes (script Lua atomique, `backend/src/redis/redis-throttler.storage.ts`) et les événements en direct (pub/sub, `backend/src/redis/live-bus.ts`) : une notification créée par l'instance A arrive dans le flux SSE ouvert sur l'instance B. Sans `REDIS_URL`, tout reste en mémoire. Un test de bout en bout lance deux instances sur le même Redis pour le vérifier.
- **Conseiller IA** : l'API envoie à Gemini le besoin de l'étudiant et les tuteurs validés, impose une réponse JSON par schéma, puis la vérifie (tuteurs et matières qui existent, trois au plus) ; sans clé ou sans réponse, des règles locales répondent.
- **Démo en ligne** : GitHub Pages ne sert que des fichiers. Le build démo remplace l'API par un intercepteur HTTP et un serveur en mémoire qui appliquent les mêmes règles.

## 2. Une réservation, de l'écran à la base

Deux étudiants qui cliquent sur la même heure au même moment ne peuvent pas l'obtenir tous les deux : l'heure est verrouillée pendant la transaction.

```mermaid
sequenceDiagram
  actor E as Étudiante
  participant F as Angular
  participant A as API NestJS
  participant P as PostgreSQL

  E->>F: choisit une heure libre et envoie la demande
  F->>A: POST /api/requests (jeton JWT)
  A->>P: START TRANSACTION
  A->>P: SELECT … FROM creneau … FOR UPDATE
  Note over A,P: une 2e demande sur la même heure attend ici,<br/>puis trouve l'heure prise : erreur 409
  opt paiement en crédits 9rayti
    A->>P: INSERT INTO mouvement_credit (débit bloqué)
  end
  A->>P: UPDATE creneau (heure réservée)
  A->>P: INSERT INTO demande (state = en_attente)
  A->>P: COMMIT
  A-->>F: 201 Created
  A--)F: SSE : « Nouvelle demande » chez le tuteur
```

Les montants sont des entiers en millimes (1 DT = 1000) : aucune erreur d'arrondi, et le solde d'un compte est la somme de ses mouvements.

## 3. Les états d'une demande

Fonctions pures dans `backend/src/requests/request-state.ts`, testées à part (`request-state.spec.ts`).

```mermaid
stateDiagram-v2
  [*] --> en_attente: demande envoyée, paiement bloqué
  en_attente --> acceptee: le tuteur accepte
  en_attente --> refusee: le tuteur refuse
  en_attente --> expiree: 12 h sans réponse
  en_attente --> annulee: l'étudiant annule
  acceptee --> faite: cours terminé
  acceptee --> annulee_tuteur: le tuteur annule
  faite --> versee: 24 h sans signalement
  faite --> signalee: l'étudiant signale un problème
  signalee --> versee: l'admin paie le tuteur
  signalee --> remboursee: l'admin rembourse l'étudiant
  versee --> [*]
  refusee --> [*]
  expiree --> [*]
  annulee --> [*]
  annulee_tuteur --> [*]
  remboursee --> [*]
```

Refusée, expirée, annulée ou remboursée : l'étudiant récupère son argent en crédits 9rayti.

## 4. Le modèle de données

```mermaid
erDiagram
  compte ||--o| profil_tuteur : "devient tuteur"
  compte ||--o| photo_profil : "a une photo"
  profil_tuteur ||--o{ tarif : "fixe un prix"
  matiere ||--o{ tarif : "est enseignée"
  profil_tuteur ||--o{ creneau : "propose"
  compte ||--o{ demande : "envoie"
  profil_tuteur ||--o{ demande : "reçoit"
  matiere ||--o{ demande : "concerne"
  creneau |o--o{ demande : "réserve"
  demande ||--o{ document : "joint"
  demande ||--o| avis : "est notée"
  compte ||--o{ mouvement_credit : "paie, est remboursé"
  compte ||--o{ notification : "reçoit"
  compte ||--o{ message : "écrit"
  profil_tuteur ||--o{ message : "répond"
  compte ||--o{ favori : "garde"
  profil_tuteur ||--o{ favori : "est gardé"
  profil_tuteur ||--o{ session_examen : "anime"
  matiere ||--o{ session_examen : "porte sur"
  session_examen ||--o{ place : "contient"
  compte ||--o{ place : "réserve"
```

La seizième table, `message_contact`, garde les messages de la page Contact ; elle n'est liée à aucune autre.

## 5. Sécurité

| Risque | Ce que fait l'API |
|---|---|
| Mot de passe volé dans la base | Hachage bcrypt, jamais de mot de passe en clair |
| Usurpation d'un compte | Jeton JWT signé ; rôle et participation revérifiés par le serveur à chaque route |
| Essais de mots de passe en série | Connexion et inscription limitées à 10 essais par minute et par adresse (`@nestjs/throttler`) |
| Données inattendues | DTO stricts : tout champ inconnu est refusé, les types sont convertis |
| Contournement de la plateforme | Numéros, e-mails, liens et réseaux masqués par le serveur avant l'enregistrement du message |
| Double réservation | Transaction et verrou `FOR UPDATE` sur l'heure |
| En-têtes HTTP faibles | `helmet` : nosniff, protection contre l'affichage en iframe, referrer-policy… |
| Appels depuis un autre site | CORS limité à l'adresse de l'interface |
