export const emblems = { atelier: 'Atelier · runde Wortmarke', bogen: 'Bogen · klassischer Rahmen', linie: 'Linie · klare Typografie' };
export const fonts = { serif: 'Georgia', sans: 'Systemschrift', times: 'Times New Roman' };
export const emblemPositions = { 'top-right': 'Oben rechts', 'top-left': 'Oben links', 'bottom-right': 'Unten rechts', 'bottom-left': 'Unten links' };
export const defaultStyle = { emblem: 'atelier', paper: '#fbf7ed', ink: '#3e593f', accent: '#a5b599', font: 'serif' };

export function emblemMarkup(variant) {
  const key = Object.hasOwn(emblems, variant) ? variant : defaultStyle.emblem;
  return '<span class="wedding-emblem emblem-' + key + '" role="img" aria-label="A + B, Alex + Bea">' +
    '<strong aria-hidden="true">A<span>+</span>B</strong><small aria-hidden="true">Alex + Bea</small></span>';
}

export function applyWeddingStyle(design, style) {
  design.background = style.paper;
  design.font = style.font;
  for (const element of design.elements) {
    if (element.kind === 'text') element.color = style.ink;
    if (element.kind === 'shape') element.color = style.accent;
  }
}
