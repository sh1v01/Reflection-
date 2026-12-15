'use strict';
/*
  Reflection TV server.
  One Node file, no dependencies (Node 18 or newer).
  1. Serves the pages (so one deploy gives you HTTPS pages and signalling together).
  2. Passes pairing messages between the TV and the phone. It never sees video:
     the video goes straight from phone to TV over WebRTC.
  3. Collects anonymous pilot numbers and written feedback (see "Pilot data" below).

  Run:  node server.js        (PORT env var changes the port, default 8080)
  Optional env:
    ICE_SERVERS  JSON array replacing the default STUN list, e.g. '[]' for local tests
    TURN_URL, TURN_USER, TURN_PASS  adds a TURN relay for networks that block direct connections
    ADMIN_KEY    long secret that unlocks /admin.html and /api/stats (off if not set)
    DATA_DIR     where metrics.jsonl and feedback.jsonl are appended (default ./data)

  Pilot data
    Session numbers: setup time, session length, connection type, how many replays. No names,
    no addresses, no pairing codes and no video are stored.
    Feedback: only what a person types into the feedback form. The optional contact line is
    stored only if they fill it in.
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8080;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no 0/O, 1/I/L
const PHONE_GRACE_MS = Number(process.env.PHONE_GRACE_MS) || 5000;   // network blips shorter than this are ignored
const TV_GRACE_MS = Number(process.env.TV_GRACE_MS) || 8000;
const MAX_BODY = 16 * 1024;
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 5000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ADMIN_KEY = process.env.ADMIN_KEY || '';

const STATIC = {
  '/': 'index.html', '/index.html': 'index.html',
  '/tv.html': 'tv.html', '/phone.html': 'phone.html', '/mirror.html': 'mirror.html', '/qr.js': 'qr.js',
  '/guide.html': 'guide.html', '/feedback.html': 'feedback.html', '/admin.html': 'admin.html',
  '/ui.css': 'ui.css',
  '/steam.js': 'steam.js', '/pwa.js': 'pwa.js', '/sw.js': 'sw.js', '/manifest.webmanifest': 'manifest.webmanifest',
  '/icons/icon-192.png': 'icon-192.png', '/icons/icon-512.png': 'icon-512.png', '/icons/icon-maskable-512.png': 'icon-maskable-512.png', '/icons/apple-touch-icon.png': 'apple-touch-icon.png',
  '/fonts/bricolage-800.woff2': 'bricolage-800.woff2',
  '/fonts/bricolage-600.woff2': 'bricolage-600.woff2'
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const ALLOWED = new Set(['offer', 'answer', 'ice', 'ctl', 'bye']);

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "frame-src https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

const rooms = new Map();   // code -> room
const buckets = new Map(); // rate limiting
let sessions = [];         // anonymous session numbers (newest last)
let feedback = [];         // submitted feedback (newest last)

/* ---------- small helpers ---------- */
function clientIp(req) {
  const f = req.headers['x-forwarded-for'];
  return (f ? String(f).split(',')[0].trim() : req.socket.remoteAddress) || 'unknown';
}
function limited(req, key, max, windowMs) {
  const k = key + '|' + clientIp(req), now = Date.now();
  let b = buckets.get(k);
  if (!b || now - b.start > windowMs) { b = { start: now, n: 0 }; buckets.set(k, b); }
  b.n++;
  return b.n > max;
}
function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function sse(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive', 'X-Accel-Buffering': 'no'
  });
  res.write(': ok\n\n');
}
function push(res, obj) { if (res) { try { res.write('data: ' + JSON.stringify(obj) + '\n\n'); return true; } catch (e) { /* closed */ } } return false; }
function newCode() {
  for (;;) {
    let c = ''; const b = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) c += ALPHABET[b[i] % ALPHABET.length];
    if (!rooms.has(c)) return c;
  }
}
function destroyRoom(room, notifyPhone) {
  clearTimeout(room.phoneTimer); clearTimeout(room.tvTimer);
  if (notifyPhone) push(room.phone, { type: 'tv-left' });
  [room.tv, room.phone].forEach((r) => { try { r && r.end(); } catch (e) { /* ignore */ } });
  rooms.delete(room.code);
}
function iceServers() {
  let list;
  try { list = process.env.ICE_SERVERS ? JSON.parse(process.env.ICE_SERVERS) : [{ urls: 'stun:stun.l.google.com:19302' }]; }
  catch (e) { list = [{ urls: 'stun:stun.l.google.com:19302' }]; }
  if (process.env.TURN_URL) list.push({ urls: process.env.TURN_URL, username: process.env.TURN_USER || '', credential: process.env.TURN_PASS || '' });
  return list;
}
function sameSecret(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/* ---------- pilot data ---------- */
function persist(file, obj) {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.appendFile(path.join(DATA_DIR, file), JSON.stringify(obj) + '\n', () => {}); } catch (e) { /* best effort */ }
}
function loadLines(file, max) {
  try {
    const lines = fs.readFileSync(path.join(DATA_DIR, file), 'utf8').split('\n').filter(Boolean).slice(-max);
    return lines.map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  } catch (e) { return []; }
}
sessions = loadLines('metrics.jsonl', 2000);
feedback = loadLines('feedback.jsonl', 2000);

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
function num(v, lo, hi) { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : null; }
function median(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }
function p90(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(0.9 * s.length) - 1)]; }
function share(list, pred) { return list.length ? Math.round((100 * list.filter(pred).length) / list.length) : null; }
function tally(list, key, values) { const o = {}; values.forEach((v) => { o[v] = list.filter((x) => x[key] === v).length; }); return o; }

