import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialState, validate } from './state.mjs';
import { sampleState } from './sample.mjs';
import { makeGuestService, newGuestLink } from './guest-service.mjs';
import { pdfDocument, renderPdf, stopPdfRenderer, warmPdfRenderer } from './pdf-export.mjs';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/seating.js', ['seating.js', 'text/javascript']],
  ['/cards.mjs', ['cards.mjs', 'text/javascript']],
  ['/design-templates.mjs', ['design-templates.mjs', 'text/javascript']],
  ['/design-editor.mjs', ['design-editor.mjs', 'text/javascript']],
  ['/schedule.mjs', ['schedule.mjs', 'text/javascript']],
  ['/event-prep.mjs', ['event-prep.mjs', 'text/javascript']],
  ['/wedding-style.mjs', ['wedding-style.mjs', 'text/javascript']],
  ['/archive.mjs', ['archive.mjs', 'text/javascript']],
  ['/guest-responses.mjs', ['guest-responses.mjs', 'text/javascript']],
  ['/checklist.mjs', ['checklist.mjs', 'text/javascript']],
  ['/wedding-day.mjs', ['wedding-day.mjs', 'text/javascript']],
  ['/guest-import.mjs', ['guest-import.mjs', 'text/javascript']],
  ['/guest-links.mjs', ['guest-links.mjs', 'text/javascript']],
  ['/local-id.mjs', ['local-id.mjs', 'text/javascript']],
  ['/budget.js', ['budget.js', 'text/javascript']],
  ['/budget-model.mjs', ['budget-model.mjs', 'text/javascript']],
  ['/seating-model.mjs', ['seating-model.mjs', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
]);
for (const index of [1, 2, 3, 4]) {
  for (const prefix of ['papeterie-stilfotos-', 'papeterie-druckmotive-']) {
    const file = prefix + index + '.jpg';
    assets.set('/' + file, [file, 'image/jpeg']);
  }
}
const publicDir = new URL('./public/', import.meta.url);
const limit = 48 * 1024 * 1024;

