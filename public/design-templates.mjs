export const invitationFields = { Brautleute: 'Marlene & Alex', Location: 'Musterhalle', Jahr: '2028', Datum: '17.06.2028' };
export const sectionFields = { Sektion: 'Arbeitskollegen' };
export const posterFields = { ...invitationFields, Ueberschrift: 'Findet euren Platz' };

export function profileFields(profile) {
  const date = profile.date ? profile.date.split('-').reverse().join('.') : profile.year;
  return { Brautleute: profile.names, Location: profile.venue, Jahr: profile.year, Datum: date,
    Datumsband: date.replaceAll('.', '\n') };
}

const retainedStyles = {
  botanisch: { name: 'Botanisch', paper: '#edf1e8', ink: '#294435', accent: '#a5b599' },
  klassisch: { name: 'Klassisch', paper: '#fbf4e7', ink: '#63482e', accent: '#b89260' },
  modern: { name: 'Magazin', paper: '#f5eaed', ink: '#452f3e', accent: '#bd879a' },
  nachtblau: { name: 'Mitternacht & Gold', paper: '#192a43', ink: '#fff5db', accent: '#d1aa63' },
  artdeco: { name: 'Art déco', paper: '#f8ead2', ink: '#30231d', accent: '#84602e' },
  aquarell: { name: 'Rosé-Garten', paper: '#fff3f4', ink: '#57293e', accent: '#d596a7' },
  foto: { name: 'Fotokarte', paper: '#17352f', ink: '#fffaf1', accent: '#45635b' },
  festlich: { name: 'Festlich', paper: '#e9d8bd', ink: '#422d25', accent: '#fff8eb' },
  zweiklang: { name: 'Zweiklang', paper: '#e6eedb', ink: '#18382a', accent: '#b7cca4' },
  plakat: { name: 'Plakat', paper: '#f9e3be', ink: '#511d22', accent: '#ffd08a' },
  galerie: { name: 'Galerie', paper: '#f7f7f5', ink: '#191919', accent: '#202020' },
  brief: { name: 'Liebesbrief', paper: '#f9eee0', ink: '#53352e', accent: '#e8caba' },
  buehne: { name: 'Bühne', paper: '#28203f', ink: '#fff8ee', accent: '#6f4386' },
  leinen: { name: 'Leinen', paper: '#f1eadc', ink: '#3a3028', accent: '#cfb99c' },
  riviera: { name: 'Riviera', paper: '#e8f5f2', ink: '#113c49', accent: '#98d2ce' },
  noir: { name: 'Opernabend', paper: '#221920', ink: '#fff0de', accent: '#8f4658' },
  mosaik: { name: 'Mosaik', paper: '#faf0d8', ink: '#473820', accent: '#d8a76a' },
  nordlicht: { name: 'Nordlicht', paper: '#e3eafa', ink: '#1e315b', accent: '#b0bde5' },
  stempel: { name: 'Poststempel', paper: '#fff3de', ink: '#532a24', accent: '#ddab92' },
  promenade: { name: 'Promenade', paper: '#eef0d7', ink: '#344425', accent: '#b9c68a' },
};
// Name, Papier, Text, Akzent, Titelbox, Detailbox, Ausrichtung, Schmuckmotiv und Position.
const newSets = {
  olive: ['Olivenzweig','#f7f1e4','#313e2b','#819073',[15,27,70,26],[18,57,64,28],'','❧',[4,67,28,25]],
  eukalyptus: ['Eukalyptus','#f2f4eb','#29443b','#9bac9a',[20,24,71,24],[24,53,64,34],'right','❦',[1,55,23,35]],
  wildblumen: ['Wildblumen','#fff8ea','#514426','#b28758',[12,25,76,27],[15,55,68,31],'','✿  ❀  ✿',[8,86,84,12]],
  pergament: ['Pergament','#eee6d4','#473b32','#faf4e9',[14,26,72,24],[20,55,60,30],'','◇',[38,84,24,12]],
  wachssiegel: ['Wachssiegel','#faf1e6','#532d25','#944939',[13,25,74,27],[16,57,68,29],'','✦',[43,83,14,13]],
  baumwolle: ['Baumwollpapier','#faf9f2','#423d34','#bfb49d',[11,29,78,23],[16,56,68,34],'left','·  ·  ·',[11,81,35,12]],
  datumsband: ['Datumsband','#f1f0e5','#28352d','#b8c0a3',[31,26,62,23],[34,54,59,32],'left','',[0,0,24,100]],
  kalenderblatt: ['Kalenderblatt','#fff8ef','#5c3635','#dab4a2',[16,21,68,29],[20,57,60,34],'','·  ·  ·  ·',[15,49,70,7]],
  baendchen: ['Bändchen','#f6eddb','#594533','#bca17c',[13,32,74,21],[14,60,72,28],'','◇',[27,20,46,9]],
  kalligrafie: ['Kalligrafie','#fff9ed','#352925','#a48177',[9,23,82,28],[20,55,71,29],'right','❧',[31,81,38,12]],
  feinersatz: ['Feiner Satz','#e9e6d9','#3a332a','#a39379',[17,25,66,21],[17,49,66,40],'left','—',[17,83,32,9]],
  schwarzcreme: ['Schwarz & Creme','#fbf7ee','#221d1a','#2e2825',[12,23,80,21],[13,50,73,40],'left','',[0,13,6,74]],
  zeitlinie: ['Zeitlinie','#ebece0','#343a2e','#899077',[16,21,73,22],[22,52,65,41],'left','⋮',[10,44,12,43]],
  naturpapier: ['Naturpapier','#e7d5be','#4c352a','#ae8c70',[17,23,66,20],[18,45,63,44],'left','◇  ◇',[23,84,54,11]],
  leinentinte: ['Leinen & Tinte','#e8e3d8','#303b48','#8795a4',[20,18,70,24],[20,46,70,45],'left','✧',[5,28,13,21]],
};
export const templateStyles = {
  ...Object.fromEntries(['botanisch', 'klassisch', 'foto', 'festlich', 'leinen'].map(key => [key, retainedStyles[key]])),
  ...Object.fromEntries(Object.entries(newSets).map(([key, [name, paper, ink, accent]]) => [key, { name, paper, ink, accent }])),
};

