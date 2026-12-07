import { randomUUID } from 'node:crypto';
import { initialState } from './state.mjs';
import { makeTemplate } from './public/design-templates.mjs';
import { newPlan } from './public/seating-model.mjs';
import { cateringTotals } from './public/wedding-day.mjs';

export function sampleState() {
  const state = initialState();
  state.profile = { names: 'Marlene & Alex Muster', venue: 'Musterhalle am Park', year: '2028', date: '2028-06-17' };
  state.guests = [
    { id: 'm-anna', name: 'Anna Muster', group: 'day', household: 'Familie Muster', rsvp: 'yes', menu: 'Vegetarisch' },
    { id: 'm-ben', name: 'Ben Muster', group: 'day', household: 'Familie Muster', rsvp: 'pending', menu: '' },
    { id: 'm-cleo', name: 'Cleo Muster', group: 'evening', household: '', rsvp: 'yes', menu: '' },
    { id: 'm-dana', name: 'Dana Muster', group: 'evening', household: '', rsvp: 'no', menu: '' },
  ];
  state.documents = [{ id: 'doc-muster', name: 'Catering-Musterangebot.txt', data: Buffer.from('Musterangebot · Catering für 50 Personen').toString('base64') }];
  state.tasks[0].due = '2028-01-15';
  state.tasks[2] = { ...state.tasks[2], title: 'Catering-Musterangebot prüfen', documents: ['doc-muster'] };
  state.designs = [['nachtblau', 'menu'], ['artdeco', 'a5'], ['aquarell', 'card'], ['klassisch', 'section'], ['modern', 'poster'],
    ['modern', 'save-date'], ['klassisch', 'save-date-mobile']]
    .map(([style, format]) => makeTemplate(style, format, randomUUID));
  const plan = newPlan('plan-muster', 'Musteraufstellung');
  plan.areas = [
    { id: 'tisch-muster', name: 'Tisch am Fenster', group: 'day', capacity: 8, position: { x: 25, y: 30 } },
    { id: 'tisch-muster-2', name: 'Tisch am Park', group: 'day', capacity: 8, position: { x: 70, y: 30 } },
    { id: 'sektion-muster', name: 'Freundeskreis', group: 'evening', capacity: 12, position: { x: 70, y: 60 } },
  ];
  plan.assignments = [{ guest: 'm-anna', area: 'tisch-muster', seat: 1 }, { guest: 'm-cleo', area: 'sektion-muster', seat: null }];
  state.seating = [plan];
  state.schedule = [
    { id: 'ablauf-1', title: 'Empfang', time: '15:00', place: 'Vorplatz', owner: 'Team Muster', note: '',
      alternative: 'Empfang im Foyer', decisionOwner: 'Team Muster', decisionTime: '14:00', notify: 'Catering und Empfangsteam' },
    { id: 'ablauf-2', title: 'Abendessen', time: '18:30', place: 'Saal', owner: 'Catering Muster', note: '' },
  ];
  state.contacts = [{ id: 'kontakt-muster', name: 'Eva Muster', role: 'Catering', phone: '', email: 'catering@example.test' }];
  state.weddingDay = {
    cateringDue: '2028-06-10',
    cateringConfirmed: { at: '2028-06-04T10:00:00.000Z', totals: cateringTotals(state.guests) },
    venueDate: '2028-05-20',
    venue: { layout: 'Musteraufstellung vom 20. Mai', access: 'Seiteneingang', setup: 'Ab 10 Uhr', teardown: 'Rückgabe bis 11 Uhr am Folgetag' },
  };
  state.setup = [{ id: 'deko-muster', title: 'Sektionsschilder', area: 'Eingang', owner: 'Team Muster', quantity: 3, done: false, designs: [state.designs[3].id] }];
  state.budget = {
    target: 1200000,
    offers: [
      { id: 'angebot-muster', vendor: 'Catering Muster', category: 'Catering', amount: 420000, basis: '50 Personen',
        scope: 'Abendessen und Service', extras: 'Getränke separat', note: 'Menü flexibel', booked: true, document: 'doc-muster' },
      { id: 'angebot-muster-2', vendor: 'Küche Beispiel', category: 'Catering', amount: null, basis: '50 Personen',
        scope: 'Buffet', extras: 'Service offen', note: '', booked: false, document: '' },
    ],
    invoices: [{ id: 'rechnung-muster', offer: 'angebot-muster', title: 'Anzahlung Catering', amount: 50000, due: '2028-02-01', document: '' }],
    payments: [{ id: 'zahlung-muster', invoice: 'rechnung-muster', amount: 20000, date: '2028-01-25' }],
  };
  return state;
}
