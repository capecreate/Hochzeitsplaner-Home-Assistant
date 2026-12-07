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
  modern: { name: 'Magazin', paper: '#f5eaed', ink: '#452f3e', accent: '#bd879a' },
  nachtblau: { name: 'Mitternacht & Gold', paper: '#192a43', ink: '#fff5db', accent: '#d1aa63' },
  artdeco: { name: 'Art déco', paper: '#f8ead2', ink: '#30231d', accent: '#84602e' },
  aquarell: { name: 'Rosé-Garten', paper: '#fff3f4', ink: '#57293e', accent: '#d596a7' },
  foto: { name: 'Fotokarte', paper: '#17352f', ink: '#fffaf1', accent: '#45635b' },
  festlich: { name: 'Festlich', paper: '#e9d8bd', ink: '#422d25', accent: '#fff8eb' },
};

export const saveDateFormats = { 'save-date': 'Save-the-Date (A6)', 'save-date-mobile': 'Save-the-Date (Handy)' };
export const templateFormats = {
  a5: 'Einladung', ...saveDateFormats, card: 'Tischkarte', section: 'Sektionsschild', poster: 'A1-Platzübersicht', menu: 'Menükarte',
};

export function recommendedStyles(format) {
  if (Object.hasOwn(saveDateFormats, format) || format === 'a5') return ['modern', 'foto', 'festlich'];
  if (format === 'menu') return ['festlich', 'nachtblau', 'modern'];
  return ['klassisch', 'festlich', 'modern'];
}

export function makeTemplate(style, format, id) {
  const { paper, ink, accent, name } = templateStyles[style];
  const saveDate = Object.hasOwn(saveDateFormats, format);
  const wide = ['poster', 'section', 'card'].includes(format);
  const title = format === 'menu' ? 'Menü' : format === 'poster' ? '{{Ueberschrift}}' : format === 'card' ? '{{Gastname}}' : format === 'section' ? '{{Sektion}}' : '{{Brautleute}}';
  const subtitle = format === 'card' ? '{{Tisch}} · Platz {{Platznummer}}' :
    format === 'section' ? 'Schön, dass ihr da seid' : format === 'poster' ? '{{Brautleute}} · {{Location}}' : '{{Datum}}\n{{Location}}';
  const element = (kind, content, x, y, w, h, color, size) => ({ id: id(), kind, content, x, y, w, h, color, size });
  const text = (content, box, size, align) => ({
    ...element('text', content, ...box, ink, size), ...(align ? { align } : {}),
  });
  const main = saveDate ? '{{Datum}}' : title;
  const detail = saveDate ? '{{Brautleute}}\nEinladung folgt' : format === 'menu' ?
    'Vorspeise\nSaisonaler Salat\n\nHauptgang\nGericht nach Wahl\n\nDessert\nHochzeitstorte' : subtitle;
  const layouts = {
    botanisch: { title: [19, 26, 62, 25], detail: [21, 54, 58, 31] },
    klassisch: { title: [15, 32, 70, 19], detail: [24, 55, 52, 29] },
    modern: { title: [9, 23, 80, 29], detail: [9, 55, 78, 35], align: 'left', font: 'sans', scale: 1.15 },
    nachtblau: { title: [17, 15, 66, 23], detail: [13, 44, 74, 37] },
    artdeco: { title: [20, 26, 60, 18], detail: [15, 47, 70, 33], font: 'times' },
    aquarell: { title: [22, 21, 69, 25], detail: [20, 49, 71, 33], align: 'right' },
    foto: { title: [7, 57, 86, 13], detail: [7, 71, 86, 27], align: 'left', font: 'sans', scale: .88 },
    festlich: { title: [15, 30, 70, 19], detail: [17, 51, 66, 31], font: 'times' },
  };
  const layout = layouts[style];
  const decoration = {
    botanisch: () => [element('shape', '', 9, 15, 5, 68, accent, 12), element('shape', '', 86, 15, 5, 68, accent, 12)],
    klassisch: () => [],
    modern: () => [element('shape', '', 0, 20, 5, 70, accent, 12)],
    nachtblau: () => [element('text', '✦  ✧  ✦', 25, 4, 50, 14, accent, 20), element('text', '✦', 35, 83, 30, 12, accent, 22)],
    artdeco: () => [element('shape', '', 5, 10, 5, 80, accent, 12), element('shape', '', 90, 10, 5, 80, accent, 12),
      element('text', '◇ ◇ ◇', 27, 8, 46, 12, accent, 22), element('text', '◇ ◇ ◇', 27, 80, 46, 12, accent, 22)],
    aquarell: () => [element('text', '❧', 3, 5, 25, 25, accent, 57), element('text', '❧', 72, 75, 25, 24, accent, 57)],
    foto: () => [{ ...element('shape', '', 0, 0, 100, 51, accent, 12), photoSlot: true }],
    festlich: () => [element('shape', '', 6, 8, 88, 84, accent, 12),
      element('text', '❦', 36, 82, 28, 8, '#725136', 14)],
  };
  // Das A1-Schild zeigt diesen Bereich als flache Kopfzeile.
  const titleSize = format === 'poster' ? 16 : wide ? 28 : format === 'menu' ? 29 : 38;
  const detailSize = format === 'poster' ? 8 : format === 'menu' ? (style === 'foto' ? 10 : 14) : wide ? 14 : 19;
  return {
    id: id(), title: templateFormats[format] + ' · ' + name, format, background: paper,
    ...(layout.font ? { font: layout.font } : {}),
    elements: [...decoration[style](),
      ...(saveDate ? [text('SAVE THE DATE', style === 'foto' ? [7, 52, 65, 6] : [15, 12, 65, 11], 11, layout.align)] : []),
      text(main, layout.title, Math.round(titleSize * (layout.scale ?? 1)), layout.align),
      text(detail, layout.detail, detailSize, layout.align)],
  };
}