const descriptions = {
  botanisch: 'Salbeigrün mit seitlichen Linien',
  klassisch: 'Zentrierter Satz und viel Weißraum',
  modern: 'Linksbündig mit großem Titel',
  nachtblau: 'Dunkelblau mit goldenen Sternen',
  artdeco: 'Symmetrischer Rahmen mit Rauten',
  aquarell: 'Rosé mit floralen Eckmotiven',
  foto: 'Große Fläche für euer eigenes Bild',
  festlich: 'Warmer Rahmen und klassische Serifenschrift',
  zweiklang: 'Zweigeteilte Fläche mit versetztem Satz',
  plakat: 'Großer Titel auf einem kontrastreichen Farbfeld',
  galerie: 'Schwarz-Weiß mit breitem Rand und präzisem Satz',
  brief: 'Warmer Papierton, Briefsatz und stilisiertes Siegel',
  buehne: 'Große Bühne für den Titel und eine eigene Fläche für Details',
  leinen: 'Warmer Naturton mit asymmetrischer Papierkante',
  riviera: 'Heller Küstenstil mit breitem oberen Band',
  noir: 'Dunkle Karte mit zwei vertikalen Akzenten und Serifensatz',
  mosaik: 'Versetzte geometrische Felder an zwei Ecken',
  nordlicht: 'Kühle Typografie mit einer breiten Seitenfläche',
  stempel: 'Briefmarkenmotiv mit linksbündigem Satz',
  promenade: 'Zentrierte Karte mit botanischem Abschluss',
};
export const styleDescriptions = {
  ...descriptions,
  olive: 'Olivenmotiv auf warmem Creme', eukalyptus: 'Grüne Ränder mit asymmetrischem Satz', wildblumen: 'Kleine Blüten und warmer Papierton',
  pergament: 'Heller Papierbogen mit feinem Abschluss', wachssiegel: 'Bordeauxfarbenes Siegelmotiv', baumwolle: 'Naturweiß mit viel freier Fläche',
  datumsband: 'Vertikales Datumsband', kalenderblatt: 'Reduziertes Kalenderblatt', baendchen: 'Geometrisches Bändchenmotiv',
  kalligrafie: 'Kursivschrift mit geschwungenem Schmuck', feinersatz: 'Schlichte Satzkante und feine Serifenschrift',
  schwarzcreme: 'Kontrastreicher Satz mit schwarzer Seitenleiste', zeitlinie: 'Schlichte Markierungen entlang des Ablaufs',
  naturpapier: 'Warmer Kartonton mit dezenten Rauten', leinentinte: 'Tintenblaue Akzente auf Leinenton',
};

