# Fiche Technique et Tests — EventHub

## 1. Présentation du projet

### Équipe et répartition des rôles

| Membre | Rôle | Responsabilités principales |
| :--- | :--- | :--- |
| **GABNER Jean Baptiste Junior** | Développeur | Architecture applicative, développement backend/frontend, exécution locale et intégration |
| **JOSEPH Hans Adoni** | Développeur | Logique métier, gestion des jauges/file d'attente, validation API et tests automatisés |
| **DUGUERRE Ridge Evard Zarvens** | Architecte Prompt & Stratège Fonctionnel | Compréhension du besoin, rédaction du Master Prompt, structuration des consignes IA |
| **LOUISSAINT Carl Constant** | Prompt Engineer & Responsable Recette / Qualité | Raffinement des prompts par phase, vérification de cohérence, tests fonctionnels et documentation |

### Problème observé
Les élèves, professeurs et membres du personnel manquent d'un point de repère unique pour être informés et participer aux événements de l'établissement (Journée Créole, Noël, Carnaval, théâtre, tournois de sport, ateliers). L'information est éparpillée (affiches arrachées, discussions WhatsApp saturées), ce qui entraîne des oublis et une mauvaise estimation du nombre de participants.

### Utilisateurs cibles
- **Participants (Élèves, Enseignants, Personnel) :** Consultent l'agenda, filtrent par catégorie ou mot-clé, réservent leur place en 1 clic ou se désinscrivent.
- **Organisateurs (Clubs, Comité des fêtes, Délégués, Direction) :** Créent, modifient ou suppriment des fiches d'événements via un code organisateur, gèrent la jauge, consultent la liste des inscrits et l'exportent en CSV.

### Solution proposée
**EventHub** est une application web locale responsive servant d'agenda interactif et de système d'inscription simplifié avec gestion automatique des jauges et de la file d'attente.

---

## 2. Choix techniques et architecture

- **Frontend :** HTML5, TailwindCSS (CDN) + feuille CSS autonome hors-ligne (`public/styles.css`), JavaScript Vanilla (`public/app.js`).
- **Backend :** Node.js avec Express (`server.js`).
- **Persistance locale :** Fichier JSON structuré (`data/database.json`) manipulé via une file d'opérations séquentielles (`src/storage.js`) pour empêcher tout conflit d'écriture ou dépassement de jauge.
- **Tests automatisés :** Module natif `node:test` et `node:assert/strict` (`test/events.test.js`).
- **Versionnement :** Git.

