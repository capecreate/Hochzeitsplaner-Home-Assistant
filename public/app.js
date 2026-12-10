import { createSeating } from './seating.js';
import { validAssignments } from './seating-model.mjs';
import { prepareGuests, readGuestFile } from './guest-import.mjs';
import { createBudget } from './budget.js';
import { invoiceBalance } from './budget-model.mjs';
import { cardFields, cardText } from './cards.mjs';
import { makeIllustratedTemplate, posterFields, profileFields, saveDateFormats, sectionFields, stationeryArtSheets, stationeryFormats, stationerySeries,
  styleDescriptions, templateFormats } from './design-templates.mjs';
import { alignElement, emblemOverlapsContent, layerIndex, transformElement } from './design-editor.mjs';
import { defaultStyle, emblemMarkup, emblemPositions, emblems, fonts } from './wedding-style.mjs';
import { archiveZip, documentBytes } from './archive.mjs';
import { confirmedMenus, filterGuests } from './guest-responses.mjs';
import { addSuggestions, availableSuggestions, timelySuggestions } from './checklist.mjs';
import { createWeddingDay, emptyWeddingDay } from './wedding-day.mjs';
import { createSchedule, orderEvents } from './schedule.mjs';
import { createEventPrep } from './event-prep.mjs';
import { createGuestLinks } from './guest-links.mjs';
import { localId as uid } from './local-id.mjs';

if (window.parent !== window) document.documentElement.classList.add('embedded');

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const status = document.querySelector('#status');
const navToggle = document.querySelector('.nav-toggle');
const sidebar = document.querySelector('.sidebar');
const skipLink = document.querySelector('.skip-link');
const pages = { overview: 'Heute', planning: 'Planung', guests: 'Gäste', seating: 'Sitzplanung', schedule: 'Tagesablauf', 'wedding-day': 'Hochzeitstag', contacts: 'Kontaktblatt', setup: 'Deko & Aufbau', tasks: 'Checkliste', documents: 'Dokumente', budget: 'Budget', designs: 'Gestaltung', settings: 'Einstellungen' };
const planningPages = ['tasks', 'budget', 'documents', 'wedding-day', 'schedule', 'contacts', 'setup'];
const guestPages = ['guests', 'seating'];
const groups = { day: 'Tagesgast', evening: 'Abendgast' };
const responses = { pending: 'Offen', yes: 'Zugesagt', no: 'Abgesagt' };
const formats = { a5: 'A5', a4: 'A4', a1: 'A1', ...saveDateFormats, card: 'Tischkarte (85 × 55 mm)', section: 'Sektionsschild (A4 quer)', poster: 'A1-Platzübersicht', menu: 'Menükarte (A5)', timeline: 'Ablaufkarte (A5)' };
const printSizes = { a5: '148mm 210mm', a4: '210mm 297mm', a1: '594mm 841mm', 'save-date': '105mm 148mm',
  'save-date-mobile': '108mm 135mm', card: '85mm 55mm', section: '297mm 210mm', menu: '148mm 210mm', timeline: '148mm 210mm' };
const html = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const api = (path, options) => fetch(new URL('./api/' + path, import.meta.url), options);
const todayFormat = value => value ? new Date(value + 'T12:00:00').toLocaleDateString('de-AT') : '';
const button = (label, action, css = '') => '<button type="button" class="' + css + '" data-action="' + action + '">' + label + '</button>';
const input = (label, name, value = '', type = 'text', attrs = '') => '<label>' + label + '<input name="' + name + '" type="' + type + '" value="' + html(value) + '" ' + attrs + '></label>';
const select = (label, name, entries, value) => '<label>' + label + '<select name="' + name + '">' +
  Object.entries(entries).map(([key, text]) => '<option value="' + html(key) + '"' + (key === value ? ' selected' : '') + '>' + html(text) + '</option>').join('') + '</select></label>';
const intro = (title, description) => '<div class="intro"><h1>' + title + '</h1><p class="muted">' + description + '</p></div>';
let state;
let draft;
let selected;
let filter = '';
let group = '';
let noticeTimer;
let saving = false;
let demo = false;
let realState;
let changingMode = false;
let responseFilter = '';
let galleryFormat = 'a5';

let stationeryChoice = 'botanisch';
let draftTimer;
let focusGuestSearch = false;
const draftStorageKey = 'hochzeitsplaner:zwischenstand';
const recentDesignKey = 'hochzeitsplaner:letzter-entwurf';
function trackDesign(id) {
  if (demo) return;
  try { sessionStorage.setItem(recentDesignKey, id); }
  catch { /* Der Browser kann den Tab-Speicher sperren. */ }
}
function recoverableDraft() {
  try { return JSON.parse(sessionStorage.getItem(draftStorageKey)); }
  catch { return null; }
}
function persistDraft() {
  if (demo || !draft) return;
  const saved = state.designs.find(item => item.id === draft.id);
  try {
    if (JSON.stringify(saved) === JSON.stringify(draft)) sessionStorage.removeItem(draftStorageKey);
    else sessionStorage.setItem(draftStorageKey, JSON.stringify({ model: draft, revision: state.revision }));
    const indicator = main.querySelector('#draft-status');
    if (indicator) indicator.textContent = saved && JSON.stringify(saved) === JSON.stringify(draft) ?
      'Gespeichert' : 'Zwischenstand in diesem Tab gesichert';
  } catch {
    const indicator = main.querySelector('#draft-status');
    if (indicator) indicator.textContent = 'Zwischenstand nicht verfügbar. Bitte Entwurf speichern.';
  }
}
function queueDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(persistDraft, 400);
}
function clearDraftBackup(id) {
  try {
    if (recoverableDraft()?.model?.id === id) sessionStorage.removeItem(draftStorageKey);
  } catch { /* Der Browser kann den Tab-Speicher sperren. */ }
}


const undoStack = [];
let pointerEdit;
let fieldEdit;
const seating = createSeating({ getState: () => state, html, button, input, select, intro, modal, save, update, render, print: printSheet, board });
const budget = createBudget({ getState: () => state, html, button, input, select, intro, modal, save, update, todayFormat });
const schedule = createSchedule({ getState: () => state, html, button, input, intro, modal, save, update, remove, print: printSheet, todayFormat });
const weddingDay = createWeddingDay({ getState: () => state, html, button, input, select, intro, modal, save, print: printSheet, todayFormat });
const prep = createEventPrep({ getState: () => state, html, button, input, intro, modal, save, update, remove, print: printSheet, todayFormat, render });
const guestLinks = createGuestLinks({ getState: () => state, html, button, input, modal, save, uid,
  request: () => api('guest-link', { method: 'POST', headers: { 'X-Wedding-Request': '1' } }) });

function reconcileSeating(next) {
  for (const plan of next.seating) plan.assignments = validAssignments(plan, next.guests);
}

function notice(message) {
  status.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { status.textContent = ''; }, 6500);
}

async function save(change, message = 'Gespeichert.') {
  if (saving || changingMode) throw new Error('Ein Vorgang läuft bereits.');
  saving = true;
  try {
    const candidate = structuredClone(state);
    change(candidate);
    if (demo) {
      state = candidate;
      notice('Im Muster geändert.');
      return;
    }
    const response = await api('state', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Wedding-Request': '1' }, body: JSON.stringify(candidate),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || (response.status === 413 ? 'Der lokale Speicher ist zu groß. Entferne nicht benötigte Dateien.' : 'Speichern fehlgeschlagen.'));
    }
    state = await response.json();
    notice(message);
  } finally { saving = false; }
}

function modal(title, fields, submit, label = 'Speichern') {
  dialog.innerHTML = '<form class="stack"><h2 id="dialog-title">' + html(title) + '</h2>' + fields +
    '<p class="muted" role="alert"></p><div class="actions"><button class="primary">' + label +
    '</button><button type="button" data-action="close">Abbrechen</button></div></form>';
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = form.querySelector('button.primary');
    if (submitButton.disabled) return;
    submitButton.disabled = true;
    if (label === 'PDF speichern') submitButton.textContent = 'PDF wird erstellt …';
    try {
      const afterClose = await submit(new FormData(form));
      dialog.close();
      render();
      if (typeof afterClose === 'function') await afterClose();
    }
    catch (error) { form.querySelector('[role=alert]').textContent = error.message; }
    finally { submitButton.disabled = false; submitButton.textContent = label; }
  };
  dialog.showModal();
}

function update(list, item) {
  const index = list.findIndex(entry => entry.id === item.id);
  if (index < 0) list.push(item);
  else list[index] = item;
}

function remove(key, id, label) {
  modal('Eintrag löschen', '<p>' + html(label) + ' wird entfernt.</p>', () => save(next => {
    next[key] = next[key].filter(entry => entry.id !== id);
    if (key === 'guests') {
      reconcileSeating(next);
      next.guestPortal.invitations = next.guestPortal.invitations.filter(invitation => !invitation.guests.includes(id));
    }
    if (key === 'designs') {
      for (const item of next.setup) item.designs = item.designs.filter(design => design !== id);
    }
    if (key === 'documents') {
      next.tasks.forEach(task => { task.documents = task.documents.filter(doc => doc !== id); });
      for (const entry of [...next.budget.offers, ...next.budget.invoices]) {
        if (entry.document === id) entry.document = '';
        if (entry.documents) entry.documents = entry.documents.filter(document => document !== id);
      }
    }
  }, 'Gelöscht.'), 'Löschen');
}

