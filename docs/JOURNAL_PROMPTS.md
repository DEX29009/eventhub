# Journal de Prompts — EventHub

Ce document retrace l'utilisation du Prompt Engineering tout au long du projet **EventHub**, conformément aux exigences de l'Exam Lab.

## Équipe & Contribution au Prompt Engineering

| Membre | Rôle |
| :--- | :--- |
| **DUGUERRE Ridge Evard Zarvens** | Architecte Prompt & Stratège Fonctionnel *(cadrage du besoin, conception du Master Prompt, structure des consignes)* |
| **LOUISSAINT Carl Constant** | Prompt Engineer & Responsable Recette / Qualité *(optimisation des prompts par phase, tests fonctionnels, cohérence)* |
| **GABNER Jean Baptiste Junior** | Développeur *(implémentation, intégration, tests et exécution locale)* |
| **JOSEPH Hans Adoni** | Développeur *(implémentation, logique métier, débogage et tests)* |

---

## 1. Master Prompt (Phase 1 — Analyse et conception)

```text
Rôle : Tu es un développeur web full-stack senior et pédagogue.

Contexte : Nous réalisons en équipe le projet "EventHub", une application web responsive destinée à un établissement scolaire (élèves, professeurs, personnel et organisateurs). Aujourd'hui les informations sur les événements (Journée Créole, Noël, théâtre, tournois sportifs, ateliers) sont dispersées. L'application doit centraliser l'agenda et gérer les inscriptions avec jauge de places.

Objectif : Construire l'application étape par étape, en commençant par proposer l'architecture des fichiers et la configuration de base. Ne génère pas tout le code d'un coup : attends ma validation après chaque étape.

Stack technique imposée :
- Frontend : HTML5, CSS (TailwindCSS via CDN pour la simplicité), JavaScript Vanilla (ou React si demandé plus tard).
- Backend : Node.js avec Express.
- Persistance locale : Fichier JSON structuré côté serveur (dans data/database.json) ou SQLite local, sans dépendance cloud externe, afin que l'application fonctionne 100 % hors-ligne en démonstration locale sur http://localhost:3000.

Exigences fonctionnelles minimales (obligatoires) :
1. Interface claire, responsive mobile et desktop.
2. CRUD complet sur les événements : Créer, Consulter, Modifier, Supprimer un événement (titre, description, date, heure, lieu, catégorie, jauge max ou illimitée, code organisateur simple).
3. Recherche par mot-clé et filtre par catégorie (Grands Événements, Culture/Théâtre, Sport, Vie de l'école).
4. Inscription / désinscription en 1 clic d'un participant (nom, e-mail valide) avec contrôle strict anti-doublon (un même e-mail ne peut pas s'inscrire deux fois au même événement).
5. Traitement automatique propre au problème :
   - Compteur de places en temps réel et verrouillage strict côté serveur pour empêcher tout dépassement de la jauge (0 surbooking).
   - File d'attente automatique : si l'événement est complet, l'inscription passe en file d'attente ; si un inscrit annule, le premier de la file d'attente est automatiquement promu.
6. Validation des saisies (côté client et côté serveur) + messages de retour clairs (succès, erreur, alerte complet).
7. Persistance garantie après actualisation de la page (F5).

Contraintes :
- Utilise uniquement des données fictives de démonstration (aucune donnée personnelle réelle, aucun vrai mot de passe).
- Code simple, commenté, séparé proprement (backend / frontend / données) pour que chaque membre de l'équipe puisse l'expliquer.

Résultat attendu pour cette Phase 1 / Phase 2 :
Propose uniquement :
1. L'arborescence exacte du projet.
2. Les commandes pour initialiser le projet et installer les dépendances.
3. Un plan de développement en 4 étapes testables individuellement.
```

- **Résultat obtenu :** Arborescence séparant `public/` (frontend), `src/` + `server.js` (backend), `data/` (persistance locale JSON) et `docs/` (livrables) + plan en 4 étapes testables.
- **Validation :** Validé par l'équipe avec choix d'Express + fichier JSON local pour garantir le fonctionnement 100 % hors-ligne et éviter toute compilation native sous Windows.

---

## 2. Suivi des prompts par phase

| Phase | Instruction exacte (résumé / prompt envoyé) | Résultat obtenu & fichiers impactés | Validation ou correction apportée |
| :--- | :--- | :--- | :--- |
| **Phase 2** Architecture | Initialiser le dossier `eventhub`, configurer `package.json` (`npm start`), créer `data/database.json`, `server.js` (`/api/health`) et `public/index.html` minimal. | Projet Node.js + Express configuré, serveur accessible sur `http://localhost:3000`. | **Corrigé :** `JOURNAL_PROMPTS.md` et `FICHE_TECHNIQUE_TESTS.md` avaient été créés comme des dossiers vides ; convertis en fichiers `.md`. |
| **Phase 3 (Étapes 2 & 3)** Backend CRUD & File d'attente | Implémenter les routes `GET/POST/PUT/DELETE /api/events` et `POST/DELETE/GET /api/events/:id/register(s)` avec validation, anti-doublon, jauge stricte via file séquentielle et promotion automatique de la `waitlist`. | `server.js`, `src/storage.js` et `test/events.test.js` créés. Les tests automatisés passent (`2/2`). | **Corrigé (Phase 5) :** Ajout du contrôle `organizerCode` sur `PUT`/`DELETE`, support de `time`, `name`, `capacity: null`, compteurs `confirmedCount`/`waitlistCount` et alignement des 4 catégories. |
| **Phase 3 (Étape 4)** Frontend | « Maintenant l'étape 4 » : créer l'interface complète (cartes, recherche, filtres, modales `<dialog>` natives d'inscription/désinscription, CRUD organisateur, liste des inscrits + export CSV, validation après interaction). | `public/index.html`, `public/styles.css` et `public/app.js` créés. Modales natives `<dialog>`, styles autonomes hors-ligne, toasts de feedback. | **Validé :** Syntaxe JS vérifiée, fichiers servis par Express en HTTP `200` et tests API passés. |
| **Phase 5** Audit & Bug T5 | Audit initial du projet + prompt Phase 5 sur le rafraîchissement de la liste et des compteurs après désinscription (Test T5). | Correction du backend, des données d'exemple et ajout de `cache: 'no-store'` dans `fetchJson()` (`public/app.js`). | **Validé :** Le rafraîchissement contourne le cache navigateur ; correction de la suppression de la classe `user-invalid-fallback` dès que le champ redevient valide. |
| **Phase 6** Finalisation | Finaliser le projet, nettoyer l'équipe (4 membres + rôles), unifier la documentation et vérifier la cohérence complète des fichiers et tests. | Mise à jour de `package.json`, `README.md`, `docs/JOURNAL_PROMPTS.md`, `docs/FICHE_TECHNIQUE_TESTS.md` et ajout de tests de cohérence DOM/statique dans `test/events.test.js`. | **Validé :** Suite complète `npm test` passée (`3/3`). |