function buildStats() {
  const now = Date.now(), day = 864e5;
  const ok = sessions.filter((s) => s.durationMs >= 5000);   // ignore sessions shorter than 5 seconds
  const week = ok.filter((s) => now - s.t < 7 * day);
  const setups = sessions.map((s) => s.setupMs).filter((x) => typeof x === 'number');
  const conn = {};
  ok.forEach((s) => { const k = s.connType || 'unknown'; conn[k] = (conn[k] || 0) + 1; });
  return {
    generatedAt: new Date(now).toISOString(),
    roomsOpenNow: rooms.size,
    sessions: { total: ok.length, last24h: ok.filter((s) => now - s.t < day).length, last7d: week.length },
    setupSeconds: { median: setups.length ? Math.round(median(setups) / 1000) : null, p90: setups.length ? Math.round(p90(setups) / 1000) : null, n: setups.length },
    sessionMinutes: { median: ok.length ? +(median(ok.map((s) => s.durationMs)) / 60000).toFixed(1) : null, p90: ok.length ? +(p90(ok.map((s) => s.durationMs)) / 60000).toFixed(1) : null },
    connection: conn,
    percentSessionsUsing: {
      replay: share(ok, (s) => s.replays > 0), autoReplay: share(ok, (s) => s.autoReplays > 0),
      compare: share(ok, (s) => s.compares > 0), calibrated: share(ok, (s) => s.calibrated)
    },
    feedback: {
      total: feedback.length,
      disappointed: tally(feedback, 'disappointed', ['very', 'somewhat', 'not']),
      weekly: tally(feedback, 'weekly', ['yes', 'maybe', 'no']),
      veryDisappointedPercent: share(feedback, (f) => f.disappointed === 'very'),
      latest: feedback.slice(-20).reverse().map((f) => ({ at: new Date(f.t).toISOString(), disappointed: f.disappointed, weekly: f.weekly, practise: f.practise, text: f.text, contact: f.contact }))
    }
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  // Security headers on every response.
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()');
  res.setHeader('Content-Security-Policy', CSP);
  if (String(req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');

  if (req.method === 'GET' && p === '/healthz') return json(res, 200, { ok: true });

  if (req.method === 'GET' && STATIC[p]) {
    // Files normally live in folders (fonts/, icons/). The phone-upload bundle puts every file in one folder, so fall back to the plain file name.
    let file = path.join(__dirname, STATIC[p]);
    if (!fs.existsSync(file)) file = path.join(__dirname, path.basename(STATIC[p]));
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
    return;
  }

  if (!p.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }

  try {
    if (req.method === 'GET' && p === '/api/ice') return json(res, 200, { iceServers: iceServers() });

    if (req.method === 'GET' && p === '/api/stats') {
      if (!ADMIN_KEY) return json(res, 404, { error: 'not_found' });
      if (limited(req, 'admin', 30, 60000)) return json(res, 429, { error: 'slow_down' });
      if (!sameSecret(req.headers['x-admin-key'] || '', ADMIN_KEY)) return json(res, 403, { error: 'forbidden' });
      return json(res, 200, buildStats());
    }

    if (req.method === 'POST' && p === '/api/feedback') {
      if (limited(req, 'feedback', 5, 10 * 60000)) return json(res, 429, { error: 'slow_down' });
      const b = await readJson(req);
      const disappointed = clean(b.disappointed, 12), weekly = clean(b.weekly, 8);
      if (!['very', 'somewhat', 'not'].includes(disappointed) || !['yes', 'maybe', 'no'].includes(weekly)) return json(res, 400, { error: 'bad_request' });
      const entry = { t: Date.now(), disappointed, weekly, practise: clean(b.practise, 40), text: clean(b.text, 1000), contact: clean(b.contact, 120) };
      feedback.push(entry); if (feedback.length > 2000) feedback.shift();
      persist('feedback.jsonl', entry);
      console.log('feedback ' + JSON.stringify(entry));
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p === '/api/rooms') {
      if (limited(req, 'create', 30, 60000)) return json(res, 429, { error: 'slow_down' });
      if (rooms.size >= MAX_ROOMS) return json(res, 503, { error: 'busy' });
      const code = newCode(), secret = crypto.randomBytes(16).toString('hex');
      rooms.set(code, { code, secret, tv: null, phone: null, pid: null, sid: '', phoneActive: false, phoneTimer: null, tvTimer: null, touched: Date.now(), createdAt: Date.now(), pairedAt: null, reported: false });
      return json(res, 200, { code, secret });
    }

    const m = p.match(/^\/api\/rooms\/([A-Z0-9]{6})(\/events|\/send|\/metrics)?$/i);
    if (!m) return json(res, 404, { error: 'not_found' });
    const code = m[1].toUpperCase(), sub = m[2] || '';
    const room = rooms.get(code);

    if (req.method === 'GET' && sub === '') {
      if (limited(req, 'lookup', 40, 60000)) return json(res, 429, { error: 'slow_down' });
      if (!room) return json(res, 404, { error: 'no_such_room' });
      const who = String(url.searchParams.get('pid') || '');
      return json(res, 200, { exists: true, busy: !!room.pid && room.pid !== who });
    }
    if (!room) return json(res, 404, { error: 'no_such_room' });
    room.touched = Date.now();

    if (req.method === 'DELETE' && sub === '') {
      if (!sameSecret(url.searchParams.get('secret') || '', room.secret)) return json(res, 403, { error: 'forbidden' });
      destroyRoom(room, true);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && sub === '/metrics') {
      if (!sameSecret(url.searchParams.get('secret') || '', room.secret)) return json(res, 403, { error: 'forbidden' });
      if (room.reported) return json(res, 200, { ok: true });
      const b = await readJson(req);
      const entry = {
        t: Date.now(),
        setupMs: room.pairedAt ? room.pairedAt - room.createdAt : null,
        durationMs: num(b.durationMs, 0, 6 * 3600 * 1000) || 0,
        connType: ['Local network', 'Direct', 'Relay'].includes(b.connType) ? b.connType : 'unknown',
        replays: num(b.replays, 0, 1000) || 0, autoReplays: num(b.autoReplays, 0, 1000) || 0,
        compares: num(b.compares, 0, 1000) || 0, calibrated: !!b.calibrated
      };
      room.reported = true;
      sessions.push(entry); if (sessions.length > 2000) sessions.shift();
      persist('metrics.jsonl', entry);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'GET' && sub === '/events') {
      const role = url.searchParams.get('role');
      if (role === 'tv') {
        if (!sameSecret(url.searchParams.get('secret') || '', room.secret)) return json(res, 403, { error: 'forbidden' });
        clearTimeout(room.tvTimer); room.tvTimer = null;
        if (room.tv) { try { room.tv.end(); } catch (e) { /* ignore */ } }
        sse(res); room.tv = res;
        push(res, { type: 'hello', phone: room.phoneActive, sid: room.sid || '' });
        req.on('close', () => {
          if (room.tv !== res) return;
          room.tv = null;
          room.tvTimer = setTimeout(() => destroyRoom(room, true), TV_GRACE_MS);
        });
        return;
      }
      if (role === 'phone') {
        if (limited(req, 'join', 40, 60000)) return json(res, 429, { error: 'slow_down' });
        const pid = String(url.searchParams.get('pid') || '').slice(0, 64);   // same for one browser tab, survives a reload
        const sid = String(url.searchParams.get('sid') || '').slice(0, 64);   // new on every page load
        if (!pid) return json(res, 400, { error: 'pid_required' });
        if (room.pid && room.pid !== pid) return json(res, 409, { error: 'busy' });
        clearTimeout(room.phoneTimer); room.phoneTimer = null;
        if (room.phone) { try { room.phone.end(); } catch (e) { /* ignore */ } }
        sse(res); room.phone = res; room.pid = pid;
        // A new page load needs a fresh video connection; a dropped stream that reconnects does not.
        if (!room.phoneActive || room.sid !== sid) {
          room.phoneActive = true; room.sid = sid;
          if (!room.pairedAt) room.pairedAt = Date.now();
          push(room.tv, { type: 'phone-joined', sid });
        }
        req.on('close', () => {
          if (room.phone !== res) return;
          room.phone = null;
          room.phoneTimer = setTimeout(() => {
            room.phoneTimer = null; room.phoneActive = false; room.pid = null;
            push(room.tv, { type: 'phone-left' });
          }, PHONE_GRACE_MS);
        });
        return;
      }
      return json(res, 400, { error: 'bad_role' });
    }

    if (req.method === 'POST' && sub === '/send') {
      const role = url.searchParams.get('role');
      if (role === 'tv') { if (!sameSecret(url.searchParams.get('secret') || '', room.secret)) return json(res, 403, { error: 'forbidden' }); }
      else if (role === 'phone') { if (!room.pid || url.searchParams.get('pid') !== room.pid) return json(res, 403, { error: 'forbidden' }); }
      else return json(res, 400, { error: 'bad_role' });
      const msg = await readJson(req);
      if (!msg || !ALLOWED.has(msg.type)) return json(res, 400, { error: 'bad_message' });
      const delivered = push(role === 'tv' ? room.phone : room.tv, msg);
      return json(res, delivered ? 200 : 202, { delivered });
    }

    return json(res, 405, { error: 'method_not_allowed' });
  } catch (e) {
    if (!res.headersSent) json(res, 400, { error: 'bad_request' });
  }
});

// Keep streams alive through proxies and clean up stale rooms and counters.
setInterval(() => {
  const now = Date.now();
  rooms.forEach((room) => {
    if (room.tv) { try { room.tv.write(': hb\n\n'); } catch (e) { /* ignore */ } room.touched = now; }
    if (room.phone) { try { room.phone.write(': hb\n\n'); } catch (e) { /* ignore */ } }
    if (!room.tv && now - room.touched > 60000) destroyRoom(room, true);
  });
  buckets.forEach((b, k) => { if (now - b.start > 120000) buckets.delete(k); });
}, 20000).unref();

process.on('uncaughtException', (e) => console.error('uncaught', e && e.stack || e));
process.on('unhandledRejection', (e) => console.error('unhandled', e && e.stack || e));
process.on('SIGTERM', () => { rooms.forEach((r) => destroyRoom(r, true)); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });

if (require.main === module) {
  server.listen(PORT, () => {
    console.log('Reflection TV server on http://localhost:' + PORT);
    console.log('TV page:    /tv.html');
    console.log('Phone page: /phone.html');
    if (!ADMIN_KEY) console.log('ADMIN_KEY not set: /api/stats and /admin.html are off.');
  });
}

module.exports = server;