function overview() {
  const p = state.profile;
  const open = state.tasks.filter(t => !t.done);
  const bills = state.budget.invoices.filter(i => i.due && invoiceBalance(i, state.budget.payments) > 0)
    .map(i => ({ title: i.title, due: i.due, link: '#budget' }));
  const due = [...open.filter(t => t.due).map(t => ({ ...t, link: '#tasks' })), ...bills]
    .sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
  const day = state.guests.filter(g => g.group === 'day').length;
  const pending = state.guests.filter(g => (g.rsvp ?? 'pending') === 'pending').length;
  const cateringDue = state.weddingDay.cateringDue;
  const saveDateDraft = state.designs.some(d => Object.hasOwn(saveDateFormats, d.format));
  const suggestSending = availableSuggestions(state.tasks).some(([key]) => key === 'save-the-date');
  const ideas = [
    cateringDue && pending ? { label: 'Offene Rückmeldungen prüfen', action: 'open-pending-guests',
      detail: pending + ' offen · Catering-Meldefrist ' + todayFormat(cateringDue) } : null,
    p.date && !saveDateDraft && !state.tasks.some(t => t.suggestion === 'save-the-date' && t.done) ?
      { label: 'Save-the-Date gestalten', action: 'open-save-date', detail: 'Das Hochzeitsdatum steht fest.' } : null,
    p.date && saveDateDraft && suggestSending ?
      { label: 'Aufgabe übernehmen', action: 'suggest-save-date', detail: 'Save-the-Date prüfen und verschicken.' } : null,
  ].filter(Boolean);
  return '<section class="hero"><div><p class="date">Hochzeit · ' + html(p.date ? todayFormat(p.date) : p.year) +
    '</p><h1>' + html(p.names) + '</h1><p>' + html(p.venue) +
    '</p><a class="button primary" href="#planning">Planung öffnen</a></div></section>' +
    '<section class="card stack"><h2>Schnellzugriff</h2><div class="actions">' +
    button('Gast suchen', 'quick-guest') + button('Aufgabe abhaken', 'quick-task') +
    button('Entwurf fortsetzen', 'quick-design') + button('Nächste Frist öffnen', 'next-deadline') + '</div></section>' +
    (ideas.length ? '<section class="card stack"><h2>Als Nächstes</h2>' + ideas.map(idea =>
      '<div class="row"><p>' + html(idea.detail) + '</p>' + button(idea.label, idea.action) + '</div>').join('') + '</section>' : '') +
    '<div class="stats">' + [['Tagesgäste', day], ['Abendgäste', state.guests.length - day]]
      .map(([label, count]) => '<div class="card stat"><span class="muted">' + label + '</span><strong>' + count + '</strong></div>').join('') +
    '<a class="card stat stat-link" href="#tasks"><span>Offene Aufgaben <span aria-hidden="true">→</span></span><strong>' + open.length + '</strong></a>' +
    '</div><div class="panels"><section class="card"><div class="bar"><h2>Nächste Fristen</h2><a href="#tasks">Checkliste</a></div>' +
    (due.length ? due.map(t => '<div class="row"><div><a href="' + t.link + '">' + html(t.title) + '</a></div><span class="pill">' + todayFormat(t.due) + '</span></div>').join('') :
      '<p class="muted">Noch keine offenen Aufgaben oder Rechnungen mit Fälligkeit.</p>') +
    '</section><section class="card stack"><h2>Gestaltung</h2><p class="muted">Einladungen, Tischkarten und Schilder entwerfen.</p>' +
    '<div><a class="button" href="#designs">Zum Designstudio <span aria-hidden="true">→</span></a></div></section></div>';
}

function planning() {
  const links = items => items.map(page => '<a class="button" href="#' + page + '">' + html(pages[page]) + '</a>').join('');
  const bills = state.budget.invoices.filter(i => i.due && invoiceBalance(i, state.budget.payments) > 0)
    .sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3);
  return intro('Planung', 'Aufgaben, Unterlagen und die Vorbereitung für euren Hochzeitstag.') +
    '<section class="card stack"><h2>Handlungsbedarf</h2><div class="actions">' +
    button('Nächste Frist öffnen', 'next-deadline') +
    (state.guests.some(g => !g.rsvp || g.rsvp === 'pending') ? button('Offene Rückmeldungen prüfen', 'open-pending-guests') : '') +
    '<a class="button" href="#wedding-day">Catering und Location bestätigen</a></div>' +
    bills.map(bill => '<div class="row"><span>' + html(todayFormat(bill.due)) + '</span>' +
      button(html(bill.title), 'budget-invoice:' + bill.id) + '</div>').join('') + '</section>' +
    '<div class="panels"><section class="card stack"><h2>Vorbereitung</h2><div class="actions">' +
    links(planningPages.slice(0, 3)) + '</div></section><section class="card stack"><h2>Hochzeitstag</h2><div class="actions">' +
    links(planningPages.slice(3)) + '</div></section></div>';
}

function guestRows() {
  const list = filterGuests(state.guests, filter, group, responseFilter);
  return list.length ? list.map(g => '<div class="row"><div><strong>' + html(g.name) +
    '</strong>' + (g.household ? '<small class="muted">' + html(g.household) + '</small>' : '') + '</div><span class="pill ' + g.group + '">' +
    groups[g.group] + '</span><span class="pill">' + responses[g.rsvp ?? 'pending'] + '</span>' +
    (g.menu ? '<span class="pill">' + html(g.menu) + '</span>' : '') + button('Bearbeiten', 'guest:' + g.id) +
    (state.seating.length ? button('Platz ansehen oder zuweisen', 'seat-assign:' + g.id) :
      '<a class="button" href="#seating">Sitzplan anlegen</a>') +
    button('Löschen', 'del-guest:' + g.id) + '</div>').join('') :
    '<p class="muted">' + (state.guests.length ? 'Keine passenden Gäste gefunden.' : 'Noch keine Gäste erfasst.') + '</p>';
}

function guests() {
  const counts = Object.keys(responses).map(key => {
    const count = state.guests.filter(guest => (guest.rsvp ?? 'pending') === key).length;
    return '<span class="pill">' + responses[key] + ' · ' + count + '</span>';
  }).join('');
  return intro('Gäste', 'Tagesgäste, Abendgäste und gemeinsame Haushalte im Überblick.') +
    '<section class="card"><div class="bar">' +
    input('Name oder Haushalt suchen', 'guest-search', filter, 'search') +
    select('Alle oder nach Gruppe filtern', 'guest-group', { '': 'Alle Gäste', ...groups }, group) +
    select('Rückmeldung filtern', 'guest-response', { '': 'Alle Rückmeldungen', ...responses }, responseFilter) +
    '<div class="actions">' + (demo ? '' : button('Liste aktualisieren', 'guests-refresh')) + button('Excel importieren', 'guest-import') +
    button('Gast hinzufügen', 'guest', 'primary') + '</div></div>' +
    '<p class="muted import-hint">(Erste Zeile: Name | Gruppe | Haushalt. Gruppe: Tagesgast oder Abendgast. Haushalt optional.)</p>' +
    '<div class="bar"><div class="actions" aria-label="Rückmeldungen">' + counts + '</div>' +
    (state.guests.some(guest => guest.rsvp === 'yes') ? button('Menüübersicht', 'guest-menu-summary') : '') + '</div>' +
    '<div id="guest-rows">' + guestRows() + '</div></section>' + (demo ? '' : guestLinks.view());
}

function importGuests() {
  modal('Excel-Datei importieren',
    '<p class="muted">(Erste Zeile im ersten Blatt: Name | Gruppe | Haushalt. Pro Zeile eine Person. Gruppe: Tagesgast oder Abendgast. Haushalt optional.)</p>' +
    '<label>Excel (.xlsx) oder CSV UTF-8<input name="guest-file" type="file" accept=".xlsx,.csv" required></label>' +
    '<div>' + button('CSV-Vorlage herunterladen', 'guest-template') + '</div>',
    async form => {
      const rows = await readGuestFile(form.get('guest-file'));
      const result = prepareGuests(rows, state.guests);
      if (result.errors.length) throw new Error('Bitte korrigiere diese Zeilen: ' + result.errors.slice(0, 15).join(', ') +
        (result.errors.length > 15 ? ' …' : '') + '. Name und gültige Gruppe sind Pflicht.');
      if (!result.guests.length) throw new Error(result.skipped ? 'Alle Gäste sind bereits in der Liste.' : 'Die Datei enthält keine Gäste.');
      return () => modal('Import prüfen', '<p>' + result.guests.length + ' neue Gäste · ' + result.skipped +
        ' Duplikate übersprungen (gleicher Name und Haushalt).</p><ul class="import-preview">' +
        result.guests.map(g => '<li>' + html(g.name) + ' · ' + groups[g.group] +
          (g.household ? ' · ' + html(g.household) : '') + '</li>').join('') + '</ul>',
      () => save(next => {
        const fresh = prepareGuests(rows, next.guests).guests;
        if (next.guests.length + fresh.length > 2000) throw new Error('Die Gästeliste darf höchstens 2.000 Einträge enthalten.');
        next.guests.push(...fresh.map(g => ({ ...g, id: uid() })));
        group = '';
        filter = '';
        responseFilter = '';
      }, 'Gäste importiert.'), 'Gäste importieren');
    }, 'Vorschau anzeigen');
}

