import { localId } from './local-id.mjs';
export function orderEvents(events) {
  return [...events].sort((a, b) => Number(Boolean(a.nextDay)) - Number(Boolean(b.nextDay)) || a.time.localeCompare(b.time));
}

export function createSchedule({ getState, html, button, input, intro, modal, save, update, remove, print, todayFormat }) {
  const rows = () => orderEvents(getState().schedule);

  function form(id) {
    const event = rows().find(entry => entry.id === id) ??
      { id: localId(), time: '', title: '', place: '', owner: '', note: '' };
    modal(id ? 'Programmpunkt bearbeiten' : 'Programmpunkt hinzufügen',
      input('Uhrzeit', 'time', event.time, 'time', 'required') +
      '<label class="check"><input type="checkbox" name="nextDay"' + (event.nextDay ? ' checked' : '') + '> Am Folgetag (nach Mitternacht)</label>' +
      input('Programmpunkt', 'title', event.title, 'text', 'required maxlength="160"') +
      input('Ort', 'place', event.place, 'text', 'maxlength="160"') +
      input('Zuständig', 'owner', event.owner, 'text', 'maxlength="160"') +
      '<label>Hinweise (optional)<textarea name="note" rows="3" maxlength="500">' + html(event.note) + '</textarea></label>' +
      '<fieldset class="stack"><legend>Plan B (optional)</legend>' +
      '<label>Alternative<textarea name="alternative" rows="2" maxlength="500">' + html(event.alternative) + '</textarea></label>' +
      input('Wer entscheidet?', 'decisionOwner', event.decisionOwner, 'text', 'maxlength="160"') +
      input('Entscheidung bis', 'decisionTime', event.decisionTime, 'time') +
      input('Wer wird informiert?', 'notify', event.notify, 'text', 'maxlength="160"') + '</fieldset>',
      form => save(next => update(next.schedule, {
        id: event.id, time: form.get('time'), title: form.get('title').trim(), nextDay: form.has('nextDay'),
        place: form.get('place').trim(), owner: form.get('owner').trim(), note: form.get('note').trim(),
        alternative: form.get('alternative').trim(), decisionOwner: form.get('decisionOwner').trim(),
        decisionTime: form.get('decisionTime'), notify: form.get('notify').trim(),
      })));
  }

  function timeline(events, editable) {
    return '<ol class="schedule-list">' + events.map(event =>
      '<li class="schedule-item"><div><time datetime="' + event.time + '">' + event.time + '</time>' +
      (event.nextDay ? '<small class="muted">Folgetag</small>' : '') + '</div><div><h3>' + html(event.title) + '</h3>' +
      (event.place ? '<p class="muted">Ort · ' + html(event.place) + '</p>' : '') +
      (event.owner ? '<p class="muted">Zuständig · ' + html(event.owner) + '</p>' : '') +
      (event.note ? '<p class="schedule-note">' + html(event.note) + '</p>' : '') +
      (event.alternative ? '<p class="schedule-note"><strong>Plan B</strong> · ' + html(event.alternative) + '</p>' : '') +
      (event.decisionOwner || event.decisionTime ? '<p class="muted">Entscheidung · ' +
        [event.decisionOwner, event.decisionTime && 'bis ' + event.decisionTime].filter(Boolean).map(html).join(' · ') + '</p>' : '') +
      (event.notify ? '<p class="muted">Informieren · ' + html(event.notify) + '</p>' : '') + '</div>' +
      (editable ? '<div class="actions">' + button('Bearbeiten', 'schedule-edit:' + event.id) +
        button('Löschen', 'schedule-delete:' + event.id) + '</div>' : '') + '</li>').join('') + '</ol>';
  }

  function preview() {
    const profile = getState().profile;
    const content = '<article class="schedule-print"><header><p>' + html(profile.names) +
      '</p><h2>Tagesablauf</h2><p>' + html(profile.date ? todayFormat(profile.date) : profile.year) +
      ' · ' + html(profile.venue) + '</p></header>' + timeline(rows(), false) + '</article>';
    modal('Tagesablauf · Druckvorschau', '<div class="seat-preview">' + content + '</div>',
      () => print(content, '210mm 297mm', '16mm', 'tagesablauf'), 'PDF speichern');
  }

  return {
    view() {
      const events = rows();
      return intro('Tagesablauf', 'Uhrzeiten, Orte und Zuständigkeiten für euren Hochzeitstag.') +
        '<section class="card"><div class="bar"><h2>Programm</h2><div class="actions">' +
        (events.length ? button('Druckvorschau', 'schedule-print') : '') +
        button('Programmpunkt hinzufügen', 'schedule-edit', 'primary') + '</div></div>' +
        (events.length ? timeline(events, true) : '<p class="muted">Noch kein Programmpunkt erfasst.</p>') + '</section>';
    },
    actions: {
      'schedule-edit': form, 'schedule-print': preview,
      'schedule-delete': id => remove('schedule', id, rows().find(event => event.id === id).title),
    },
  };
}
