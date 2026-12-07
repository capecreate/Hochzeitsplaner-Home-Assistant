const suggestions = [
  ['standesamt', 'Trauung', 'Standesamttermin und erforderliche Unterlagen klären'],
  ['ringe', 'Trauung', 'Eheringe auswählen und Gravur prüfen'],
  ['kleidung', 'Vorbereitung', 'Hochzeitskleidung und letzte Anprobe terminieren'],
  ['save-the-date', 'Gäste & Einladungen', 'Save-the-Date prüfen und verschicken'],
  ['rueckmeldefrist', 'Gäste & Einladungen', 'Rückmeldefrist und Kontaktweg in der Einladung angeben'],
  ['anreise', 'Gäste & Einladungen', 'Anreise, Parken und barrierefreien Zugang mit der Location klären'],
  ['unterkunft', 'Gäste & Einladungen', 'Unterkunft und Heimfahrt für auswärtige Gäste klären'],
  ['allergien', 'Dienstleister', 'Menüwünsche und benötigte Allergeninformationen mit Catering abstimmen'],
  ['schlusszahl', 'Dienstleister', 'Verbindliche Gästezahl und Meldefrist mit Catering bestätigen'],
  ['zahlungsplan', 'Dienstleister', 'Anzahlungen, Restzahlungen und Fälligkeiten prüfen'],
  ['schlechtwetter', 'Hochzeitstag', 'Schlechtwetter-Alternative und Treffpunkt festlegen'],
  ['lieferungen', 'Gestaltung & Aufbau', 'Liefer- und Aufbauzeiten mit Location und Dienstleistern bestätigen'],
  ['probedruck', 'Gestaltung & Aufbau', 'Probedruck für Menükarten, Tischkarten und Platzübersicht prüfen'],
  ['notfall', 'Hochzeitstag', 'Kontaktblatt an die zuständigen Helfer weitergeben'],
  ['rueckgabe', 'Nach der Hochzeit', 'Leihmaterial und Deko zurückgeben'],
  ['abschluss', 'Nach der Hochzeit', 'Offene Rechnungen, Dankeskarten und Archiv abschließen'],
];

const normalize = value => value.trim().toLocaleLowerCase('de-AT');

export function availableSuggestions(tasks) {
  const keys = new Set(tasks.map(task => task.suggestion));
  const titles = new Set(tasks.map(task => normalize(task.title)));
  return suggestions.filter(([key, , title]) => !keys.has(key) && !titles.has(normalize(title)));
}

export function addSuggestions(tasks, selected, newId) {
  const keys = new Set(selected);
  return availableSuggestions(tasks).filter(([key]) => keys.has(key)).map(([suggestion, category, title]) =>
    ({ id: newId(), suggestion, category, title, done: false, due: '', owner: '', documents: [] }));
}