function guestForm(g = { id: uid(), name: '', household: '', group: 'day' }) {
  const households = [...new Set(state.guests.map(entry => entry.household).filter(Boolean))].sort();
  modal(g.name ? 'Gast bearbeiten' : 'Gast hinzufügen',
    input('Vollständiger Name', 'name', g.name, 'text', 'required maxlength="160"') +
    input('Haushalt (optional)', 'household', g.household, 'text', 'maxlength="160" list="households"') +
    '<datalist id="households">' + households.map(name => '<option value="' + html(name) + '"></option>').join('') + '</datalist>' +
    select('Gästegruppe', 'group', groups, g.group) +
    select('Rückmeldung', 'rsvp', responses, g.rsvp ?? 'pending') +
    input('Menüwunsch (optional)', 'menu', g.menu, 'text', 'maxlength="160" placeholder="z. B. vegetarisch"') +
    (state.seating.some(plan => plan.assignments.some(entry => entry.guest === g.id)) ?
      '<p class="muted">Ein Wechsel der Gästegruppe entfernt die bisherigen Sitzzuweisungen dieser Person.</p>' : ''),
    form => save(next => {
      update(next.guests, { ...g, name: form.get('name').trim(), household: form.get('household').trim(), group: form.get('group'),
        rsvp: form.get('rsvp'), menu: form.get('menu').trim() });
      if (form.get('group') !== g.group) reconcileSeating(next);
    }));
}

function tasks() {
  const categories = [...new Set(state.tasks.map(t => t.category))];
  return intro('Checkliste', 'Aufgaben abhaken, Fristen festlegen und Unterlagen zuordnen.') +
    '<div class="bar"><p>' + state.tasks.filter(t => t.done).length + ' von ' + state.tasks.length + ' erledigt</p>' +
    '<div class="actions">' + button('Vorschläge auswählen', 'task-suggestions') +
    button('Aufgabe hinzufügen', 'task', 'primary') + '</div></div><div class="stack">' +
    categories.map(category => '<section class="card"><div class="bar"><h2>' + html(category) + '</h2></div>' +
      state.tasks.filter(t => t.category === category).map(t => '<div class="row"><div><label class="check' + (t.done ? ' done' : '') +
        '"><input type="checkbox" data-task="' + t.id + '"' + (t.done ? ' checked' : '') + '><strong>' + html(t.title) +
        '</strong></label><small class="muted">' + [todayFormat(t.due), html(t.owner)].filter(Boolean).join(' · ') + '</small>' +
        (t.documents.length ? '<div class="actions">' + t.documents.map(id => button(html(state.documents.find(d => d.id === id).name), 'download:' + id)).join('') + '</div>' : '') +
        '</div>' + button('Bearbeiten', 'task:' + t.id) + button('Löschen', 'del-task:' + t.id) + '</div>').join('') +
      '</section>').join('') + '</div>';
}

function taskForm(t = { id: uid(), title: '', category: 'Grundplanung', due: '', owner: '', done: false, documents: [] }) {
  const files = state.documents.map(d => '<label class="check"><input type="checkbox" name="files" value="' +
    d.id + '"' + (t.documents.includes(d.id) ? ' checked' : '') + '>' + html(d.name) + '</label>').join('');
  modal(t.title ? 'Aufgabe bearbeiten' : 'Aufgabe hinzufügen',
    input('Aufgabe', 'title', t.title, 'text', 'required maxlength="240"') +
    input('Kategorie', 'category', t.category, 'text', 'required maxlength="100"') +
    input('Fälligkeit', 'due', t.due, 'date') + input('Zuständig', 'owner', t.owner, 'text', 'maxlength="160"') +
    '<fieldset><legend>Dokumente verknüpfen</legend>' + (files || '<p class="muted">Noch keine Dokumente in der Ablage.</p>') + '</fieldset>',
    form => save(next => update(next.tasks, { ...t, title: form.get('title').trim(), category: form.get('category').trim(),
      due: form.get('due'), owner: form.get('owner').trim(), documents: form.getAll('files') })));
}

function taskSuggestions(only) {
  const list = availableSuggestions(state.tasks).filter(([key]) => !only || key === only);
  if (!list.length) { notice('Alle Vorschläge sind bereits in der Checkliste enthalten.'); return; }
  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const timely = only ? new Map() : new Map(timelySuggestions(state, now));
  const recommended = [...timely.keys()].map(key => list.find(([id]) => id === key));
  const other = list.filter(([key]) => !timely.has(key));
  const categories = [...new Set(other.map(([, category]) => category))];
  const option = ([key, , title]) => '<label class="check"><input type="checkbox" name="suggestions" value="' + key +
    '"><span>' + html(title) + (timely.has(key) ? '<small class="muted">' + html(timely.get(key)) + '</small>' : '') + '</span></label>';
  modal('Aufgabenvorschläge', '<p class="muted">Markiere passende Aufgaben. Weitere Vorschläge findest du nach Themen.</p>' +
    (recommended.length ? '<fieldset><legend>Jetzt sinnvoll</legend>' + recommended.map(option).join('') + '</fieldset>' : '') +
    categories.map(category => {
      const entries = other.filter(([, group]) => group === category);
      return '<details class="design-settings"' + (only ? ' open' : '') + '><summary>' +
        html(category) + ' (' + entries.length + ')</summary>' + entries.map(option).join('') + '</details>';
    }).join(''),
    form => {
      const selected = form.getAll('suggestions');
      if (!selected.length) throw new Error('Wähle mindestens eine Aufgabe aus.');
      return save(next => { next.tasks.push(...addSuggestions(next.tasks, selected, uid)); }, 'Aufgaben übernommen.');
    }, 'Auswahl übernehmen');
}

const samplePdfLinks = new Map();
const pdfDocumentEntry = entry => entry.data.startsWith('JVBERi0');
const storedDocumentUrl = id => new URL('./api/documents/' + id, import.meta.url);
const downloadName = doc => doc.name.replace(/[\\/\x00-\x1f]/g, '-').toWellFormed();

function documentFileUrl(doc) {
  const url = demo ? samplePdfLinks.get(doc.id) : storedDocumentUrl(doc.id);
  if (!url) return;
  const filename = encodeURIComponent(downloadName(doc));
  const named = new URL(url.href + '/' + filename);
  if (demo) named.searchParams.set('download', '');
  return named;
}

function documentDownloadLink(doc) {
  const url = documentFileUrl(doc);
  if (!url) return button('Herunterladen', 'download:' + doc.id);
  return '<a class="button" href="' + html(url.href) + '" download="' + html(downloadName(doc)) + '">Herunterladen</a>';
}

function documents() {
  return intro('Dokumente', 'Angebote, Verträge, Rechnungen und fertige Entwürfe lokal ablegen.') +
    '<section class="card"><div class="bar"><h2>Ablage</h2><div class="actions"><a class="button" href="#budget">Zum Budget</a>' +
    button('Dokument hinzufügen', 'upload', 'primary') + '</div></div>' +
    (state.documents.length ? state.documents.map(d => '<div class="row"><div><strong>' + html(d.name) + '</strong></div>' +
      (pdfDocumentEntry(d) && (!demo || samplePdfLinks.has(d.id)) ? button('PDF-Vorschau', 'document-pdf:' + d.id) : '') +
      button('Zuordnen', 'budget-document:' + d.id) + documentDownloadLink(d) +
      button('Löschen', 'del-doc:' + d.id) + '</div>').join('') : '<p class="muted">Noch keine Dokumente abgelegt.</p>') + '</section>';
}

function readData(file, max) {
  if (!file?.size || file.size > max) throw new Error('Wähle eine nicht leere Datei bis ' + (max / 1024 / 1024) + ' MB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
    reader.readAsDataURL(file);
  });
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openDraft(model) {
  draft = model;
  trackDesign(model.id);
  selected = null;
  undoStack.length = 0;
  fieldEdit = null;
  render();
  queueDraft();
}

function remember() {
  undoStack.push({ draft: structuredClone(draft), selected });
  if (undoStack.length > 30) undoStack.shift();
  const undo = main.querySelector('[data-action="undo-design"]');
  if (undo) undo.disabled = false;
  queueDraft();
}

function rememberField(field) {
  if (fieldEdit === field) return;
  remember();
  fieldEdit = field;
}

function changeLayer(direction) {
  const indices = layerIndex(draft.elements, selected, direction);
  if (!indices) return;
  remember();
  const [from, to] = indices;
  const [element] = draft.elements.splice(from, 1);
  draft.elements.splice(to, 0, element);
  render();
}

function newElement(kind, content) {
  return { id: uid(), kind, content, x: 15, y: 13, w: 70, h: 20, color: '#3e593f', size: 24 };
}

function exampleFields(format) {
  if (format === 'card') return cardFields;
  if (format === 'section') return sectionFields;
  if (format === 'poster') return posterFields;
  return profileFields(state.profile);
}