export const saveDateFormats = { 'save-date': 'Save-the-Date (A6)', 'save-date-mobile': 'Save-the-Date (Handy)' };
export const templateFormats = {
  a5: 'Einladung', ...saveDateFormats, card: 'Tischkarte', section: 'Sektionsschild', poster: 'A1-Platzübersicht', menu: 'Menükarte', timeline: 'Ablaufkarte',
};

export const stationerySeries = Object.fromEntries(Object.entries(templateStyles).map(([key, { name }]) =>
  [key, key === 'foto' ? 'Fotostrecke' : key === 'festlich' ? 'Festliche Papeterie' : name]));
export const stationeryFormats = ['save-date', 'a5', 'menu', 'card', 'timeline', 'section', 'poster'];
export const stationeryArtSheets = [
  ['olive', 'eukalyptus', 'datumsband', 'naturpapier', 'leinentinte', 'schwarzcreme'],
  ['klassisch', 'foto', 'festlich', 'leinen', 'wildblumen', 'pergament'],
  ['wachssiegel', 'kalenderblatt', 'baendchen', 'kalligrafie', 'feinersatz', 'zeitlinie'],
  ['botanisch', 'baumwolle'],
];
const seriesLayouts = {
  modern: {
    'save-date': { title: [9, 25, 82, 27], detail: [9, 58, 76, 26] },
    a5: { title: [9, 18, 83, 32], detail: [9, 57, 78, 28] },
    menu: { title: [9, 12, 72, 17], detail: [10, 34, 79, 58] },
    card: { title: [10, 19, 77, 29], detail: [10, 55, 74, 22] },
  },
  foto: {
    'save-date': { photo: [0, 0, 100, 54], title: [8, 63, 84, 15], detail: [8, 79, 84, 18] },
    a5: { photo: [0, 0, 100, 59], title: [8, 62, 84, 16], detail: [8, 80, 84, 17] },
    menu: { photo: [0, 0, 100, 34], title: [8, 37, 84, 13], detail: [8, 52, 84, 44] },
    card: { photo: [0, 0, 40, 100], title: [45, 28, 48, 25], detail: [45, 58, 48, 27] },
  },
  festlich: {
    'save-date': { title: [13, 30, 74, 19], detail: [16, 51, 68, 28] },
    a5: { title: [13, 25, 74, 23], detail: [16, 50, 68, 27] },
    menu: { title: [13, 15, 74, 14], detail: [16, 33, 68, 48] },
    card: { title: [13, 23, 74, 25], detail: [16, 52, 68, 21] },
  },
};

