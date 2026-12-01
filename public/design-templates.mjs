export const invitationFields = { Brautleute: 'Marlene & Alex', Location: 'Musterhalle', Jahr: '2028', Datum: '17.06.2028' };
export const sectionFields = { Sektion: 'Arbeitskollegen' };
export const posterFields = { ...invitationFields, Ueberschrift: 'Findet euren Platz' };

export function profileFields(profile) {
  const date = profile.date ? profile.date.split('-').reverse().join('.') : profile.year;
  return { Brautleute: profile.names, Location: profile.venue, Jahr: profile.year, Datum: date };
}

export const templateStyles = {
  botanisch: { name: 'Botanisch', paper: '#edf1e8', ink: '#294435', accent: '#a5b599' },
  klassisch: { name: 'Klassisch', paper: '#fbf4e7', ink: '#63482e', accent: '#b89260' },
  modern: { name: 'Modern', paper: '#f5eaed', ink: '#452f3e', accent: '#bd879a' },
  nachtblau: { name: 'Mitternacht & Gold', paper: '#192a43', ink: '#fff5db', accent: '#d1aa63' },
  artdeco: { name: 'Art déco', paper: '#f8ead2', ink: '#30231d', accent: '#84602e' },
  aquarell: { name: 'Rosé-Garten', paper: '#fff3f4', ink: '#57293e', accent: '#d596a7' },
};

export const templateFormats = { a5: 'Einladung', card: 'Tischkarte', section: 'Sektionsschild', poster: 'A1-Platzübersicht', menu: 'Menükarte' };

export function makeTemplate(style, format, id) {
  const { paper, ink, accent, name } = templateStyles[style];
  const title = format === 'menu' ? 'Menü' : format === 'poster' ? '{{Ueberschrift}}' : format === 'card' ? '{{Gastname}}' : format === 'section' ? '{{Sektion}}' : '{{Brautleute}}';
  const subtitle = format === 'card' ? '{{Tisch}} · Platz {{Platznummer}}' :
    format === 'section' ? 'Schön, dass ihr da seid' : format === 'poster' ? '{{Brautleute}} · {{Location}}' : '{{Datum}}\n{{Location}}';
  const element = (kind, content, x, y, w, h, color, size) => ({ id: id(), kind, content, x, y, w, h, color, size });
  const decoration = {
    botanisch: () => [element('shape', '', 9, 15, 5, 68, accent, 12), element('shape', '', 86, 15, 5, 68, accent, 12)],
    klassisch: () => [element('shape', '', 28, 17, 44, 5, accent, 12), element('shape', '', 28, 79, 44, 5, accent, 12)],
    modern: () => [element('shape', '', 0, 0, 100, 11, accent, 12), element('shape', '', 0, 91, 100, 9, accent, 12)],
    nachtblau: () => [element('text', '✦  ✧  ✦', 25, 4, 50, 14, accent, 20), element('text', '✦', 35, 83, 30, 12, accent, 22)],
    artdeco: () => [element('shape', '', 5, 10, 5, 80, accent, 12), element('shape', '', 90, 10, 5, 80, accent, 12),
      element('text', '◇ ◇ ◇', 27, 8, 46, 12, accent, 22), element('text', '◇ ◇ ◇', 27, 80, 46, 12, accent, 22)],
    aquarell: () => [element('text', '❧', 3, 5, 25, 25, accent, 57), element('text', '❧', 72, 75, 25, 24, accent, 57)],
  };
  return {
    id: id(), title: templateFormats[format] + ' · ' + name, format, background: paper,
    elements: [...decoration[style](),
      element('text', title, 15, 23, 70, format === 'menu' ? 17 : 34, ink, format === 'poster' ? 22 : format === 'a5' ? 39 : 33),
      format === 'menu' ? element('text', 'Vorspeise\nSaisonaler Salat\n\nHauptgang\nGericht nach Wahl\n\nDessert\nHochzeitstorte', 15, 40, 70, 37, ink, 19) :
        element('text', subtitle, 15, 60, 70, format === 'poster' ? 23 : format === 'a5' ? 17 : 14, ink, format === 'poster' ? 10 : format === 'a5' ? 20 : 17)],
  };
}