function board(model, interactive, fields = exampleFields(model.format)) {
  const card = model.format === 'card';
  const layout = card ? ' card-board' : model.format === 'section' ? ' section-board' : model.format === 'poster' ? ' poster-board' :
    model.format === 'save-date-mobile' ? ' mobile-card-board' : '';
  const font = model.font ?? state.weddingStyle.font;
  return '<div class="board' + layout + ' font-' + font + '" style="background:' + model.background + '">' +
    stationeryArtwork(model.artwork, model.format) + model.elements.map(e => {
    const tag = interactive ? 'button' : 'div';
    const text = e.kind === 'text' ? cardText(e.content, fields) : e.content;
    const attrs = interactive ? ' type="button" data-action="element:' + e.id + '" aria-pressed="' +
      (selected === e.id) + '" aria-label="' + html(e.kind === 'text' ? text || 'Text' : e.kind === 'image' ? 'Bild' : 'Form') + '"' : '';
    const style = 'left:' + e.x + '%;top:' + e.y + '%;width:' + e.w + '%;height:' + e.h + '%;color:' + e.color +
      ';font-size:' + (e.size / 5) + 'cqw;' + (e.kind === 'shape' ? 'background:' + e.color : '');
    const styling = (e.align === 'left' ? ' element-left' : e.align === 'right' ? ' element-right' : '') +
      (e.photoSlot ? ' photo-slot' : '') + (e.kind === 'text' ? ' text-element' : '');
    return '<' + tag + ' class="element' + styling + '"' + attrs + ' style="' + style + '">' +
      (e.kind === 'image' ? '<img alt="" src="' + html(e.content) + '"' +
        (e.photoSlot ? ' style="object-position:' + (e.photoX ?? 50) + '% ' + (e.photoY ?? 50) +
        '%;transform-origin:' + (e.photoX ?? 50) + '% ' + (e.photoY ?? 50) +
        '%;transform:scale(' + (e.photoScale ?? 100) / 100 + ')"' : '') + '>' :
        e.photoSlot ? '<span class="photo-placeholder">Platz für euer Foto</span>' : html(text)) + '</' + tag + '>';
  }).join('') + '<div class="board-emblem emblem-position-' + (model.emblemPosition ?? 'top-right') + '">' +
    emblemMarkup(model.emblem ?? state.weddingStyle.emblem, state.profile.names) + '</div>' +
    (interactive ? resizeHandle(model) : '') + '</div>';
}

function resizeHandle(model) {
  const element = model.elements.find(item => item.id === selected);
  if (!element) return '';
  return '<span class="resize-handle" aria-hidden="true" data-resize="' + element.id + '" style="left:' +
    Math.min(100, element.x + element.w) + '%;top:' + Math.min(100, element.y + element.h) + '%"></span>';
}

function refreshEmblemWarning() {
  const warning = main.querySelector('#emblem-warning');
  if (warning) warning.hidden = !emblemOverlapsContent(draft);
  const preview = main.querySelector('.quick-preview');
  if (preview) preview.innerHTML = board(draft, false);
}

function templateFor(style, format) {
  return makeIllustratedTemplate(style, format, uid, orderEvents(state.schedule));
}

const artworkCrops = {
  'save-date': [1.06, .02, 0],
  'save-date-mobile': [1.08, .02, .04],
  menu: [1.08, 0, .08],
  card: [1.13, .02, .11],
  timeline: [1.08, .05, .01],
  section: [1.12, .09, .09],
  poster: [1.16, .04, .11],
};
function stationeryArtwork(style, format) {
  const sheet = stationeryArtSheets.findIndex(keys => keys.includes(style));
  if (sheet < 0) return '';
  const cell = stationeryArtSheets[sheet].indexOf(style);
  const columns = sheet === 3 ? 2 : 3;
  const rows = sheet === 3 ? 1 : 2;
  const [zoom, x, y] = artworkCrops[format] ?? [1, 0, 0];
  return '<img class="stationery-artwork" alt="" draggable="false" src="./papeterie-druckmotive-' + (sheet + 1) +
    '.jpg" style="width:' + 100 * columns * zoom + '%;height:' + 100 * rows * zoom +
    '%;left:' + (-100 * ((cell % columns) * zoom + x)) + '%;top:' + (-100 * (Math.floor(cell / columns) * zoom + y)) + '%">';
}

function stationeryPhoto(style) {
  const sheet = stationeryArtSheets.findIndex(keys => keys.includes(style));
  const cell = stationeryArtSheets[sheet].indexOf(style);
  return '<div class="stationery-photo stationery-photo-' + (sheet + 1) + '" aria-hidden="true" style="--column:' +
    cell % 3 + ';--row:' + Math.floor(cell / 3) + '"></div>';
}

function templateGallery() {
  const tiles = stationeryArtSheets.flat().map(key =>
    '<article class="card template-tile stack">' + (galleryFormat === 'photos' ? stationeryPhoto(key) :
    '<div class="template-preview" aria-hidden="true">' + board(templateFor(key, galleryFormat), false) + '</div>') +
    '<button type="button" class="template-select" data-action="stationery-series:' + key +
    '"><strong>' + html(stationerySeries[key]) + '</strong><span class="muted">' + html(styleDescriptions[key]) + '</span></button></article>'
  ).join('');
  return '<section class="stack template-gallery"><div class="bar"><h2>Papeterie auswählen</h2>' +
    button('Emblem wählen', 'wedding-style') + '</div><div class="bar">' +
    select('Ansicht in der Galerie', 'gallery-format', { photos: 'Fotos der Stilideen', ...templateFormats }, galleryFormat) +
    button('Leerer Entwurf', 'new-design') + '</div><div class="template-grid">' + tiles + '</div></section>';
}

function styleForm() {
  modal('Emblem wählen', '<fieldset><legend>Eure Initialen</legend><div class="emblem-options">' + Object.entries(emblems).map(([id, label]) =>
    '<label><input type="radio" name="emblem" value="' + id + '"' + (state.weddingStyle.emblem === id ? ' checked' : '') +
    '>' + emblemMarkup(id, state.profile.names) + '<span>' + html(label) + '</span></label>').join('') + '</div></fieldset>' +
    '<p class="muted">Das Emblem erscheint auf euren Vorschauen und Drucksachen.</p>',
    form => save(next => { next.weddingStyle.emblem = form.get('emblem'); }), 'Emblem speichern');
}

function designs() {
  if (!draft) return intro('Gestaltung', 'Entwirf Einladungen und Drucksachen oder arbeite an einem gespeicherten Design weiter.') +
    '<section class="card stack"><div class="bar"><h2>Eigene Entwürfe</h2>' + '</div>' +
    (!demo && recoverableDraft() ? '<div>' + button('Zwischenstand fortsetzen', 'recover-design') + '</div>' : '') +
    (state.designs.length ? state.designs.map(d => '<div class="row"><div><strong>' + html(d.title) + '</strong><small class="muted">' +
      formats[d.format] + '</small></div>' + button('Öffnen', 'open-design:' + d.id) + button('Duplizieren', 'duplicate-design:' + d.id) +
      button('Löschen', 'del-design:' + d.id) + '</div>').join('') :
      '<p class="muted">Deine gespeicherten Entwürfe erscheinen hier.</p>') + '</section>' +
    templateGallery();
  if (draft.artwork) return illustratedEditor();
  const e = draft.elements.find(item => item.id === selected);
  const designSettingsOpen = main.querySelector('.design-settings[open]')?.dataset.design === draft.id;
  const textControls = draft.elements.filter(item => item.kind === 'text').map(item =>
    button(html(cardText(item.content, exampleFields(draft.format)).split('\n')[0].trim().slice(0, 45) || 'Leerer Text'), 'edit-design-text:' + item.id));
  return intro('Designstudio', 'Tippe auf einen Text oder ein Foto auf der Karte, um es zu bearbeiten.') +
    '<div class="bar"><div class="actions">' + button('← Entwürfe', 'exit-editor') + button('Text', 'add-text') + button('Form', 'add-shape') +
    button('Bild', 'add-image') + '<button type="button" data-action="undo-design"' + (undoStack.length ? '' : ' disabled') +
    '>Rückgängig</button></div><div class="actions">' + (draft.format === 'poster' ? '<a href="#seating">Zur Sitzplanung</a>' : button('Vorschau und Ausgabe', 'print')) + button('Speichern', 'save-design', 'primary') +
    '</div></div><div class="editor"><div class="board-shell">' + board(draft, true) + '</div><section class="card stack"><h2>Entwurf bearbeiten</h2>' +
    '<p class="muted" id="draft-status" role="status"></p>' +
    '<div class="quick-preview" aria-hidden="true">' + board(draft, false) + '</div><div class="quick-editor stack">' +
    (textControls.length ? '<div class="actions" aria-label="Texte bearbeiten">' + textControls.join('') + '</div>' : '') +
    input('Hintergrund', 'design-background', draft.background, 'color') +
    (Object.hasOwn(saveDateFormats, draft.format) ? '<div>' + button('Namen und Datum im Profil bearbeiten', 'profile') + '</div>' : '') +
    '<div class="actions">' + (draft.elements.some(e => e.photoSlot) ? button('Vorlagenfoto wählen', 'cover-photo') : button('Bild hinzufügen', 'add-image')) +
    '</div></div>' +
    '<details class="design-settings" data-design="' + draft.id + '"' + (designSettingsOpen ? ' open' : '') +
    '><summary>Format, Schrift und Emblem</summary><div class="stack">' +
    input('Name des Entwurfs', 'design-title', draft.title, 'text', 'maxlength="160"') + select('Papierformat', 'design-format', formats, draft.format) +
    select('Schrift', 'design-font', { '': 'Gemeinsame Schrift', ...fonts }, draft.font ?? '') +
    select('Emblemposition', 'design-emblem-position', emblemPositions, draft.emblemPosition ?? 'top-right') +
    '<p class="room-warning" id="emblem-warning" role="status"' + (emblemOverlapsContent(draft) ? '' : ' hidden') +
    '>Das Emblem überlappt den Rahmen eines Texts oder Bilds. Prüfe den Entwurf oder wechsle die Ecke.</p>' +
    '</div></details>' +
    (draft.format === 'poster' ? '<p class="muted">Hier gestaltest du den Kopfbereich. Der Namensindex wird beim Drucken aus der Sitzplanung darunter ergänzt.</p>' : '') +
    (draft.format === 'save-date-mobile' ? '<p class="muted">Speichere die Hochformatkarte über PDF speichern und teile die PDF-Datei am Handy.</p>' : '') +
    (Object.hasOwn(saveDateFormats, draft.format) && !state.profile.date ?
      '<p class="muted">Das genaue Datum fehlt im Hochzeitsprofil. Bis dahin steht nur das Jahr auf der Karte.</p>' : '') +
    (e ? '<h3>Ausgewähltes Element</h3>' + (e.kind === 'text' ?
      '<label>Text<textarea name="element-content" rows="4" maxlength="1000">' + html(e.content) + '</textarea></label>' +
      '<div class="actions">' + Object.keys(exampleFields(draft.format))
        .map(field => button('+ ' + (field === 'Ueberschrift' ? 'Überschrift' : field), 'card-field:' + field)).join('') + '</div>' +
      input('Schriftgröße', 'element-size', e.size, 'number', 'min="8" max="120"') +
      select('Textausrichtung', 'element-align', { left: 'Links', '': 'Mittig', right: 'Rechts' }, e.align ?? '') : '') +
      (e.kind === 'image' ? '<div>' + button('Foto ersetzen', 'replace-photo:' + e.id) + '</div>' : '') +
      (e.photoSlot && e.kind === 'image' ? '<div class="stack">' +
        input('Fotoausschnitt waagrecht', 'element-photoX', e.photoX ?? 50, 'range', 'min="0" max="100"') +
        input('Fotoausschnitt senkrecht', 'element-photoY', e.photoY ?? 50, 'range', 'min="0" max="100"') +
        input('Foto vergrößern (%)', 'element-photoScale', e.photoScale ?? 100, 'range', 'min="100" max="250"') + '</div>' : '') +
      (e.kind !== 'image' ? input('Farbe', 'element-color', e.color, 'color') : '') +
      '<details class="design-details" data-element="' + e.id + '"' +
      (main.querySelector('.design-details[open]')?.dataset.element === e.id ? ' open' : '') +
      '><summary>Feineinstellungen</summary><div class="stack"><div class="two">' + [['x', 'Links'], ['y', 'Oben'], ['w', 'Breite'], ['h', 'Höhe']]
        .map(([key, label]) => input(label + ' (%)', 'element-' + key, e[key], 'number', 'min="' + ('wh'.includes(key) ? '5' : '0') + '" max="100"')).join('') +
      '</div><div class="actions">' +
      [['x0', 'Links'], ['x1', 'Waagrecht mittig'], ['x2', 'Rechts'], ['y0', 'Oben'], ['y1', 'Senkrecht mittig'], ['y2', 'Unten']]
        .map(([key, label]) => button(label, 'align-design:' + key)).join('') +
      '</div><div class="actions">' +
      '<button type="button" data-action="layer-down"' + (layerIndex(draft.elements, selected, -1) ? '' : ' disabled') + '>Eine Ebene nach hinten</button>' +
      '<button type="button" data-action="layer-up"' + (layerIndex(draft.elements, selected, 1) ? '' : ' disabled') + '>Eine Ebene nach vorn</button>' +
      '</div></div></details>' + button('Element entfernen', 'del-element') : '<p class="muted">Wähle ein Element auf der Druckfläche aus.</p>') +
    '</section></div><div class="quick-save">' + button('Entwurf speichern', 'save-design', 'primary') + '</div>';
}

