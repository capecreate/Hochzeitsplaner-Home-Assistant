export const emblems = {
  atelier: 'Atelier · runde Wortmarke',
  bogen: 'Bogen · klassischer Rahmen',
  linie: 'Linie · klare Typografie',
  facette: 'Facette · Art-déco-Raute',
  staffel: 'Staffel · versetzte Initialen',
};
export const fonts = { serif: 'Georgia', sans: 'Systemschrift', times: 'Times New Roman' };
export const emblemPositions = { 'top-right': 'Oben rechts', 'top-left': 'Oben links', 'bottom-right': 'Unten rechts', 'bottom-left': 'Unten links' };
export const defaultStyle = { emblem: 'atelier', paper: '#fbf7ed', ink: '#3e593f', accent: '#a5b599', font: 'serif' };

export function emblemMarkup(variant, names = '') {
  const key = Object.hasOwn(emblems, variant) ? variant : defaultStyle.emblem;
  const firstNames = names.trim().split(/\s*(?:[&+/]|\s+und\s+)\s*/iu)
    .map(name => name.trim().split(/\s+/u)[0]).filter(Boolean).slice(0, 2);
  const initials = firstNames.map(name => name.normalize('NFC').match(/\p{L}/u)?.[0]?.toLocaleUpperCase('de-AT') ?? '✦');
  const monogram = initials.map(initial => '<span class="emblem-initial">' + initial + '</span>')
    .join('<span class="emblem-ampersand">&amp;</span>');
  return '<span class="wedding-emblem emblem-' + key + '" role="img" aria-label="' +
    (initials.join(' &amp; ') || 'Hochzeitsemblem') + '">' +
    '<strong aria-hidden="true">' + (monogram || '✦') + '</strong></span>';
}

export function applyWeddingStyle(design, style) {
  design.background = style.paper;
  design.font = style.font;
  for (const element of design.elements) {
    if (element.kind === 'text') element.color = style.ink;
    if (element.kind === 'shape') element.color = style.accent;
  }
}
