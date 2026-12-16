const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createApp } = require('../server');
const { createStorage } = require('../src/storage');

test('event API enforces organizer code, validates fields, filters, sorts, updates, deletes, and persists data', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'eventhub-test-'));
  const databasePath = path.join(directory, 'database.json');
  await fs.writeFile(databasePath, JSON.stringify({
    events: [
      {
        id: 1,
        title: 'Journée Créole',
        description: 'Cuisine et musique',
        date: '2027-02-14',
        time: '09:00',
        location: 'Cour principale',
        category: 'Grands Événements',
        capacity: 10
      },
      {
        id: 2,
        title: 'Tournoi de Basket',
        description: 'Tournoi local',
        date: '2027-01-24',
        time: '14:00',
        location: 'Gymnase municipal',
        category: 'Sport',
        capacity: null
      }
    ],
    registrations: [
      { id: 1, eventId: 2, name: 'Participant Test', email: 'test@example.test', status: 'confirmed' }
    ]
  }), 'utf8');

  const server = createApp(createStorage(databasePath)).listen(0);

  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const unauthorizedPost = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Sans code',
        description: 'Test',
        date: '2027-04-10',
        time: '10:00',
        location: 'Salle 1',
        category: 'Sport'
      })
    });
    assert.equal(unauthorizedPost.status, 403);

    const invalidResponse = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: 'Événement incomplet',
        date: '2027-04-10',
        time: '25:99',
        location: 'Salle de test',
        category: 'Inconnue',
        capacity: 0,
        organizerCode: 'EVENT2027'
      })
    });
    const invalidBody = await invalidResponse.json();
    assert.equal(invalidResponse.status, 400);
    assert.match(invalidBody.details.join(' '), /title/);
    assert.match(invalidBody.details.join(' '), /time/);
    assert.match(invalidBody.details.join(' '), /catégorie/);
    assert.match(invalidBody.details.join(' '), /capacity/);

    const createResponse = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Nouvel événement',
        description: 'Description de test',
        date: '2027-01-10',
        time: '16:30',
        location: 'Salle de test',
        category: 'Culture/Théâtre',
        capacity: 5,
        organizerCode: 'EVENT2027'
      })
    });
    assert.equal(createResponse.status, 201);
    const createdEvent = await createResponse.json();
    assert.equal(createdEvent.id, 3);
    assert.equal(createdEvent.capacity, 5);

    const searchResponse = await fetch(`${baseUrl}/api/events?search=basket`);
    const searchResults = await searchResponse.json();
    assert.deepEqual(searchResults.map((event) => event.id), [2]);
    assert.equal(searchResults[0].confirmedCount, 1);
    assert.equal(searchResults[0].waitlistCount, 0);

    const categoryResponse = await fetch(
      `${baseUrl}/api/events?category=${encodeURIComponent('Culture/Théâtre')}`
    );
    assert.deepEqual((await categoryResponse.json()).map((event) => event.id), [3]);

    const unauthorizedPut = await fetch(`${baseUrl}/api/events/${createdEvent.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Piratage',
        description: 'Sans code',
        date: '2027-01-12',
        time: '10:00',
        location: 'Cour',
        category: 'Culture/Théâtre'
      })
    });
    assert.equal(unauthorizedPut.status, 403);

    const updateResponse = await fetch(`${baseUrl}/api/events/${createdEvent.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Organizer-Code': 'EVENT2027'
      },
      body: JSON.stringify({
        title: 'Événement modifié',
        description: 'Description mise à jour',
        date: '2027-01-12',
        time: '18:00',
        location: 'Nouvelle salle',
        category: 'Culture/Théâtre',
        capacity: null
      })
    });
    assert.equal(updateResponse.status, 200);
    const updated = await updateResponse.json();
    assert.equal(updated.title, 'Événement modifié');
    assert.equal(updated.capacity, null);

    const unauthorizedDelete = await fetch(`${baseUrl}/api/events/2`, { method: 'DELETE' });
    assert.equal(unauthorizedDelete.status, 403);

    const deleteResponse = await fetch(`${baseUrl}/api/events/2`, {
      method: 'DELETE',
      headers: { 'X-Organizer-Code': 'EVENT2027' }
    });
    assert.equal(deleteResponse.status, 200);
    assert.equal((await deleteResponse.json()).deletedRegistrations, 1);

    const savedDatabase = JSON.parse(await fs.readFile(databasePath, 'utf8'));
    assert.equal(savedDatabase.events.find((event) => event.id === 3).title, 'Événement modifié');
    assert.equal(savedDatabase.events.find((event) => event.id === 3).capacity, null);
    assert.equal(savedDatabase.events.some((event) => event.id === 2), false);
    assert.deepEqual(savedDatabase.registrations, []);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('registrations require name + email, prevent duplicates, enforce capacity, and promote the waitlist', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'eventhub-registration-test-'));
  const databasePath = path.join(directory, 'database.json');
  await fs.writeFile(databasePath, JSON.stringify({
    events: [
      {
        id: 1,
        title: 'Événement limité',
        description: 'Atelier',
        date: '2027-01-24',
        time: '10:00',
        location: 'Salle A',
        category: "Vie de l'école",
        capacity: 2
      },
      {
        id: 2,
        title: 'Événement concurrent',
        description: 'Match',
        date: '2027-02-14',
        time: '15:00',
        location: 'Terrain',
        category: 'Sport',
        capacity: 2
      }
    ],
    registrations: []
  }), 'utf8');

  const server = createApp(createStorage(databasePath)).listen(0);

  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    async function register(eventId, name, email) {
      return fetch(`${baseUrl}/api/events/${eventId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email })
      });
    }

    const missingNameResponse = await register(1, '   ', 'alice@example.test');
    assert.equal(missingNameResponse.status, 400);

    const invalidEmailResponse = await register(1, 'Alice', 'adresse-invalide');
    assert.equal(invalidEmailResponse.status, 400);

    const firstResponse = await register(1, 'Alice Martin', 'alice@example.test');
    const secondResponse = await register(1, 'Bob Jean', 'bob@example.test');
    const firstBody = await firstResponse.json();
    assert.equal(firstBody.status, 'confirmed');
    assert.equal(firstBody.name, 'Alice Martin');
    assert.equal((await secondResponse.json()).status, 'confirmed');

    const duplicateResponse = await register(1, 'Alice Bis', 'ALICE@example.test');
    assert.equal(duplicateResponse.status, 409);

    const thirdResponse = await register(1, 'Charlie Pierre', 'charlie@example.test');
    const thirdBody = await thirdResponse.json();
    assert.equal(thirdBody.status, 'waitlist');
    assert.equal(thirdBody.waitlistPosition, 1);

    const eventsSnapshot = await (await fetch(`${baseUrl}/api/events`)).json();
    const eventOne = eventsSnapshot.find((event) => event.id === 1);
    assert.equal(eventOne.confirmedCount, 2);
    assert.equal(eventOne.waitlistCount, 1);

    const forbiddenResponse = await fetch(`${baseUrl}/api/events/1/registrations`);
    assert.equal(forbiddenResponse.status, 403);
    const registrationsResponse = await fetch(`${baseUrl}/api/events/1/registrations`, {
      headers: { 'X-Organizer-Code': 'EVENT2027' }
    });
    assert.deepEqual(
      (await registrationsResponse.json()).map((registration) => registration.status),
      ['confirmed', 'confirmed', 'waitlist']
    );

    const cancelResponse = await fetch(`${baseUrl}/api/events/1/register`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test' })
    });
    const cancellation = await cancelResponse.json();
    assert.equal(cancelResponse.status, 200);
    assert.equal(cancellation.promoted.email, 'charlie@example.test');
    assert.equal(cancellation.promoted.name, 'Charlie Pierre');
    assert.equal(cancellation.promoted.status, 'confirmed');

    const concurrentResponses = await Promise.all(
      ['one', 'two', 'three', 'four', 'five'].map((name) =>
        register(2, name, `${name}@example.test`))
    );
    const concurrentRegistrations = await Promise.all(
      concurrentResponses.map((response) => response.json())
    );
    assert.ok(concurrentResponses.every((response) => response.status === 201));
    assert.equal(
      concurrentRegistrations.filter((registration) => registration.status === 'confirmed').length,
      2
    );
    assert.equal(
      concurrentRegistrations.filter((registration) => registration.status === 'waitlist').length,
      3
    );

    const savedDatabase = JSON.parse(await fs.readFile(databasePath, 'utf8'));
    const eventRegistrations = savedDatabase.registrations.filter(
      (registration) => registration.eventId === 1
    );
    assert.deepEqual(eventRegistrations.map((registration) => registration.status), [
      'confirmed',
      'confirmed'
    ]);
    assert.equal(savedDatabase.registrations.filter(
      (registration) => registration.eventId === 2 &&
        registration.status === 'confirmed'
    ).length, 2);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('frontend assets are served and all DOM IDs referenced in app.js exist in index.html', async () => {
  const indexHtml = await fs.readFile(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const appJs = await fs.readFile(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');

  const referencedIds = [...appJs.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g)]
    .map((match) => match[1]);
  assert.ok(referencedIds.length > 0);

  for (const id of referencedIds) {
    assert.ok(
      indexHtml.includes(`id="${id}"`),
      `Expected public/index.html to define element with id="${id}"`
    );
  }

  const server = createApp().listen(0);
  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const [homeRes, cssRes, jsRes, healthRes, categoriesRes] = await Promise.all([
      fetch(`${baseUrl}/`),
      fetch(`${baseUrl}/styles.css`),
      fetch(`${baseUrl}/app.js`),
      fetch(`${baseUrl}/api/health`),
      fetch(`${baseUrl}/api/categories`)
    ]);

    assert.equal(homeRes.status, 200);
    assert.equal(cssRes.status, 200);
    assert.equal(jsRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok' });
    assert.deepEqual(await categoriesRes.json(), [
      'Grands Événements',
      'Culture/Théâtre',
      'Sport',
      "Vie de l'école"
    ]);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
