import { localId } from './local-id.mjs';
export function selectedContacts(contacts, ids) {
  const selected = new Set(ids);
  return contacts.filter(contact => selected.has(contact.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'de-AT'));
}

export function createEventPrep({ getState, html, button, input, intro, modal, save, update, remove, print, todayFormat, render }) {
  const contacts = () => selectedContacts(getState().contacts, getState().contacts.map(contact => contact.id));
  const setup = () => [...getState().setup].sort((a, b) => a.area.localeCompare(b.area, 'de-AT') || a.title.localeCompare(b.title, 'de-AT'));
  const line = (label, value) => value ? '<p class="muted">' + label + ' · ' + html(value) + '</p>' : '';
  const field = (label, name, value, max = 160, required = false, type = 'text') =>
    input(label, name, value, type, 'maxlength="' + max + '"' + (required ? ' required' : ''));
  const checks = (entries, name, selected, title, display) => entries.length ?
    '<fieldset><legend>' + title + '</legend>' + entries.map(entry => '<label class="check"><input type="checkbox" name="' +
      name + '" value="' + html(entry.id) + '"' + (selected.includes(entry.id) ? ' checked' : '') + '>' +
      html(display(entry)) + '</label>').join('') + '</fieldset>' : '';

  function contactForm(id) {
    const contact = contacts().find(entry => entry.id === id) ??
      { id: localId(), name: '', role: '', phone: '', email: '' };
    modal(id ? 'Kontakt bearbeiten' : 'Kontakt hinzufügen',
      field('Name', 'name', contact.name, 160, true) + field('Rolle / Organisation', 'role', contact.role) +
      field('Telefon', 'phone', contact.phone, 80, false, 'tel') + field('E-Mail', 'email', contact.email, 160, false, 'email'),
      form => save(next => update(next.contacts, { ...contact,
        ...Object.fromEntries(['name', 'role', 'phone', 'email'].map(key => [key, form.get(key).trim()])),
      })));
  }

  function setupForm(id) {
    const existing = setup().find(entry => entry.id === id);
    const item = existing ?? { id: localId(), title: '', area: '', owner: '', quantity: 1, done: false, designs: [] };
    const designs = getState().designs;
    modal(id ? 'Aufbaupunkt bearbeiten' : 'Aufbaupunkt hinzufügen',
      field('Was wird gebraucht?', 'title', item.title, 160, true) +
      field('Bereich (z. B. Eingang)', 'area', item.area, 160, true) +
      input('Stückzahl', 'quantity', item.quantity, 'number', 'min="1" max="9999" step="1" required') +
      field('Wer bringt es mit?', 'owner', item.owner) +
      checks(designs, 'designs', item.designs, 'Entwürfe verknüpfen', design => design.title),
      form => save(next => update(next.setup, {
        ...item, title: form.get('title').trim(), area: form.get('area').trim(), owner: form.get('owner').trim(),
        quantity: Number(form.get('quantity')), designs: form.getAll('designs'),
      })));
  }

  function printPreview(title, content) {
    const profile = getState().profile;
    const markup = '<article class="schedule-print"><header><p>' + html(profile.names) +
      '</p><h2>' + html(title) + '</h2><p>' + html(profile.date ? todayFormat(profile.date) : profile.year) +
      ' · ' + html(profile.venue) + '</p></header>' + content + '</article>';
    modal(title + ' · Druckvorschau', '<div class="seat-preview">' + markup + '</div>',
      () => print(markup, '210mm 297mm', '16mm', title === 'Kontaktblatt' ? 'kontaktblatt' : 'aufbauliste'), 'PDF speichern');
  }

  function contactRows(entries, editing) {
    return '<ul class="prep-list">' + entries.map(contact =>
      '<li class="prep-row"><div><h3>' + html(contact.name) + '</h3>' + line('Rolle', contact.role) +
      line('Telefon', contact.phone) + line('E-Mail', contact.email) + '</div>' +
      (editing ? '<div class="actions">' + button('Bearbeiten', 'contact-edit:' + contact.id) +
        button('Löschen', 'contact-delete:' + contact.id) + '</div>' : '') + '</li>').join('') + '</ul>';
  }

  function chooseContacts() {
    modal('Kontakte für den Druck auswählen', '<p class="muted">Nur ausgewählte Kontakte erscheinen mit ihren Kontaktdaten auf dem Blatt.</p>' +
      checks(contacts(), 'contacts', [], 'Ansprechpersonen', contact => [contact.name, contact.role].filter(Boolean).join(' · ')),
      form => {
        const chosen = selectedContacts(getState().contacts, form.getAll('contacts'));
        if (!chosen.length) throw new Error('Wähle mindestens einen Kontakt aus.');
        return () => printPreview('Kontaktblatt', contactRows(chosen, false));
      }, 'Druckvorschau anzeigen');
  }

  function setupRows(editing) {
    const entries = setup();
    const sections = new Map();
    for (const entry of entries) {
      if (!sections.has(entry.area)) sections.set(entry.area, []);
      sections.get(entry.area).push(entry);
    }
    return [...sections].map(([area, items]) => '<section class="prep-area"><h3>' + html(area) +
      '</h3><ul class="prep-list">' + items.map(item => {
        const status = item.done ? 'Aufgebaut' : 'Offen';
        const designs = item.designs.map(id => getState().designs.find(design => design.id === id));
        return '<li class="prep-row"><div><strong>' + item.quantity + ' × ' + html(item.title) + '</strong> <span class="pill">' + status + '</span>' +
          line('Mitbringen', item.owner) + (designs.length ? (editing ? '<div class="actions prep-links">' +
            designs.map(design => button(html(design.title), 'setup-design:' + design.id)).join('') + '</div>' :
            line('Entwürfe', designs.map(design => design.title).join(', '))) : '') + '</div>' +
          (editing ? '<div class="actions">' + button(item.done ? 'Wieder öffnen' : 'Abhaken', 'setup-toggle:' + item.id) +
            button('Bearbeiten', 'setup-edit:' + item.id) + button('Löschen', 'setup-delete:' + item.id) + '</div>' : '') +
          '</li>';
      }).join('') + '</ul></section>').join('');
  }

  function panel(title, description, heading, content, preview, add) {
    return intro(title, description) + '<section class="card"><div class="bar"><h2>' + heading +
      '</h2><div class="actions">' + preview + add + '</div></div>' + content + '</section>';
  }

  return {
    contactsView: () => panel('Kontaktblatt', 'Ansprechpersonen für den Hochzeitstag sammeln und gezielt zum Drucken auswählen.',
      'Ansprechpersonen', contacts().length ? contactRows(contacts(), true) : '<p class="muted">Noch kein Kontakt erfasst.</p>',
      contacts().length ? button('Kontaktblatt drucken', 'contact-print') : '', button('Kontakt hinzufügen', 'contact-edit', 'primary')),
    setupView: () => panel('Deko & Aufbau', 'Pro Bereich festhalten, was gebraucht wird, wer es mitbringt und was bereits aufgebaut ist.',
      'Aufbauliste', setup().length ? setupRows(true) : '<p class="muted">Noch kein Aufbaupunkt erfasst.</p>',
      setup().length ? button('Druckvorschau', 'setup-print') : '', button('Aufbaupunkt hinzufügen', 'setup-edit', 'primary')),
    actions: {
      'contact-edit': contactForm, 'contact-print': chooseContacts,
      'contact-delete': id => remove('contacts', id, contacts().find(contact => contact.id === id).name),
      'setup-edit': setupForm, 'setup-print': () => printPreview('Deko- und Aufbauliste', setupRows(false)),
      'setup-toggle': async id => {
        await save(next => { const item = next.setup.find(entry => entry.id === id); item.done = !item.done; });
        render();
      },
      'setup-delete': id => remove('setup', id, setup().find(item => item.id === id).title),
    },
  };
}
