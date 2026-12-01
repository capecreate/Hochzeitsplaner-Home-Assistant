export function createGuestLinks({ getState, html, button, input, modal, save, uid, request }) {
  const portal = () => getState().guestPortal;

  function settings() {
    modal('Gastformular', '<label class="check"><input type="checkbox" name="enabled"' + (portal().enabled ? ' checked' : '') +
      '> Online-Rückmeldungen erlauben</label>' +
      input('Öffentliche Tailscale-Adresse', 'address', portal().address, 'url', 'maxlength="240" placeholder="https://geraet.netz.ts.net:8443"') +
      input('Rückmeldefrist (optional)', 'deadline', portal().deadline, 'date') +
      '<p class="muted">Die manuelle Gästeliste bleibt jederzeit verfügbar. Die öffentliche Adresse muss auf den separaten Gastdienst zeigen.</p>',
    form => save(next => {
      const address = form.get('address').trim();
      if (address && !/^https:\/\/[a-z\d][a-z\d.-]*\.ts\.net(?::(?:443|8443|10000))?\/?$/i.test(address)) {
        throw new Error('Verwende die HTTPS-Adresse von Tailscale Funnel ohne zusätzlichen Pfad.');
      }
      if (form.has('enabled') && !address) throw new Error('Hinterlege zuerst die öffentliche Gastadresse.');
      Object.assign(next.guestPortal, { enabled: form.has('enabled'), address, deadline: form.get('deadline') });
    }));
  }

  function create() {
    const state = getState();
    const linked = new Set(portal().invitations.flatMap(invitation => invitation.guests));
    const options = state.guests.filter(guest => !linked.has(guest.id));
    modal('Einladungslink erstellen', '<p>Wähle die Personen, die gemeinsam über diesen Link antworten dürfen.</p>' +
      '<fieldset><legend>Eingeladene Personen</legend>' + options.map(guest =>
        '<label class="check"><input type="checkbox" name="people" value="' + html(guest.id) + '"> ' +
        html(guest.name) + (guest.household ? ' · ' + html(guest.household) : '') + '</label>').join('') + '</fieldset>',
    async form => {
      const guests = form.getAll('people');
      if (!guests.length || guests.length > 30) throw new Error('Wähle zwischen 1 und 30 Personen.');
      const response = await request();
      if (!response.ok) throw new Error('Der Link konnte nicht erstellt werden.');
      const { token, hash } = await response.json();
      await save(next => { next.guestPortal.invitations.push({ id: uid(), guests, hash, locked: false }); });
      const link = new URL(portal().address);
      link.hash = token;
      return () => modal('Persönlicher Einladungslink',
        '<p>Speichere oder teile den Link jetzt. Er wird aus Datenschutzgründen nur hier angezeigt. Gib ihn nur an die ausgewählten Personen weiter.</p>' +
        input('Link zum Kopieren', 'invitation', link.href, 'url', 'readonly') +
        '<a href="' + html(link.href) + '" target="_blank" rel="noopener noreferrer">Gastformular öffnen</a>', () => {}, 'Fertig');
    }, 'Link erstellen');
  }

  return {
    view() {
      const { guests } = getState();
      const { enabled, invitations } = portal();
      return '<section class="card stack"><div class="bar"><h2>Gastformular · ' + (enabled ? 'Ein' : 'Aus') + '</h2><div class="actions">' +
        button('Gastformular einstellen', 'portal-settings') +
        (enabled && guests.length > invitations.flatMap(item => item.guests).length ? button('Link erstellen', 'portal-create') : '') +
        '</div></div>' + invitations.map(item => '<div class="row"><strong>' + html(item.guests.map(id => guests.find(guest => guest.id === id)?.name).join(', ')) +
          '</strong>' + button(item.locked ? 'Antworten freigeben' : 'Antworten sperren', 'portal-lock:' + item.id) +
          button('Link widerrufen', 'portal-revoke:' + item.id) + '</div>').join('') + '</section>';
    },
    actions: {
      'portal-settings': settings,
      'portal-create': create,
      'portal-lock': id => save(next => {
        const item = next.guestPortal.invitations.find(invitation => invitation.id === id);
        item.locked = !item.locked;
      }),
      'portal-revoke': id => modal('Einladungslink widerrufen', '<p>Der Link wird ungültig. Bereits gespeicherte Antworten bleiben erhalten.</p>',
        () => save(next => { next.guestPortal.invitations = next.guestPortal.invitations.filter(invitation => invitation.id !== id); }), 'Widerrufen'),
    },
  };
}
