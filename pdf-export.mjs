import { spawn } from 'node:child_process';
import { chown, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const publicDir = new URL('./public/', import.meta.url);
const sizes = new Set(['594mm 841mm', '297mm 210mm', '210mm 297mm', '148mm 210mm',
  '105mm 148mm', '108mm 135mm', '85mm 55mm']);
const margins = new Set(['0', '12mm', '14mm', '16mm', '24mm']);
const elements = new Set(['article', 'br', 'div', 'h2', 'h3', 'h4', 'header', 'img', 'li', 'ol',
  'p', 'section', 'small', 'span', 'strong', 'time', 'ul']);
const attributes = new Set(['alt', 'aria-hidden', 'aria-label', 'class', 'datetime', 'draggable', 'role', 'style']);
const picture = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const artwork = /^\.\/(papeterie-druckmotive-[1-4]\.jpg)$/;
const invalid = () => Object.assign(new Error('Ungültige PDF-Ausgabe.'), { status: 400 });

export async function pdfDocument({ content, size, margin } = {}) {
  if (!sizes.has(size) || !margins.has(margin) || typeof content !== 'string' || !content.trim()) throw invalid();
  const assets = new Map();
  const parts = [];
  for (const token of content.match(/<[^<>]*>|[^<]+|</g) ?? []) {
    if (!token.startsWith('<')) { parts.push(token); continue; }
    const tag = /^<(\/?)([a-z][a-z0-9]*)([^<>]*)>$/.exec(token);
    if (!tag || !elements.has(tag[2])) throw invalid();
    const [, closing, name, input] = tag;
    if (closing && input) throw invalid();
    let tail = input;
    let output = '';
    while (tail.trim()) {
      const attr = /^\s+([a-z-]+)="([^"]*)"/.exec(tail);
      if (!attr) throw invalid();
      tail = tail.slice(attr[0].length);
      const [, key, value] = attr;
      if (key === 'src' && name === 'img') {
        const file = artwork.exec(value)?.[1];
        if (file) {
          if (!assets.has(file)) assets.set(file, (await readFile(new URL(file, publicDir))).toString('base64'));
          output += ' src="data:image/jpeg;base64,' + assets.get(file) + '"';
        } else if (picture.test(value)) output += attr[0];
        else throw invalid();
      } else if (attributes.has(key)) output += attr[0];
      else throw invalid();
    }
    parts.push('<' + closing + name + output + '>');
  }
  const css = await readFile(new URL('style.css', publicDir), 'utf8');
  return '<!doctype html><html lang="de"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
    '<style>' + css + '\n@page {size:' + size + ';margin:' + margin + '}</style></head>' +
    '<body><div id="print-area">' + parts.join('') + '</div></body></html>';
}

async function startBrowser() {
  const directory = await mkdtemp(join(tmpdir(), 'wedding-pdf-'));
  const executable = process.env.WEDDING_CHROMIUM || (process.platform === 'win32' ?
    'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'chromium-headless-shell');
  const flags = ['--headless', '--disable-gpu', '--disable-background-networking', '--disable-dev-shm-usage', '--no-first-run',
    '--remote-debugging-pipe', '--user-data-dir=' + directory, 'about:blank'];
  const container = process.env.WEDDING_CHROMIUM_CONTAINER === '1';
  const identity = container && process.getuid?.() === 0 ? { uid: 1000, gid: 1000 } : {};
  if (container) flags.unshift('--no-sandbox');
  if (identity.uid) await chown(directory, identity.uid, identity.gid);
  const browser = spawn(executable, flags, { ...identity, windowsHide: true,
    ...(container ? { env: { PATH: process.env.PATH, HOME: directory, LANG: 'C.UTF-8' } } : {}),
    stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const pending = new Map();
  let counter = 0;
  let buffer = '';
  let failure;
  const fail = error => {
    failure ??= error;
    for (const { reject } of pending.values()) reject(failure);
    pending.clear();
  };
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    fail(new Error('PDF-Modul beendet.'));
    browser.kill('SIGKILL');
    sendPipe.destroy();
    receivePipe.destroy();
    void rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
  };
  browser.once('error', fail);
  browser.once('exit', () => fail(new Error('PDF-Modul beendet.')));
  const [sendPipe, receivePipe] = browser.stdio.slice(3);
  sendPipe.on('error', fail);
  receivePipe.on('error', fail);
  receivePipe.setEncoding('utf8');
  receivePipe.on('data', chunk => {
    buffer += chunk;
    for (let boundary; (boundary = buffer.indexOf('\0')) >= 0;) {
      let message;
      try { message = JSON.parse(buffer.slice(0, boundary)); }
      catch (error) { fail(error); stop(); return; }
      buffer = buffer.slice(boundary + 1);
      const task = pending.get(message.id);
      if (!task) continue;
      pending.delete(message.id);
      if (message.error) task.reject(new Error('PDF-Befehl fehlgeschlagen: ' + task.method));
      else task.resolve(message.result);
    }
  });
  const command = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (failure) { reject(failure); return; }
    const id = ++counter;
    pending.set(id, { resolve, reject, method });
    sendPipe.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
  return { command, fail, stop, get failed() { return Boolean(failure); } };
}

let browserTask;
let idle;
let newest;

const worker = () => browserTask ??= startBrowser();

export function warmPdfRenderer() {
  void worker().then(() => scheduleIdle()).catch(() => { browserTask = undefined; });
}

export function stopPdfRenderer() {
  clearTimeout(idle);
  const current = browserTask;
  browserTask = undefined;
  newest = undefined;
  void current?.then(browser => browser.stop()).catch(() => {});
}

function scheduleIdle() {
  clearTimeout(idle);
  if (!browserTask) return;
  idle = setTimeout(stopPdfRenderer, 90000);
  idle.unref();
}

export async function renderPdf(markup) {
  if (newest?.markup === markup) return newest.pdf;
  clearTimeout(idle);
  const current = worker();
  let browser;
  let targetId;
  let stage = 'Browser starten';
  const timeout = setTimeout(() => {
    browser?.fail(new Error('PDF-Zeitlimit · ' + stage));
    browser?.stop();
  }, 7000);
  try {
    browser = await current;
    if (browser.failed) throw new Error('PDF-Browser nicht verfügbar.');
    const { command } = browser;
    ({ targetId } = await command('Target.createTarget', { url: 'about:blank' }));
    const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params) => {
      stage = method;
      return command(method, params, sessionId);
    };
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'file://*', 'ws://*', 'wss://*'] });
    const { frameTree } = await send('Page.getFrameTree');
    await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: markup });
    const ready = await send('Runtime.evaluate', {
      expression: 'Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())]).then(() => true)',
      awaitPromise: true, returnByValue: true,
    });
    if (ready.result?.value !== true) throw new Error('Druckbilder konnten nicht geladen werden.');
    const { data } = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
    const pdf = Buffer.from(data, 'base64');
    newest = { markup, pdf };
    return pdf;
  } catch (error) {
    if (browserTask === current) browserTask = undefined;
    browser?.stop();
    throw error;
  } finally {
    clearTimeout(timeout);
    if (targetId && browser && !browser.failed) {
      void browser.command('Target.closeTarget', { targetId }).catch(() => {});
    }
    scheduleIdle();
  }
}
