import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const hash = token => createHash('sha256').update(token).digest('hex');
export function newGuestLink() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hash(token) };
}

const files = {
  '/': ['guest.html', 'text/html'],
  '/guest-form.js': ['guest-form.js', 'text/javascript'],
  '/guest-form.css': ['guest-form.css', 'text/css'],
};
const json = (res, status, value) => res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(value));
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function invitation(state, token) {
  const portal = state.guestPortal;
  return portal.enabled && portal.invitations.find(item => item.hash === hash(token));
}
const closed = (state, item) => item.locked || Boolean(state.guestPortal.deadline && state.guestPortal.deadline < today());

export function makeGuestService(getState, changeState) {
  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    try {
      if (req.method === 'GET' && Object.hasOwn(files, req.url)) {
        const [file, type] = files[req.url];
        res.setHeader('Content-Type', type + '; charset=utf-8');
        return res.end(await readFile(new URL('./public/' + file, import.meta.url)));
      }
      if (req.method !== 'POST' || !['/invitation', '/reply'].includes(req.url)) return res.writeHead(404).end();
      if (req.headers['content-type'] !== 'application/json') return res.writeHead(415).end();
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 32_768) return res.writeHead(413, { Connection: 'close' }).end();
        chunks.push(chunk);
      }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString()); }
      catch { return res.writeHead(400).end(); }
      if (typeof data?.token !== 'string' || !/^[\w-]{43}$/.test(data.token)) return res.writeHead(404).end();
      if (req.url === '/invitation') {
        const state = getState();
        const item = invitation(state, data.token);
        if (!item) return res.writeHead(404).end();
        return json(res, 200, {
          closed: closed(state, item), deadline: state.guestPortal.deadline, names: state.profile.names,
          guests: state.guests.filter(guest => item.guests.includes(guest.id))
            .map(({ id, name, group, rsvp, menu }) => ({ id, name, group, rsvp, menu })),
        });
      }
      const result = await changeState(next => {
        const item = invitation(next, data.token);
        if (!item) return 404;
        if (closed(next, item)) return 403;
        const answers = data.answers;
        if (!Array.isArray(answers) || !answers.length || answers.length > item.guests.length ||
            new Set(answers.map(answer => answer?.id)).size !== answers.length ||
            !answers.every(answer => answer && item.guests.includes(answer.id) &&
              ['yes', 'no'].includes(answer.rsvp) && typeof answer.menu === 'string' && answer.menu.length <= 160 &&
              ['yes', 'no', 'pending'].includes(answer.previous) && typeof answer.previousMenu === 'string' && answer.previousMenu.length <= 160)) return 400;
        const people = answers.map(answer => next.guests.find(guest => guest.id === answer.id));
        if (answers.some((answer, i) => (people[i].rsvp ?? 'pending') !== answer.previous ||
            (people[i].menu ?? '') !== answer.previousMenu)) return 409;
        const updates = new Map(answers.map(answer => [answer.id, answer]));
        return { ...next, guests: next.guests.map(guest => {
          const answer = updates.get(guest.id);
          return answer ? { ...guest, rsvp: answer.rsvp, menu: answer.rsvp === 'yes' ? answer.menu.trim() : '' } : guest;
        }) };
      });
      return res.writeHead(result).end();
    } catch (error) {
      console.error(error.code ?? 'Fehler im Gastdienst');
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}
