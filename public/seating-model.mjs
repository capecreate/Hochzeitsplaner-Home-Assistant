export function newPlan(id, name) {
  return { id, name, areas: [], assignments: [], print: { title: '', accent: '#3e593f' } };
}

export function validAssignments(plan, guests) {
  const people = new Map(guests.map(guest => [guest.id, guest]));
  const areas = new Map(plan.areas.map(area => [area.id, area]));
  const usedGuests = new Set();
  const usedSeats = new Set();
  const occupancy = new Map();
  return plan.assignments.filter(({ guest, area, seat }) => {
    const target = areas.get(area);
    if (!target || people.get(guest)?.group !== target.group || usedGuests.has(guest)) return false;
    const count = occupancy.get(area) ?? 0;
    if (target.capacity && count >= target.capacity) return false;
    const key = area + ':' + seat;
    if (target.group === 'day') {
      if (!Number.isInteger(seat) || seat < 1 || seat > target.capacity || usedSeats.has(key)) return false;
      usedSeats.add(key);
    } else if (seat !== null) return false;
    usedGuests.add(guest);
    occupancy.set(area, count + 1);
    return true;
  });
}

export function assignGuest(plan, guests, guest, area, seat) {
  const candidate = plan.assignments.filter(entry => entry.guest !== guest);
  if (area) candidate.push({ guest, area, seat });
  if (validAssignments({ ...plan, assignments: candidate }, guests).length !== candidate.length) {
    throw new Error('Der Platz ist belegt, die Sektion ist voll oder die Gästegruppe passt nicht.');
  }
  plan.assignments = candidate;
}

export function seatingRows(plan, guests, group) {
  const assignments = new Map(plan.assignments.map(entry => [entry.guest, entry]));
  const areas = new Map(plan.areas.map(area => [area.id, area]));
  return guests.filter(guest => guest.group === group)
    .map(guest => {
      const assignment = assignments.get(guest.id);
      return { guest, assignment, area: areas.get(assignment?.area) };
    }).sort((a, b) => a.guest.name.localeCompare(b.guest.name, 'de-AT'));
}

export function roomHasOverlap(areas) {
  const placed = areas.filter(area => area.position);
  return placed.some((area, index) => placed.slice(index + 1).some(other =>
    Math.abs(area.position.x - other.position.x) < 20 && Math.abs(area.position.y - other.position.y) < 16));
}
export function printGuests(rows, draft = false) {
  return rows.filter(row => row.area && (draft || row.guest.rsvp === 'yes'));
}
