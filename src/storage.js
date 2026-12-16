const fs = require('node:fs/promises');
const path = require('node:path');

const defaultDatabasePath = path.join(__dirname, '..', 'data', 'database.json');

/**
 * Crée un gestionnaire de stockage JSON local avec file d'attente séquentielle
 * pour éviter tout dépassement de jauge lors d'inscriptions simultanées.
 */
function createStorage(databasePath = defaultDatabasePath) {
  let pendingMutation = Promise.resolve();

  function getCapacity(event) {
    if (event.capacity === undefined || event.capacity === null) {
      return Infinity;
    }

    if (!Number.isSafeInteger(event.capacity) || event.capacity < 1) {
      throw new Error(`Invalid capacity for event ${event.id}.`);
    }

    return event.capacity;
  }

  function countRegistrationsByStatus(registrations, eventId) {
    let confirmedCount = 0;
    let waitlistCount = 0;

    for (const registration of registrations) {
      if (registration.eventId !== eventId) {
        continue;
      }
      if (registration.status === 'confirmed') {
        confirmedCount += 1;
      } else if (registration.status === 'waitlist') {
        waitlistCount += 1;
      }
    }

    return { confirmedCount, waitlistCount };
  }

  async function readDatabase() {
    const contents = await fs.readFile(databasePath, 'utf8');
    const database = JSON.parse(contents);

    if (!Array.isArray(database.events)) {
      throw new Error('Invalid database format: "events" must be an array.');
    }

    if (database.registrations === undefined) {
      database.registrations = [];
    } else if (!Array.isArray(database.registrations)) {
      throw new Error('Invalid database format: "registrations" must be an array.');
    }

    return database;
  }

  function mutateDatabase(mutation) {
    const operation = pendingMutation.then(async () => {
      const database = await readDatabase();
      const result = await mutation(database);
      await fs.writeFile(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8');
      return result;
    });

    pendingMutation = operation.then(() => undefined, () => undefined);
    return operation;
  }

  return {
    async getEvents() {
      const database = await readDatabase();
      return database.events.map((event) => {
        const { confirmedCount, waitlistCount } = countRegistrationsByStatus(
          database.registrations,
          event.id
        );
        return {
          ...event,
          capacity: event.capacity ?? null,
          confirmedCount,
          waitlistCount
        };
      });
    },

    createEvent(event) {
      return mutateDatabase((database) => {
        const highestId = database.events.reduce(
          (highest, current) => Math.max(highest, Number(current.id) || 0),
          0
        );
        const newEvent = {
          id: highestId + 1,
          ...event,
          capacity: event.capacity ?? null
        };
        database.events.push(newEvent);
        return newEvent;
      });
    },

    updateEvent(id, event) {
      return mutateDatabase((database) => {
        const index = database.events.findIndex((current) => current.id === id);
        if (index === -1) {
          return null;
        }

        database.events[index] = {
          ...database.events[index],
          ...event,
          capacity: event.capacity === undefined ? null : event.capacity,
          id
        };
        return database.events[index];
      });
    },

    registerEvent(eventId, { name, email }) {
      return mutateDatabase((database) => {
        const event = database.events.find((current) => current.id === eventId);
        if (!event) {
          return { kind: 'eventNotFound' };
        }

        const normalizedEmail = email.toLocaleLowerCase();
        const alreadyRegistered = database.registrations.some(
          (registration) => registration.eventId === eventId &&
            typeof registration.email === 'string' &&
            registration.email.toLocaleLowerCase() === normalizedEmail
        );
        if (alreadyRegistered) {
          return { kind: 'duplicate' };
        }

        const capacity = getCapacity(event);
        const { confirmedCount, waitlistCount } = countRegistrationsByStatus(
          database.registrations,
          eventId
        );
        const highestId = database.registrations.reduce(
          (highest, current) => Math.max(highest, Number(current.id) || 0),
          0
        );
        const status = confirmedCount < capacity ? 'confirmed' : 'waitlist';
        const registration = {
          id: highestId + 1,
          eventId,
          name,
          email,
          status,
          createdAt: new Date().toISOString()
        };
        database.registrations.push(registration);

        return {
          kind: 'created',
          registration,
          waitlistPosition: status === 'waitlist' ? waitlistCount + 1 : null
        };
      });
    },

    getEventRegistrations(eventId) {
      return readDatabase().then((database) => {
        if (!database.events.some((event) => event.id === eventId)) {
          return null;
        }

        return database.registrations
          .filter((registration) => registration.eventId === eventId)
          .sort((left, right) => left.id - right.id);
      });
    },

    unregisterEvent(eventId, email) {
      return mutateDatabase((database) => {
        const event = database.events.find((current) => current.id === eventId);
        if (!event) {
          return { kind: 'eventNotFound' };
        }

        const normalizedEmail = email.toLocaleLowerCase();
        const registrationIndex = database.registrations.findIndex(
          (registration) => registration.eventId === eventId &&
            typeof registration.email === 'string' &&
            registration.email.toLocaleLowerCase() === normalizedEmail
        );
        if (registrationIndex === -1) {
          return { kind: 'registrationNotFound' };
        }

        const [registration] = database.registrations.splice(registrationIndex, 1);
        let promoted = null;
        if (registration.status === 'confirmed') {
          const capacity = getCapacity(event);
          const { confirmedCount } = countRegistrationsByStatus(
            database.registrations,
            eventId
          );
          if (confirmedCount < capacity) {
            const nextInLine = database.registrations
              .filter((current) => current.eventId === eventId && current.status === 'waitlist')
              .sort((left, right) => left.id - right.id)[0];
            if (nextInLine) {
              nextInLine.status = 'confirmed';
              promoted = nextInLine;
            }
          }
        }

        return { kind: 'deleted', registration, promoted };
      });
    },

    deleteEvent(id) {
      return mutateDatabase((database) => {
        const index = database.events.findIndex((current) => current.id === id);
        if (index === -1) {
          return null;
        }

        const [event] = database.events.splice(index, 1);
        const existingRegistrationCount = database.registrations.length;
        database.registrations = database.registrations.filter(
          (registration) => registration.eventId !== id
        );

        return {
          event,
          deletedRegistrations: existingRegistrationCount - database.registrations.length
        };
      });
    }
  };
}

module.exports = { createStorage };