export function makeTemplate(style, format, id, schedule = []) {
  const { paper, ink, accent, name } = templateStyles[style] ?? retainedStyles[style];
  const saveDate = Object.hasOwn(saveDateFormats, format);
  const wide = ['poster', 'section', 'card'].includes(format);
  const title = format === 'menu' ? 'Menü' : format === 'poster' ? '{{Ueberschrift}}' : format === 'card' ? '{{Gastname}}' : format === 'section' ? '{{Sektion}}' : '{{Brautleute}}';
  const subtitle = format === 'card' ? '{{Tisch}} · Platz {{Platznummer}}' :
    format === 'section' ? 'Schön, dass ihr da seid' : format === 'poster' ? '{{Brautleute}} · {{Location}}' : '{{Datum}}\n{{Location}}';
  const element = (kind, content, x, y, w, h, color, size) => ({ id: id(), kind, content, x, y, w, h, color, size });
  const text = (content, box, size, align) => ({
    ...element('text', content, ...box, ink, size), ...(align ? { align } : {}),
  });
  const dateStrip = saveDate && style === 'datumsband';
  const main = dateStrip ? '{{Brautleute}}' : saveDate ? '{{Datum}}' : title;
  const detail = dateStrip ? '{{Location}}\nEinladung folgt' : saveDate ? '{{Brautleute}}\nEinladung folgt' : format === 'menu' ?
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
    zweiklang: { title: [7, 24, 58, 24], detail: [26, 54, 65, 34], font: 'sans', align: 'right' },
    plakat: { title: [6, 24, 88, 23], detail: [8, 52, 83, 40], font: 'sans', align: 'left', scale: 1.24 },
    galerie: { title: [11, 18, 83, 22], detail: [11, 43, 76, 43], font: 'sans', align: 'left' },
    brief: { title: [11, 23, 78, 20], detail: [11, 46, 75, 35], font: 'times', align: 'left', scale: .9 },
    buehne: { title: [12, 21, 76, 19], detail: [18, 48, 64, 46], font: 'sans' },
    leinen: { title: [13, 22, 75, 22], detail: [13, 53, 78, 35], align: 'left', font: 'times' },
    riviera: { title: [10, 28, 79, 24], detail: [20, 56, 70, 32], font: 'sans', align: 'right' },
    noir: { title: [19, 22, 62, 24], detail: [20, 50, 60, 39], font: 'times' },
    mosaik: { title: [19, 23, 68, 23], detail: [11, 51, 72, 39], align: 'left', font: 'sans' },
    nordlicht: { title: [29, 22, 65, 24], detail: [31, 51, 61, 43], align: 'left', font: 'sans' },
    stempel: { title: [10, 28, 80, 19], detail: [10, 51, 71, 37], align: 'left', font: 'times' },
    promenade: { title: [16, 23, 68, 20], detail: [18, 48, 64, 34], font: 'times' },
  };
  const seriesFormat = format === 'save-date-mobile' ? 'save-date' : format;
  const custom = newSets[style];
  const layout = custom ? { title: custom[4], detail: custom[5], align: custom[6], font: style === 'kalligrafie' ? 'script' : 'times' } :
    { ...layouts[style], ...seriesLayouts[style]?.[seriesFormat] };
  const decoration = {
    botanisch: () => [element('shape', '', 9, 15, 5, 68, accent, 12), element('shape', '', 86, 15, 5, 68, accent, 12)],
    klassisch: () => [],
    modern: () => [element('shape', '', 0, 20, 5, 70, accent, 12)],
    nachtblau: () => [element('text', '✦  ✧  ✦', 25, 4, 50, 14, accent, 20), element('text', '✦', 35, 83, 30, 12, accent, 22)],
    artdeco: () => [element('shape', '', 5, 10, 5, 80, accent, 12), element('shape', '', 90, 10, 5, 80, accent, 12),
      element('text', '◇ ◇ ◇', 27, 8, 46, 12, accent, 22), element('text', '◇ ◇ ◇', 27, 80, 46, 12, accent, 22)],
    aquarell: () => [element('text', '❧', 3, 5, 25, 25, accent, 57), element('text', '❧', 72, 75, 25, 24, accent, 57)],
    foto: () => [{ ...element('shape', '', ...(layout.photo ?? [0, 0, 100, 51]), accent, 12), photoSlot: true }],
    festlich: () => [element('shape', '', 6, 8, 88, 84, accent, 12),
      element('text', '❦', 36, 82, 28, 8, '#725136', 14)],
    zweiklang: () => [element('shape', '', 0, 0, 53, 100, accent, 12)],
    plakat: () => [element('shape', '', 0, 20, 100, 30, accent, 12)],
    galerie: () => [element('shape', '', 0, 0, 6, 100, accent, 12)],
    brief: () => [element('shape', '', 6, 17, 88, 70, accent, 12), element('text', '✉', 73, 82, 16, 13, ink, 17)],
    buehne: () => [element('shape', '', 0, 17, 100, 26, accent, 12), element('text', '✧', 7, 45, 10, 14, '#e6c6fb', 17)],
    leinen: () => [element('shape', '', 0, 0, 7, 100, accent, 12), element('shape', '', 7, 92, 63, 8, accent, 12)],
    riviera: () => [element('shape', '', 0, 0, 100, 12, accent, 12), element('text', '≋', 12, 89, 26, 10, ink, 15)],
    noir: () => [element('shape', '', 8, 15, 5, 72, accent, 12), element('shape', '', 87, 15, 5, 72, accent, 12)],
    mosaik: () => [element('shape', '', 0, 0, 16, 25, accent, 12), element('shape', '', 84, 76, 16, 24, accent, 12)],
    nordlicht: () => [element('shape', '', 0, 0, 25, 100, accent, 12), element('text', '✦', 6, 70, 12, 13, ink, 18)],
    stempel: () => [element('text', '✉', 10, 5, 22, 13, ink, 20), element('shape', '', 10, 91, 56, 5, accent, 12)],
    promenade: () => [element('shape', '', 0, 86, 100, 14, accent, 12), element('text', '❦', 40, 85, 20, 14, ink, 17)],
  };
  // Das A1-Schild zeigt diesen Bereich als flache Kopfzeile.
  const titleSize = format === 'poster' ? 16 : style === 'foto' && format === 'card' ? 22 : wide ? 28 : format === 'menu' ? 29 : 38;
  const detailSize = format === 'poster' ? 8 : format === 'menu' ? 14 : wide ? 14 : 19;
  const ornaments = custom ? [
    custom[7] ? element('text', custom[7], ...custom[8], accent, 26) : element('shape', '', ...custom[8], accent, 12),
    ...(['pergament', 'baendchen', 'kalenderblatt'].includes(style) ? [element('shape', '', 8, 12, 84, 5, accent, 12)] : []),
  ] : decoration[style]();
  if (format === 'timeline') {
    const markers = ['◇', '✧', '○', '❧', '♫', '✦', '♡'];
    const slots = schedule.slice(0, 7);
    return {
      id: id(), title: templateFormats[format] + ' · ' + name, format, background: paper, font: layout.font ?? 'serif',
      elements: [
        element('shape', '', 18, 30, 5, 56, accent, 12),
        text('Unser Hochzeitstag', [layout.title[0], 10 + Math.floor(layout.title[1] / 6), layout.title[2], 16], 30, layout.align),
        ...(custom?.[7] ? [element('text', custom[7], 10, 3, 25, 8, accent, 21)] : []),
        ...slots.flatMap((event, index) => {
          const y = 31 + index * 8;
          return [{ ...text(markers[index], [7, y, 10, 8], 17), ornament: true }, text(event.time + (event.nextDay ? '*' : ''), [26, y, 17, 8], 14, 'left'),
            text(event.title, [45, y, 49, 8], 14, 'left')];
        }),
        ...(!slots.length ? [text('Noch keine Programmpunkte eingetragen', [26, 34, 65, 20], 16, 'left')] : []),
        ...(schedule.length > 7 || slots.some(event => event.nextDay) ?
          [text([slots.some(event => event.nextDay) ? '* Am Folgetag' : '', schedule.length > 7 ? 'Weitere Punkte im Tagesablauf' : ''].filter(Boolean).join(' · '),
            [12, 91, 76, 8], 12)] : []),
      ],
    };
  }
  return {
    id: id(), title: templateFormats[format] + ' · ' + name, format, background: paper,
    ...(layout.font ? { font: layout.font } : {}),
    elements: [...ornaments,
      ...(saveDate ? [text('SAVE THE DATE', style === 'foto' ? [8, 55, 65, 7] :
        dateStrip ? [31, 14, 55, 9] : style === 'modern' ? [9, 13, 65, 9] : [15, 12, 65, 11], 11, layout.align)] : []),
      ...(dateStrip ? [text('{{Datumsband}}', [2, 20, 20, 58], 31)] : []),
      text(main, layout.title, Math.round(titleSize * (layout.scale ?? 1)), layout.align),
      text(detail, layout.detail, detailSize, layout.align)],
  };
}

