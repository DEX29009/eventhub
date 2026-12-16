# EventHub

Application web locale et responsive de centralisation des événements d'un établissement scolaire et de gestion des inscriptions en 1 clic avec jauge de places et file d'attente automatique.

## Équipe projet

| Membre | Rôle |
| :--- | :--- |
| **GABNER Jean Baptiste Junior** | Développeur |
| **JOSEPH Hans Adoni** | Développeur |
| **DUGUERRE Ridge Evard Zarvens** | Architecte Prompt & Stratège Fonctionnel |
| **LOUISSAINT Carl Constant** | Prompt Engineer & Responsable Recette / Qualité |

## Prérequis et installation

- **Node.js** (avec `npm`)

Depuis la racine du projet :

```sh
npm install
```

## Démarrer l'application localement

```sh
npm start
```

Dans PowerShell sous Windows, utilisez `npm.cmd start` si la stratégie d'exécution bloque `npm.ps1`.

Ouvrez ensuite <http://localhost:3000> dans votre navigateur.

- Interface web : <http://localhost:3000>
- Vérification de santé : <http://localhost:3000/api/health>
- Liste des catégories : <http://localhost:3000/api/categories>
- Liste des événements (avec compteurs `confirmedCount` et `waitlistCount`) : <http://localhost:3000/api/events>
- Filtres : `/api/events?search=basket` et `/api/events?category=Sport`

## Architecture du projet

```text
eventhub/
├── data/
│   └── database.json              # Stockage local persistant (événements et inscriptions)
├── docs/
│   ├── JOURNAL_PROMPTS.md         # Master Prompt et historique des prompts
│   └── FICHE_TECHNIQUE_TESTS.md   # Fiche technique, équipe, tests et corrections
├── public/
│   ├── index.html                 # Interface HTML5 et modales natives <dialog>
│   ├── styles.css                 # Styles responsives autonomes hors-ligne
│   └── app.js                     # Logique client, filtres, modales et export CSV
├── src/
│   └── storage.js                 # Lecture/écriture séquentielle de database.json
├── test/
│   └── events.test.js             # Suite de tests automatisés (node --test)
├── package.json
├── README.md
└── server.js                      # Serveur Express et API REST
```

## Fonctionnalités et règles API

- **CRUD complet sur les événements** (`POST`, `PUT`, `DELETE /api/events`) protégé par le code organisateur de démonstration **`EVENT2027`** (en-tête `X-Organizer-Code` ou champ `organizerCode`).
- **Champs d'événement :** `title`, `description`, `date` (`AAAA-MM-JJ`), `time` (`HH:MM`), `location`, `category` (`Grands Événements`, `Culture/Théâtre`, `Sport`, `Vie de l'école`) et `capacity` (`null` pour illimité ou entier `>= 1`).
- **Inscription 1 clic** (`POST /api/events/:id/register`) avec `{ "name": "...", "email": "..." }` : refuse les doublons (HTTP `409`) et bascule automatiquement en `waitlist` lorsque la jauge est atteinte.
- **Désinscription & promotion automatique** (`DELETE /api/events/:id/register`) : libère une place et promeut automatiquement la première personne de la file d'attente au statut `confirmed`.
- **Liste des inscrits & Export CSV** (`GET /api/events/:id/registrations`) protégée par `X-Organizer-Code: EVENT2027`.

## Tests automatisés

```sh
npm test
```

*(Ou `npm.cmd test` dans PowerShell sous Windows.)*

## Livrables

- [docs/JOURNAL_PROMPTS.md](docs/JOURNAL_PROMPTS.md)
- [docs/FICHE_TECHNIQUE_TESTS.md](docs/FICHE_TECHNIQUE_TESTS.md)