export async function makeServer(dataDir, { ingress = false } = {}) {
  await mkdir(dataDir, { recursive: true });
  const file = resolve(dataDir, 'wedding.json');
  let state;
  try { state = validate(JSON.parse(await readFile(file, 'utf8'))); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = initialState();
  }
  let queue = Promise.resolve();
  function changeState(change) {
    const save = queue.then(async () => {
      const result = change(state);
      if (typeof result === 'number') return result;
      const candidate = validate(result);
      candidate.revision++;
      await writeFile(file + '.tmp', JSON.stringify(candidate), { encoding: 'utf8', mode: 0o600 });
      await rename(file + '.tmp', file);
      state = candidate;
      return 200;
    });
    queue = save.catch(() => {});
    return save;
  }
  let exportingPdf = false;
  const pdfFiles = new Map();
  const expirePdfs = () => {
    for (const [id, file] of pdfFiles) if (file.expires <= Date.now()) pdfFiles.delete(id);
  };
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors " + (ingress ? "'self'" : "'none'"));
    try {
      const { port } = res.socket.address();
      const host = '127.0.0.1:' + port;
      if (ingress ? req.socket.remoteAddress !== '172.30.32.2' : req.headers.host !== host) return res.writeHead(403).end();
      const path = req.url.split('?', 1)[0];
      if (ingress && req.method === 'GET') {
        const phase = path === '/' || path === '/index.html' ? 'Startseite' :
          path === '/app.js' ? 'App-Modul' : path === '/api/state' ? 'Projektdaten' : '';
        if (phase) res.once('finish', () => console.info('Ingress · ' + phase + ' · HTTP ' + res.statusCode));
      }
      const sameOrigin = () => ingress ? Boolean(/^https?:\/\//.test(req.headers.origin ?? '') &&
        req.headers['x-wedding-request'] === '1' && [undefined, 'same-origin'].includes(req.headers['sec-fetch-site'])) :
        req.headers.origin === 'http://' + host;
      const pdfLink = /^\/api\/pdf\/([a-f0-9]{48})(?:\/[^/]+\.pdf)?$/i.exec(path);
      if (pdfLink && ['GET', 'HEAD'].includes(req.method)) {
        expirePdfs();
        const file = pdfFiles.get(pdfLink[1]);
        if (!file) return res.writeHead(404).end();
        const mode = new URLSearchParams(req.url.split('?')[1]).has('download') ? 'attachment' : 'inline';
        const headers = {
          'Content-Type': 'application/pdf', 'Content-Length': file.data.length,
          'Content-Disposition': mode + '; filename="' + file.filename + '"',
          'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
        };
        return res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : file.data);
      }
      const documentLink = /^\/api\/documents\/([a-z0-9-]{1,64})(?:\/[^/]+)?$/i.exec(path);
      if (documentLink && ['GET', 'HEAD'].includes(req.method)) {
        const document = state.documents.find(item => item.id === documentLink[1]);
        if (!document) return res.writeHead(404).end();
        const data = Buffer.from(document.data, 'base64');
        const pdf = data.subarray(0, 5).toString() === '%PDF-';
        const inline = pdf && new URLSearchParams(req.url.split('?')[1]).has('preview');
        const asciiName = document.name.replace(/[^a-z0-9._ -]/gi, '_');
        const encodedName = encodeURIComponent(document.name.toWellFormed()).replace(/['()*]/g, character =>
          '%' + character.charCodeAt(0).toString(16).toUpperCase());
        return res.writeHead(200, {
          'Content-Type': pdf ? 'application/pdf' : 'application/octet-stream',
          'Content-Length': data.length,
          'Content-Disposition': (inline ? 'inline' : 'attachment') + '; filename="' + asciiName + '"; filename*=UTF-8\'\'' + encodedName,
          'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
        }).end(req.method === 'HEAD' ? undefined : data);
      }
      if (path === '/api/pdf' && req.method === 'POST') {
        if (!sameOrigin() || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end();
        const error = (code, message) => res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
          .end(JSON.stringify({ error: message }));
        let ownsExport = false;
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > limit) return error(413, 'Die PDF-Vorlage ist zu groß.');
            chunks.push(chunk);
          }
          let input;
          try { input = JSON.parse(Buffer.concat(chunks).toString()); }
          catch { return error(400, 'Ungültige PDF-Ausgabe.'); }
          if (!input || typeof input !== 'object') return error(400, 'Ungültige PDF-Ausgabe.');
          if (exportingPdf) return error(429, 'Ein PDF wird bereits erstellt. Warte auf die erste Ausgabe.');
          exportingPdf = ownsExport = true;
          const pdf = await renderPdf(await pdfDocument(input));
          if (pdf.length > limit) return error(413, 'Die erzeugte PDF-Datei ist zu groß.');
          expirePdfs();
          while (pdfFiles.size >= 4) pdfFiles.delete(pdfFiles.keys().next().value);
          const id = randomBytes(24).toString('hex');
          const filename = typeof input.filename === 'string' && /^[a-z0-9-]{1,60}\.pdf$/.test(input.filename) ?
            input.filename : 'hochzeitsplaner.pdf';
          const expires = Date.now() + 5 * 60 * 1000;
          pdfFiles.set(id, { data: pdf, filename, expires });
          setTimeout(() => pdfFiles.delete(id), 5 * 60 * 1000).unref();
          return res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ id }));
        } catch (reason) {
          if (reason.status === 400) return error(400, reason.message);
          console.error('PDF-Export · ' + (reason.code ?? reason.message));
          return error(503, 'Das PDF konnte nicht erstellt werden. Versuche es erneut oder prüfe das App-Protokoll.');
        } finally { if (ownsExport) exportingPdf = false; }
      }
      if (req.method === 'POST' && req.url === '/api/guest-link') {
        if (!sameOrigin()) return res.writeHead(403).end();
        return res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(newGuestLink()));
      }
      if (req.method === 'GET' && req.url === '/api/sample') {
        return res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(sampleState()));
      }
      if (req.url === '/api/state') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method === 'GET') return res.end(JSON.stringify(state));
        if (req.method !== 'PUT') return res.writeHead(405).end();
        if (!sameOrigin() ||
            req.headers['content-type'] !== 'application/json') {
          return res.writeHead(403).end();
        }
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit) {
            res.writeHead(413, { Connection: 'close' }).end();
            return;
          }
          chunks.push(chunk);
        }
        let candidate;
        try { candidate = validate(JSON.parse(Buffer.concat(chunks).toString())); }
        catch { return res.writeHead(400).end(JSON.stringify({ error: 'Ungültige Projektdaten.' })); }
        const saved = await changeState(current => candidate.revision === current.revision ? candidate : 409);
        if (saved !== 200) return res.writeHead(409).end(JSON.stringify({ error: 'Die Daten wurden inzwischen geändert. Lade die Seite neu.' }));
        return res.end(JSON.stringify(state));
      }
      const asset = assets.get(path);
      if (req.method !== 'GET' || !asset) return res.writeHead(404).end();
      res.setHeader('Content-Type', asset[1].startsWith('text/') ? asset[1] + '; charset=utf-8' : asset[1]);
      res.end(await readFile(new URL(asset[0], publicDir)));
    } catch (error) {
      console.error(error.code ?? 'Serverfehler');
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  server.guestService = () => makeGuestService(() => state, changeState);
  server.once('close', () => { pdfFiles.clear(); stopPdfRenderer(); });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = process.env.WEDDING_DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url));
  const ingress = process.env.WEDDING_INGRESS === '1';
  const server = await makeServer(data, { ingress });
  server.listen(Number(process.env.PORT ?? 4321), ingress ? '0.0.0.0' : '127.0.0.1', () => {
    console.log('Hochzeitsplaner: http://127.0.0.1:' + server.address().port);
    warmPdfRenderer();
  });
  if (process.env.WEDDING_GUEST_PORT) server.guestService().listen(Number(process.env.WEDDING_GUEST_PORT), ingress ? '0.0.0.0' : '127.0.0.1');
}