function illustratedEditor() {
  const fields = exampleFields(draft.format);
  const controls = draft.elements.filter(element => element.kind === 'text' && !element.ornament).map((element, index) =>
    '<label>Text ' + (index + 1) + '<textarea name="artwork-text" data-text-id="' + html(element.id) +
    '" maxlength="1000" rows="' + Math.min(7, Math.max(2, element.content.split('\n').length)) + '">' +
    html(cardText(element.content, fields)) + '</textarea></label>').join('');
  return intro('Designstudio', 'Bearbeite die Texte oder wähle ein Emblem. Das Druckmotiv ist fest vorgegeben.') +
    '<div class="bar"><div class="actions">' + button('← Entwürfe', 'exit-editor') +
    '<button type="button" data-action="undo-design"' + (undoStack.length ? '' : ' disabled') + '>Rückgängig</button></div>' +
    '<div class="actions">' + button('Vorschau und Ausgabe', 'print') + button('Speichern', 'save-design', 'primary') +
    '</div></div><div class="editor"><div class="board-shell">' + board(draft, false) + '</div>' +
    '<section class="card stack"><h2>Texte und Emblem</h2><p class="muted" id="draft-status" role="status"></p>' +
    input('Name des Entwurfs', 'design-title', draft.title, 'text', 'maxlength="160"') +
    select('Emblem für diese Karte', 'artwork-emblem', { '': 'Emblem der Hochzeit', ...emblems }, draft.emblem ?? '') +
    '<p class="muted">Vorausgefüllte Profil- und Sitzplandaten bleiben verknüpft, bis du den jeweiligen Text bearbeitest.</p>' +
    controls + '</section></div><div class="quick-save">' + button('Entwurf speichern', 'save-design', 'primary') + '</div>';
}

function settings() {
  return intro('Einstellungen', 'Hochzeitsprofil und lokale Datensicherung.') +
    '<div class="panels"><section class="card stack"><h2>Hochzeitsprofil</h2><p>' + html(state.profile.names) +
    '<br>' + html(state.profile.venue) + '</p><div>' + button('Profil bearbeiten', 'profile') +
    '</div></section><section class="card stack"><h2>Datensicherung</h2><p class="muted">Die Sicherung enthält Gäste, Aufgaben, Dokumente und Designs.</p><div class="actions">' +
    button('Sicherung herunterladen', 'backup', 'primary') + (demo ? '' : button('Sicherung wiederherstellen', 'restore')) +
    button('Hochzeitsarchiv exportieren', 'archive') + '</div></section></div>';
}

function currentPage() {
  const hash = location.hash.slice(1);
  return Object.hasOwn(pages, hash) ? hash : 'overview';
}

function render() {
  const page = currentPage();
  document.title = pages[page] + ' · Hochzeitsplaner';
  document.querySelector('#brand-emblem').innerHTML = emblemMarkup(state.weddingStyle.emblem, state.profile.names);
  const demoButton = document.querySelector('#sample-toggle');
  demoButton.textContent = demo ? 'Muster verlassen' : 'Muster ansehen';
  document.querySelector('#sample-banner').hidden = !demo;
  document.querySelector('#breadcrumb').textContent = pages[page];
  document.querySelector('#wedding-year').textContent = 'Hochzeit ' + state.profile.year;
  const section = planningPages.includes(page) ? 'planning' : guestPages.includes(page) ? 'guests' : page;
  for (const link of document.querySelectorAll('#primary-nav a')) {
    if (link.hash === '#' + section) link.setAttribute('aria-current', page === section ? 'page' : 'true');
    else link.removeAttribute('aria-current');
  }
  const content = ({ overview, planning, guests, seating: seating.view, schedule: schedule.view, 'wedding-day': weddingDay.view, contacts: prep.contactsView,
    setup: prep.setupView, tasks, documents, budget: budget.view, designs, settings })[page]();
  const sectionPages = section === 'guests' ? guestPages : section === 'planning' && page !== 'planning' ? ['planning'] : [];
  main.innerHTML = (sectionPages.length ? '<nav class="section-nav actions" aria-label="Bereich">' +
    sectionPages.map(key => '<a class="button" href="#' + key + '"' + (page === key ? ' aria-current="page"' : '') + '>' +
      html(key === 'planning' ? 'Zur Planung' : pages[key]) + '</a>').join('') + '</nav>' : '') + content;
}

