const encode = value => new TextEncoder().encode(value);
export const documentBytes = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value >>> 0;
});

export function archiveState(state, includeGuests) {
  const copy = structuredClone(state);
  delete copy.guestPortal;
  if (!includeGuests) {
    copy.guests = [];
    for (const plan of copy.seating) plan.assignments = [];
  }
  return copy;
}

function zip(entries) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [path, data] of entries) {
    const name = encode(path);
    let crc = 0xffffffff;
    for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    crc = (crc ^ 0xffffffff) >>> 0;
    const header = new DataView(new ArrayBuffer(30));
    const central = new DataView(new ArrayBuffer(46));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x800, true);
    header.setUint16(12, 0x21, true);
    header.setUint32(14, crc, true);
    header.setUint32(18, data.length, true);
    header.setUint32(22, data.length, true);
    header.setUint16(26, name.length, true);
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer).set(new Uint8Array(header.buffer).subarray(4, 30), 6);
    central.setUint32(42, offset, true);
    directory.push(central.buffer, name);
    parts.push(header.buffer, name, data);
    offset += 30 + name.length + data.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directory.reduce((sum, part) => sum + part.byteLength, 0), true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end.buffer], { type: 'application/zip' });
}

export function archiveZip(state, includeGuests) {
  const copy = archiveState(state, includeGuests);
  const safeName = name => name.replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/[. ]+$/g, '') || 'Datei';
  return zip([
    ['Hochzeitsplaner.hochzeitsbackup.json', encode(JSON.stringify(copy))],
    ...copy.documents.map((doc, index) => {
      try { return ['Dokumente/' + (index + 1) + '-' + safeName(doc.name), documentBytes(doc.data)]; }
      catch { throw new Error('Das Dokument „' + doc.name + '“ lässt sich nicht lesen. Ersetze die Datei vor dem Archivexport.'); }
    }),
    ...copy.designs.map((design, index) => ['Entwuerfe/' + (index + 1) + '-' + safeName(design.title) + '.json', encode(JSON.stringify(design))]),
  ]);
}
