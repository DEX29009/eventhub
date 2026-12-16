const state = {
  events: [],
  search: '',
  category: '',
  currentRegistrations: [],
  currentRegistrationsEventTitle: ''
};

const dom = {
  eventsGrid: document.getElementById('events-grid'),
  emptyState: document.getElementById('empty-state'),
  resultsSummary: document.getElementById('results-summary'),
  searchInput: document.getElementById('search-input'),
  categoryFilters: document.getElementById('category-filters'),
  toastRegion: document.getElementById('toast-region'),
  openCreateBtn: document.getElementById('open-create-btn'),

  registerDialog: document.getElementById('register-dialog'),
  registerDialogTitle: document.getElementById('register-dialog-title'),
  registerEventSummary: document.getElementById('register-event-summary'),
  registerWaitlistNotice: document.getElementById('register-waitlist-notice'),
  registerForm: document.getElementById('register-form'),
  registerEventId: document.getElementById('register-event-id'),
  registerMode: document.getElementById('register-mode'),
  registerNameGroup: document.getElementById('register-name-group'),
  participantName: document.getElementById('participant-name'),
  participantEmail: document.getElementById('participant-email'),
  registerServerError: document.getElementById('register-server-error'),
  registerSubmitBtn: document.getElementById('register-submit-btn'),

  eventDialog: document.getElementById('event-dialog'),
  eventDialogTitle: document.getElementById('event-dialog-title'),
  eventForm: document.getElementById('event-form'),
  eventId: document.getElementById('event-id'),
  eventTitle: document.getElementById('event-title'),
  eventDescription: document.getElementById('event-description'),
  eventDate: document.getElementById('event-date'),
  eventTime: document.getElementById('event-time'),
  eventLocation: document.getElementById('event-location'),
  eventCategory: document.getElementById('event-category'),
  eventCapacity: document.getElementById('event-capacity'),
  eventOrgCode: document.getElementById('event-org-code'),
  eventServerError: document.getElementById('event-server-error'),
  eventSubmitBtn: document.getElementById('event-submit-btn'),

  deleteDialog: document.getElementById('delete-dialog'),
  deleteEventSummary: document.getElementById('delete-event-summary'),
  deleteForm: document.getElementById('delete-form'),
  deleteEventId: document.getElementById('delete-event-id'),
  deleteOrgCode: document.getElementById('delete-org-code'),
  deleteServerError: document.getElementById('delete-server-error'),

  registrationsDialog: document.getElementById('registrations-dialog'),
  registrationsEventSummary: document.getElementById('registrations-event-summary'),
  registrationsAuthForm: document.getElementById('registrations-auth-form'),
  registrationsEventId: document.getElementById('registrations-event-id'),
  registrationsOrgCode: document.getElementById('registrations-org-code'),
  registrationsServerError: document.getElementById('registrations-server-error'),
  registrationsContent: document.getElementById('registrations-content'),
  registrationsStats: document.getElementById('registrations-stats'),
  registrationsTbody: document.getElementById('registrations-tbody'),
  exportCsvBtn: document.getElementById('export-csv-btn')
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  dom.toastRegion.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4500);
}

function setServerError(element, message) {
  if (!message) {
    element.textContent = '';
    element.hidden = true;
    return;
  }
  element.textContent = message;
  element.hidden = false;
}

function formatFrenchDate(dateString) {
  const parsed = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateString;
  }
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(parsed);
}

function getCountdownBadge(dateString) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { label: '', isToday: false };
  }

  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return { label: "Aujourd'hui", isToday: true };
  if (diffDays === 1) return { label: 'Demain', isToday: true };
  if (diffDays > 1) return { label: `Dans ${diffDays} jours`, isToday: false };
  return { label: 'Passé', isToday: false };
}

function setupDialogDismissFallbacks() {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (event, dialog) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (event) => {
        pressedOutside = isOutside(event, dialog);
      });
      dialog.addEventListener('pointerup', (event) => {
        if (pressedOutside && isOutside(event, dialog)) {
          dialog.close();
        }
      });
    });
  }

  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.dataset.closeDialog);
      dialog?.close();
    });
  });
}

