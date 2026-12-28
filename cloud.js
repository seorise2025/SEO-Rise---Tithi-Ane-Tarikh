/* Connects the page to an AI and an account. Inside claude.ai it uses the viewer's Claude. On your own site it uses /api. On free static hosting there is no AI, and an account only when it is switched on. Opened as a file it stays off. */
(root => {
  const get = k => { try { return JSON.parse(localStorage.getItem('gp.' + k)); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem('gp.' + k) : localStorage.setItem('gp.' + k, JSON.stringify(v)); } catch { } };
  const fail = code => Object.assign(new Error(code), { code });
  const B = { kind: 'off', ai: false, user: null, left: null, plan: 'free' }; let sample = null, conf = null, ses = null, chat = null, renew = null;
  const claims = t => { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return {}; } };
  const setSes = s => { ses = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token } : null; put('ses', ses); const c = ses ? claims(ses.access_token) : null; B.user = c ? { email: c.email || '' } : null; if (!ses) { B.left = null; chat = null; } };
  const auth = async (path, body, token) => { let r; try { r = await fetch(`${conf.auth.url}/auth/v1/${path}`, { method: 'POST', headers: { apikey: conf.auth.key, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }); } catch { throw fail('offline'); } if (!r.ok) throw fail(r.status === 429 ? 'slow_down' : r.status >= 500 ? 'server' : 'refused'); return r.status === 204 ? {} : r.json().catch(() => ({})); };
  const token = async () => { if (!ses) throw fail('sign_in'); if ((claims(ses.access_token).exp || 0) * 1000 - Date.now() > 60000) return ses.access_token; renew ||= auth('token?grant_type=refresh_token', { refresh_token: ses.refresh_token }).then(setSes, e => { if (e.code === 'refused') { setSes(null); throw fail('sign_in'); } throw e; }).finally(() => renew = null); await renew; return ses.access_token; };
  const call = async (path, o = {}) => { const t = await token(); let r; try { r = await fetch('/api/' + path, { ...o, headers: { authorization: `Bearer ${t}`, ...(o.body ? { 'content-type': 'application/json' } : {}) } }); } catch (e) { throw e.name === 'AbortError' ? e : fail('offline'); } if (!r.ok) { const c = (await r.json().catch(() => ({}))).error || 'server'; if (r.status === 401) setSes(null); throw fail(c); } return r; };
  // The static site has no server of its own, so it talks to the database directly. The database lets each person reach only their own rows.
  const rest = async (path, o = {}) => { const t = await token(); let r; try { r = await fetch(`${conf.auth.url}/rest/v1/${path}`, { ...o, headers: { apikey: conf.auth.key, authorization: `Bearer ${t}`, 'content-type': 'application/json', ...o.headers } }); } catch { throw fail('offline'); } if (!r.ok) { if (r.status === 401) setSes(null); throw fail('server'); } return r; };
  const refresh = async () => { if (B.kind === 'web') return; const m = await (await call('me')).json(); B.left = m.left; B.plan = m.plan; };

  const install = () => { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'app.webmanifest'; document.head.append(l); if (navigator.serviceWorker && root.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { }); };

  B.ready = (async () => {
    if (root.claude?.use) { sample = await root.claude.use('sample').catch(() => null); B.kind = 'claude'; B.ai = !!sample; return B; }
    if (!/^https?:$/.test(location.protocol)) return B;
    if (document.documentElement.dataset.host === 'static') { const h = document.documentElement.dataset; B.kind = 'web'; if (h.db) { conf = { auth: { url: h.db, key: h.key } }; B.accounts = true; const s = get('ses'); if (s) setSes(s); } install(); return B; }
    try { const r = await fetch('/api/config'); if (!r.ok) return B; conf = await r.json(); } catch { return B; }
    B.kind = 'server'; B.ai = !!conf.ai && !!conf.auth; B.accounts = !!conf.auth; if (conf.auth) { const s = get('ses'); if (s) setSes(s); if (ses) refresh().catch(() => { }); }
    install();
    return B;
  })();
  B.sendCode = email => auth('otp', { email, create_user: true });
  B.verify = async (email, code) => { setSes(await auth('verify', { type: 'email', email, token: code })); if (!ses) throw fail('refused'); await refresh().catch(() => { }); };
  B.signOut = () => { const t = ses?.access_token; if (t) auth('logout', {}, t).catch(() => { }); setSes(null); };
  B.erase = async () => { if (B.kind === 'web') { await rest('rpc/delete_me', { method: 'POST', body: '{}' }); return setSes(null); } await call('me', { method: 'DELETE' }); setSes(null); };
  B.newChat = () => { chat = null; };
  // the same small shape as the claude.ai store, so the family page works with both
  B.family = () => B.kind === 'web' ? ({ doc: id => ({ set: v => rest('family_dates?on_conflict=user_id,id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: claims(ses.access_token).sub, id, name: v.name, kind: v.kind, day: v.date, at_time: v.time || null }) }), delete: () => rest('family_dates?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }) }), onSnapshot: (ok, no) => { rest('family_dates?select=id,name,kind,day,at_time&order=created_at').then(r => r.json()).then(L => ok({ docs: L.map(x => ({ id: x.id, data: () => ({ name: x.name, kind: x.kind, date: x.day, time: (x.at_time || '').slice(0, 5) }) })) }), no); } }) : ({ doc: id => ({ set: v => call('family/' + id, { method: 'PUT', body: JSON.stringify(v) }), delete: () => call('family/' + id, { method: 'DELETE' }) }), onSnapshot: (ok, no) => { call('family').then(r => r.json()).then(L => ok({ docs: L.map(x => ({ id: x.id, data: () => { const { id, ...v } = x; return v; } })) }), no); } });

  B.ask = async ({ question, history, place, lang, onText, onTool, signal }) => {
    if (B.kind === 'claude') {
      if (!sample) throw fail('ai_off'); const T = root.AITools, past = history.map(m => ({ role: m.role, content: m.content })), q = `${T.context(place, lang, Date.now())}\n\n${question}`;
      const input = past.length ? [{ role: 'user', content: `${T.system}\n\n${past[0].content}` }, ...past.slice(1), { role: 'user', content: q }] : [{ role: 'user', content: `${T.system}\n\n${q}` }];
      try { const r = await sample(input, { tools: T.make(place, onTool), onText: x => onText(x.text), signal, cache: false }); return r.text; } catch (e) { throw signal?.aborted ? Object.assign(new Error('stop'), { name: 'AbortError' }) : fail(e?.code === 'rate_limited' ? 'ai_busy' : e?.code === 'not_granted' ? 'not_granted' : 'error'); }
    }
    const r = await call('ask', { method: 'POST', body: JSON.stringify({ question, lang, chat, place: { n: place.n, lat: place.lat, lon: place.lon, tz: place.tz } }), signal }), rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', ok = false;
    for (; ;) { let x; try { x = await rd.read(); } catch (e) { throw e.name === 'AbortError' ? e : fail('offline'); } if (x.done) break; buf += dec.decode(x.value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = JSON.parse(buf.slice(6, i)); buf = buf.slice(i + 2); if (m.text) onText(text += m.text); else if (m.tool) onTool(m.tool, m.input); else if (m.error) throw fail(m.error); else if (m.done) { ok = true; chat = m.chat; B.left = m.left; } } }
    if (!ok) throw fail('offline'); return text.trim();
  };
  root.Backend = B;
})(window);
