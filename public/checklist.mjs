const suggestions = [
  ['standesamt', 'Trauung', 'Standesamttermin und erforderliche Unterlagen klären'],
  ['ringe', 'Trauung', 'Eheringe auswählen und Gravur prüfen'],
  ['kleidung', 'Vorbereitung', 'Hochzeitskleidung und letzte Anprobe terminieren'],
  ['trauzeugen', 'Trauung', 'Trauzeug:innen fragen und Aufgaben mit ihnen besprechen'],
  ['musik-trauung', 'Trauung', 'Musik und Ablauf für Einzug, Trauung und Auszug abstimmen'],
  ['save-the-date', 'Gäste & Einladungen', 'Save-the-Date prüfen und verschicken'],
  ['rueckmeldefrist', 'Gäste & Einladungen', 'Rückmeldefrist und Kontaktweg in der Einladung angeben'],
  ['anreise', 'Gäste & Einladungen', 'Anreise, Parken und barrierefreien Zugang mit der Location klären'],
  ['unterkunft', 'Gäste & Einladungen', 'Unterkunft und Heimfahrt für auswärtige Gäste klären'],
  ['rueckmeldungen', 'Gäste & Einladungen', 'Nach Ablauf der Rückmeldefrist bei offenen Einladungen nachfragen'],
  ['sitzgruppen', 'Gäste & Einladungen', 'Tagesplätze und Abendsektionen mit der finalen Gästeliste abgleichen'],
  ['allergien', 'Dienstleister', 'Menüwünsche und benötigte Allergeninformationen mit Catering abstimmen'],
  ['schlusszahl', 'Dienstleister', 'Verbindliche Gästezahl und Meldefrist mit Catering bestätigen'],
  ['zahlungsplan', 'Dienstleister', 'Anzahlungen, Restzahlungen und Fälligkeiten prüfen'],
  ['fotomotive', 'Dienstleister', 'Gruppenfotos, Wunschmotive und Zeitfenster mit dem Fototeam abstimmen'],
  ['schlechtwetter', 'Hochzeitstag', 'Schlechtwetter-Alternative und Treffpunkt festlegen'],
  ['lieferungen', 'Gestaltung & Aufbau', 'Liefer- und Aufbauzeiten mit Location und Dienstleistern bestätigen'],
  ['probedruck', 'Gestaltung & Aufbau', 'Probedruck für Menükarten, Tischkarten und Platzübersicht prüfen'],
  ['papeterie-freigabe', 'Gestaltung & Aufbau', 'Namen, Datum, Adresse und Druckformat auf der Papeterie gegenlesen'],
  ['tonprobe', 'Hochzeitstag', 'Mikrofon, Musikeinspielung und Ansprechperson für Technik prüfen'],
  ['notfall', 'Hochzeitstag', 'Kontaktblatt an die zuständigen Helfer weitergeben'],
  ['rueckgabe', 'Nach der Hochzeit', 'Leihmaterial und Deko zurückgeben'],
  ['dank', 'Nach der Hochzeit', 'Dankeskarten vorbereiten und versenden'],
  ['abschluss', 'Nach der Hochzeit', 'Offene Rechnungen, Dankeskarten und Archiv abschließen'],
];

const normalize = value => value.trim().toLocaleLowerCase('de-AT');

export function availableSuggestions(tasks) {
  const keys = new Set(tasks.map(task => task.suggestion));
  const titles = new Set(tasks.map(task => normalize(task.title)));
  return suggestions.filter(([key, , title]) => !keys.has(key) && !titles.has(normalize(title)));
}

export function timelySuggestions(state, today) {
  const { profile, guests, designs, guestPortal, weddingDay } = state;
  const hasSaveDate = designs.some(design => ['save-date', 'save-date-mobile'].includes(design.format));
  const pending = guests.some(guest => (guest.rsvp ?? 'pending') === 'pending');
  const choices = [
    pending && guestPortal.deadline && guestPortal.deadline < today && ['rueckmeldungen', 'Die Rückmeldefrist ist abgelaufen.'],
    profile.date && profile.date >= today && !hasSaveDate && ['save-the-date', 'Das Datum steht fest. Eine Save-the-Date-Karte fehlt noch.'],
    designs.length > 0 && ['papeterie-freigabe', 'Es gibt gespeicherte Entwürfe zum Gegenlesen.'],
    weddingDay.cateringDue && !weddingDay.cateringConfirmed && ['schlusszahl', 'Die Meldefrist ist erfasst. Der Cateringstand ist noch offen.'],
  ].filter(Boolean);
  const available = new Set(availableSuggestions(state.tasks).map(([key]) => key));
  return choices.filter(([key]) => available.has(key)).slice(0, 3);
}

export function addSuggestions(tasks, selected, newId) {
  const keys = new Set(selected);
  return availableSuggestions(tasks).filter(([key]) => keys.has(key)).map(([suggestion, category, title]) =>
    ({ id: newId(), suggestion, category, title, done: false, due: '', owner: '', documents: [] }));
}
