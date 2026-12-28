import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { brotliCompressSync, gzipSync, constants as Z } from 'node:zlib';
import pg from 'pg';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { answer, makeClient, MODEL, Anthropic } from './ai.mjs';
import { page, moved, home, sitemap, robots, llms, missing } from './pages.mjs';

pg.types.setTypeParser(1082, x => x); // keep dates as text, so no time zone can move them
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8' };
const FILES = new Set(['index.html', 'app.css', 'app.js', 'work.js', 'engine.js', 'data.js', 'festivals.js', 'sources.js', 'tools.js', 'legal.js', 'kundli.js', 'cloud.js', 'sw.js', 'astronomy.browser.min.js', 'app.webmanifest', 'icons/192.png', 'icons/512.png', 'icons/share.jpg', 'icons/512-full.png', 'icons/180.png', 'icons/logo.svg', 'pages.css', 'pages.js']);
const BASE = 'https://site.invalid'; // stands in for the real address while a page sits in the cache
class Oops extends Error { constructor(status, code) { super(code); this.status = status; } }

export function app({ pool, ai = null, keys, auth = {}, dailyLimit = 500, site = '', verify = {}, dbKind = 'unknown' }) {
  const authHost = auth.url ? new URL(auth.url).origin : '';
  const HEAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'strict-transport-security': 'max-age=31536000',
    'content-security-policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' ${authHost} https://fonts.googleapis.com https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'` };
  const json = (res, status, body) => { res.writeHead(status, { ...HEAD, 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const body = async req => { let n = 0; const a = []; for await (const x of req) { if ((n += x.length) > 16384) throw new Oops(413, 'too_large'); a.push(x); } try { const v = JSON.parse(Buffer.concat(a).toString()); if (v && typeof v === 'object') return v; } catch { } throw new Oops(400, 'bad_json'); };
  const who = async req => {
    const t = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]; if (!t || !keys) throw new Oops(401, 'sign_in');
    try { const { payload } = await jwtVerify(t, keys, { audience: 'authenticated', ...(auth.url ? { issuer: `${auth.url}/auth/v1` } : {}) }); if (/^[0-9a-f-]{36}$/.test(payload.sub || '')) return payload.sub; } catch { } throw new Oops(401, 'sign_in');
  };
  // Runs as the signed in person, so the database itself blocks other people's rows.
  const as = async (uid, fn) => { const c = await pool.connect(); try { await c.query('begin'); await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]); await c.query('set local role authenticated'); const r = await fn(c); await c.query('commit'); return r; } catch (e) { await c.query('rollback').catch(() => { }); throw e; } finally { c.release(); } };
  const left = async uid => (await pool.query(`select greatest(ai_limit($1) - coalesce((select used from ai_usage where user_id = $1 and month = date_trunc('month', now() at time zone 'utc')::date), 0), 0) as n`, [uid])).rows[0].n;
  const place = l => { const ok = l && Array.isArray(l.n) && l.n.length === 2 && l.n.every(x => typeof x === 'string' && x && x.length <= 40 && !/[\n\r\[\]]/.test(x)) && Number.isFinite(l.lat) && Math.abs(l.lat) <= 65 && Number.isFinite(l.lon) && Math.abs(l.lon) <= 180; try { new Intl.DateTimeFormat('en', { timeZone: l.tz }); } catch { throw new Oops(400, 'bad_place'); } if (!ok || !l.tz) throw new Oops(400, 'bad_place'); return { n: l.n, lat: l.lat, lon: l.lon, tz: l.tz }; };

  async function ask(req, res, uid) {
    if (!ai) throw new Oops(503, 'ai_off');
    const b = await body(req), q = typeof b.question === 'string' ? b.question.trim() : ''; if (!q || q.length > 800) throw new Oops(400, 'bad_question');
    const loc = place(b.place), lang = b.lang === 'en' ? 'en' : 'gu'; let chat = null, history = [];
    if (b.chat) { if (!/^[0-9a-f-]{36}$/.test(b.chat)) throw new Oops(400, 'bad_chat'); chat = (await pool.query('select id from chats where id = $1 and user_id = $2', [b.chat, uid])).rows[0]?.id; if (!chat) throw new Oops(404, 'no_chat');
      history = (await pool.query(`select role, body as content from (select * from chat_messages where chat_id = $1 order by id desc limit 12) x order by id`, [chat])).rows; }
    if ((await pool.query(`select count(*)::int n from ai_log where at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`)).rows[0].n >= dailyLimit) throw new Oops(503, 'ai_busy');
    if (!(await pool.query('select ai_take($1) ok', [uid])).rows[0].ok) throw new Oops(402, 'limit');
    const stop = new AbortController(); res.on('close', () => { if (!res.writableEnded) stop.abort(); });
    res.writeHead(200, { ...HEAD, 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); const send = x => res.write(`data: ${JSON.stringify(x)}\n\n`);
    let r = null, outcome = 'ok', streamed = '';
    try {
      r = await answer(ai, { history, question: q, place: loc, lang, signal: stop.signal, onEvent: e => { if (e.text) streamed += e.text; send(e); } });
      if (r.stop === 'refusal') outcome = 'refused'; else if (r.stop !== 'end_turn' || !r.text) outcome = 'cut';
    } catch (e) { outcome = stop.signal.aborted ? 'closed' : e instanceof Anthropic.RateLimitError ? 'ai_busy' : 'error'; if (outcome === 'error') console.error('ai', e instanceof Anthropic.APIError ? e.status : e.message); }
    await pool.query('insert into ai_log (model, input_tokens, cached_tokens, output_tokens, tools, outcome) values ($1,$2,$3,$4,$5,$6)', [MODEL, r?.use.input || 0, r?.use.cached || 0, r?.use.output || 0, r?.tools || [], outcome]);
    if (outcome === 'ok') {
      const c = await pool.connect(); try { await c.query('begin'); if (!chat) chat = (await c.query('insert into chats (user_id) values ($1) returning id', [uid])).rows[0].id; await c.query(`insert into chat_messages (chat_id, role, body) values ($1,'user',$2),($1,'assistant',$3)`, [chat, q, r.text]); await c.query('commit'); } catch (e) { await c.query('rollback').catch(() => { }); throw e; } finally { c.release(); }
      send({ done: true, chat, left: await left(uid) });
    } else { if (!(outcome === 'closed' && streamed)) await pool.query('select ai_give_back($1)', [uid]); if (!res.destroyed) send({ error: outcome }); }
    res.end();
  }

  const send = (req, res, status, type, data, cache) => {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data), tag = `W/"${createHash('sha1').update(buf).digest('base64url')}"`, h = { ...HEAD, 'content-type': TYPES[type], 'cache-control': cache, etag: tag, vary: 'accept-encoding' };
    if (status === 200 && req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
    let out = buf; const enc = req.headers['accept-encoding'] || '';
    if (type !== 'png' && type !== 'jpg' && buf.length > 1000) { if (/\bbr\b/.test(enc)) { out = brotliCompressSync(buf, { params: { [Z.BROTLI_PARAM_QUALITY]: 5 } }); h['content-encoding'] = 'br'; } else if (/\bgzip\b/.test(enc)) { out = gzipSync(buf); h['content-encoding'] = 'gzip'; } }
    res.writeHead(status, { ...h, 'content-length': out.length }); res.end(req.method === 'HEAD' ? undefined : out);
  };
  // The public address, for canonical links and the sitemap. SITE_URL wins, else the address in the request.
  const baseOf = req => { if (site) return site; const h = req.headers.host || ''; if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(h)) throw new Oops(400, 'bad_host'); return `${/^(localhost|127\.)/.test(h) ? 'http' : 'https'}://${h.toLowerCase()}`; };
  const made = new Map(), keep = async (key, make) => { const now = Date.now(); let x = made.get(key); if (!x || now - x.at > 3e5) { const v = await make(now); if (v == null) return null; made.delete(key); made.set(key, x = { at: now, v }); if (made.size > 450) made.delete(made.keys().next().value); } return x.v; };
  async function read(req, res, path) {
    const base = baseOf(req), put = (status, type, text, cache = 'public, max-age=300') => send(req, res, status, type, text.replaceAll(BASE, base), cache);
    if (path === '/' || path === '/index.html') return put(200, 'html', await keep('/', async now => home(await readFile(new URL('../index.html', import.meta.url), 'utf8'), BASE, now, verify)), 'no-cache');
    if (path === '/robots.txt') return put(200, 'txt', robots(BASE)); if (path === '/sitemap.xml') return put(200, 'xml', await keep(path, now => sitemap(BASE, now))); if (path === '/llms.txt') return put(200, 'txt', await keep(path, now => llms(BASE, now)));
    const f = path.slice(1); if (FILES.has(f)) return send(req, res, 200, f.split('.').pop(), await readFile(new URL('../' + f, import.meta.url)), 'no-cache');
    const to = moved(path); if (to) { res.writeHead(to[0], { ...HEAD, location: to[1], 'cache-control': 'public, max-age=300' }); return res.end(); }
    const html = await keep(path, now => page(path, BASE, now)); if (html) return put(200, 'html', html);
    if (/\.\w+$/.test(path)) throw new Oops(404, 'not_found'); return put(404, 'html', missing(BASE), 'no-store');
  }

  async function api(req, res, path) {
    if (path === '/api/config' && req.method === 'GET') return json(res, 200, { auth: auth.url && auth.anon ? { url: auth.url, key: auth.anon } : null, ai: !!ai });
    let m; if ((m = /^\/api\/day\/([^/]{1,60})\/(\d{4}-\d\d-\d\d)$/.exec(path)) && req.method === 'GET') {
      let city; try { city = decodeURIComponent(m[1]); } catch { throw new Oops(400, 'bad_place'); } if (Number.isNaN(Date.parse(m[2])) || new Date(m[2]).toISOString().slice(0, 10) !== m[2]) throw new Oops(400, 'bad_date');
      const r = (await pool.query(`select c.name_en as city, d.day, d.version, d.tithi, d.month, d.adhik, d.nakshatra, d.sunrise, d.sunset, d.moonrise, d.detail,
        (select coalesce(jsonb_agg(jsonb_build_object('en', name_en, 'gu', name_gu) order by name_en), '[]') from festival_days f where f.city_id = c.id and f.day = d.day) as festivals
        from panchang_days d join cities c on c.id = d.city_id where c.name_en = $1 and d.day = $2`, [city, m[2]])).rows[0]; if (!r) throw new Oops(404, 'not_stored'); return json(res, 200, r);
    }
    const uid = await who(req);
    if (path === '/api/me' && req.method === 'GET') { const s = (await pool.query('select plan_id, paid_until from subscriptions where user_id = $1 and paid_until > now()', [uid])).rows[0]; return json(res, 200, { plan: s?.plan_id || 'free', paid_until: s?.paid_until || null, left: await left(uid) }); }
    if (path === '/api/me' && req.method === 'DELETE') { await pool.query('delete from auth.users where id = $1', [uid]); return json(res, 200, { ok: true }); }
    if (path === '/api/family' && req.method === 'GET') return json(res, 200, (await as(uid, c => c.query(`select id, name, kind, day as date, coalesce(to_char(at_time, 'HH24:MI'), '') as time from family_dates order by created_at`))).rows);
    if ((m = /^\/api\/family\/([a-z0-9]{1,40})$/.exec(path))) {
      if (req.method === 'DELETE') { await as(uid, c => c.query('delete from family_dates where id = $1', [m[1]])); return json(res, 200, { ok: true }); }
      if (req.method === 'PUT') { const b = await body(req); if (typeof b.name !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(b.date) || (b.time && !/^\d\d:\d\d$/.test(b.time))) throw new Oops(400, 'bad_entry');
        try { await as(uid, async c => { if ((await c.query('select count(*)::int n from family_dates where id <> $1', [m[1]])).rows[0].n >= 300) throw new Oops(409, 'too_many'); await c.query(`insert into family_dates (user_id, id, name, kind, day, at_time) values ($1,$2,$3,$4,$5,$6) on conflict (user_id, id) do update set name = excluded.name, kind = excluded.kind, day = excluded.day, at_time = excluded.at_time`, [uid, m[1], b.name.trim(), b.kind, b.date, b.time || null]); }); }
        catch (e) { if (/^2[23]/.test(e.code || '')) throw new Oops(e.code === '23503' ? 401 : 400, e.code === '23503' ? 'sign_in' : 'bad_entry'); throw e; } return json(res, 200, { ok: true }); }
    }
    if (path === '/api/ask' && req.method === 'POST') return ask(req, res, uid);
    throw new Oops(404, 'not_found');
  }

  return createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://x').pathname;
      if (path === '/healthz') {
        try { await pool.query('select 1'); return json(res, 200, { ok: true }); }
        catch (e) { console.error('db', e.message); return json(res, 503, { ok: false, database: e.code || (/timeout/i.test(e.message) ? 'timeout' : 'error'), address: dbKind }); } // says what is wrong, never the address itself
      }
      if (path.startsWith('/api/')) return await api(req, res, path);
      if (!['GET', 'HEAD'].includes(req.method)) throw new Oops(404, 'not_found');
      return await read(req, res, path);
    } catch (e) { if (!e.status) console.error(req.method, e.message); if (res.headersSent) return res.end(); json(res, e.status || 500, { error: e.status ? e.message : 'server' }); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const E = process.env; if (!E.DATABASE_URL) throw Error('Set DATABASE_URL first. See .env.example.');
  const url = (E.SUPABASE_URL || '').replace(/\/$/, ''), pool = new pg.Pool({ connectionString: E.DATABASE_URL, max: 10, connectionTimeoutMillis: 8000 }), dbKind = /@db\.[a-z0-9]+\.supabase\.co/.test(E.DATABASE_URL) ? 'direct' : /pooler\.supabase\.com:6543/.test(E.DATABASE_URL) ? 'transaction pooler' : /pooler\.supabase\.com/.test(E.DATABASE_URL) ? 'session pooler' : 'other'; pool.on('error', e => console.error('db', e.message));
  const s = app({ pool, ai: makeClient(), keys: url ? createRemoteJWKSet(new URL(`${url}/auth/v1/.well-known/jwks.json`)) : null, auth: { url, anon: E.SUPABASE_ANON_KEY }, dailyLimit: +E.AI_DAILY_LIMIT || 500, site: E.SITE_URL ? new URL(E.SITE_URL).origin : '', verify: { google: E.GOOGLE_SITE_VERIFICATION, bing: E.BING_SITE_VERIFICATION }, dbKind });
  s.listen(+E.PORT || 8080, () => console.log(`Listening on ${+E.PORT || 8080}`)); process.on('SIGTERM', () => s.close(() => pool.end()));
}