function setupValidationSync() {
  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const syncControl = (el) => {
    if (!el.matches?.('input, select, textarea')) return;
    if (el.validity.valid) {
      el.classList.remove('user-invalid-fallback');
    }
    const invalid = !el.validity.valid &&
      (el.matches(':user-invalid') || el.classList.contains('user-invalid-fallback'));
    el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    linkError(el, invalid);
  };

  document.querySelectorAll('input, select, textarea').forEach(syncControl);
  document.addEventListener('blur', (e) => syncControl(e.target), true);
  document.addEventListener('input', (e) => {
    if (e.target.hasAttribute('aria-invalid')) syncControl(e.target);
  });
  document.addEventListener('change', (e) => syncControl(e.target), true);
  document.addEventListener('invalid', (e) => {
    e.target.classList.add('user-invalid-fallback');
    syncControl(e.target);
  }, true);
  document.addEventListener('reset', (e) => {
    setTimeout(() => {
      [...e.target.elements].forEach((el) => {
        el.classList.remove('user-invalid-fallback');
        syncControl(el);
      });
    });
  }, true);
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(data.details) ? ` (${data.details.join(' ')})` : '';
    throw new Error((data.error || 'Une erreur est survenue.') + details);
  }
  return data;
}

async function loadEvents() {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set('search', state.search.trim());
  if (state.category) params.set('category', state.category);

  const queryString = params.toString();
  const url = queryString ? `/api/events?${queryString}` : '/api/events';

  try {
    state.events = await fetchJson(url);
    renderEvents();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderCapacityBlock(event) {
  const confirmed = event.confirmedCount ?? 0;
  const waitlist = event.waitlistCount ?? 0;

  if (event.capacity === null || event.capacity === undefined) {
    return `
      <div class="capacity-box">
        <div class="capacity-header">
          <span>Places : Illimité</span>
          <span class="capacity-status-ok">${confirmed} inscrit${confirmed > 1 ? 's' : ''}</span>
        </div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width: 100%"></div>
        </div>
      </div>
    `;
  }

  const ratio = Math.min(100, Math.round((confirmed / event.capacity) * 100));
  const isFull = confirmed >= event.capacity;
  const statusText = isFull
    ? `Complet${waitlist > 0 ? ` • ${waitlist} en attente` : ''}`
    : `${event.capacity - confirmed} restante${event.capacity - confirmed > 1 ? 's' : ''}`;

  return `
    <div class="capacity-box">
      <div class="capacity-header">
        <span>${confirmed} / ${event.capacity} places</span>
        <span class="${isFull ? 'capacity-status-full' : 'capacity-status-ok'}">${statusText}</span>
      </div>
      <div class="progress-track" aria-hidden="true">
        <div class="progress-fill ${isFull ? 'is-full' : ''}" style="width: ${ratio}%"></div>
      </div>
    </div>
  `;
}

function renderEvents() {
  const count = state.events.length;
  dom.resultsSummary.textContent = `${count} événement${count > 1 ? 's' : ''} affiché${count > 1 ? 's' : ''}`;

  if (count === 0) {
    dom.eventsGrid.innerHTML = '';
    dom.emptyState.hidden = false;
    return;
  }

  dom.emptyState.hidden = true;
  dom.eventsGrid.innerHTML = state.events
    .map((event) => {
      const countdown = getCountdownBadge(event.date);
      const isFull = event.capacity !== null && (event.confirmedCount ?? 0) >= event.capacity;
      const registerLabel = isFull ? 'Rejoindre la file' : "S'inscrire en 1 clic";

      return `
        <article class="event-card" data-event-id="${event.id}">
          <div class="card-top">
            <span class="badge badge-category">${escapeHtml(event.category)}</span>
            ${countdown.label ? `<span class="badge badge-countdown ${countdown.isToday ? 'is-today' : ''}">${escapeHtml(countdown.label)}</span>` : ''}
          </div>

          <div>
            <h2 class="card-title">${escapeHtml(event.title)}</h2>
            <p class="card-description">${escapeHtml(event.description)}</p>
          </div>

          <ul class="card-meta">
            <li><strong>Date :</strong> ${escapeHtml(formatFrenchDate(event.date))} à ${escapeHtml(event.time || '--:--')}</li>
            <li><strong>Lieu :</strong> ${escapeHtml(event.location)}</li>
          </ul>

          ${renderCapacityBlock(event)}

          <div class="card-actions">
            <button type="button" class="btn btn-primary" data-action="register" data-id="${event.id}">
              ${registerLabel}
            </button>
            <button type="button" class="btn btn-secondary" data-action="unregister" data-id="${event.id}">
              Se désinscrire
            </button>
          </div>

          <div class="card-org-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="registrations" data-id="${event.id}">
              Inscrits
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${event.id}">
              Modifier
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="delete" data-id="${event.id}">
              Supprimer
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function openRegisterModal(event, mode) {
  dom.registerForm.reset();
  setServerError(dom.registerServerError, '');

  dom.registerEventId.value = String(event.id);
  dom.registerMode.value = mode;
  dom.registerEventSummary.textContent = `${event.title} — ${formatFrenchDate(event.date)} à ${event.time || '--:--'} (${event.location})`;

  const savedName = sessionStorage.getItem('eventhub_name') || '';
  const savedEmail = sessionStorage.getItem('eventhub_email') || '';

  if (mode === 'register') {
    const isFull = event.capacity !== null && (event.confirmedCount ?? 0) >= event.capacity;
    dom.registerDialogTitle.textContent = isFull
      ? "S'inscrire en file d'attente"
      : "S'inscrire à l'événement";
    dom.registerWaitlistNotice.hidden = !isFull;
    dom.registerNameGroup.hidden = false;
    dom.participantName.required = true;
    dom.participantName.value = savedName;
    dom.participantEmail.value = savedEmail;
    dom.registerSubmitBtn.textContent = isFull ? 'Rejoindre la file' : "Confirmer l'inscription";
    dom.registerSubmitBtn.className = 'btn btn-primary';
  } else {
    dom.registerDialogTitle.textContent = "Se désinscrire de l'événement";
    dom.registerWaitlistNotice.hidden = true;
    dom.registerNameGroup.hidden = true;
    dom.participantName.required = false;
    dom.participantEmail.value = savedEmail;
    dom.registerSubmitBtn.textContent = 'Confirmer la désinscription';
    dom.registerSubmitBtn.className = 'btn btn-danger';
  }

  dom.registerDialog.showModal();
}

function openCreateEventModal() {
  dom.eventForm.reset();
  setServerError(dom.eventServerError, '');
  dom.eventId.value = '';
  dom.eventDialogTitle.textContent = 'Créer un événement';
  dom.eventSubmitBtn.textContent = "Publier l'événement";
  dom.eventDialog.showModal();
}

function openEditEventModal(event) {
  dom.eventForm.reset();
  setServerError(dom.eventServerError, '');
  dom.eventId.value = String(event.id);
  dom.eventDialogTitle.textContent = "Modifier l'événement";
  dom.eventSubmitBtn.textContent = 'Enregistrer les modifications';

  dom.eventTitle.value = event.title || '';
  dom.eventDescription.value = event.description || '';
  dom.eventDate.value = event.date || '';
  dom.eventTime.value = event.time || '';
  dom.eventLocation.value = event.location || '';
  dom.eventCategory.value = event.category || '';
  dom.eventCapacity.value = event.capacity ?? '';
  dom.eventDialog.showModal();
}

function openDeleteEventModal(event) {
  dom.deleteForm.reset();
  setServerError(dom.deleteServerError, '');
  dom.deleteEventId.value = String(event.id);
  dom.deleteEventSummary.textContent = `Voulez-vous supprimer « ${event.title} » et toutes ses inscriptions ?`;
  dom.deleteDialog.showModal();
}

function openRegistrationsModal(event) {
  dom.registrationsAuthForm.reset();
  setServerError(dom.registrationsServerError, '');
  dom.registrationsEventId.value = String(event.id);
  dom.registrationsEventSummary.textContent = `${event.title} — ${formatFrenchDate(event.date)} à ${event.time || '--:--'}`;
  dom.registrationsContent.hidden = true;
  dom.registrationsTbody.innerHTML = '';
  state.currentRegistrations = [];
  state.currentRegistrationsEventTitle = event.title;
  dom.registrationsDialog.showModal();
}

async function handleRegisterSubmit(event) {
  event.preventDefault();
  setServerError(dom.registerServerError, '');

  if (!dom.registerForm.checkValidity()) {
    dom.registerForm.querySelector(':invalid')?.focus();
    return;
  }

  const eventId = dom.registerEventId.value;
  const mode = dom.registerMode.value;
  const name = dom.participantName.value.trim();
  const email = dom.participantEmail.value.trim();

  try {
    if (mode === 'register') {
      sessionStorage.setItem('eventhub_name', name);
      sessionStorage.setItem('eventhub_email', email);

      const created = await fetchJson(`/api/events/${eventId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email })
      });

      dom.registerDialog.close();
      if (created.status === 'waitlist') {
        showToast(`Événement complet : vous êtes en file d'attente (position ${created.waitlistPosition}).`, 'warning');
      } else {
        showToast('Inscription confirmée avec succès !', 'success');
      }
    } else {
      sessionStorage.setItem('eventhub_email', email);

      const result = await fetchJson(`/api/events/${eventId}/register`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      dom.registerDialog.close();
      if (result.promoted) {
        showToast(`Désinscription effectuée. ${result.promoted.name} a été promu(e) depuis la file d'attente !`, 'success');
      } else {
        showToast('Désinscription effectuée.', 'success');
      }
    }

    await loadEvents();
  } catch (error) {
    setServerError(dom.registerServerError, error.message);
  }
}

