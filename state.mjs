import { randomUUID } from 'node:crypto';
import { validAssignments } from './public/seating-model.mjs';
import { invoiceBalance, packageItemGross } from './public/budget-model.mjs';
import { defaultStyle, emblemPositions, emblems, fonts } from './public/wedding-style.mjs';
import { emptyWeddingDay, venueLabels } from './public/wedding-day.mjs';
import { saveDateFormats, stationerySeries } from './public/design-templates.mjs';

const tasks = {
  'Grundplanung': ['Hochzeitsdatum festlegen', 'Location auswählen', 'Vertrag für die Location ablegen', 'Budget und Puffer festlegen'],
  'Gäste & Einladungen': ['Gästeliste erstellen', 'Tages- und Abendgäste einteilen', 'Einladungen gestalten', 'Einladungen verschicken'],
  'Dienstleister': ['Catering abstimmen', 'Angebote für Foto und Video einholen', 'Musik oder DJ buchen', 'Torte organisieren'],
  'Gestaltung & Aufbau': ['Farben und Schriften auswählen', 'Tischdeko planen', 'Sitzordnung erstellen', 'Tischkarten und Platzübersicht drucken'],
  'Hochzeitstag': ['Trauung organisieren', 'Tagesablauf abstimmen', 'Ansprechpersonen festlegen', 'Aufbau und Abbau klären'],
};

export function initialState() {
  return {
    version: 1, revision: 0, weddingStyle: { ...defaultStyle }, weddingDay: emptyWeddingDay(),
    guestPortal: { enabled: false, address: '', deadline: '', invitations: [] },
    profile: { names: 'Hochzeitspaar', venue: 'Veranstaltungsort', year: '2028', date: '' },
    guests: [], documents: [], designs: [], seating: [], schedule: [], contacts: [], setup: [], budget: { target: null, offers: [], invoices: [], payments: [] },
    tasks: Object.entries(tasks).flatMap(([category, titles]) => titles.map(title => ({
      id: randomUUID(), category, title, done: title === 'Location auswählen', due: '', owner: '', documents: [],
    }))),
  };
}

const string = (x, max = 500) => typeof x === 'string' && x.length <= max;
const id = x => typeof x === 'string' && /^[a-z0-9-]{1,64}$/i.test(x);
const field = (x, max) => string(x, max) && x.trim().length > 0;
const date = x => {
  if (x === '') return true;
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const parsed = new Date(x + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === x;
};
const image = x => typeof x === 'string' && x.length <= 7_000_000 &&
  /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
const file = x => typeof x === 'string' && x.length <= 14_000_000 &&
  /^[A-Za-z0-9+/]+={0,2}$/.test(x);
const unique = (list, check) => Array.isArray(list) && list.length <= 2000 &&
  list.every(x => x && id(x.id) && check(x)) && new Set(list.map(x => x.id)).size === list.length;
const coordinate = x => Number.isFinite(x) && x >= 0 && x <= 100;
const time = x => typeof x === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
const optionalText = (value, max) => value === undefined || string(value, max);
const tally = value => Number.isInteger(value) && value >= 0 && value <= 2000;
const cents = x => Number.isSafeInteger(x) && x >= 0 && x <= 9_999_999_999;
const color = x => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);
const element = x => coordinate(x.x) && coordinate(x.y) && coordinate(x.w) && x.w >= 5 &&
  coordinate(x.h) && x.h >= 5 && color(x.color) &&
  Number.isInteger(x.size) && x.size >= 8 && x.size <= 120 &&
  (x.align === undefined || ['left', 'right'].includes(x.align)) &&
  (x.photoSlot === undefined || (x.photoSlot === true && ['image', 'shape'].includes(x.kind))) &&
  (x.photoX === undefined || (x.photoSlot === true && x.kind === 'image' && coordinate(x.photoX))) &&
  (x.photoY === undefined || (x.photoSlot === true && x.kind === 'image' && coordinate(x.photoY))) &&
  (x.photoScale === undefined || (x.photoSlot === true && x.kind === 'image' &&
    Number.isInteger(x.photoScale) && x.photoScale >= 100 && x.photoScale <= 250)) &&
  (x.kind === 'text' ? string(x.content, 1000) : x.kind === 'image' ? image(x.content) : x.kind === 'shape' && x.content === '');

