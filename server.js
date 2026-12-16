const express = require('express');
const path = require('node:path');
const { createStorage } = require('./src/storage');

const organizerCode = 'EVENT2027';
const allowedCategories = [
  'Grands Événements',
  'Culture/Théâtre',
  'Sport',
  "Vie de l'école"
];
const eventFields = ['title', 'description', 'date', 'time', 'location', 'category'];

function isOrganizerAuthorized(req) {
  const providedCode = req.get('X-Organizer-Code') || req.body?.organizerCode;
  return providedCode === organizerCode;
}

function validateEvent(body) {
  const errors = [];
  const event = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Le corps de la requête doit être un objet JSON.'] };
  }

  for (const field of eventFields) {
    if (typeof body[field] !== 'string' || body[field].trim() === '') {
      errors.push(`Le champ "${field}" est obligatoire et doit être une chaîne non vide.`);
    } else {
      event[field] = body[field].trim();
    }
  }

  if (event.date) {
    const parsedDate = new Date(`${event.date}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== event.date) {
      errors.push('Le champ "date" doit être une date valide au format AAAA-MM-JJ.');
    }
  }

  if (event.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) {
    errors.push('Le champ "time" doit être une heure valide au format HH:MM.');
  }

  if (event.category) {
    const matchedCategory = allowedCategories.find(
      (category) => category.toLocaleLowerCase() === event.category.toLocaleLowerCase()
    );
    if (!matchedCategory) {
      errors.push(`La catégorie doit être l'une des suivantes : ${allowedCategories.join(', ')}.`);
    } else {
      event.category = matchedCategory;
    }
  }

  if (body.capacity === undefined || body.capacity === null || body.capacity === '') {
    event.capacity = null;
  } else if (!Number.isSafeInteger(body.capacity) || body.capacity < 1) {
    errors.push('Le champ "capacity" doit être null (illimité) ou un entier supérieur ou égal à 1.');
  } else {
    event.capacity = body.capacity;
  }

  return { errors, event };
}

function validateEmail(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      typeof body.email !== 'string') {
    return { error: 'Le champ "email" est obligatoire et doit être une adresse e-mail valide.' };
  }

  const email = body.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Le champ "email" doit contenir une adresse e-mail valide.' };
  }

  return { email };
}

function validateRegistration(body) {
  const errors = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Le corps de la requête doit être un objet JSON.'] };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    errors.push('Le champ "name" est obligatoire et doit être une chaîne non vide.');
  }

  const { email, error: emailError } = validateEmail(body);
  if (emailError) {
    errors.push(emailError);
  }

  return { errors, name, email };
}

function parseEventId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function createApp(storage = createStorage()) {
  const app = express();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/categories', (req, res) => {
    res.json(allowedCategories);
  });

  app.get('/api/events', async (req, res) => {
    const { search, category } = req.query;
    if ((search !== undefined && typeof search !== 'string') ||
        (category !== undefined && typeof category !== 'string')) {
      return res.status(400).json({ error: 'Les filtres "search" et "category" doivent être des chaînes.' });
    }

    const normalizedSearch = (search || '').trim().toLocaleLowerCase();
    const normalizedCategory = (category || '').trim().toLocaleLowerCase();
    const events = await storage.getEvents();
    const filteredEvents = events
      .filter((event) => {
        const matchesSearch = !normalizedSearch || [
          event.title,
          event.description,
          event.location,
          event.category
        ].some((value) => typeof value === 'string' &&
          value.toLocaleLowerCase().includes(normalizedSearch));
        const matchesCategory = !normalizedCategory ||
          (typeof event.category === 'string' &&
            event.category.toLocaleLowerCase() === normalizedCategory);

        return matchesSearch && matchesCategory;
      })
      .sort((left, right) => left.date.localeCompare(right.date) ||
        (left.time || '').localeCompare(right.time || ''));

    res.json(filteredEvents);
  });

  app.post('/api/events', async (req, res) => {
    if (!isOrganizerAuthorized(req)) {
      return res.status(403).json({ error: 'Code organisateur invalide ou manquant.' });
    }

    const { errors, event } = validateEvent(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Données d’événement invalides.', details: errors });
    }

    res.status(201).json(await storage.createEvent(event));
  });

  app.put('/api/events/:id', async (req, res) => {
    if (!isOrganizerAuthorized(req)) {
      return res.status(403).json({ error: 'Code organisateur invalide ou manquant.' });
    }

    const id = parseEventId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Identifiant d’événement invalide.' });
    }

    const { errors, event } = validateEvent(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Données d’événement invalides.', details: errors });
    }

    const updatedEvent = await storage.updateEvent(id, event);
    if (!updatedEvent) {
      return res.status(404).json({ error: 'Événement introuvable.' });
    }

    res.json(updatedEvent);
  });

  app.delete('/api/events/:id', async (req, res) => {
    if (!isOrganizerAuthorized(req)) {
      return res.status(403).json({ error: 'Code organisateur invalide ou manquant.' });
    }

    const id = parseEventId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Identifiant d’événement invalide.' });
    }

    const deleted = await storage.deleteEvent(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Événement introuvable.' });
    }

    res.json({
      message: 'Événement supprimé.',
      deletedRegistrations: deleted.deletedRegistrations
    });
  });

  app.post('/api/events/:id/register', async (req, res) => {
    const id = parseEventId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Identifiant d’événement invalide.' });
    }

    const { errors, name, email } = validateRegistration(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    const result = await storage.registerEvent(id, { name, email });
    if (result.kind === 'eventNotFound') {
      return res.status(404).json({ error: 'Événement introuvable.' });
    }
    if (result.kind === 'duplicate') {
      return res.status(409).json({ error: 'Cette adresse e-mail est déjà inscrite à cet événement.' });
    }

    res.status(201).json({
      ...result.registration,
      ...(result.waitlistPosition ? { waitlistPosition: result.waitlistPosition } : {})
    });
  });

  app.delete('/api/events/:id/register', async (req, res) => {
    const id = parseEventId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Identifiant d’événement invalide.' });
    }

    const { email, error } = validateEmail(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const result = await storage.unregisterEvent(id, email);
    if (result.kind === 'eventNotFound') {
      return res.status(404).json({ error: 'Événement introuvable.' });
    }
    if (result.kind === 'registrationNotFound') {
      return res.status(404).json({ error: 'Inscription introuvable pour cet événement.' });
    }

    res.json({
      message: 'Inscription supprimée.',
      promoted: result.promoted
    });
  });

  app.get('/api/events/:id/registrations', async (req, res) => {
    if (!isOrganizerAuthorized(req)) {
      return res.status(403).json({ error: 'Code organisateur invalide ou manquant.' });
    }

    const id = parseEventId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Identifiant d’événement invalide.' });
    }

    const registrations = await storage.getEventRegistrations(id);
    if (!registrations) {
      return res.status(404).json({ error: 'Événement introuvable.' });
    }

    res.json(registrations);
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Le corps de la requête contient un JSON invalide.' });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Le corps de la requête est trop volumineux.' });
    }

    console.error(error);
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  });

  return app;
}

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => {
    console.log(`EventHub is running at http://localhost:${port}`);
  });
}

module.exports = { createApp, allowedCategories };
