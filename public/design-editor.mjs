const constrain = (value, min, max) => Math.round(Math.min(Math.max(value, min), max));

export function transformElement(element, dx, dy, resize) {
  if (resize) return {
    w: constrain(element.w + dx, 5, Math.max(5, 100 - element.x)),
    h: constrain(element.h + dy, 5, Math.max(5, 100 - element.y)),
  };
  return {
    x: constrain(element.x + dx, 0, 100 - element.w),
    y: constrain(element.y + dy, 0, 100 - element.h),
  };
}

export function layerIndex(elements, id, direction) {
  const index = elements.findIndex(element => element.id === id);
  const destination = index + direction;
  return index < 0 || destination < 0 || destination >= elements.length ? null : [index, destination];
}
export function alignElement(element, axis, edge) {
  const extent = axis === 'x' ? element.w : element.h;
  return Math.round((100 - extent) * edge);
}
export function emblemOverlapsContent(design) {
  const aspect = { card: 85 / 55, section: 297 / 210, poster: 4 }[design.format] ?? 1 / 1.414;
  const scale = design.format === 'card' ? 4.2 : design.format === 'poster' ? 3 : 4;
  const width = 3.6 * scale;
  const height = 3.25 * scale * aspect;
  const corner = design.emblemPosition ?? 'top-right';
  const x = corner.endsWith('left') ? 2 : 98 - width;
  const y = corner.startsWith('top') ? 2 : 98 - height;
  return design.elements.some(element => (element.kind === 'text' || element.kind === 'image') &&
    element.x < x + width && element.x + element.w > x && element.y < y + height && element.y + element.h > y);
}
