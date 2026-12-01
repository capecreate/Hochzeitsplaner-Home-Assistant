const status = document.querySelector('#status');
const form = document.querySelector('form');
const container = document.querySelector('#people');
const couple = document.querySelector('#couple');
const button = form.querySelector('button');
const confirmation = document.querySelector('#confirmation');
const confirmationTitle = document.querySelector('#confirmation-title');
const confirmationMessage = document.querySelector('#confirmation-message');
const reviewReply = document.querySelector('#review-reply');
const token = location.hash.slice(1);
const request = (path, body = {}) => fetch(path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, ...body }),
});
const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

function showConfirmation(replies) {
  const allAccepted = replies.every(reply => reply === 'yes');
  const allDeclined = replies.every(reply => reply === 'no');
  confirmationTitle.textContent = allAccepted ? 'Voilà, wir sehen uns auf der Tanzfläche!' :
    allDeclined ? 'Schade, wir stoßen auf euch an.' : 'Einmal Tanzfläche, einmal aus der Ferne.';
  confirmationMessage.textContent = allAccepted ? 'Eure Rückmeldung ist gespeichert. Die Tanzschuhe dürfen schon mal aus dem Schrank.' :
    allDeclined ? 'Eure Absage ist gespeichert. Danke, dass ihr uns Bescheid gegeben habt.' :
      'Eure Zu- und Absagen sind gespeichert. Danke fürs Bescheidgeben!';
  form.hidden = true;
  status.hidden = true;
  confirmation.hidden = false;
  confirmationTitle.focus();
}

reviewReply.onclick = async () => {
  reviewReply.disabled = true;
  try {
    await load();
    confirmation.hidden = true;
    status.hidden = false;
    status.focus();
  } catch {
    confirmationMessage.textContent = 'Eure Rückmeldung ist gespeichert. Sie konnte gerade nicht erneut geladen werden.';
  } finally { reviewReply.disabled = false; }
};

async function load(message) {
  const response = await request('/invitation');
  if (!response.ok) {
    form.hidden = true;
    couple.hidden = true;
    status.textContent = 'Dieser Einladungslink ist nicht verfügbar. Bitte meldet euch beim Brautpaar.';
    return;
  }
  const invite = await response.json();
  couple.textContent = invite.names;
  couple.hidden = false;
  status.textContent = message || (invite.closed ? 'Die Online-Rückmeldung ist geschlossen.' :
    (invite.deadline ? 'Rückmeldung bis ' + invite.deadline.split('-').reverse().join('.') : 'Bitte gebt pro Person Bescheid.'));
  const controls = invite.guests.map(guest => {
    const fields = element('fieldset');
    const choice = element('select');
    if (!guest.rsvp || guest.rsvp === 'pending') choice.add(new Option('Offen', 'pending'));
    for (const [value, label] of [['yes', 'Zugesagt'], ['no', 'Abgesagt']]) {
      choice.add(new Option(label, value));
    }
    choice.value = guest.rsvp ?? 'pending';
    const replyLabel = element('label', 'Rückmeldung');
    replyLabel.append(choice);
    const menuLabel = element('label', 'Menüwunsch (optional)');
    const menu = element('input');
    menu.maxLength = 160;
    menu.value = guest.menu ?? '';
    menuLabel.append(menu);
    const updateMenu = () => { menuLabel.hidden = choice.value !== 'yes'; };
    choice.onchange = updateMenu;
    updateMenu();
    fields.disabled = invite.closed;
    fields.append(element('legend', guest.name), element('p', guest.group === 'day' ? 'Ganztägig eingeladen' : 'Zur Abendfeier eingeladen'), replyLabel, menuLabel);
    return { fields, choice, menu, guest };
  });
  container.replaceChildren(...controls.map(control => control.fields));
  form.hidden = false;
  button.hidden = invite.closed;
  form.onsubmit = async event => {
    event.preventDefault();
    const answers = controls.map(({ guest, choice, menu }) => ({
      id: guest.id, previous: guest.rsvp ?? 'pending', previousMenu: guest.menu ?? '',
      rsvp: choice.value, menu: choice.value === 'yes' ? menu.value : '',
    })).filter(answer => answer.rsvp !== 'pending' && (answer.rsvp !== answer.previous || answer.menu !== answer.previousMenu));
    if (!answers.length) { status.textContent = 'Wählt eine geänderte Zu- oder Absage zum Speichern.'; return; }
    const replies = controls.map(({ choice }) => choice.value).filter(value => value !== 'pending');
    button.disabled = true;
    try {
      const reply = await request('/reply', { answers });
      if (reply.ok) showConfirmation(replies);
      else if (reply.status === 409) await load('Die Rückmeldung wurde inzwischen geändert. Bitte prüft den aktuellen Stand.');
      else if ([403, 404].includes(reply.status)) await load();
      else status.textContent = 'Die Rückmeldung konnte nicht gespeichert werden. Bitte versucht es erneut.';
    } catch { status.textContent = 'Verbindung unterbrochen. Bitte versucht es erneut.'; }
    finally { button.disabled = false; }
  };
}

load().catch(() => { status.textContent = 'Die Einladung konnte nicht geladen werden. Bitte ladet die Seite erneut.'; });
