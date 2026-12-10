import { localId } from './local-id.mjs';
import { assignGuest, newPlan, printGuests, roomHasOverlap, seatingRows } from './seating-model.mjs';
import { cardSheets } from './cards.mjs';
import { makeIllustratedTemplate, makeTemplate, profileFields, stationerySeries } from './design-templates.mjs';

const groupLabels = { day: 'Tagesgäste', evening: 'Abendgäste' };
const styleChoices = Object.entries(stationerySeries).map(([key, name]) => ['set/' + key, name]);

export function createSeating({ getState, html, button, input, select, intro, modal, save, update, render, print, board }) {
  let planId;
  let group = 'day';
  const plans = () => getState().seating;
  const guests = () => getState().guests;
  const active = () => plans().find(plan => plan.id === planId) ?? plans()[0];
  const areas = plan => plan.areas.filter(area => area.group === group);
  const rows = plan => seatingRows(plan, guests(), group);
  const mutate = change => {
    const id = active().id;
    return save(next => change(next.seating.find(plan => plan.id === id), next));
  };
  const title = plan => plan.print.title || (group === 'day' ? 'Findet euren Platz' : 'Findet eure Sektion');
  const destination = row => row.area ? html(row.area.name) + (row.assignment.seat ? ' · Platz ' + row.assignment.seat : '') : 'Offen';
  const label = () => group === 'day' ? 'Tisch' : 'Sektion';
  const defaultTemplate = plan => plan.print.artwork ? 'set/' + plan.print.artwork : '';
  const printableTemplate = (key, format, saved) => key.startsWith('set/') && Object.hasOwn(stationerySeries, key.slice(4)) ?
    makeIllustratedTemplate(key.slice(4), format, localId) : saved.find(design => design.id === key);
  const templateOptions = saved => Object.fromEntries([
    ['', 'Standard'], ...styleChoices, ...saved.map(design => [design.id, design.title + ' (eigener Entwurf)']),
  ]);
  const declinedWarning = (people, printing = false) => {
    const count = people.filter(row => row.area && row.guest.rsvp === 'no').length;
    return count ? '<p class="room-warning">' + count +
      (count === 1 ? ' abgesagter Gast ist noch zugewiesen.' : ' abgesagte Gäste sind noch zugewiesen.') +
      (printing ? ' Diese Zuweisungen bleiben im Ausdruck enthalten. Prüfe sie vor dem Drucken.' : ' Prüfe die markierten Einträge.') + '</p>' : '';
  };

  function roomMap(plan, interactive) {
    const assigned = new Map();
    for (const entry of plan.assignments) assigned.set(entry.area, (assigned.get(entry.area) ?? 0) + 1);
    const placed = areas(plan).filter(area => area.position);
    const overlaps = roomHasOverlap(placed);
    const tags = placed.map(area => {
      const { x, y } = area.position;
      const count = assigned.get(area.id) ?? 0;
      const occupancy = area.capacity ? count + ' / ' + area.capacity + (group === 'day' ? ' Plätze' : ' Gäste') :
        count + (count === 1 ? ' Gast' : ' Gäste');
      const text = '<span class="room-symbol" aria-hidden="true"></span><strong>' + html(area.name) + '</strong><small>' + occupancy + '</small>';
      const style = 'left:' + (9 + .82 * x) + '%;top:' + (19 + .66 * y) + '%';
      const attrs = ' class="room-marker room-marker-' + group + '" style="' + style + '"';
      return interactive ? '<button type="button"' + attrs + ' data-action="room-position:' + area.id + '" aria-label="' +
        html(area.name + ' · ' + occupancy + ' · Position ändern') + '">' + text + '</button>' :
        '<span' + attrs + '>' + text + '</span>';
    }).join('');
    return (overlaps ? '<p class="room-warning">Einige Markierungen liegen dicht beieinander. Die Positionsliste darunter bleibt vollständig.</p>' : '') +
      (interactive && placed.length ? '<p class="room-mobile-hint muted">Für den ganzen Raumplan seitlich wischen.</p>' : '') +
      '<div class="room-scroll"' + (interactive && placed.length ? ' role="region" aria-label="Schematischer Raumplan" tabindex="0"' : '') + '>' +
      (placed.length ? '<div class="room-map"><span class="room-front" aria-hidden="true">Vorne</span>' + tags + '</div>' :
        '<div class="room-map room-map-empty">Platziere einen Bereich über „Im Raum platzieren“.</div>') + '</div>' +
      (placed.length ? '<ul class="room-positions" aria-label="Positionsliste">' + placed.map(area => '<li>' +
        html(area.name) + ' · ' + (assigned.get(area.id) ?? 0) + ' Gäste · x ' + area.position.x + ' % / y ' +
        area.position.y + ' %</li>').join('') + '</ul>' : '');
  }

  function roomPosition(id) {
    const area = areas(active()).find(item => item.id === id);
    modal(label() + ' platzieren', '<p>' + html(area.name) + '</p><p class="muted">0 steht für links bzw. oben, 100 für rechts bzw. unten.</p>' +
      input('Waagrecht (%)', 'x', area.position?.x ?? 50, 'number', 'min="0" max="100" step="1" required') +
      input('Senkrecht (%)', 'y', area.position?.y ?? 50, 'number', 'min="0" max="100" step="1" required') +
      '<label class="check"><input type="checkbox" name="unplace"> Position entfernen</label>',
    form => mutate(plan => {
      const target = plan.areas.find(item => item.id === id);
      if (form.has('unplace')) delete target.position;
      else target.position = { x: Number(form.get('x')), y: Number(form.get('y')) };
    }));
  }

  function planForm(mode) {
    const original = active();
    const name = mode === 'copy' ? original.name.slice(0, 110) + ' – Kopie' : mode === 'rename' ? original.name : '';
    modal(mode === 'rename' ? 'Variante umbenennen' : 'Sitzplanvariante anlegen',
      input('Name der Variante', 'name', name, 'text', 'required maxlength="120"'), async form => {
        const name = form.get('name').trim();
        const plan = mode === 'new' ? newPlan(localId(), name) :
          { ...structuredClone(original), name, id: mode === 'copy' ? localId() : original.id };
        await save(next => update(next.seating, plan));
        planId = plan.id;
      });
  }

  function areaForm(id) {
    const existing = active().areas.find(area => area.id === id);
    const area = existing ?? { id: localId(), group, name: '', capacity: group === 'day' ? 8 : null };
    modal(label() + (existing ? ' bearbeiten' : ' hinzufügen'),
      input('Name', 'name', area.name, 'text', 'required maxlength="120"') +
      input(group === 'day' ? 'Plätze' : 'Kapazität (optional)', 'capacity', area.capacity, 'number',
        'min="1" max="2000"' + (group === 'day' ? ' required' : '')),
      form => mutate(plan => {
        const capacity = form.get('capacity') ? Number(form.get('capacity')) : null;
        const assigned = plan.assignments.filter(entry => entry.area === area.id);
        if (capacity && (assigned.length > capacity || assigned.some(entry => entry.seat > capacity))) {
          throw new Error('Die Kapazität würde bestehende Zuweisungen ungültig machen. Weise die betroffenen Gäste zuerst um.');
        }
        update(plan.areas, { ...area, name: form.get('name').trim(), capacity });
      }));
  }

  function assignmentForm(id) {
    const plan = active();
    const guest = guests().find(person => person.id === id);
    if (!plan) throw new Error('Lege zuerst unter Sitzplanung eine Variante an.');
    if (!guest) throw new Error('Dieser Gast ist nicht mehr in der Liste.');
    const current = plan.assignments.find(entry => entry.guest === id);
    const options = { '': 'Keine Zuweisung' };
    for (const area of plan.areas.filter(area => area.group === guest.group)) {
      const taken = plan.assignments.filter(entry => entry.area === area.id && entry.guest !== id);
      if (guest.group === 'day') {
        const occupied = new Set(taken.map(entry => entry.seat));
        for (let seat = 1; seat <= area.capacity; seat++) {
          if (!occupied.has(seat)) options[area.id + '/' + seat] = area.name + ' · Platz ' + seat;
        }
      } else if (!area.capacity || taken.length < area.capacity) options[area.id] = area.name;
    }
    const key = current ? current.area + (current.seat ? '/' + current.seat : '') : '';
    modal(guest.name + ' zuweisen', '<p>' + html(plan.name) + '</p>' +
      select(guest.group === 'day' ? 'Tisch und Platz' : 'Sektion', 'destination', options, key),
      form => mutate((latest, next) => {
        const [area, seat] = form.get('destination').split('/');
        assignGuest(latest, next.guests, id, area, seat ? Number(seat) : null);
      }));
  }

  function printMode(people, draft) {
    const pending = people.filter(row => !row.guest.rsvp || row.guest.rsvp === 'pending').length;
    const declined = people.filter(row => row.guest.rsvp === 'no').length;
    const missing = people.filter(row => row.guest.rsvp === 'yes' && !row.area).length;
    return select('Druckstand', 'guest-print-mode', { final: 'Final · nur zugesagte und zugewiesene Gäste', draft: 'Entwurf · alle Zuweisungen' }, draft ? 'draft' : 'final') +
      '<p class="muted">' + pending + ' Rückmeldungen offen · ' + declined + ' abgesagt · ' + missing + ' zugesagt ohne Zuweisung.</p>';
  }

  function posterPreview(templateId, draft = false) {
    const plan = active();
    templateId ??= defaultTemplate(plan);
    const people = rows(plan);
    const assigned = printGuests(people, draft);
    const profile = getState().profile;
    const templates = getState().designs.filter(design => design.format === 'poster');
    const template = printableTemplate(templateId, 'poster', templates);
    const accent = template?.elements.findLast(element => element.kind === 'text')?.color ?? plan.print.accent;
    const header = template ? board(template, false, {
      ...profileFields(profile), Ueberschrift: title(plan),
    }) : '<header><p>' + html(profile.names) + '</p><h2>' + html(title(plan)) + '</h2><p>' + html(profile.venue) + '</p></header>';
    const overview = areas(plan).map(area => '<li>' + html(area.name) + '</li>').join('');
    const content = '<div class="seat-poster" style="--seat-accent:' + html(accent) +
      (template ? ';background:' + html(template.background) + ';color:' + html(accent) : '') + '">' + header +
      '<ul class="seat-poster-areas" aria-label="Bereiche">' + overview + '</ul><ul class="seat-index">' +
      assigned.map(row => '<li><strong>' + html(row.guest.name) + '</strong><span>' + destination(row) + '</span></li>').join('') + '</ul></div>';
    modal('Platzübersicht · A1',
      select('Papeterie-Stil oder eigener Entwurf', 'poster-template', templateOptions(templates), templateId) +
      printMode(people, draft) + (draft ? declinedWarning(people, true) : '') +
      '<div class="seat-preview">' + (assigned.length ? content : '<p>Für diesen Druckstand gibt es keine Gäste.</p>') + '</div>',
      () => {
        if (!assigned.length) throw new Error('Für diesen Druckstand gibt es keine zugewiesenen Gäste.');
        return print(content, '594mm 841mm', '24mm', 'platzuebersicht');
      }, 'PDF speichern');
  }

  function personalPrint(templateId, draft = false) {
    const plan = active();
    templateId ??= defaultTemplate(plan);
    const people = rows(plan);
    const day = group === 'day';
    const assigned = printGuests(people, draft);
    const sheets = day ? cardSheets(assigned) : areas(plan).map(area => [{ Sektion: area.name }]);
    if (!day && !sheets.length) throw new Error('Lege zuerst eine Abendsektion an.');
    const format = day ? 'card' : 'section';
    const templates = getState().designs.filter(design => design.format === format);
    const template = printableTemplate(templateId, format, templates) ?? makeTemplate('klassisch', format, localId);
    if (!templateId) for (const element of template.elements) element.color = plan.print.accent;
    const count = sheets.reduce((sum, sheet) => sum + sheet.length, 0);
    const describe = day ? count + ' Tischkarten. ' :
      count + (count === 1 ? ' Sektionsschild. ' : ' Sektionsschilder. ');
    const markup = batch => batch.map(sheet => '<div class="' + (day ? 'personal-card-sheet' : 'personal-section-sheet') + '">' +
      sheet.map(fields => board(template, false, fields)).join('') + '</div>').join('');
    modal(day ? 'Tischkarten' : 'Sektionsschilder',
      select('Papeterie-Stil oder eigener Entwurf', 'print-template', templateOptions(templates), templateId) +
      (day ? printMode(people, draft) : '') +
      '<p class="muted">' + describe + sheets.length + (sheets.length === 1 ? ' A4-Seite. Vorschau.' : ' A4-Seiten. Vorschau der ersten Seite.') +
      '</p>' + (day && draft ? declinedWarning(people, true) : '') + '<div class="seat-preview">' +
      (sheets.length ? markup(sheets.slice(0, 1)) : '<p>Für diesen Druckstand gibt es keine Gäste.</p>') + '</div>',
      () => {
        if (!sheets.length) throw new Error('Für diesen Druckstand gibt es keine zugewiesenen Gäste.');
        return print(markup(sheets), day ? '210mm 297mm' : '297mm 210mm', '12mm', day ? 'tischkarten' : 'sektionsschilder');
      }, 'PDF speichern');
  }

  function view() {
    const plan = active();
    const heading = intro('Sitzplanung', 'Feste Plätze für Tagesgäste und frei benennbare Sektionen für Abendgäste.');
    if (!plan) return heading + '<section class="card stack"><h2>Ersten Sitzplan anlegen</h2><p class="muted">' +
      'Lege eine Variante an und teile danach Tische und Sektionen ein.</p><div>' +
      button('Sitzplan anlegen', 'seat-new', 'primary') + '</div></section>';
    const people = rows(plan);
    const selectedAreas = areas(plan);
    const assigned = people.filter(row => row.area).length;
    const tabs = Object.entries(groupLabels).map(([key, text]) => '<button type="button" class="' +
      (key === group ? 'primary' : '') + '" data-action="seat-group:' + key + '" aria-pressed="' +
      (key === group) + '">' + text + '</button>').join('');
    return heading + '<div class="bar"><div class="actions">' +
      select('Sitzplanvariante', 'seating-plan', Object.fromEntries(plans().map(p => [p.id, p.name])), plan.id) +
      button('Neue Variante', 'seat-new') + button('Kopieren', 'seat-copy') +
      button('Umbenennen', 'seat-rename') + button('Variante löschen', 'seat-delete') +
      '</div></div><div class="bar" role="group" aria-label="Gästegruppe"><div class="actions">' + tabs +
    '</div><div class="actions">' + button(plan.print.artwork ? 'Papeterie-Stil: ' + stationerySeries[plan.print.artwork] : 'Papeterie-Stil wählen', 'seat-style') +
      button('Platzübersicht', 'seat-poster') + button(group === 'day' ? 'Tischkarten' : 'Sektionsschilder', 'seat-cards') +
      '</div></div>' + (selectedAreas.length ? '<section class="card stack room-panel"><div class="bar"><h2>Raumplan</h2>' +
      (selectedAreas.some(area => area.position) ? button('Raumplan drucken', 'room-print') : '') +
      '</div><p class="muted">Schematische Ansicht ohne Maßstab. ' + (group === 'day' ? 'Runde Symbole zeigen die Tische.' :
        'Schraffierte Felder zeigen die Abendsektionen.') + ' Tippe auf ein Symbol, um die Position zu ändern.</p>' +
      roomMap(plan, true) + '</section>' : '') + declinedWarning(people) + '<div class="seat-grid"><section class="card stack"><div class="bar"><h2>' +
      (group === 'day' ? 'Tische' : 'Sektionen') + '</h2>' + button(label() + ' hinzufügen', 'seat-area', 'primary') +
      '</div>' + (selectedAreas.length ? selectedAreas.map(area => {
        const members = people.filter(row => row.area?.id === area.id);
        return '<article class="seat-area"><div class="bar"><h3>' + html(area.name) + '</h3><span class="pill">' +
          members.length + (area.capacity ? ' / ' + area.capacity : ' Gäste') + '</span></div>' +
          (members.length ? '<ul>' + members.sort((a, b) => a.assignment.seat - b.assignment.seat)
            .map(row => '<li>' + (row.assignment.seat ? row.assignment.seat + ' · ' : '') +
              button(html(row.guest.name), 'guest:' + row.guest.id) + '</li>').join('') + '</ul>' :
            '<p class="muted">Noch frei</p>') + '<div class="actions">' + button('Bearbeiten', 'seat-area:' + area.id) +
          button(area.position ? 'Position ändern' : 'Im Raum platzieren', 'room-position:' + area.id) +
          button('Löschen', 'seat-area-delete:' + area.id) + '</div></article>';
      }).join('') : '<p class="muted">Hier ist noch kein Bereich angelegt.</p>') +
      '</section><section class="card stack"><div class="bar"><h2>' + groupLabels[group] + '</h2><span class="pill">' +
      assigned + ' zugewiesen · ' + (people.length - assigned) + ' offen</span></div>' +
      (people.length ? people.map(row => '<div class="row"><div><strong>' + html(row.guest.name) +
        '</strong><small class="muted">' + destination(row) + (row.guest.rsvp === 'no' ? ' · Abgesagt' : '') + '</small></div>' +
        button(row.area ? 'Umsetzen' : 'Zuweisen', 'seat-assign:' + row.guest.id) + '</div>').join('') :
        '<p class="muted">Für diese Gruppe sind noch keine Gäste erfasst. <a href="#guests">Zur Gästeliste</a></p>') + '</section></div>';
  }

  const actions = {
    'seat-new': () => planForm('new'),
    'seat-copy': () => planForm('copy'),
    'seat-rename': () => planForm('rename'),
    'seat-delete': () => modal('Variante löschen', '<p>' + html(active().name) + ' wird mitsamt ihren Zuweisungen entfernt.</p>',
      () => save(next => { next.seating = next.seating.filter(plan => plan.id !== active().id); }), 'Löschen'),
    'seat-group': key => { group = key; render(); },
    'seat-area': areaForm,
    'seat-area-delete': id => modal(label() + ' löschen',
      '<p>' + html(active().areas.find(area => area.id === id).name) + ' wird entfernt. Zugewiesene Gäste bleiben in der Gästeliste und werden im Plan wieder als offen angezeigt.</p>',
      () => mutate(plan => {
        plan.areas = plan.areas.filter(area => area.id !== id);
        plan.assignments = plan.assignments.filter(entry => entry.area !== id);
      }), 'Löschen'),
    'seat-assign': assignmentForm,
    'room-position': roomPosition,
    'room-print': () => {
      const plan = active();
      const heading = 'Raumplan · ' + plan.name;
      const template = printableTemplate(defaultTemplate(plan), 'poster', []);
      const header = template ? board(template, false, {
        ...profileFields(getState().profile), Ueberschrift: heading,
      }) : '<h2>' + html(heading) + '</h2>';
      const content = header + '<p>Schematisch · ' + groupLabels[group] + '</p>' + roomMap(plan, false);
      modal('Raumplan · PDF-Vorschau', content, () => print(content, '297mm 210mm', '14mm', 'raumplan'), 'PDF speichern');
    },
    'seat-style': () => modal('Papeterie-Stil für diesen Sitzplan',
      select('Papeterie-Stil', 'artwork', Object.fromEntries([['', 'Standard'], ...Object.entries(stationerySeries)]), active().print.artwork ?? '') +
      input('Überschrift der Platzübersicht (optional)', 'title', active().print.title, 'text', 'maxlength="160"') +
      input('Akzentfarbe für Standardübersicht und Standardkarten', 'accent', active().print.accent, 'color'),
      form => mutate(plan => { plan.print = { title: form.get('title').trim(), accent: form.get('accent'), artwork: form.get('artwork') }; })),
    'seat-poster': () => posterPreview(),
    'seat-cards': () => personalPrint(),
  };
  return { view, actions, personalPrint, posterPreview, selectPlan: id => { planId = id; render(); } };
}