async function printSheet(content, size, margin = '0', filename = 'hochzeitsplaner') {
  const withEmblem = content.includes('class="wedding-emblem ') ? content :
    '<div class="print-emblem">' + emblemMarkup(state.weddingStyle.emblem, state.profile.names) + '</div>' + content;
  const markup = (demo ? '<p class="sample-print">Muster · fiktive Daten</p>' : '') + withEmblem;
  const response = await api('pdf', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Wedding-Request': '1' },
    body: JSON.stringify({ content: markup, size, margin, filename: (demo ? 'muster-' : '') + filename + '.pdf' }),
    signal: AbortSignal.timeout(12000),
  }).catch(error => {
    if (error.name === 'TimeoutError') throw new Error('Der PDF-Server antwortet nicht. Versuche es erneut.');
    throw error;
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Das PDF konnte nicht erstellt werden.');
  }
  const { id } = await response.json().catch(() => ({}));
  if (typeof id !== 'string' || !/^[a-f0-9]{48}$/.test(id)) throw new Error('Der PDF-Link konnte nicht erstellt werden.');
  const url = new URL('./api/pdf/' + id, import.meta.url);
  return () => {
    const names = { platzuebersicht: 'Platzübersicht', uebergabemappe: 'Übergabemappe', aufbauliste: 'Aufbauliste',
      raumplan: 'Raumplan', tischkarten: 'Tischkarten', sektionsschilder: 'Sektionsschilder', tagesablauf: 'Tagesablauf',
      kontaktblatt: 'Kontaktblatt', catering: 'Catering' };
    const proposedName = (demo ? 'Muster – ' : '') + (names[filename] ?? formats[filename] ?? 'Hochzeitsplaner') +
      ' – ' + new Intl.DateTimeFormat('sv-SE').format(new Date()) + '.pdf';
    modal('PDF-Vorschau', pdfPreview(url) + input('Dateiname', 'pdf-name', proposedName, 'text', 'required maxlength="180"'),
      async form => {
        const entered = form.get('pdf-name').trim().replace(/[\x00-\x1f<>:"/\\|?*]/g, '-').replace(/\.pdf$/i, '').trim();
        if (!entered) throw new Error('Gib der PDF einen Dateinamen.');
        const result = await fetch(url, { signal: AbortSignal.timeout(12000) });
        if (!result.ok || result.headers.get('Content-Type') !== 'application/pdf') throw new Error('Die Vorschau ist abgelaufen. Erstelle sie erneut.');
        const blob = await result.blob();
        const data = (await readData(blob, 10 * 1024 * 1024)).split(',')[1];
        const doc = { id: uid(), name: entered + '.pdf', data };
        await save(next => {
          let suffix = 2;
          while (next.documents.some(item => item.name.toLowerCase() === doc.name.toLowerCase())) doc.name = entered + ' (' + suffix++ + ').pdf';
          next.documents.push(doc);
        }, doc.name + ' in Dokumente gespeichert.');
        if (demo) samplePdfLinks.set(doc.id, url);
        return () => { location.hash = 'documents'; };
      }, 'In Dokumenten speichern');
  };
}

function pdfPreview(url) {
  return '<iframe class="pdf-preview" title="PDF-Vorschau" src="' + html(url.href) + '"></iframe>';
}

const actions = {
  'quick-guest': () => {
    filter = group = responseFilter = '';
    focusGuestSearch = true;
    location.hash = 'guests';
  },
  'quick-task': () => {
    const open = state.tasks.filter(task => !task.done);
    if (!open.length) { notice('Keine offenen Aufgaben.'); return; }
    modal('Aufgabe abhaken', select('Offene Aufgabe', 'task', Object.fromEntries(open.map(task => [task.id, task.title])), open[0].id),
      form => save(next => { next.tasks.find(task => task.id === form.get('task')).done = true; }), 'Abhaken');
  },
  'quick-design': () => {
    location.hash = 'designs';
    if (draft) { render(); return; }
    if (!demo && recoverableDraft()) { actions['recover-design'](); return; }
    let recent;
    if (!demo) {
      try { recent = sessionStorage.getItem(recentDesignKey); }
      catch { /* Der Browser kann den Tab-Speicher sperren. */ }
    }
    const saved = state.designs.find(item => item.id === recent) ?? state.designs.at(-1);
    if (saved) openDraft(structuredClone(saved));
    else render();
  },
  'recover-design': () => {
    const recovery = recoverableDraft();
    if (!recovery?.model || demo) return;
    const { model, revision } = recovery;
    if (revision !== state.revision && state.designs.some(item => item.id === model.id)) {
      model.id = uid();
      model.title = model.title.slice(0, 144) + ' (Zwischenstand)';
    }
    openDraft(model);
  },
  'next-deadline': () => {
    const dates = [
      ...state.tasks.filter(t => t.due && !t.done).map(t => ({ due: t.due, open: () => taskForm(t) })),
      ...state.budget.invoices.filter(i => i.due && invoiceBalance(i, state.budget.payments) > 0)
        .map(i => ({ due: i.due, open: () => budget.actions['budget-invoice'](i.id) })),
      ...(state.weddingDay.cateringDue ? [{ due: state.weddingDay.cateringDue,
        open: () => { location.hash = 'wedding-day'; } }] : []),
    ].sort((a, b) => a.due.localeCompare(b.due));
    if (dates.length) dates[0].open();
    else notice('Keine offene Frist eingetragen.');
  },
  'open-pending-guests': () => { filter = group = ''; responseFilter = 'pending'; location.hash = 'guests'; },
  'open-save-date': () => {
    galleryFormat = 'save-date';
    location.hash = 'designs';
  },
  'suggest-save-date': () => taskSuggestions('save-the-date'),
  ...seating.actions,
  ...budget.actions,
  ...schedule.actions,
  ...prep.actions,
  ...weddingDay.actions,
  ...guestLinks.actions,
  'guests-refresh': async () => {
    if (saving || changingMode) return;
    changingMode = true;
    try {
      const response = await api('state');
      if (!response.ok) throw new Error('Die Gästeliste konnte nicht aktualisiert werden.');
      state = await response.json();
      render();
      notice('Gästeliste aktualisiert.');
    } finally { changingMode = false; }
  },
  'sample-toggle': async () => {
    if (saving || changingMode) throw new Error('Ein Vorgang läuft bereits.');
    changingMode = true;
    try {
      if (demo) {
        ({ state, draft, selected } = realState);
        undoStack.splice(0, undoStack.length, ...realState.undo);
        realState = null;
      } else {
        const reply = await api('sample');
        if (!reply.ok) throw new Error('Das Muster konnte nicht geladen werden.');
        const sample = await reply.json();
        realState = { state, draft, selected, undo: [...undoStack] };
        state = sample;
        draft = null;
        selected = null;
        undoStack.length = 0;
      }
      samplePdfLinks.clear();
      demo = !demo;
      filter = group = responseFilter = '';
      fieldEdit = null;
      render();
    } finally { changingMode = false; }
  },
  archive: () => modal('Hochzeitsarchiv exportieren', '<p>Das ZIP enthält die Sicherungsdatei, Dokumente und bearbeitbare Entwürfe. Bestehende Daten bleiben unverändert.</p>' +
    '<label class="check"><input type="checkbox" name="guests"> Gästeliste, Rückmeldungen und Sitzzuweisungen mitnehmen</label>' +
    '<p class="muted">Dokumente, Kontakte, Texte und Bilder können unabhängig von dieser Auswahl persönliche Angaben enthalten.</p>',
    form => { download(archiveZip(state, form.has('guests')), demo ? 'muster-hochzeitsarchiv.zip' : 'hochzeitsarchiv.zip'); }, 'ZIP herunterladen'),
  'setup-design': id => {
    if (draft?.id !== id) {
      const saved = state.designs.find(design => design.id === draft?.id);
      if (draft && JSON.stringify(saved) !== JSON.stringify(draft) && !window.confirm('Ungespeicherte Änderungen verwerfen?')) return;
      openDraft(structuredClone(state.designs.find(design => design.id === id)));
    }
    location.hash = 'designs';
  },
  close: () => dialog.close(),
  guest: id => guestForm(state.guests.find(g => g.id === id)),
  'guest-import': importGuests,
  'guest-menu-summary': () => {
    modal('Menüübersicht', '<p class="muted">Nur zugesagte Gäste. Die Übersicht enthält keine Namen.</p><ul>' +
      confirmedMenus(state.guests).map(({ menu, count }) => '<li>' + html(menu) + ' · ' + count + '</li>').join('') +
      '</ul>', () => {}, 'Schließen');
  },
  'guest-template': () => download(new Blob(['\uFEFFName;Gruppe;Haushalt\r\nAlex Muster;Tagesgast;Haushalt Muster\r\nSam Muster;Abendgast;Haushalt Muster\r\n'],
    { type: 'text/csv;charset=utf-8' }), 'gaesteliste-vorlage.csv'),
  'del-guest': id => remove('guests', id, state.guests.find(g => g.id === id).name),
  task: id => taskForm(state.tasks.find(t => t.id === id)),
  'del-task': id => remove('tasks', id, state.tasks.find(t => t.id === id).title),
  'task-suggestions': taskSuggestions,
  upload: () => modal('Dokument hinzufügen', '<label>Datei (bis 10 MB)<input name="file" type="file" required></label>', async form => {
    const file = form.get('file');
    const data = (await readData(file, 10 * 1024 * 1024)).split(',')[1];
    const id = uid();
    await save(next => next.documents.push({ id, name: file.name, data }));
    return () => budget.actions['budget-document'](id);
  }),
  download: id => {
    const doc = state.documents.find(d => d.id === id);
    const url = documentFileUrl(doc);
    if (url) {
      const link = document.createElement('a');
      link.href = url.href;
      link.download = downloadName(doc);
      document.body.append(link);
      link.click();
      link.remove();
      return;
    }
    download(new Blob([documentBytes(doc.data)], { type: 'application/octet-stream' }), doc.name);
  },
  'document-pdf': id => {
    const doc = state.documents.find(item => item.id === id);
    const url = demo ? samplePdfLinks.get(id) : storedDocumentUrl(id);
    if (!url) return;
    if (!demo) url.searchParams.set('preview', '');
    modal(doc.name, pdfPreview(url) + '<div class="actions">' + documentDownloadLink(doc) + '</div>', () => {}, 'Schließen');
  },
  'del-doc': id => remove('documents', id, state.documents.find(d => d.id === id).name),
  'new-design': () => openDraft({ id: uid(), title: 'Neuer Entwurf', format: galleryFormat === 'photos' ? 'a5' : galleryFormat, background: '#fbf7ed', elements: [] }),
  'stationery-series': style => {
    stationeryChoice = style;
    const visibleFormats = galleryFormat === 'photos' ? stationeryFormats : [...new Set([galleryFormat, ...stationeryFormats])];
    const cards = visibleFormats.map(format => '<article class="card stack"><h3>' + templateFormats[format] + '</h3>' +
      board(templateFor(style, format), false) +
      button(templateFormats[format] + ' bearbeiten', 'use-series-card:' + style + '/' + format) + '</article>').join('');
    modal(stationerySeries[style], '<div class="stationery-set-intro">' + stationeryPhoto(style) +
      '<p class="muted"><strong>Stilfoto</strong><br>' + html(styleDescriptions[style]) +
      '<br>Die Karten unten zeigen eure bearbeitbaren Vorlagen.</p></div>' +
      '<div class="actions">' + button('Ganzes Set anlegen', 'prepare-series') + '</div>' +
      '<div class="stationery-grid">' + cards + '</div>', () => {}, 'Schließen');
  },
  'prepare-series': () => {
    const style = stationeryChoice;

    const profile = state.profile;
    if (dialog.open) dialog.close();
    modal('Set vorbereiten', '<p>' + html(profile.names) + ' · ' + html(profile.date ? todayFormat(profile.date) : profile.year) +
      '</p><p class="muted">Die Karten verwenden die Namen, das Datum und das Emblem aus dem Hochzeitsprofil.</p>' +
      button('Hochzeitsprofil bearbeiten', 'series-profile') +
      '<p>Save-the-Date, Einladung, Menükarte, Tischkarte, Ablaufkarte, Sektionsschild und Platzübersicht werden als Entwürfe gespeichert.</p>',
    async () => {
      const cards = stationeryFormats.map(format => templateFor(style, format));
      await save(next => { next.designs.push(...cards); }, 'Sieben Vorlagen als eigene Entwürfe gespeichert.');
      return () => openDraft(structuredClone(cards[0]));
    }, 'Sieben Entwürfe anlegen');
  },
  'series-profile': () => { dialog.close(); actions.profile(() => actions['prepare-series']()); },
  'use-series-card': key => {
    const [style, format] = key.split('/');
    dialog.close();
    openDraft(templateFor(style, format));
  },
  'wedding-style': styleForm,
  'align-design': key => {
    const element = draft.elements.find(item => item.id === selected);
    const axis = key[0];
    const value = alignElement(element, axis, Number(key[1]) / 2);
    if (element[axis] === value) return;
    remember();
    element[axis] = value;
    render();
    main.querySelector('[data-action="align-design:' + key + '"]')?.focus();
  },
  'card-field': field => {
    const item = draft.elements.find(e => e.id === selected);
    const fieldInput = main.querySelector('[name="element-content"]');
    const start = fieldInput.selectionStart;
    const token = '{{' + field + '}}';
    const content = item.content.slice(0, start) + token + item.content.slice(fieldInput.selectionEnd);
    if (content.length > 1000) throw new Error('Das Textfeld ist zu lang.');
    remember();
    item.content = content;
    render();
    const nextField = main.querySelector('[name="element-content"]');
    nextField.focus();
    nextField.setSelectionRange(start + token.length, start + token.length);
  },
  'open-design': id => openDraft(structuredClone(state.designs.find(d => d.id === id))),
  'duplicate-design': id => {
    const copy = structuredClone(state.designs.find(d => d.id === id));
    copy.id = uid();
    copy.title = copy.title.slice(0, 152) + ' (Kopie)';
    openDraft(copy);
    notice('Kopie geöffnet. Speichere sie, um beide Entwürfe zu behalten.');
  },
  'del-design': id => remove('designs', id, state.designs.find(d => d.id === id).title),
  'exit-editor': () => {
    const original = state.designs.find(d => d.id === draft.id);
    if (JSON.stringify(original) !== JSON.stringify(draft) && !window.confirm('Ungespeicherte Änderungen verwerfen?')) return;
    if (!demo) clearDraftBackup(draft.id);
    draft = null;
    render();
  },
  element: id => {
    const item = draft.elements.find(element => element.id === id);
    if (!item) return;
    if (item.kind === 'text') { actions['edit-design-text'](id); return; }
    if (item.photoSlot && item.kind !== 'image') { actions['replace-photo'](id); return; }
    selected = id;
    render();
    const control = item.kind === 'image' ? main.querySelector('[data-action="replace-photo:' + id + '"]') :
      main.querySelector('[data-action="element:' + id + '"]');
    control?.focus();
  },
  'edit-design-text': id => { selected = id; render(); main.querySelector('[name="element-content"]')?.focus(); },
  'add-text': () => addElement('text', 'Dein Text'),
  'add-shape': () => addElement('shape', ''),
  'add-image': () => modal('Bild hinzufügen', '<label>PNG, JPEG oder WebP (bis 5 MB)<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required></label>',
    async form => {
      const image = form.get('image');
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) throw new Error('Dieses Bildformat wird nicht unterstützt.');
      addElement('image', await readData(image, 5 * 1024 * 1024));
    }),
  'cover-photo': () => actions['replace-photo'](draft.elements.find(e => e.photoSlot)?.id),
  'replace-photo': id => modal('Foto auswählen', '<label>PNG, JPEG oder WebP (bis 5 MB)<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required></label>',
    async form => {
      const photo = draft.elements.find(e => e.id === id && (e.photoSlot || e.kind === 'image'));
      const image = form.get('image');
      if (!photo || !['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) throw new Error('Wähle ein geeignetes Foto aus.');
      const content = await readData(image, 5 * 1024 * 1024);
      remember();
      Object.assign(photo, { kind: 'image', content });
      selected = photo.id;
    }),
  'del-element': () => { remember(); draft.elements = draft.elements.filter(e => e.id !== selected); selected = null; render(); },
  'layer-up': () => changeLayer(1),
  'layer-down': () => changeLayer(-1),
  'undo-design': () => {
    const previous = undoStack.pop();
    if (!previous) return;
    ({ draft, selected } = previous);
    fieldEdit = null;
    render();
    queueDraft();
    main.querySelector(undoStack.length ? '[data-action="undo-design"]' : '[name="design-title"]')?.focus();
  },
  'save-design': async () => {
    if (!draft.title.trim()) throw new Error('Gib dem Entwurf einen Namen.');
    await save(next => update(next.designs, structuredClone(draft)));
    persistDraft();
  },
  print: () => {
    const content = board(draft, false);
    modal('Ausgabe prüfen', (Object.hasOwn(saveDateFormats, draft.format) ?
      select('Ausgabeziel', 'output-target', { print: 'Druckkarte (A6)', phone: 'Handykarte (4:5 PDF)' },
        draft.format === 'save-date-mobile' ? 'phone' : 'print') : '') +
      '<div class="output-preview board-shell">' + content + '</div><div class="output-check" role="status"></div>',
    async form => {
      const target = form.get('output-target');
      const model = target ? { ...draft, format: target === 'phone' ? 'save-date-mobile' : 'save-date' } : draft;
      const pageSize = printSizes[model.format];
      const artwork = dialog.querySelector('.output-preview .stationery-artwork');
      if (artwork) {
        try { await artwork.decode(); }
        catch { throw new Error('Das Druckmotiv konnte nicht geladen werden. Öffne die Ausgabe erneut.'); }
      }
      return printSheet('<div class="single-design" style="--print-height:' + pageSize.split(' ')[1] + '">' +
        board(model, false) + '</div>', pageSize, '0', model.format);
    }, 'PDF speichern');
    const target = dialog.querySelector('[name="output-target"]');
    const preview = dialog.querySelector('.output-preview');
    function checkOutput() {
      if (target) preview.innerHTML = board({ ...draft, format: target.value === 'phone' ? 'save-date-mobile' : 'save-date' }, false);
      const warnings = [];
      if (draft.elements.some(e => e.photoSlot && e.kind !== 'image')) warnings.push('Die Fotofläche ist leer.');
      if (!state.profile.date && draft.elements.some(e => e.kind === 'text' && /\{\{(?:Datum|Datumsband)\}\}/.test(e.content))) {
        warnings.push('Im Hochzeitsprofil fehlt das genaue Datum. Die Karte zeigt das Jahr.');
      }
      const clipped = [...preview.querySelectorAll('.text-element')].some(element => {
        const box = element.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        return [...range.getClientRects()].some(rect =>
          rect.left < box.left - 1 || rect.top < box.top - 1 || rect.right > box.right + 1 || rect.bottom > box.bottom + 1);
      });
      if (clipped) warnings.push('Mindestens ein Text reicht über seinen Rahmen hinaus.');
      dialog.querySelector('.output-check').innerHTML = warnings.length ?
        '<ul>' + warnings.map(warning => '<li>' + html(warning) + '</li>').join('') + '</ul>' :
        '<p>Keine Hinweise bei der Vorschauprüfung.</p>';
    }
    if (target) target.onchange = checkOutput;
    checkOutput();
  },
  profile: after => {
    const p = state.profile;
    modal('Profil bearbeiten', input('Brautleute', 'names', p.names, 'text', 'required maxlength="160"') +
      input('Location', 'venue', p.venue, 'text', 'required maxlength="160"') +
      input('Jahr', 'year', p.year, 'text', 'required pattern="[0-9]{4}"') + input('Datum (optional)', 'date', p.date, 'date'),
    async form => {
      await save(next => { next.profile = { names: form.get('names').trim(), venue: form.get('venue').trim(),
        year: form.get('date').slice(0, 4) || form.get('year'), date: form.get('date') }; });
      return typeof after === 'function' ? after : undefined;
    });
  },
  backup: () => {
    const { guestPortal, ...project } = state;
    download(new Blob([JSON.stringify(project)], { type: 'application/json' }), 'hochzeitsplaner.hochzeitsbackup.json');
  },
  restore: () => modal('Sicherung wiederherstellen', '<p>Die Wiederherstellung ersetzt die aktuellen Projektdaten. Lade vorher eine Sicherung herunter, wenn du den aktuellen Stand behalten willst.</p>' +
    '<label>Sicherungsdatei<input name="backup" type="file" accept=".json,application/json" required></label>', async form => {
    const file = form.get('backup');
    if (file.size > 48 * 1024 * 1024) throw new Error('Die Sicherung ist zu groß.');
    let restored;
    try { restored = JSON.parse(await file.text()); } catch { throw new Error('Die Sicherungsdatei enthält kein gültiges JSON.'); }
    if (restored?.version !== 1) throw new Error('Dieses Sicherungsformat wird nicht unterstützt.');
    await save(next => {
      for (const key of ['profile', 'guests', 'tasks', 'documents', 'designs']) next[key] = restored[key];
      next.seating = Object.hasOwn(restored, 'seating') ? restored.seating : [];
      next.schedule = Object.hasOwn(restored, 'schedule') ? restored.schedule : [];
      next.weddingDay = Object.hasOwn(restored, 'weddingDay') ? restored.weddingDay : emptyWeddingDay();
      next.guestPortal = { enabled: false, address: '', deadline: '', invitations: [] };
      next.contacts = Object.hasOwn(restored, 'contacts') ? restored.contacts : [];
      next.setup = Object.hasOwn(restored, 'setup') ? restored.setup : [];
      next.weddingStyle = Object.hasOwn(restored, 'weddingStyle') ? restored.weddingStyle : { ...defaultStyle };
      next.budget = Object.hasOwn(restored, 'budget') ? restored.budget : { target: null, offers: [], invoices: [], payments: [] };
    }, 'Sicherung wiederhergestellt.');
    draft = null;
  }, 'Wiederherstellen'),
};

function addElement(kind, content) {
  const e = newElement(kind, content);
  remember();
  draft.elements.push(e);
  selected = e.id;
  render();
}

main.addEventListener('pointerdown', event => {
  const target = event.target.closest('.board-shell button.element, .resize-handle');
  if (!draft || !target || !event.isPrimary || event.button !== 0) return;
  const id = target.dataset.resize ?? target.dataset.action.split(':')[1];
  const element = draft.elements.find(item => item.id === id);
  const bounds = target.closest('.board').getBoundingClientRect();
  pointerEdit = { pointer: event.pointerId, element, original: { ...element }, bounds,
    startX: event.clientX, startY: event.clientY, resize: Boolean(target.dataset.resize), moved: false };
});

main.addEventListener('pointermove', event => {
  const edit = pointerEdit;
  if (!edit || event.pointerId !== edit.pointer || !event.buttons) return;
  const pixelsX = event.clientX - edit.startX;
  const pixelsY = event.clientY - edit.startY;
  if (!edit.moved) {
    if (Math.hypot(pixelsX, pixelsY) < 4) return;
    remember();
    edit.moved = true;
    selected = edit.element.id;
    main.setPointerCapture(event.pointerId);
  }
  Object.assign(edit.element, transformElement(edit.original, 100 * pixelsX / edit.bounds.width,
    100 * pixelsY / edit.bounds.height, edit.resize));
  main.querySelector('.board-shell').innerHTML = board(draft, true);
});

function finishPointer(event) {
  const edit = pointerEdit;
  if (!edit || event.pointerId !== edit.pointer) return;
  pointerEdit = null;
  if (!edit.moved) return;
  if (event.type === 'pointercancel') {
    Object.assign(edit.element, edit.original);
    undoStack.pop();
  }
  render();
}

main.addEventListener('pointerup', finishPointer);
main.addEventListener('pointercancel', finishPointer);

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target || !state) return;
  const [action, id] = target.dataset.action.split(':');
  Promise.resolve().then(() => actions[action](id)).catch(error => notice(error.message));
});