async function handleEventSubmit(event) {
  event.preventDefault();
  setServerError(dom.eventServerError, '');

  if (!dom.eventForm.checkValidity()) {
    dom.eventForm.querySelector(':invalid')?.focus();
    return;
  }

  const id = dom.eventId.value;
  const rawCapacity = dom.eventCapacity.value.trim();
  const payload = {
    title: dom.eventTitle.value.trim(),
    description: dom.eventDescription.value.trim(),
    date: dom.eventDate.value,
    time: dom.eventTime.value,
    location: dom.eventLocation.value.trim(),
    category: dom.eventCategory.value,
    capacity: rawCapacity === '' ? null : Number(rawCapacity),
    organizerCode: dom.eventOrgCode.value
  };

  try {
    if (id) {
      await fetchJson(`/api/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      showToast('Événement modifié avec succès.', 'success');
    } else {
      await fetchJson('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      showToast('Événement publié avec succès.', 'success');
    }

    dom.eventDialog.close();
    await loadEvents();
  } catch (error) {
    setServerError(dom.eventServerError, error.message);
  }
}

async function handleDeleteSubmit(event) {
  event.preventDefault();
  setServerError(dom.deleteServerError, '');

  if (!dom.deleteForm.checkValidity()) {
    dom.deleteForm.querySelector(':invalid')?.focus();
    return;
  }

  const id = dom.deleteEventId.value;
  const code = dom.deleteOrgCode.value;

  try {
    await fetchJson(`/api/events/${id}`, {
      method: 'DELETE',
      headers: {
        'X-Organizer-Code': code
      }
    });

    dom.deleteDialog.close();
    showToast('Événement supprimé.', 'success');
    await loadEvents();
  } catch (error) {
    setServerError(dom.deleteServerError, error.message);
  }
}

async function handleRegistrationsFetch(event) {
  event.preventDefault();
  setServerError(dom.registrationsServerError, '');

  if (!dom.registrationsAuthForm.checkValidity()) {
    dom.registrationsAuthForm.querySelector(':invalid')?.focus();
    return;
  }

  const id = dom.registrationsEventId.value;
  const code = dom.registrationsOrgCode.value;

  try {
    const registrations = await fetchJson(`/api/events/${id}/registrations`, {
      headers: { 'X-Organizer-Code': code }
    });

    state.currentRegistrations = registrations;
    const confirmed = registrations.filter((r) => r.status === 'confirmed').length;
    const waitlist = registrations.filter((r) => r.status === 'waitlist').length;
    dom.registrationsStats.textContent = `${confirmed} confirmé(s) • ${waitlist} en file d'attente`;

    if (registrations.length === 0) {
      dom.registrationsTbody.innerHTML = '<tr><td colspan="4">Aucun inscrit pour le moment.</td></tr>';
    } else {
      dom.registrationsTbody.innerHTML = registrations
        .map((registration, index) => {
          const isConfirmed = registration.status === 'confirmed';
          return `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHtml(registration.name || '—')}</td>
              <td>${escapeHtml(registration.email)}</td>
              <td>
                <span class="status-pill ${isConfirmed ? 'status-confirmed' : 'status-waitlist'}">
                  ${isConfirmed ? 'Confirmé' : "File d'attente"}
                </span>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    dom.registrationsContent.hidden = false;
  } catch (error) {
    dom.registrationsContent.hidden = true;
    setServerError(dom.registrationsServerError, error.message);
  }
}

function exportRegistrationsCsv() {
  if (state.currentRegistrations.length === 0) {
    showToast('Aucune inscription à exporter.', 'warning');
    return;
  }

  const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Numero', 'Nom', 'Email', 'Statut', 'DateInscription'].join(';'),
    ...state.currentRegistrations.map((reg, index) => [
      index + 1,
      escapeCsv(reg.name || ''),
      escapeCsv(reg.email),
      escapeCsv(reg.status === 'confirmed' ? 'Confirmé' : "File d'attente"),
      escapeCsv(reg.createdAt || '')
    ].join(';'))
  ];

  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = state.currentRegistrationsEventTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'evenement';
  link.href = url;
  link.download = `inscrits-${safeTitle}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  let searchTimer;
  dom.searchInput.addEventListener('input', () => {
    state.search = dom.searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadEvents, 180);
  });

  dom.categoryFilters.addEventListener('click', (event) => {
    const button = event.target.closest('.filter-chip');
    if (!button) return;

    dom.categoryFilters.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.classList.remove('is-active');
    });
    button.classList.add('is-active');
    state.category = button.dataset.category || '';
    loadEvents();
  });

  dom.openCreateBtn.addEventListener('click', openCreateEventModal);

  dom.eventsGrid.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const id = Number(button.dataset.id);
    const targetEvent = state.events.find((item) => item.id === id);
    if (!targetEvent) return;

    const action = button.dataset.action;
    if (action === 'register') openRegisterModal(targetEvent, 'register');
    else if (action === 'unregister') openRegisterModal(targetEvent, 'unregister');
    else if (action === 'edit') openEditEventModal(targetEvent);
    else if (action === 'delete') openDeleteEventModal(targetEvent);
    else if (action === 'registrations') openRegistrationsModal(targetEvent);
  });

  dom.registerForm.addEventListener('submit', handleRegisterSubmit);
  dom.eventForm.addEventListener('submit', handleEventSubmit);
  dom.deleteForm.addEventListener('submit', handleDeleteSubmit);
  dom.registrationsAuthForm.addEventListener('submit', handleRegistrationsFetch);
  dom.exportCsvBtn.addEventListener('click', exportRegistrationsCsv);
}

setupDialogDismissFallbacks();
setupValidationSync();
bindEvents();
loadEvents();
