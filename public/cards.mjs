export const cardFields = { Gastname: 'Marlene Beispiel', Tisch: 'Tisch 3', Platznummer: '4' };

export function cardText(text, fields = cardFields) {
  return text.replace(/\{\{([A-Za-z]+)\}\}/g, (token, field) => Object.hasOwn(fields, field) ? fields[field] : token);
}

export function cardSheets(rows) {
  const sheets = [];
  for (const { guest, area, assignment } of rows) {
    if (!area || !assignment) continue;
    if (!sheets.length || sheets.at(-1).length === 8) sheets.push([]);
    sheets.at(-1).push({ Gastname: guest.name, Tisch: area.name, Platznummer: String(assignment.seat) });
  }
  return sheets;
}
