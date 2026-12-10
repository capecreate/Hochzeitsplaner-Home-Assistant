import { confirmedMenus } from './guest-responses.mjs';
import { orderEvents } from './schedule.mjs';
import { seatingRows, printGuests } from './seating-model.mjs';
import { selectedContacts } from './event-prep.mjs';

export const venueLabels = {
  layout: 'Bestätigte Aufstellung / Planreferenz',
  access: 'Lieferzugang und Anlieferdetails',
  setup: 'Aufbauzeit und Übergabe',
  teardown: 'Abbau und Rückgabe',
};
export const emptyWeddingDay = () => ({
  cateringDue: '', cateringConfirmed: null, venueDate: '', venue: { layout: '', access: '', setup: '', teardown: '' },
});

export function cateringTotals(guests) {
  return ['day', 'evening'].map(group => {
    const people = guests.filter(person => person.group === group);
    const yes = people.filter(person => person.rsvp === 'yes');
    return {
      group, confirmed: yes.length, declined: people.filter(person => person.rsvp === 'no').length,
      pending: people.filter(person => !person.rsvp || person.rsvp === 'pending').length,
      missingMenu: yes.filter(person => !person.menu?.trim()).length, menus: confirmedMenus(people),
    };
  });
}

export function createWeddingDay({ getState, html, button, input, select, intro, modal, save, print, todayFormat }) {
  const dateTime = timestamp => new Date(timestamp).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' });
  const now = () => new Date().toISOString();
  const groupName = group => group === 'day' ? 'Tagesgäste' : 'Abendgäste';
  const section = (title, body) => '<section class="handover-part"><h2>' + title + '</h2>' + body + '</section>';
  const details = (pairs, empty = 'Noch nicht erfasst.') => pairs.filter(([, value]) => value).map(([label, value]) =>
    '<p class="schedule-note"><strong>' + label + '</strong> · ' + html(value) + '</p>').join('') || '<p class="muted">' + empty + '</p>';
  const row = (title, body) => '<article class="prep-row"><div><h3>' + html(title) + '</h3>' + body + '</div></article>';
  const planB = e => [['Plan B', e.alternative], ['Entscheidung durch', e.decisionOwner],
    ['Entscheidung bis', e.decisionTime], ['Informieren', e.notify]];

  function cateringRows(totals) {
    return totals.map(item => row(groupName(item.group), '<p><strong>' + item.confirmed + ' zugesagt</strong> · ' +
      item.pending + ' offen · ' + item.declined + ' abgesagt · ' + item.missingMenu + ' zugesagt ohne Menüangabe</p>' +
      (item.menus.length ? '<ul>' + item.menus.map(m => '<li>' + html(m.menu) + ' · ' + m.count + '</li>').join('') + '</ul>' : '')
    )).join('');
  }

  function catering() {
    const { weddingDay, guests } = getState();
    const totals = cateringTotals(guests);
    const confirmed = weddingDay.cateringConfirmed;
    const changed = confirmed && JSON.stringify(confirmed.totals) !== JSON.stringify(totals);
    return '<div class="card stack"><div class="bar"><h2>Catering</h2><div class="actions">' +
      button('Meldefrist bearbeiten', 'catering-due') + button('Meldestand bestätigen', 'catering-confirm', 'primary') +
      (confirmed ? button('Bestätigten Stand drucken', 'catering-print') : '') + '</div></div>' +
      '<p>Meldefrist: ' + (weddingDay.cateringDue ? todayFormat(weddingDay.cateringDue) : 'offen') + '</p>' +
      (confirmed ? '<p>Zuletzt bestätigt: ' + dateTime(confirmed.at) + (changed ? ' · Die aktuelle Liste weicht ab.' : ' · Aktueller Stand stimmt überein.') +
        '</p><details><summary>Bestätigten Meldestand ansehen</summary>' + cateringRows(confirmed.totals) + '</details>' :
        '<p class="muted">Noch kein Meldestand bestätigt.</p>') +
      '<h3>Aktueller Stand</h3>' + cateringRows(totals) + '</div>';
  }

  function visit() {
    const { weddingDay } = getState();
    return '<div class="card stack"><div class="bar"><h2>Abstimmung mit der Location</h2>' + button('Abstimmung bearbeiten', 'venue-edit') +
      '</div><p>' + (weddingDay.venueDate ? 'Abgestimmt am ' + todayFormat(weddingDay.venueDate) : 'Abstimmung noch nicht datiert.') + '</p>' +
      details(Object.entries(venueLabels).map(([key, label]) => [label, weddingDay.venue[key]])) + '</div>';
  }

  function preview(title, label, captured, content) {
    const p = getState().profile;
    const markup = '<article class="schedule-print handover"><header><p>' + html(p.names) + '</p><h2>' + title +
      '</h2><p>' + html(p.venue) + ' · ' + html(p.date ? todayFormat(p.date) : p.year) + '</p><p>' +
      html(label) + ' · ' + html(dateTime(captured)) + '</p></header>' + content + '</article>';
    modal(title + ' · Druckvorschau', '<div class="seat-preview">' + markup + '</div>',
      () => print(markup, '210mm 297mm', '16mm', title === 'Übergabemappe' ? 'uebergabemappe' : 'catering'), 'PDF speichern');
  }

  function handoverForm() {
    const state = getState();
    const checks = state.contacts.map(contact => '<label class="check"><input type="checkbox" name="contacts" value="' +
      html(contact.id) + '">' + html(contact.name) + '</label>').join('');
    modal('Übergabemappe erstellen',
      select('Sitzplanvariante', 'plan', Object.fromEntries([['', 'Ohne Sitzübersicht'], ...state.seating.map(p => [p.id, p.name])]), '') +
      '<p class="muted">Die Sitzübersicht zeigt nur zugesagte und zugewiesene Gäste. Wähle die Kontakte für diese Ausgabe.</p>' +
      (checks ? '<fieldset><legend>Kontakte</legend>' + checks + '</fieldset>' : '<p class="muted">Noch keine Kontakte erfasst.</p>'),
      form => {
        const plan = state.seating.find(p => p.id === form.get('plan'));
        const contacts = selectedContacts(state.contacts, form.getAll('contacts'));
        const events = orderEvents(state.schedule).map(e => row(e.time + (e.nextDay ? ' (Folgetag)' : '') + ' · ' + e.title,
          details([['Ort', e.place], ['Zuständig', e.owner], ['Hinweis', e.note], ...planB(e)]))).join('');
        const setup = [...state.setup].sort((a, b) => a.area.localeCompare(b.area, 'de-AT')).map(item =>
          row(item.area + ' · ' + item.quantity + ' × ' + item.title, details([['Mitbringen', item.owner],
            ['Status', item.done ? 'Aufgebaut' : 'Offen'], ['Entwürfe', item.designs.map(id => state.designs.find(d => d.id === id)?.title).filter(Boolean).join(', ')]])))
          .join('');
        const seating = plan ? section('Sitzübersicht · ' + html(plan.name), ['day', 'evening'].map(group => {
          const people = seatingRows(plan, state.guests, group);
          const assigned = printGuests(people);
          return '<h3>' + groupName(group) + '</h3><p class="muted">' + (people.length - assigned.length) +
            ' Personen ohne bestätigte Zuweisung oder mit Absage.</p>' +
            (assigned.length ? '<ul>' + assigned.map(r => '<li>' + html(r.guest.name) + ' · ' +
              html(r.area.name) + (r.assignment.seat ? ' · Platz ' + r.assignment.seat : '') + '</li>').join('') + '</ul>' : '<p>Keine finalen Zuweisungen.</p>');
        }).join('')) : '';
        const content = section('Tagesablauf', events || '<p>Kein Programmpunkt erfasst.</p>') +
          section('Aufbauliste', setup || '<p>Keine Aufbaupunkte erfasst.</p>') +
          section('Location-Abstimmung', details([
            ['Abgestimmt am', state.weddingDay.venueDate ? todayFormat(state.weddingDay.venueDate) : ''],
            ...Object.entries(venueLabels).map(([key, label]) => [label, state.weddingDay.venue[key]]),
          ])) + (contacts.length ? section('Kontakte', contacts.map(c =>
            row(c.name, details([['Rolle', c.role], ['Telefon', c.phone], ['E-Mail', c.email]]))).join('')) : '') + seating;
        const captured = now();
        return () => preview('Übergabemappe', 'Projektstand ' + state.revision, captured, content);
      }, 'Druckvorschau anzeigen');
  }

  return {
    view: () => intro('Hochzeitstag', 'Catering-Meldestand festhalten, Location abstimmen und Unterlagen für die Übergabe zusammenstellen.') +
      '<div class="stack"><div>' + button('Übergabemappe erstellen', 'handover', 'primary') + '</div>' + catering() + visit() +
      '<div class="card stack"><h2>Probedruck</h2><p>Einladung, Menükarte, Tischkarte und A1-Sitzübersicht vor der Freigabe auf dem vorgesehenen Papier prüfen. Drucke in Originalgröße und teste lange Namen, Falz und Lesbarkeit aus der vorgesehenen Entfernung.</p>' +
      '<p><a href="#designs">Einladung und Menükarte öffnen</a> · <a href="#seating">Tischkarten und Sitzübersicht öffnen</a></p></div></div>',
    actions: {
      handover: handoverForm,
      'catering-due': () => modal('Meldefrist Catering', input('Meldefrist', 'due', getState().weddingDay.cateringDue, 'date'),
        form => save(next => { next.weddingDay.cateringDue = form.get('due'); })),
      'catering-confirm': () => {
        const totals = cateringTotals(getState().guests);
        if (!totals.some(item => item.confirmed)) throw new Error('Erfasse zuerst mindestens eine Zusage.');
        modal('Meldestand bestätigen', '<p>Dieser Stand wird gespeichert. Er wird nicht automatisch an das Catering gesendet.</p>' +
          cateringRows(totals), () => save(next => { next.weddingDay.cateringConfirmed = { at: now(), totals }; }), 'Stand speichern');
      },
      'catering-print': () => {
        const snapshot = getState().weddingDay.cateringConfirmed;
        preview('Catering-Meldestand', 'Bestätigter Stand', snapshot.at, cateringRows(snapshot.totals));
      },
      'venue-edit': () => {
        const day = getState().weddingDay;
        modal('Location-Abstimmung bearbeiten', Object.entries(venueLabels).map(([key, label]) =>
          '<label>' + label + '<textarea name="' + key + '" maxlength="500" rows="2">' + html(day.venue[key]) + '</textarea></label>').join('') +
          input('Abgestimmt am (optional)', 'venueDate', day.venueDate, 'date'), form => save(next => {
            next.weddingDay.venueDate = form.get('venueDate');
            next.weddingDay.venue = Object.fromEntries(Object.keys(venueLabels).map(key => [key, form.get(key).trim()]));
          }));
      },
    },
  };
}