main.addEventListener('input', event => {
  const { name, value } = event.target;
  if (name === 'guest-search') {
    filter = value;
    document.querySelector('#guest-rows').innerHTML = guestRows();
  } else if (draft?.artwork && name === 'artwork-text') {
    const element = draft.elements.find(item => item.id === event.target.dataset.textId);
    if (element?.kind === 'text' && !element.ornament && event.target.checkValidity()) {
      rememberField(event.target);
      element.content = value;
      queueDraft();
      main.querySelector('.board-shell').innerHTML = board(draft, false);
    }
  } else if (draft && name === 'design-title' && draft.title !== value) {
    rememberField(event.target);
    draft.title = value;
    queueDraft();
  } else if (draft && name === 'design-background' && draft.background !== value) {
    rememberField(event.target);
    draft.background = value;
    queueDraft();
    main.querySelector('.board-shell .board').style.background = value;
    refreshEmblemWarning();
  }
  else if (draft && name?.startsWith('element-')) {
    const element = draft.elements.find(item => item.id === selected);
    const key = name.slice(8);
    const numeric = ['number', 'range'].includes(event.target.type);
    const next = numeric ? event.target.valueAsNumber : value;
    if (element && event.target.checkValidity() && (!numeric || Number.isFinite(next)) && element[key] !== next) {
      rememberField(event.target);
      if (key === 'align' && !next) delete element.align;
      else element[key] = next;
      queueDraft();
      document.querySelector('.board-shell').innerHTML = board(draft, true);
      refreshEmblemWarning();
    }
  }
});

