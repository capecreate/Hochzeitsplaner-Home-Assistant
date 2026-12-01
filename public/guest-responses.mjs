export function filterGuests(guests, query, group, response) {
  const search = query.toLocaleLowerCase('de').trim();
  return guests.filter(guest => (!group || guest.group === group) &&
    (!response || (guest.rsvp ?? 'pending') === response) &&
    (guest.name + ' ' + guest.household).toLocaleLowerCase('de').includes(search));
}

export function confirmedMenus(guests) {
  const counts = new Map();
  for (const guest of guests) {
    if (guest.rsvp !== 'yes') continue;
    const menu = guest.menu?.trim() || 'Ohne Menüangabe';
    const key = menu.toLocaleLowerCase('de');
    const group = counts.get(key) ?? { menu, count: 0 };
    group.count++;
    counts.set(key, group);
  }
  return [...counts.values()].sort((a, b) => a.menu.localeCompare(b.menu, 'de-AT'));
}