export function makeIllustratedTemplate(style, format, id, schedule = []) {
  const design = makeTemplate(style, format, id, schedule);
  const color = templateStyles[style].ink;
  const specialDate = style === 'datumsband' && Object.hasOwn(saveDateFormats, format);
  const textCount = specialDate ? 4 : Object.hasOwn(saveDateFormats, format) ? 3 : 2;
  if (format === 'timeline') {
    if (newSets[style]?.[7]) design.elements.splice(2, 1);
    design.elements[0].color = '#ddd3bf';
  } else {
    design.elements = design.elements.slice(-textCount);
    if (style === 'foto') {
      if (Object.hasOwn(saveDateFormats, format)) Object.assign(design.elements[0], { x: 15, y: 13, w: 70 });
      Object.assign(design.elements.at(-2), { x: 14, y: 24, w: 72, h: 18 });
      Object.assign(design.elements.at(-1), { x: 14, y: 45, w: 72, h: format === 'menu' ? 28 : 23 });
    }
    if (format === 'poster') {
      Object.assign(design.elements.at(-2), { x: 14, y: 19, w: 69, h: 35 });
      Object.assign(design.elements.at(-1), { x: 14, y: 57, w: 69, h: 24 });
      for (const element of design.elements) delete element.align;
    }
  }
  for (const element of design.elements) {
    if (element.kind === 'text') element.color = color === '#fffaf1' ? '#263a32' : color;
  }
  return { ...design, artwork: style };
}