main.addEventListener('focusout', event => {
  if (fieldEdit === event.target) fieldEdit = null;
});

main.addEventListener('change', async event => {
  const target = event.target;
  if (target.dataset.task) {
    try {
      await save(next => { next.tasks.find(t => t.id === target.dataset.task).done = target.checked; });
      render();
      main.querySelector('[data-task="' + target.dataset.task + '"]')?.focus();
    } catch (error) { target.checked = !target.checked; notice(error.message); }
  } else if (target.name === 'gallery-format') {
    galleryFormat = target.value;
    render();
    main.querySelector('[name="gallery-format"]')?.focus();
  } else if (draft?.artwork && target.name === 'artwork-emblem') {
    remember();
    if (target.value) draft.emblem = target.value;
    else delete draft.emblem;
    queueDraft();
    main.querySelector('.board-shell').innerHTML = board(draft, false);
  } else if (target.name === 'guest-response') {
    responseFilter = target.value;
    document.querySelector('#guest-rows').innerHTML = guestRows();
  } else if (target.name === 'seating-plan') seating.selectPlan(target.value);
  else if (target.name === 'guest-group') {
    group = target.value;
    document.querySelector('#guest-rows').innerHTML = guestRows();
  } else if (draft && target.name === 'design-format') {
    remember();
    draft.format = target.value;
    render();
    main.querySelector('[name="design-format"]')?.focus();
  }
  else if (draft && target.name === 'design-font') {
    remember();
    if (target.value) draft.font = target.value;
    else delete draft.font;
    document.querySelector('.board-shell').innerHTML = board(draft, true);
    refreshEmblemWarning();
  }
  else if (draft && target.name === 'design-emblem-position') {
    remember();
    draft.emblemPosition = target.value;
    document.querySelector('.board-shell').innerHTML = board(draft, true);
    refreshEmblemWarning();
  }
  else if (draft && target.name === 'design-background') {
    if (draft.background !== target.value) {
      rememberField(target);
      draft.background = target.value;
      main.querySelector('.board-shell .board').style.background = draft.background;
      refreshEmblemWarning();
    }
  } else if (draft && target.name?.startsWith('element-')) {
    const key = target.name.slice(8);
    const e = draft.elements.find(item => item.id === selected);
    if (e && (!target.checkValidity() || (target.type === 'number' && target.value === ''))) target.value = e[key];
  }
});

dialog.addEventListener('change', event => {
  const name = event.target.name;
  if (!['print-template', 'poster-template', 'guest-print-mode'].includes(name)) return;
  const poster = dialog.querySelector('[name="poster-template"]');
  const template = (poster ?? dialog.querySelector('[name="print-template"]')).value;
  const draftPrint = dialog.querySelector('[name="guest-print-mode"]')?.value === 'draft';
  dialog.close();
  if (poster) seating.posterPreview(template, draftPrint);
  else seating.personalPrint(template, draftPrint);
  dialog.querySelector('[name="' + name + '"]')?.focus();
});

function setMenu(open) {
  navToggle.setAttribute('aria-expanded', String(open));
}

navToggle.addEventListener('click', () => setMenu(navToggle.getAttribute('aria-expanded') !== 'true'));
sidebar.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true' && navToggle.offsetWidth) {
    setMenu(false);
    navToggle.focus();
  }
});
sidebar.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || !navToggle.offsetWidth || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  setMenu(false);
  if (link.hash === location.hash) main.focus();
});
skipLink.addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange', () => {
  if (!state) return;
  setMenu(false);
  render();
  if (focusGuestSearch && currentPage() === 'guests') main.querySelector('[name="guest-search"]')?.focus();
  else main.focus();
  focusGuestSearch = false;
});
window.addEventListener('pagehide', persistDraft);
async function loadProject() {
  for (const delay of [0, 400, 900]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await api('state', { signal: controller.signal, cache: 'no-store' });
      if (response.ok) return await response.json();
      if (![401, 502, 503, 504].includes(response.status)) break;
    } catch { /* Kurze Start- und Verbindungsfehler erneut versuchen. */ }
    finally { clearTimeout(timeout); }
  }
  throw new Error('Die Planung konnte nicht geladen werden.');
}
async function startProject() {
  main.innerHTML = '<p role="status">Planung wird geladen …</p>';
  try {
    state = await loadProject();
    render();
  } catch {
    main.innerHTML = '<p role="alert">Die Planung konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.</p>' +
      '<button type="button" class="primary" id="retry-start">Erneut versuchen</button>';
    main.querySelector('#retry-start').addEventListener('click', startProject, { once: true });
  }
}
await startProject();
