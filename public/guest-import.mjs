export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const delimiter = text.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, cell]); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('Ein CSV-Feld hat ein offenes Anführungszeichen.');
  rows.push([...row, cell]);
  return rows;
}

const normalize = value => String(value ?? '').replace(/^\uFEFF/, '').trim().toLocaleLowerCase('de');
const guestKey = guest => JSON.stringify([normalize(guest.name), normalize(guest.household)]);

export function prepareGuests(rows, existing) {
  const header = rows[0]?.map(normalize) ?? [];
  const nameCol = header.indexOf('name');
  const groupCol = header.indexOf('gruppe');
  const householdCol = header.indexOf('haushalt');
  if (nameCol < 0 || groupCol < 0) throw new Error('Die erste Zeile braucht die Spalten Name und Gruppe. Haushalt ist optional.');
  const seen = new Set(existing.map(guestKey));
  const guests = [];
  const errors = [];
  let skipped = 0;
  rows.slice(1).forEach((row, index) => {
    if (!row.some(value => normalize(value))) return;
    const name = String(row[nameCol] ?? '').trim();
    const household = String(row[householdCol] ?? '').trim();
    const value = normalize(row[groupCol]);
    if (!name || name.length > 160 || household.length > 160 || !['tagesgast', 'abendgast'].includes(value)) {
      errors.push(index + 2);
      return;
    }
    const guest = { name, household, group: value === 'tagesgast' ? 'day' : 'evening' };
    const key = guestKey(guest);
    if (seen.has(key)) { skipped++; return; }
    seen.add(key);
    guests.push(guest);
  });
  return { guests, skipped, errors };
}

async function workbookEntries(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = at => view.getUint16(at, true);
  const u32 = at => view.getUint32(at, true);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) &&
      (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
  if (end < Math.max(0, bytes.length - 65557) || u16(end + 4) || u16(end + 6)) throw new Error('Ungültiges Excel-Archiv.');
  const count = u16(end + 10);
  if (count > 3000) throw new Error('Die Excel-Datei enthält zu viele Bestandteile.');
  let at = u32(end + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    if (at + 46 > end || u32(at) !== 0x02014b50) throw new Error('Ungültiges Excel-Verzeichnis.');
    const nameLength = u16(at + 28);
    const extraLength = u16(at + 30);
    const commentLength = u16(at + 32);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    files.set(name, { method: u16(at + 10), compressed: u32(at + 20), size: u32(at + 24), offset: u32(at + 42) });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return async name => {
    const entry = files.get(name);
    if (!entry) return null;
    const { method, compressed, size, offset } = entry;
    const cap = 8 * 1024 * 1024;
    if (size > cap || offset + 30 > end || u32(offset) !== 0x04034b50) throw new Error('Excel-Bestandteil ist ungültig oder zu groß.');
    const start = offset + 30 + u16(offset + 26) + u16(offset + 28);
    if (start + compressed > end) throw new Error('Excel-Bestandteil ist beschädigt.');
    const content = bytes.subarray(start, start + compressed);
    if (method === 0 && compressed === size) return new TextDecoder().decode(content);
    if (method !== 8) throw new Error('Dieses Excel-Archiv wird nicht unterstützt.');
    const reader = new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const decoder = new TextDecoder();
    let output = '';
    let total = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > size) { await reader.cancel(); throw new Error('Excel-Bestandteil ist zu groß.'); }
      output += decoder.decode(value, { stream: true });
    }
    if (total !== size) throw new Error('Excel-Bestandteil ist unvollständig.');
    return output + decoder.decode();
  };
}

const nodes = (root, tag) => Array.from(root.getElementsByTagNameNS('*', tag));
const textOf = node => nodes(node, 't').map(part => part.textContent).join('');

async function parseWorkbook(file) {
  const read = await workbookEntries(file);
  const xml = async name => {
    const source = await read(name);
    if (source === null) return null;
    if (/<!DOCTYPE/i.test(source)) throw new Error('Ungültiges Excel-XML.');
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (nodes(doc, 'parsererror').length) throw new Error('Ungültiges Excel-XML.');
    return doc;
  };
  const workbook = await xml('xl/workbook.xml');
  const relations = await xml('xl/_rels/workbook.xml.rels');
  const sheet = workbook && nodes(workbook, 'sheet')[0];
  const relationId = sheet && Array.from(sheet.attributes).find(a => a.localName === 'id')?.value;
  const relation = relations && nodes(relations, 'Relationship').find(r => r.getAttribute('Id') === relationId);
  const target = relation?.getAttribute('Target') ?? '';
  const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
  if (!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(path)) throw new Error('Kein lesbares erstes Arbeitsblatt gefunden.');
  const worksheet = await xml(path);
  if (!worksheet) throw new Error('Das erste Arbeitsblatt fehlt.');
  const strings = await xml('xl/sharedStrings.xml');
  const shared = strings ? nodes(strings, 'si').map(textOf) : [];
  const rows = [];
  for (const [index, row] of nodes(worksheet, 'row').entries()) {
    const number = Number(row.getAttribute('r') || index + 1);
    if (!Number.isInteger(number) || number < 1 || number > 5000) throw new Error('Das Arbeitsblatt darf höchstens 5.000 Zeilen umfassen.');
    const values = [];
    for (const cell of nodes(row, 'c')) {
      const letters = /^[A-Z]{1,3}/.exec(cell.getAttribute('r') || '')?.[0];
      if (!letters) continue;
      const column = [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      const type = cell.getAttribute('t');
      const value = nodes(cell, 'v')[0]?.textContent ?? '';
      values[column] = type === 'inlineStr' ? textOf(cell) : type === 's' ? shared[Number(value)] ?? '' : value;
    }
    rows[number - 1] = values;
  }
  return rows;
}

export async function readGuestFile(file) {
  if (!file?.size || file.size > 5 * 1024 * 1024) throw new Error('Wähle eine Datei bis 5 MB.');
  if (/\.xlsx$/i.test(file.name)) return parseWorkbook(file);
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  throw new Error('Bitte verwende .xlsx oder CSV UTF-8.');
}