export function validate(state) {
  const p = state?.profile;
  if (state?.version !== 1 || !Number.isSafeInteger(state.revision) || state.revision < 0 ||
      !p || !field(p.names, 160) || !field(p.venue, 160) || !/^\d{4}$/.test(p.year) || !date(p.date) ||
      !unique(state.guests, g => field(g.name, 160) && string(g.household, 160) && ['day', 'evening'].includes(g.group) &&
        (g.rsvp === undefined || ['pending', 'yes', 'no'].includes(g.rsvp)) &&
        (g.menu === undefined || string(g.menu, 160))) ||
      !unique(state.documents, d => field(d.name, 240) && file(d.data)) ||
      !unique(state.tasks, t => field(t.title, 240) && field(t.category, 100) && typeof t.done === 'boolean' &&
        (t.suggestion === undefined || id(t.suggestion)) &&
        date(t.due) && string(t.owner, 160) && Array.isArray(t.documents) && t.documents.every(d => state.documents.some(entry => entry.id === d))) ||
      !unique(state.designs, d => field(d.title, 160) && (['a5', 'a4', 'a1', 'card', 'section', 'poster', 'menu', 'timeline'].includes(d.format) ||
        Object.hasOwn(saveDateFormats, d.format)) &&
        (d.font === undefined || Object.hasOwn(fonts, d.font)) &&
        (d.artwork === undefined || Object.hasOwn(stationerySeries, d.artwork)) &&
        (d.emblem === undefined || Object.hasOwn(emblems, d.emblem)) &&
        (d.emblemPosition === undefined || Object.hasOwn(emblemPositions, d.emblemPosition)) &&
        color(d.background) && unique(d.elements, element))) {
    throw new Error('Ungültige Projektdaten.');
  }
  const portal = Object.hasOwn(state, 'guestPortal') ? state.guestPortal : { enabled: false, address: '', deadline: '', invitations: [] };
  if (!portal || typeof portal.enabled !== 'boolean' || !date(portal.deadline) || !string(portal.address, 240) ||
      (portal.enabled && !portal.address) ||
      (portal.address !== '' && !/^https:\/\/[a-z\d][a-z\d.-]*\.ts\.net(?::(?:443|8443|10000))?\/?$/i.test(portal.address)) ||
      !unique(portal.invitations, invitation => /^[a-f0-9]{64}$/.test(invitation.hash ?? '') && typeof invitation.locked === 'boolean' &&
        Array.isArray(invitation.guests) && invitation.guests.length > 0 && invitation.guests.length <= 30 &&
        invitation.guests.every(guest => state.guests.some(entry => entry.id === guest))) ||
      new Set(portal.invitations.map(invitation => invitation.hash)).size !== portal.invitations.length ||
      new Set(portal.invitations.flatMap(invitation => invitation.guests)).size !== portal.invitations.flatMap(invitation => invitation.guests).length) {
    throw new Error('Ungültige Einladungen.');
  }
  state.guestPortal = portal;
  const seating = Object.hasOwn(state, 'seating') ? state.seating : [];
  if (!unique(seating, plan => field(plan.name, 120) &&
      plan.print && string(plan.print.title, 160) && color(plan.print.accent) &&
      (plan.print.artwork === undefined || plan.print.artwork === '' || Object.hasOwn(stationerySeries, plan.print.artwork)) &&
      unique(plan.areas, area => field(area.name, 120) &&
        (area.position === undefined || (area.position && [area.position.x, area.position.y].every(n => Number.isInteger(n) && n >= 0 && n <= 100))) &&
        ['day', 'evening'].includes(area.group) &&
        (area.group === 'evening' && area.capacity === null ||
          Number.isInteger(area.capacity) && area.capacity >= 1 && area.capacity <= 2000)) &&
      Array.isArray(plan.assignments) && plan.assignments.length <= state.guests.length &&
      plan.assignments.every(entry => entry && id(entry.guest) && id(entry.area)) &&
      validAssignments(plan, state.guests).length === plan.assignments.length)) {
    throw new Error('Ungültiger Sitzplan.');
  }
  state.seating = seating;
  const budget = Object.hasOwn(state, 'budget') ? state.budget : { target: null, offers: [], invoices: [], payments: [] };
  const doc = x => x === '' || state.documents.some(d => d.id === x);
  if (!budget || !(budget.target === null || cents(budget.target)) ||
      !unique(budget.offers, o => (o.title === undefined ? field(o.vendor, 120) && field(o.category, 100) :
        field(o.title, 160) && string(o.vendor, 120) && string(o.category, 100)) &&
        string(o.scope, 500) && string(o.basis, 160) && string(o.extras, 500) && string(o.note, 500) &&
        (o.amount === null || cents(o.amount)) && typeof o.booked === 'boolean' && doc(o.document) &&
        (o.documents === undefined || (Array.isArray(o.documents) && new Set(o.documents).size === o.documents.length &&
          o.documents.every(id => id !== '' && doc(id)))) &&
        (o.items === undefined || (Array.isArray(o.items) && o.items.length <= 100 && unique(o.items, item =>
          field(item.title, 160) && string(item.category, 100) && ['included', 'extra', 'optional'].includes(item.kind) &&
          (item.costKind === undefined || ['', 'fixed', 'variable', 'estimated'].includes(item.costKind)) &&
          (item.amount === null || cents(item.amount)) &&
          (item.price == null || (item.amount === null && cents(item.price.unitCents) &&
            Number.isInteger(item.price.quantityMillis) && item.price.quantityMillis > 0 && item.price.quantityMillis <= 10000000 &&
            Number.isInteger(item.price.taxBasisPoints) && item.price.taxBasisPoints >= 0 && item.price.taxBasisPoints <= 10000 &&
            ['net', 'gross'].includes(item.price.basis) && cents(packageItemGross(item)))))))) ||
      !unique(budget.invoices, i => field(i.title, 160) && budget.offers.some(o => o.id === i.offer) &&
        cents(i.amount) && i.amount > 0 && date(i.due) && doc(i.document)) ||
      !unique(budget.payments, p => budget.invoices.some(i => i.id === p.invoice) &&
        cents(p.amount) && p.amount > 0 && date(p.date) && p.date !== '') ||
      budget.invoices.some(i => invoiceBalance(i, budget.payments) < 0)) throw new Error('Ungültige Budgetdaten.');
  state.budget = budget;
  const schedule = Object.hasOwn(state, 'schedule') ? state.schedule : [];
  if (!unique(schedule, event => time(event.time) &&
      (event.nextDay === undefined || typeof event.nextDay === 'boolean') &&
      optionalText(event.alternative, 500) && optionalText(event.decisionOwner, 160) && optionalText(event.notify, 160) &&
      (event.decisionTime === undefined || event.decisionTime === '' || time(event.decisionTime)) &&
      field(event.title, 160) && string(event.place, 160) && string(event.owner, 160) && string(event.note, 500))) {
    throw new Error('Ungültiger Tagesablauf.');
  }
  state.schedule = schedule;
  const contacts = Object.hasOwn(state, 'contacts') ? state.contacts : [];
  const setup = Object.hasOwn(state, 'setup') ? state.setup : [];
  const designIds = new Set(state.designs.map(design => design.id));
  if (!unique(contacts, contact => field(contact.name, 160) && string(contact.role, 160) &&
      string(contact.phone, 80) && string(contact.email, 160)) ||
      !unique(setup, item => field(item.title, 160) && field(item.area, 160) && string(item.owner, 160) &&
        Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 9999 &&
        typeof item.done === 'boolean' && Array.isArray(item.designs) && item.designs.every(id => designIds.has(id)) &&
        new Set(item.designs).size === item.designs.length)) throw new Error('Ungültige Kontakte oder Aufbaupunkte.');
  state.contacts = contacts;
  state.setup = setup;
  const weddingStyle = Object.hasOwn(state, 'weddingStyle') ? state.weddingStyle : { ...defaultStyle };
  if (!weddingStyle || !Object.hasOwn(emblems, weddingStyle.emblem) || !Object.hasOwn(fonts, weddingStyle.font) ||
      !['paper', 'ink', 'accent'].every(key => typeof weddingStyle[key] === 'string' && color(weddingStyle[key]))) {
    throw new Error('Ungültiger Hochzeitsstil.');
  }
  state.weddingStyle = weddingStyle;
  const weddingDay = Object.hasOwn(state, 'weddingDay') ? state.weddingDay : emptyWeddingDay();
  if (!weddingDay || !date(weddingDay.cateringDue) || !date(weddingDay.venueDate) ||
      !weddingDay.venue || !Object.keys(venueLabels).every(key => string(weddingDay.venue[key], 500))) {
    throw new Error('Ungültige Angaben für den Hochzeitstag.');
  }
  const snapshot = weddingDay.cateringConfirmed;
  if (snapshot !== null && (!snapshot || !string(snapshot.at, 40) || !Number.isFinite(Date.parse(snapshot.at)) ||
      !Array.isArray(snapshot.totals) || snapshot.totals.length !== 2 ||
      !snapshot.totals.every((entry, index) => entry && entry.group === ['day', 'evening'][index] &&
        ['confirmed', 'declined', 'pending', 'missingMenu'].every(key => tally(entry[key])) && entry.missingMenu <= entry.confirmed &&
        Array.isArray(entry.menus) && entry.menus.length <= 2000 &&
        entry.menus.every(menu => menu && field(menu.menu, 160) && tally(menu.count) && menu.count > 0) &&
        entry.menus.reduce((sum, menu) => sum + menu.count, 0) === entry.confirmed))) {
    throw new Error('Ungültiger Catering-Meldestand.');
  }
  state.weddingDay = weddingDay;
  return state;
}
