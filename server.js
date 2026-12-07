// Reagvis private demo page — zero-dependency Node server (Node 18+).
// The PIN is checked on the server; videos and content are only served after unlock.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 8080);
const BASE = ('/' + (process.env.BASE_PATH || 'demo').replace(/^\/+|\/+$/g, '')).replace(/^\/$/, '');
const PIN = String(process.env.DEMO_PIN || '');
const SECRET = process.env.COOKIE_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_HOURS = Number(process.env.SESSION_HOURS || 12);
const FORCE_SECURE = process.env.COOKIE_SECURE === 'true';
const ROOT = path.join(__dirname, 'public');
const COOKIE = 'rv_demo';
const HOST = process.env.HOST || '127.0.0.1';
const CONTENT_FILE = path.basename(process.env.CONTENT_FILE || 'content.json');

if (!/^\d{4,8}$/.test(PIN)) {
  console.error('Set DEMO_PIN to a 4–8 digit code, e.g. DEMO_PIN=2468 node server.js');
  process.exit(1);
}

const GATE_TEMPLATE = fs.readFileSync(path.join(__dirname, 'public', 'gate.html'), 'utf8');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon',
};

const GATE = GATE_TEMPLATE.replace('__PIN_LEN__', String(PIN.length));

// ---- signed session cookie -------------------------------------------------
const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
function makeToken() {
  const exp = String(Date.now() + SESSION_HOURS * 3600e3);
  return `${exp}.${sign(exp)}`;
}
function validToken(t) {
  if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig) return false;
  const good = sign(exp);
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return false;
  return Number(exp) > Date.now();
}
function getCookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}
const isAuthed = (req) => validToken(getCookie(req, COOKIE));
const isHttps = (req) => FORCE_SECURE || req.headers['x-forwarded-proto'] === 'https';

// ---- brute-force limit: 6 wrong PINs per IP per 10 minutes ------------------
const attempts = new Map();
function clientIp(req) {
  return String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
}
function limited(ip) {
  const now = Date.now();
  const a = (attempts.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  attempts.set(ip, a);
  return a.length >= 6;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of attempts) if (!v.some((t) => now - t < 10 * 60e3)) attempts.delete(k); }, 60e3).unref();

// ---- responses --------------------------------------------------------------
function baseHeaders(extra = {}) {
  return {
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'private, no-store',
    ...extra,
  };
}
function send(res, code, body, type = 'text/plain; charset=utf-8', extra = {}) {
  res.writeHead(code, baseHeaders({ 'Content-Type': type, ...extra }));
  res.end(body);
}
function redirect(res, to, extra = {}) {
  res.writeHead(303, baseHeaders({ Location: to, ...extra }));
  res.end();
}
// Resolve `rel` inside one sub-folder of public/ only (e.g. 'static' or 'media').
function inside(folder, rel) {
  const base = path.join(ROOT, folder);
  const p = path.normalize(path.join(base, rel));
  return p.startsWith(base + path.sep) ? p : null;
}
function serveFile(req, res, file, cacheable) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found');
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const h = baseHeaders({ 'Content-Type': type, 'Accept-Ranges': 'bytes' });
    if (cacheable === 'revalidate') {
      const lm = st.mtime.toUTCString();
      h['Cache-Control'] = 'private, no-cache';
      h['Last-Modified'] = lm;
      const ims = Date.parse(req.headers['if-modified-since'] || '');
      if (!isNaN(ims) && Math.floor(st.mtimeMs / 1000) <= Math.floor(ims / 1000)) {
        res.writeHead(304, h);
        return res.end();
      }
    } else if (cacheable) h['Cache-Control'] = 'private, max-age=86400';
    const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (range) {
      let start = range[1] === '' ? st.size - Number(range[2]) : Number(range[1]);
      let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : st.size - 1;
      if (isNaN(start) || start < 0 || start >= st.size || end < start) {
        res.writeHead(416, baseHeaders({ 'Content-Range': `bytes */${st.size}` }));
        return res.end();
      }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
    }
    res.writeHead(200, { ...h, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}
function readBody(req, cb) {
  let data = '';
  req.on('data', (c) => { data += c; if (data.length > 2048) req.destroy(); });
  req.on('end', () => cb(new URLSearchParams(data)));
}

// ---- router -----------------------------------------------------------------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad request'); }
  if (p.includes('\0')) return send(res, 400, 'Bad request');

  if (p === '/robots.txt' || p === BASE + '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /\n');
  if (BASE && p === BASE) return redirect(res, BASE + '/');
  if (BASE && !p.startsWith(BASE + '/')) return send(res, 404, 'Not found');
  p = p.slice(BASE.length) || '/';

  if (req.method === 'POST' && p === '/unlock') {
    const ip = clientIp(req);
    if (limited(ip)) return redirect(res, BASE + '/?e=wait');
    return readBody(req, (form) => {
      const pin = String(form.get('pin') || '').replace(/\D/g, '');
      const a = crypto.createHash('sha256').update(pin).digest();
      const b = crypto.createHash('sha256').update(PIN).digest();
      if (!crypto.timingSafeEqual(a, b)) {
        if (!attempts.has(ip)) attempts.set(ip, []);
        attempts.get(ip).push(Date.now());
        return redirect(res, BASE + '/?e=1');
      }
      attempts.delete(ip);
      const cookie = `${COOKIE}=${makeToken()}; Path=${BASE || '/'}; HttpOnly; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}${isHttps(req) ? '; Secure' : ''}`;
      return redirect(res, BASE + '/', { 'Set-Cookie': cookie });
    });
  }
  if (p === '/lock') {
    return redirect(res, BASE + '/', { 'Set-Cookie': `${COOKIE}=; Path=${BASE || '/'}; HttpOnly; SameSite=Strict; Max-Age=0` });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

  // Public: only the gate's styling and logo.
  if (p.startsWith('/static/')) {
    const f = inside('static', p.slice('/static/'.length));
    return f ? serveFile(req, res, f, 'revalidate') : send(res, 404, 'Not found');
  }

  const authed = isAuthed(req);
  if (p === '/' || p === '/index.html') {
    if (authed) return serveFile(req, res, path.join(ROOT, 'app.html'), false);
    return send(res, 200, GATE, TYPES['.html']);
  }
  if (!authed) return send(res, 401, 'Locked');

  // Protected: content list, app script, media.
  if (p === '/content.json') return serveFile(req, res, path.join(ROOT, CONTENT_FILE), false);
  if (p === '/app.js') return serveFile(req, res, path.join(ROOT, 'app.js'), false);
  if (p.startsWith('/media/')) {
    const f = inside('media', p.slice('/media/'.length));
    return f ? serveFile(req, res, f, true) : send(res, 404, 'Not found');
  }
  send(res, 404, 'Not found');
});

server.listen(PORT, HOST, () => {
  console.log(`Reagvis demo on http://${HOST}:${PORT}${BASE}/  (session ${SESSION_HOURS}h)`);
  if (!process.env.COOKIE_SECRET) console.log('Note: COOKIE_SECRET not set — sessions reset when the server restarts.');
});