### Fonctionnalités principales
- CRUD complet des événements (`GET`, `POST`, `PUT`, `DELETE /api/events`) protégé par le code organisateur de démonstration `EVENT2027`.
- Recherche par mot-clé (`?search=`) et filtre par catégorie (`Grands Événements`, `Culture/Théâtre`, `Sport`, `Vie de l'école`).
- Inscription et désinscription avec validation du nom et de l'adresse e-mail.
- Contrôle anti-doublon (HTTP `409` si le même e-mail est déjà inscrit sur l'événement).
- **Traitement automatique :** calcul en temps réel des places confirmées (`confirmedCount`) et en attente (`waitlistCount`), bascule automatique en `waitlist` si jauge atteinte, et **promotion automatique** du premier inscrit en file d'attente lorsqu'une place se libère.
- **Extras utiles :** badge compte à rebours sur chaque carte et export CSV de la liste des inscrits.

---

## 3. Cahier de tests

### A. Tests automatisés (`npm test` / `node --test`)
La suite [test/events.test.js](../test/events.test.js) vérifie automatiquement **3 scénarios complets (3/3 passés)** :
1. **API Événements & Sécurité :** contrôle du code organisateur (`403` sur `POST`, `PUT`, `DELETE` sans code), validation stricte des champs (`title`, `time`, `category`, `capacity`), filtres (`search`, `category`), tri chronologique, modification, suppression en cascade et persistance sur disque.
2. **Inscriptions, Anti-doublon, Jauge & File d'attente :** validation `name` + `email`, blocage des doublons insensible à la casse (`409`), passage en file d'attente avec `waitlistPosition`, promotion automatique à l'annulation, accès organisateur à la liste et résistance à 5 requêtes concurrentes sur jauge `2` (0 dépassement).
3. **Ressources Frontend & Cohérence DOM :** accès HTTP `200` à `/`, `/styles.css`, `/app.js`, `/api/health`, `/api/categories` et vérification que chaque `id` utilisé dans `public/app.js` existe bien dans `public/index.html`.

### B. Grille de recette fonctionnelle dans le navigateur (Livrable 3)

| N° | Action effectuée | Résultat attendu | Vérification API (`npm test`) | Contrôle navigateur (`localhost:3000`) | Statut final |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | Soumettre le formulaire de création avec un champ vide ou un mauvais code organisateur | Création refusée (`400` / `403`), message d'erreur clair affiché, aucun événement ajouté | ✅ Validé | ⬜ À cocher en démo | ⬜ / ✅ |
| **T2** | Créer un événement valide (jauge `2`) puis actualiser la page (`F5`) | L'événement s'affiche dans l'agenda et reste présent après `F5` | ✅ Validé | ⬜ À cocher en démo | ⬜ / ✅ |
| **T3** | Rechercher par mot-clé et filtrer par catégorie | Seuls les événements correspondants s'affichent | ✅ Validé | ⬜ À cocher en démo | ⬜ / ✅ |
| **T4** | Inscrire 2 participants puis tenter de réinscrire le même e-mail | 2 places confirmées (`2/2`), doublon bloqué (`409`) avec message explicite | ✅ Validé | ⬜ À cocher en démo | ⬜ / ✅ |
| **T5** | Inscrire un 3e participant (jauge pleine) puis désinscrire le 1er | Le 3e passe en file d'attente, puis est automatiquement promu `confirmed` dès l'annulation et l'interface se met à jour sans `F5` | ✅ Validé | ⬜ À cocher en démo | ⬜ / ✅ |
| **T6** | Modifier un événement puis le supprimer | Modification conservée après `F5`, puis suppression effective | ✅ Validé | ⬜ À cocher en démo | ⬜ / ✅ |

---

## 4. Corrections et améliorations réalisées

1. **Correction de l'arborescence `docs/` :** `JOURNAL_PROMPTS.md` et `FICHE_TECHNIQUE_TESTS.md` avaient été créés comme des répertoires vides ; ils ont été remplacés par de vrais fichiers Markdown.
2. **Sécurisation des routes organisateur (`server.js`) :** `PUT /api/events/:id` et `DELETE /api/events/:id` ne vérifiaient pas le code organisateur (`EVENT2027`). Le contrôle a été unifié sur `POST`, `PUT`, `DELETE` et `GET .../registrations`.
3. **Alignement des données avec le cahier des charges (`server.js`, `src/storage.js`, `data/database.json`) :**
   - Ajout du champ obligatoire `time` (`HH:MM`) sur les événements et du champ `name` sur les inscriptions.
   - Support explicite de la jauge illimitée (`capacity: null`) et rejet de `capacity: 0`.
   - Validation des catégories selon les 4 valeurs du projet (`Grands Événements`, `Culture/Théâtre`, `Sport`, `Vie de l'école`).
   - Enrichissement de `GET /api/events` avec `confirmedCount` et `waitlistCount` sans exposer les e-mails.
4. **Rafraîchissement sans cache et réinitialisation de validation (`public/app.js`) :**
   - Ajout de `cache: 'no-store'` dans `fetchJson()` pour garantir le rafraîchissement immédiat des jauges après inscription/désinscription sans devoir appuyer sur `F5`.
   - Suppression immédiate de la classe `user-invalid-fallback` dès que l'utilisateur corrige un champ invalide.
