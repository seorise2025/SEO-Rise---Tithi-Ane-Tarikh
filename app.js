{
  const P = Panchang, D = DATA, F = Festivals, { DAY, HR, MIN } = P;
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('gp.' + k)) ?? d; } catch { return d; } };
  const keep = (k, v) => { try { localStorage.setItem('gp.' + k, JSON.stringify(v)); } catch { } };

  /* ---------- state ---------- */
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const near = D.cities.find(c => c[4] === zone) || D.cities[0];
  const said = /[?&]lang=(en|gu)\b/.exec(location.search)?.[1]; if (said) { keep('lang', said); try { history.replaceState(null, '', location.pathname + location.hash); } catch { } }
  const S = { lang: load('lang', 'en'), loc: load('loc', null) || cityLoc(near), h24: load('h24', false), tab: 'today', dn: 0, sel: 0, cal: 'en', cy: 0, cm: 0, gm: 0, fy: 0, view: 'next', fold: {}, src: null, ff: 'main', fq: '', occ: load('occ', 'vivah'), my: 0, best: false, py: 0, moon: load('moon', 7), fam: load('fam', []), draft: null, sy: 0, at: null, po: 0, pb: 'Jupiter' };
  function cityLoc(c) { return { n: [c[0], c[1]], lat: c[2], lon: c[3], tz: c[4] }; }
  let p = P.place(S.loc);
  // slow sums run in work.js. With no worker they run here, as before.
  let wk = null, onit = null, queue = [], due = null; try { wk = new Worker('work.js'); } catch { }
  const feed = () => { while (wk && !onit && queue.length) { const [y, id] = queue.shift(); if (p.has(y, id)) continue; onit = JSON.stringify(S.loc); wk.postMessage({ loc: S.loc, y, id }); } };
  const need = l => { const m = l.filter(x => !p.has(...x)); if (!m.length || !wk) return true; queue = [...m, ...queue]; due = { tab: S.tab, l }; feed(); return false; };
  const landed = () => { if (!due || (wk && !due.l.every(x => p.has(...x)))) return; const k = due.tab; due = null; if (S.tab === k) draw(true); };
  const warm = () => { const y = P.fromDn(today()).y; queue = []; for (const k of [0, 1]) queue.push([y + k, S.occ]); for (const k of [2, 3]) queue.push([y + k]); for (const o of D.occ) for (const k of [0, 1]) queue.push([y + k, o.id]); feed(); };
  if (wk) { wk.onmessage = e => { onit = null; if (e.data.key === JSON.stringify(S.loc)) p.take(e.data.r); landed(); feed(); }; wk.onerror = e => { e.preventDefault?.(); wk = null; landed(); }; }
  const now = () => Date.now(), today = () => P.dnOf(now(), S.loc.tz);
  function reset() { const t = today(), d = P.fromDn(t); S.at = null; S.dn = S.sel = t; S.cy = d.y; S.cm = d.m; S.gm = 0; S.fy = S.my = S.py = d.y + (d.m === 12 && d.d > 15 ? 1 : 0); const sh = F.shradh(p, d.y); S.sy = sh.length && sh[sh.length - 1].dn < t ? d.y + 1 : d.y; }
  reset();

  /* ---------- words and numbers ---------- */
  const T = (en, gu) => S.lang === 'gu' ? gu : en, t = a => a[S.lang === 'gu' ? 1 : 0];
  const N = x => S.lang === 'gu' ? String(x).replace(/\d/g, c => '૦૧૨૩૪૫૬૭૮૯'[c]) : String(x);
  function tm(x, ref) {
    if (x == null) return T('none', 'નથી');
    const l = P.local(Math.round(x / MIN) * MIN, S.loc.tz), h = l.getUTCHours(), m = String(l.getUTCMinutes()).padStart(2, '0');
    let s = S.h24 ? `${String(h).padStart(2, '0')}:${m}` : `${h % 12 || 12}:${m}`;
    if (!S.h24) s = S.lang === 'gu' ? `${h < 4 ? 'રાત્રે' : h < 12 ? 'સવારે' : h < 16 ? 'બપોરે' : h < 20 ? 'સાંજે' : 'રાત્રે'}\u00a0${s}` : `${s}\u00a0${h < 12 ? 'am' : 'pm'}`;
    s = N(s); const dn = Math.floor(l.getTime() / DAY);
    if (ref != null && dn !== ref) s += ` <small>${dm(dn)}</small>`;
    return s;
  }
  const span = (a, b, ref) => b == null ? T('from ', '') + tm(a, ref) + T('', ' થી') : a == null ? '' : `${tm(a, ref)}${T(' to ', ' થી ')}${tm(b, ref)}`;
  const dm = dn => { const d = P.fromDn(dn); return `${N(d.d)} ${S.lang === 'gu' ? t(D.gmonths[d.m - 1]) : D.gmonths[d.m - 1][0].slice(0, 3)}`; };
  const long = dn => { const d = P.fromDn(dn); return `${t(D.days[d.w])}, ${N(d.d)} ${t(D.gmonths[d.m - 1])} ${N(d.y)}`; };
  const tn = i => D.tithi[i === 29 ? 15 : i % 15], pk = i => i < 15 ? D.sud : D.vad;
  const tithi = i => i === 14 || i === 29 ? t(tn(i)) : `${t(pk(i))} ${t(tn(i))}`;
  const mon = M => (M.adhik ? T('Adhik ', 'અધિક ') : '') + t(D.months[M.m]);
  const gdate = s => `${mon(s.mo)} ${tithi(s.ti)}`;
  const left = ms => { const m = Math.max(1, Math.round(ms / MIN)), h = Math.floor(m / 60); return N(h ? `${h} ${T('hr', 'કલાક')} ${m % 60} ${T('min', 'મિનિટ')}` : `${m} ${T('min', 'મિનિટ')}`); };
  const away = dn => { const n = dn - today(); return n === 0 ? T('Today', 'આજે') : n === 1 ? T('Tomorrow', 'આવતી કાલે') : n < 0 ? T(`${-n} days ago`, `${N(-n)} દિવસ પહેલાં`) : T(`in ${n} days`, `${N(n)} દિવસ પછી`); };
  const cls = i => D.chog[i][2];
  const seg = (items, cur, act) => `<div class="seg" role="group">${items.map(([k, l]) => `<button data-a="${act}" data-v="${k}" aria-pressed="${k == cur}">${l}</button>`).join('')}</div>`;

  /* ---------- drawings ---------- */
  function moonPath(e, r) { const wax = e < 180, a = wax ? e : 360 - e, k = Math.cos(a * Math.PI / 180); return `<g transform="scale(${wax ? 1 : -1},1)"><path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${Math.max(.01, Math.abs(k) * r)} ${r} 0 0 ${k > 0 ? 0 : 1} 0 ${-r}Z" fill="#fff6da"/></g>`; }
  const pt = (r, a) => [r * Math.sin(a), -r * Math.cos(a)].map(x => x.toFixed(2)).join(' ');
  const arc = (r0, r1, a, b) => { const L = b - a > Math.PI ? 1 : 0; return `M${pt(r1, a)}A${r1} ${r1} 0 ${L} 1 ${pt(r1, b)}L${pt(r0, b)}A${r0} ${r0} 0 ${L} 0 ${pt(r0, a)}Z`; };
  const TORAN = `<svg class="toran" aria-hidden="true"><defs><pattern id="tor" width="64" height="46" patternUnits="userSpaceOnUse"><path d="M0 5h64" stroke="#ffb51f" stroke-width="7"/><path d="M8 7q9 14 0 30q-9-16 0-30zM56 7q9 14 0 30q-9-16 0-30z" fill="#1c8f52"/><path d="M8 9v25M56 9v25" stroke="#0d6638" stroke-width="1.5"/><g fill="#ff8a00"><circle cx="32" cy="12" r="7"/><circle cx="32" cy="24" r="6"/><circle cx="32" cy="34.500" r="5"/></g><g fill="#ffcf4d"><circle cx="32" cy="12" r="3.500"/><circle cx="32" cy="24" r="3"/><circle cx="32" cy="34.500" r="2.400"/></g></pattern></defs><rect width="100%" height="46" fill="url(#tor)"/></svg>`;

  function liveDay() { const n = now(), a = today(), d = p.day(a); return n < d.sr ? p.day(a - 1) : d; }
  const angle = (d, x) => (x - d.noon) / DAY * 2 * Math.PI;
  // the middle of the dial: moon, choghadiya or tithi, time left
  function mid(d, n, on) {
    const e = P.mod(P.moonT(n) - P.sunT(n), 360), cur = on && d.chog.find(c => n >= c.s && n < c.e), word = cur ? t(D.chog[cur.i]) : tithi(d.ti);
    return `<g transform="translate(0 -35)"><circle r="31" fill="#2a2358"/>${moonPath(e, 31)}</g><text y="25" text-anchor="middle" style="font:700 ${Math.max(15, Math.min(22, Math.floor(180 / word.length)))}px var(--disp)">${word}</text>
      <text y="50" text-anchor="middle" font-size="16" style="fill:#ffe08a">${!cur ? t(D.nak[p.at(d.naks, d.sr).i]) : S.at != null ? tm(n).replace(/<[^>]+>/g, '') : left(cur.e - n) + (cur.e - n < HR ? T(' left', ' બાકી') : '')}</text>`;
  }
  function dial(d, live) {
    const ang = x => angle(d, x), on = live || S.at != null, n = S.at ?? (live ? now() : d.sr);
    const slots = d.chog.map((c, k) => { const a = ang(c.s), b = ang(c.e), m = (a + b) / 2, flip = Math.cos(m) < 0, col = { good: '#0b8f86', ok: '#ffb51f', bad: 'rgba(9,6,30,.55)' }[cls(c.i)];
      return `<g class="slot ${on && n >= c.s && n < c.e ? 'on' : ''}" style="--i:${k}" data-a="slot" data-v="${k}" tabindex="0" role="button" aria-label="${t(D.chog[c.i])}, ${span(c.s, c.e).replace(/<[^>]+>/g, '')}"><path d="${arc(150, 196, a + .008, b - .008)}" fill="${col}"/><g transform="rotate(${(m * 180 / Math.PI).toFixed(2)}) translate(0 -173) rotate(${flip ? 180 : 0})"><text text-anchor="middle" dominant-baseline="central" font-size="${Math.min(13.5, ((b - a) * 173 - 5) / (S.lang === 'gu' ? 2.6 : D.chog[c.i][0].length * .56)).toFixed(1)}" style="fill:${cls(c.i) === 'ok' ? '#3a1500' : '#fff'}">${t(D.chog[c.i])}</text></g></g>`; }).join('');
    const ring = (w, c) => `<path d="${arc(136, 144, ang(w[0]), ang(w[1]))}" fill="${c}"/>`;
    const ab = d.good.find(x => x.id === 'abhijit'), hz = -130 * Math.cos(ang(d.sr)), y2 = -130 * Math.cos(ang(d.ss));
    const x1 = 130 * Math.sin(ang(d.sr)), x2 = 130 * Math.sin(ang(d.ss)), big = d.D > DAY / 2 ? 1 : 0;
    const ha = ang(n) * 180 / Math.PI, isDay = n < d.ss;
    const stars = [[18, 100], [-34, 96], [66, 82], [-74, 74], [96, 40], [-100, 36], [44, 104], [-10, 116]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${1.4 + k % 3 * .5}" fill="#fff" opacity=".8"/>`).join('');
    const clock = x => { const l = P.local(Math.round(x / MIN) * MIN, S.loc.tz), h = l.getUTCHours(); return N(`${S.h24 ? h : h % 12 || 12}:${String(l.getUTCMinutes()).padStart(2, '0')}`); };
    const my = Math.min(100, hz + 19), mark = (x, k) => `<g class="mk" data-x="${x}" style="opacity:${+(Math.abs(x - n) > 55 * MIN)}" transform="translate(${(k * Math.sqrt(107 * 107 - my * my)).toFixed(1)} ${my.toFixed(1)})"><text text-anchor="middle" dominant-baseline="central" font-size="16">${clock(x)}</text></g>`;
    return `<svg class="dial" viewBox="-214 -214 428 428" role="group" aria-label="${T('Choghadiya dial, sunrise to sunrise', 'ચોઘડિયાં, સૂર્યોદયથી સૂર્યોદય')}">
      <defs><linearGradient id="dsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc93d"/><stop offset="1" stop-color="#ff7a3c"/></linearGradient><clipPath id="disc"><circle r="130"/></clipPath></defs>
      <circle r="205" fill="rgba(9,14,44,.3)"/><g class="slots16">${slots}</g>${ring(d.rahu, '#000')}${ab ? ring([ab.s, ab.e], '#ffd964') : ''}
      <circle r="130" fill="#0c0a24"/><g clip-path="url(#disc)">${stars}<path d="M${x1.toFixed(1)} ${hz.toFixed(1)}A130 130 0 ${big} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}Z" fill="url(#dsky)"/></g>${mark(d.sr, -1)}${mark(d.ss, 1)}
      <circle r="80" fill="#080617"/><g class="mid">${mid(d, n, on)}</g>
      <g class="hand" style="transform:rotate(${ha.toFixed(2)}deg)"><path d="M-9 -124L0 -146L9 -124Z" fill="#fff"/><circle class="bead" cy="-115" r="13" fill="${isDay ? '#fff2b3' : '#e7dcff'}" stroke="#fff" stroke-width="2"/><circle class="grab" cy="-122" r="34" fill="transparent"/></g></svg>`;
  }
  // slide to any time of the day
  function scrub(d, live) {
    const n = S.at ?? (live ? now() : d.sr), v = Math.round((n - d.sr) / MIN);
    return `<div class="scrub"><label for="scr">${T('Check any time', 'કોઈ પણ સમય જુઓ')}</label><output id="scrt">${tm(n, d.dn)}</output><input type="range" id="scr" min="0" max="${Math.floor((d.nsr - d.sr) / MIN) - 1}" step="1" value="${v}" aria-valuetext="${tm(n, d.dn).replace(/<[^>]+>/g, '')}"><button data-a="atnow" id="atnow" ${S.at == null ? 'hidden' : ''}>${live ? T('Back to now', 'અત્યારે પર પાછા') : T('Clear', 'કાઢો')}</button></div>`;
  }
  const legend = () => `<div class="leg">${[['#0b8f86', T('Good', 'શુભ')], ['#ffb51f', T('Okay', 'મધ્યમ')], ['#120c26', T('Avoid', 'અશુભ')], ['#000', t(D.times.rahu)], ['#ffd964', t(D.times.abhijit)]].map(([c, l], i) => `<span><i style="background:${c}" class="${i > 2 ? 'l' : ''}"></i>${l}</span>`).join('')}</div>`;

  /* ---------- is now a good time ---------- */
  const usable = (d, a, b) => { let r = [[a, b]]; for (const x of d.avoid) if (['rahu', 'kaal', 'vaar', 'ratri'].includes(x.id) || (x.id === 'bhadra' && x.x === 'earth')) r = r.flatMap(([s, e]) => x.s >= e || x.e <= s ? [[s, e]] : [[s, x.s], [x.e, e]].filter(q => q[1] - q[0] > 5 * MIN)); return r; };
  const goods = d => d.chog.filter(c => cls(c.i) !== 'bad').flatMap(c => usable(d, c.s, c.e).map(([s, e]) => ({ i: c.i, s, e })));
  const ticking = (x, a, b) => { const q = Math.max(0, Math.floor((x - now()) / 1000)), z = v => String(v).padStart(2, '0'); return a + N(`${Math.floor(q / 3600) ? Math.floor(q / 3600) + ':' : ''}${z(Math.floor(q / 60) % 60)}:${z(q % 60)}`) + b; };
  function verdict(d, live) {
    const ask = S.at != null, n = S.at ?? now(), list = goods(d).concat(live || ask ? goods(p.day(d.dn + 1)) : []), ref = live && !ask ? today() : d.dn;
    const tick = (x, a, b) => ask ? '' : `<p class="tick" data-t="${x}" data-w="${a}|${b}">${ticking(x, a, b)}</p>`, at = ask ? tm(n, ref) : '';
    const line = x => `<b>${t(D.chog[x.i])}, ${span(x.s, x.e, ref)}</b>`;
    if (!live && !ask) { const g = list.filter(x => cls(x.i) === 'good' && x.s < d.ss)[0]; return g ? `<div class="verdict good"><p>${T('First good daytime slot', 'દિવસનો પહેલો સારો સમય')}</p>${line(g)}</div>` : ''; }
    const c = list.find(x => x.s <= n && x.e > n), nx = list.find(x => x.s > n), why = d.avoid.filter(x => x.s <= n && x.e > n), br = why.find(x => ['rahu', 'kaal', 'vaar', 'ratri'].includes(x.id)), sl = d.chog.find(x => x.s <= n && x.e > n), bh = why.find(x => x.id === 'bhadra' && x.x === 'earth');
    if (c && !bh) return `<div class="verdict good"><p>${ask ? T(`At ${at}: good time`, `${at}: સારો સમય`) : T('Good time now', 'અત્યારે સારો સમય છે')}</p><b>${T(`${t(D.chog[c.i])} until ${tm(c.e, ref)}`, `${t(D.chog[c.i])}, ${tm(c.e, ref)} સુધી`)}</b>${tick(c.e, T('Ends in ', ''), T('', ' બાકી'))}<p>${D.chog[c.i][T(3, 4)]}</p></div>`;
    const name = bh ? t(D.times.bhadra) : br ? t(D.times[br.id]) : t(D.chog[sl.i]) + T(' choghadiya', ' ચોઘડિયું');
    return `<div class="verdict"><p>${ask ? T(`At ${at}: avoid. ${name} is on.`, `${at}: ટાળો. ${name} ચાલે છે.`) : T(`Wait. ${name} is on now.`, `થોભો. અત્યારે ${name} ચાલે છે.`)}</p>${nx ? `<b>${T(`Next good: ${t(D.chog[nx.i])}, ${tm(nx.s, ref)}`, `હવે પછી: ${t(D.chog[nx.i])}, ${tm(nx.s, ref)}`)}</b>${tick(nx.s, T('Starts in ', ''), T('', ' પછી શરૂ'))}` : ''}</div>`;
  }
  const evOn = dn => F.list(p, P.fromDn(dn).y).filter(x => x.dn === dn);

  /* ---------- Today ---------- */
  function hero() {
    const isT = S.dn === today(), d0 = p.day(S.dn), d = isT ? liveDay() : d0, ev = evOn(S.dn).filter(x => x.c !== 'sank').slice(0, 4);
    return `${ev.some(x => x.c === 'big') ? TORAN : ''}<div class="wrap"><div class="txt">${S.src && TABS[S.src] || MORE[S.src] ? `<button class="bk" data-a="back" data-v="">‹ ${S.src && TABS[S.src] ? t(TABS[S.src]) : T('Back', 'પાછા')}</button>` : ''}
      <div class="when"><button data-a="day" data-v="-1" aria-label="${T('Day before', 'આગલો દિવસ')}">‹</button><label>${long(S.dn)}<input type="date" id="pick" aria-label="${T('Choose a date', 'તારીખ પસંદ કરો')}" min="1800-01-01" max="2199-12-31" value="${new Date(S.dn * DAY).toISOString().slice(0, 10)}"></label><button data-a="day" data-v="1" aria-label="${T('Day after', 'પછીનો દિવસ')}">›</button>${isT ? '' : `<button data-a="now">${T('Today', 'આજે')}</button>`}</div>
      <h1><small>${isT ? T('Gujarati calendar today', 'આજનું ગુજરાતી કેલેન્ડર') : T('Gujarati calendar', 'ગુજરાતી કેલેન્ડર')}</small> ${gdate(d0)}</h1><p class="sub">${T('Vikram Samvat', 'વિક્રમ સંવત')} ${N(d0.vs)}${d0.vriddhi ? T(', repeated tithi', ', વૃદ્ધિ તિથિ') : ''}${d0.tithis[1] && d0.tithis[1].s < d0.nsr ? T(`. ${tithi(d0.tithis[1].i)} starts at ${tm(d0.tithis[1].s, S.dn)}`, `. ${tithi(d0.tithis[1].i)} ${tm(d0.tithis[1].s, S.dn)} થી`) : ''}${d0.lost != null ? T(`. ${tithi(d0.lost)} is skipped`, `. ${tithi(d0.lost)}નો ક્ષય`) : ''}</p>
      </div><div class="say"><div id="ver">${verdict(d, isT)}</div>${ev.length ? `<div class="chips">${ev.map(x => x.c === 'big' ? `<div class="fday" style="--h:${HUE[artOf(x)]}">${art(artOf(x))}<b>${t(x.n)}</b></div>` : `<span>${t(x.n)}</span>`).join('')}</div>` : ''}</div><div class="dialbox">${dial(d, isT)}${scrub(d, isT)}${legend()}</div></div>`;
  }
  function limb(label, items, name, d, extra) {
    const n = now(), live = d.dn === today() && n >= d.sr, c = live ? p.at(items, n) : items[0], k = items.indexOf(c), nx = items[k + 1], pc = live ? (n - c.s) / (c.e - c.s) * 100 : (d.sr - c.s) / (c.e - c.s) * 100;
    return `<div class="limb"><span class="soft">${label}</span><strong>${name(c)}</strong><div class="bar"><i style="width:${Math.max(2, Math.min(100, pc)).toFixed(0)}%"></i></div><p>${T(`until ${tm(c.e, d.dn)}`, `${tm(c.e, d.dn)} સુધી`)}${nx ? T(`, then ${name(nx)}`, `, પછી ${name(nx)}`) : ''}</p>${extra ? `<p class="soft">${extra(c)}</p>` : ''}</div>`;
  }
  const merge = l => l.filter(x => x.e - x.s > MIN).reduce((o, x) => { const q = o.find(y => y.id === x.id && y.x === x.x && Math.abs(y.e - x.s) < MIN); if (q) q.e = x.e; else o.push({ ...x }); return o; }, []);
  const row = (x, d, bad) => { const n = now(), w = D.times[x.id], on = x.s <= n && x.e > n; return `<li class="row ${on ? 'on ' + (bad ? 'no' : '') : ''}"><b>${t(w)}${on ? `<span class="tag ${bad ? '' : 'g'}">${T('Now', 'અત્યારે')}</span>` : ''}</b><span class="t">${x.s <= d.sr && x.e >= d.nsr ? T('All day', 'આખો દિવસ') : span(x.s, x.e, d.dn)}</span><small>${w[T(2, 3)]}${x.x ? T(' (', ' (') + t(D.bhadraIn[x.x]) + ')' : ''}</small></li>`; };
  const slotRow = (c, d) => { const n = now(), v = c.vela ? `<span class="tag">${t(D.times[c.vela])}</span>` : '', r = c.s < d.rahu[1] - MIN && c.e > d.rahu[0] + MIN ? `<span class="tag">${t(D.times.rahu)}</span>` : ''; return `<li class="slotr ${cls(c.i)} ${n >= c.s && n < c.e ? 'now' : ''}" style="--p:${Math.max(0, Math.min(1, (n - c.s) / (c.e - c.s))).toFixed(3)}"><b>${t(D.chog[c.i])}</b><div><span>${span(c.s, c.e, d.dn)}</span><span>${v}${r}</span></div></li>`; };
  const VIEWS = () => [['next', T('What is next', 'હવે શું')], ['good', T('Good', 'શુભ')], ['avoid', T('Avoid', 'ટાળો')], ['chog', T('Choghadiya', 'ચોઘડિયાં')], ['hora', T('Hora', 'હોરા')], ['lagna', T('Lagna', 'લગ્ન')]];
  // good and bad times on one line, in the order they come
  function timeline(d) {
    const n = now(), live = S.dn === today(), all = [...merge(d.good).map(x => ({ ...x, ok: 1 })), ...merge(d.avoid), ...goods(d).filter(c => cls(c.i) === 'good').map(c => ({ s: c.s, e: c.e, ok: 1, w: [D.chog[c.i][0] + ' choghadiya', D.chog[c.i][1] + ' ચોઘડિયું', D.chog[c.i][3], D.chog[c.i][4]] }))], whole = all.filter(x => x.s <= d.sr && x.e >= d.nsr), l = all.filter(x => !whole.includes(x) && (!live || x.e > n)).sort((a, b) => a.s - b.s), top = l.slice(0, 7);
    return `${whole.length ? `<p class="soft" style="margin-bottom:12px">${T('All day: ', 'આખો દિવસ: ')}<b>${whole.map(x => t(D.times[x.id])).join(', ')}</b></p>` : ''}<ol class="tl">${top.map(x => { const w = x.w || D.times[x.id], on = live && x.s <= n; return `<li class="${x.ok ? 'g' : 'b'} ${on ? 'on' : ''}"><time>${tm(x.s, d.dn)}</time><div><b>${t(w)}</b><span>${T(`until ${tm(x.e, d.dn)}`, `${tm(x.e, d.dn)} સુધી`)}${on ? `, ${left(x.e - n)}${T(' left', ' બાકી')}` : live ? T(`, in ${left(x.s - n)}`, `, ${left(x.s - n)} પછી`) : ''}</span><small>${w[T(2, 3)]}</small>${on ? `<i class="pb"><i style="width:${((n - x.s) / (x.e - x.s) * 100).toFixed(1)}%"></i></i>` : ''}</div></li>`; }).join('')}</ol>${l.length > 7 ? `<p class="soft" style="margin-top:12px">${T(`${l.length - 7} more. See Good and Avoid for the full list.`, `બીજા ${N(l.length - 7)}. પૂરી યાદી શુભ અને ટાળો માં છે.`)}</p>` : ''}${l.length ? '' : `<p class="empty">${T('Nothing more until sunrise.', 'સૂર્યોદય સુધી બીજું કંઈ નથી.')}</p>`}`;
  }
  function chogBlock(d) {
    const n = now(), v = S.view, head = `<h2>${T('Times of the day', 'દિવસના સમય')}</h2><div class="pick">${seg(VIEWS(), v, 'view')}</div>`;
    if (v === 'next') return head + timeline(d);
    if (v === 'good' || v === 'avoid') return `${head}<ul class="halves lg">${merge(d[v]).map(x => row(x, d, v === 'avoid')).join('')}</ul>`;
    if (v === 'lagna') return `${head}<p class="soft" style="max-width:62ch;margin-bottom:12px">${T('The rashi rising in the east. Pandits use it to fix the exact time of a wedding or puja.', 'પૂર્વમાં ઊગતી રાશિ. લગ્ન કે પૂજાનો ચોક્કસ સમય નક્કી કરવા પંડિત તેનો ઉપયોગ કરે છે.')}</p><ul class="halves lg">${Kundli.lagnas(d, S.loc).map(x => `<li class="row ${n >= x.s && n < x.e ? 'on' : ''}"><b>${t(D.rashi[x.i])}</b><span class="t">${span(x.s, x.e, d.dn)}</span></li>`).join('')}</ul>`;
    const half = nt => v === 'hora' ? d.hora.filter(x => x.night === nt).map(c => `<li class="slotr ${[5, 1, 3, 2].includes(c.i) ? 'good' : 'bad'} ${n >= c.s && n < c.e ? 'now' : ''}"><b>${t(D.graha[D.hora[c.i]])}</b><div><span>${span(c.s, c.e, d.dn)}</span><small class="soft">${t(D.horaUse[c.i])}</small></div></li>`).join('') : d.chog.filter(x => x.night === nt).map(c => slotRow(c, d)).join('');
    return `${head}<div class="two"><div><h3>${T('Day', 'દિવસ')} <span class="soft">${span(d.sr, d.ss)}</span></h3><ul class="cho">${half(false)}</ul></div><div><h3>${T('Night', 'રાત')} <span class="soft">${span(d.ss, d.nsr)}</span></h3><ul class="cho">${half(true)}</ul></div></div>`;
  }
  // the sun on its path and the moon as it looks tonight
  function skyBand(d) {
    const live = S.dn === today(), n = live ? now() : d.noon, up = n >= d.sr && n < d.ss, f = up ? (n - d.sr) / (d.ss - d.sr) : 0, a = Math.PI * (1 - f), e = P.mod(P.moonT(live ? n : d.sr) - P.sunT(live ? n : d.sr), 360), lit = Math.round((1 - Math.cos(e * Math.PI / 180)) / 2 * 100), at = `${(160 + 140 * Math.cos(a)).toFixed(1)} ${(138 - 116 * Math.sin(a)).toFixed(1)}`;
    return `<section class="tile t6"><h2>${T('Sun', 'સૂર્ય')}</h2><svg class="arcs" viewBox="0 0 320 150" role="img" aria-label="${T('Path of the sun from sunrise to sunset', 'સૂર્યોદયથી સૂર્યાસ્ત સુધી સૂર્યનો માર્ગ')}"><path d="M20 138A140 116 0 0 1 300 138Z" fill="#ff7a3c" opacity=".22"/><path d="M20 138A140 116 0 0 1 300 138" class="dash"/>${up ? `<path d="M20 138A140 116 0 0 1 ${at}" class="gone" pathLength="1"/><g class="sunp" style="offset-path:path('M20 138A140 116 0 0 1 300 138');offset-distance:${(f * 100).toFixed(1)}%"><circle r="17" fill="#ffb51f" opacity=".35"/><circle r="10" fill="#ffd964"/></g>` : ''}<path d="M4 138H316" stroke="#ffffff66" stroke-width="2"/></svg><div class="ends"><p><span>${T('Sunrise', 'સૂર્યોદય')}</span><b>${tm(d.sr)}</b></p><p><span>${T('Day length', 'દિનમાન')}</span><b>${left(d.D)}</b></p><p><span>${T('Sunset', 'સૂર્યાસ્ત')}</span><b>${tm(d.ss)}</b></p></div></section>
      <section class="tile t6"><h2>${T('Moon', 'ચંદ્ર')}</h2><div class="moonr"><svg viewBox="-54 -54 108 108" role="img" aria-label="${T(`Moon, ${lit} percent lit`, `ચંદ્ર, ${N(lit)} ટકા પ્રકાશિત`)}"><circle r="50" fill="#2a2358"/>${moonPath(e, 50)}</svg><p><strong>${N(lit)}%</strong>${T('lit', 'પ્રકાશિત')}, ${e < 180 ? T('growing', 'વધતો') : T('fading', 'ઘટતો')}</p></div><div class="ends"><p><span>${T('Moonrise', 'ચંદ્રોદય')}</span><b>${tm(d.moonrise, d.dn)}</b></p><p><span>${T('Moonset', 'ચંદ્રાસ્ત')}</span><b>${tm(d.moonset, d.dn)}</b></p></div></section>`;
  }
  const LET = ['A, L, E', 'B, V, U', 'K, Chh, Gh', 'D, H', 'M, T', 'P, Th, N', 'R, T', 'N, Y', 'Bh, Dh, F', 'Kh, J', 'G, S, Sh', 'D, Ch, Z, Th'];
  function chandrabal(r) { return D.rashi.map((x, i) => [P.mod(r - i, 12) + 1, i]).filter(([k]) => [1, 3, 6, 7, 10, 11].includes(k)).map(([, i]) => t(D.rashi[i])).join(', '); }
  function facts(d) {
    const r = d.rashis[0], f = [
      [T('Moon rashi', 'ચંદ્ર રાશિ'), `${t(D.rashi[r.i])}${r.e < d.nsr ? T(` until ${tm(r.e, d.dn)}`, `, ${tm(r.e, d.dn)} સુધી`) : ''}`], [T('Letters for a baby born today', 'આજે જન્મેલા બાળકના અક્ષર'), d.rashis.map(x => S.lang === 'gu' ? D.rashi[x.i][3] : LET[x.i]).join(T(' or ', ' અથવા '))],
      [T('Sun rashi', 'સૂર્ય રાશિ'), t(D.rashi[d.sunSign])], [T('Season', 'ઋતુ'), t(D.ritu[d.ritu])], [T('Half of the year', 'અયન'), d.uttarayan ? T('Uttarayan', 'ઉત્તરાયણ') : T('Dakshinayan', 'દક્ષિણાયન')],
      [T('Do not start travel towards', 'દિશા શૂળ'), t(D.shool[d.w])], [T('Good Moon for', 'ચંદ્રબળ આ રાશિને'), chandrabal(r.i)], [T('Year name', 'સંવત્સર'), (S.lang === 'gu' ? D.samvatsar : D.samvatsarEn)[(d.vs + 8) % 60]], [T('Shak Samvat', 'શક સંવત'), N(d.shak)], [T('Jain Vir Samvat', 'જૈન વીર સંવત'), N(d.vs + 470)]];
    return `<dl class="facts">${f.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  }
  function vToday() {
    const d = p.day(S.dn), all = evOn(S.dn);
    return `<section class="hero" id="hero">${hero()}</section><div class="wrap bento">
    <a class="askbar" id="askbar" href="#ask" hidden>${CHAT}<span><b>${T('Ask the panchang', 'પંચાંગને પૂછો')}</b>${T('Wedding dates, vrat, a good time to travel', 'લગ્નનાં મુહૂર્ત, વ્રત, મુસાફરીનો સારો સમય')}</span></a>
    ${all.length ? `<section class="tile t12"><h2>${T('On this day', 'આ દિવસે')}</h2><div style="margin-top:6px">${all.map(x => evRow(x, true)).join('')}</div></section>` : ''}
    <section class="tile t7" id="chog">${chogBlock(d)}</section>
    <section class="tile t5"><h2 style="margin-bottom:12px">${T('Panchang', 'પંચાંગ')}</h2><div class="limbs">
      ${limb(T('Tithi', 'તિથિ'), d.tithis, x => tithi(x.i), d)}${limb(T('Nakshatra', 'નક્ષત્ર'), d.naks, x => t(D.nak[x.i]), d, c => T('Letters: ', 'અક્ષર: ') + D[T('akshEn', 'aksh')][c.i].join(', '))}
      ${limb(T('Yog', 'યોગ'), d.yogas, x => t(D.yoga[x.i]), d)}${limb(T('Karan', 'કરણ'), d.karans, x => t(D.karan[D.karanOf(x.i)]), d)}</div>
      <details class="more" data-f="facts" ${S.fold.facts ? 'open' : ''}><summary>${T('Rashi, season, direction and year', 'રાશિ, ઋતુ, દિશા અને સંવત')}</summary>${facts(d)}</details>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"><button class="btn main" data-a="card">${T('Make a card', 'કાર્ડ બનાવો')}</button><button class="btn" data-a="copy">${T('Copy for WhatsApp', 'વૉટ્સએપ માટે કૉપી')}</button></div></section>
    ${skyBand(d)}</div>
    <section class="band"><div class="wrap"><div class="head" style="margin:0"><h2>${T('Coming up', 'હવે પછી')}</h2>${pan('soon')}</div></div>${soon()}</section>`;
  }
  function plain(dn) {
    const d = p.day(dn), z = s => s.replace(/<[^>]+>/g, ''), g = id => d.avoid.filter(x => x.id === id).map(x => z(span(x.s, x.e, dn))).join(', '), ab = d.good.find(x => x.id === 'abhijit');
    return [`*${T('Tithi ane Tarikh', 'તિથિ અને તારીખ')}, ${t(S.loc.n)}*`, long(dn), `${gdate(d)}, ${T('Samvat', 'સંવત')} ${N(d.vs)}`, ...evOn(dn).filter(x => x.c !== 'sank').map(x => '* ' + t(x.n)), '', `${T('Tithi', 'તિથિ')}: ${d.tithis.map(x => tithi(x.i) + z(T(` until ${tm(x.e, dn)}`, ` ${tm(x.e, dn)} સુધી`))).join(', ')}`, `${T('Nakshatra', 'નક્ષત્ર')}: ${d.naks.map(x => t(D.nak[x.i]) + z(T(` until ${tm(x.e, dn)}`, ` ${tm(x.e, dn)} સુધી`))).join(', ')}`, `${T('Sunrise', 'સૂર્યોદય')} ${tm(d.sr)}, ${T('sunset', 'સૂર્યાસ્ત')} ${tm(d.ss)}`, `${t(D.times.rahu)}: ${g('rahu')}`, `${t(D.times.kaal)}: ${g('kaal')}`, ab ? `${t(D.times.abhijit)}: ${z(span(ab.s, ab.e, dn))}` : '', '', `${T('Good choghadiya', 'સારાં ચોઘડિયાં')}:`, ...goods(d).filter(x => x.s < d.ss).map(x => `${t(D.chog[x.i])} ${z(span(x.s, x.e, dn))}`)].filter((x, i, a) => x || a[i - 1]).join('\n');
  }

  /* ---------- event rows ---------- */
  function evRow(x, noDate, short) {
    const d = P.fromDn(x.dn), s = p.sun(x.dn), w = [];
    if (x.win) w.push((x.c === 'grahan' ? T('Seen here ', 'અહીં દેખાશે ') : x.id === 'pushya' ? '' : T('Puja time ', 'પૂજાનો સમય ')) + span(x.win[0], x.win[1], x.dn));
    if (x.bhadra > (x.win || [Infinity])[0]) w.push(T(`Bhadra also runs until ${tm(x.bhadra, x.dn)}, so ask your mandir which time they follow.`, `ભદ્રા ${tm(x.bhadra, x.dn)} સુધી છે, એટલે મંદિરમાં સમય પૂછી લેવો.`));
    if (x.parana) w.push(T('Parana ', 'પારણાં ') + `${dm(P.dnOf(x.parana[0], S.loc.tz))}, ` + span(...x.parana));
    if (x.vaish) w.push(T(`Vaishnav fast on ${dm(x.vaish)}`, `વૈષ્ણવ અગિયારસ ${dm(x.vaish)}`));
    if (x.full) w.push(T('Full moon at ', 'પૂર્ણ ચંદ્ર ') + tm(x.full, x.dn)); if (x.dark) w.push(T('New moon at ', 'અમાસ પૂરી ') + tm(x.dark, x.dn));
    if (x.at) w.push(T('Sun changes rashi at ', 'સૂર્ય પ્રવેશ ') + tm(x.at, x.dn));
    if (x.e) { const k = { total: ['Total', 'ખગ્રાસ'], partial: ['Partial', 'ખંડગ્રાસ'], annular: ['Ring', 'કંકણાકૃતિ'], hybrid: ['Hybrid', 'મિશ્ર'], penumbral: ['Faint shadow only', 'છાયા ગ્રહણ'] }[x.e.lk || x.e.kind]; w.push(t(k)); if (x.e.sutak) w.push(T('Sutak from ', 'સૂતક ') + tm(x.e.sutak, x.dn) + T('', ' થી')); }
    const big = x.c === 'big' || x.big ? 'big' : '', day = `<span class="d"><b>${N(d.d)}</b><small>${t(D.dshort[d.w])}</small></span>`, cls = `ev ${x.c} ${big} ${x.dn < today() && !noDate ? 'past' : ''}`, more = `<p>${t(x.d)}</p>${w.length ? `<p class="w">${w.join('<br>')}</p>` : ''}${x.seg ? `<p>${tithi(x.seg.i)}: ${span(x.seg.s, x.seg.e, x.dn)}</p>` : noDate ? '' : `<p>${gdate(s)}</p>`}`, k = x.dn - today();
    if (short) return `<details class="fr ${cls}" data-f="r${x.id}${x.dn}" ${S.fold[`r${x.id}${x.dn}`] ? 'open' : ''}><summary>${day}<h3>${t(x.n)}</h3>${k >= 0 && k < 100 ? `<span class="aw">${away(x.dn)}</span>` : ''}</summary><div class="fb">${more}<button class="btn" data-a="open" data-v="${x.dn}">${T('Open this day', 'આ દિવસ જુઓ')}</button></div></details>`;
    return `<button class="${cls}" data-a="open" data-v="${x.dn}">${day}<span><h3>${t(x.n)}</h3>${more}</span></button>`;
  }

  /* ---------- small festival drawings ---------- */
  const ART = {
    kite: '<g class="float"><path d="M60 8L100 50L60 104L20 50Z" fill="#ffb51f"/><path d="M60 8L100 50H20Z" fill="#0b8f86"/><path d="M60 8V104M20 50Q60 26 100 50" fill="none" stroke="#3a1500" stroke-width="2.500"/><path d="M60 104l-9 14h18z" fill="#ff5a3c"/></g><path d="M60 50Q80 118 34 150" fill="none" stroke="#fff" stroke-width="1.500" opacity=".8"/>',
    diya: '<g class="flame"><path d="M60 14C82 44 82 66 60 80C38 66 38 44 60 14Z" fill="#ff8a00"/><path d="M60 36C71 54 71 66 60 76C49 66 49 54 60 36Z" fill="#ffe27a"/></g><path d="M8 82Q60 100 112 82Q106 130 60 132Q14 130 8 82Z" fill="#0b8f86"/><path d="M8 82Q60 100 112 82" fill="none" stroke="#ffb51f" stroke-width="6"/><g fill="#ffd964"><circle cx="36" cy="108" r="4"/><circle cx="60" cy="113" r="4"/><circle cx="84" cy="108" r="4"/></g>',
    garbo: '<path d="M44 34h32l-5 16h-22z" fill="#ffb51f"/><path d="M60 46C108 50 112 128 60 134C8 128 12 50 60 46Z" fill="#ff7a3c"/><g class="flame" fill="#ffe27a"><circle cx="60" cy="72" r="5"/><circle cx="34" cy="84" r="5"/><circle cx="86" cy="84" r="5"/><circle cx="46" cy="102" r="5"/><circle cx="74" cy="102" r="5"/><circle cx="60" cy="120" r="5"/></g><path d="M20 92Q60 104 100 92" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/><path d="M60 6C68 18 67 26 60 32C53 26 52 18 60 6Z" fill="#ffd964"/>',
    holi: '<g class="float"><circle cx="44" cy="52" r="32" fill="#ffb51f"/><circle cx="82" cy="70" r="28" fill="#0b8f86"/><circle cx="48" cy="98" r="28" fill="#ff7ab0"/></g><g fill="#fff"><circle cx="18" cy="24" r="4"/><circle cx="100" cy="28" r="5"/><circle cx="106" cy="112" r="4"/><circle cx="14" cy="122" r="5"/><circle cx="84" cy="130" r="4"/></g>',
    shiv: '<g fill="none" stroke="#ffd964" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M60 144V20M28 34Q28 76 60 76Q92 76 92 34"/></g><path d="M60 6l9 18H51zM28 18l8 18H20zM92 18l8 18H84z" fill="#ffd964"/><path d="M48 92h24l-24 24h24z" fill="#ff7a3c"/>',
    rakhi: '<path d="M0 72H120" stroke="#ff7a3c" stroke-width="7"/><g class="spin"><g fill="#ffb51f"><circle cx="60" cy="38" r="13"/><circle cx="60" cy="106" r="13"/><circle cx="26" cy="72" r="13"/><circle cx="94" cy="72" r="13"/><circle cx="36" cy="48" r="13"/><circle cx="84" cy="48" r="13"/><circle cx="36" cy="96" r="13"/><circle cx="84" cy="96" r="13"/></g></g><circle cx="60" cy="72" r="25" fill="#0b8f86"/><circle cx="60" cy="72" r="11" fill="#ffe27a"/>',
    morpankh: '<g class="float"><path d="M60 146Q54 100 60 70" stroke="#ffd964" stroke-width="4" fill="none"/><path d="M60 6C104 36 98 92 60 106C22 92 16 36 60 6Z" fill="#1c8f52"/><path d="M60 24C88 44 84 82 60 92C36 82 32 44 60 24Z" fill="#ffb51f"/><circle cx="60" cy="62" r="18" fill="#0b8f86"/><circle cx="60" cy="66" r="10" fill="#2f0a3a"/></g>',
    kalash: '<path d="M60 40C40 34 30 18 34 6C50 12 58 24 60 40C62 24 70 12 86 6C90 18 80 34 60 40Z" fill="#1c8f52"/><circle cx="60" cy="40" r="18" fill="#c97a2b"/><path d="M34 54h52l-7 14H41z" fill="#ffd964"/><path d="M41 68C8 76 18 136 60 138C102 136 112 76 79 68Z" fill="#ffb51f"/><path d="M60 86v30M45 101h30" stroke="#c40f3e" stroke-width="6" stroke-linecap="round"/>' };
  Object.assign(ART, {
    rath: '<path d="M60 6L92 46H28Z" fill="#ffb51f"/><path d="M60 6v-4" stroke="#fff" stroke-width="3"/><path d="M60 2l16 6-16 6z" fill="#ff5a3c"/><path d="M34 46h52v44H34z" fill="#ff7a3c"/><path d="M48 90V68a12 12 0 0 1 24 0v22z" fill="#4a1457"/><path d="M18 90h84v14H18z" fill="#ffd964"/><g class="wh1"><circle cx="36" cy="122" r="20" fill="#ffb51f"/><path d="M36 102v40M16 122h40M22 108l28 28M50 108l-28 28" stroke="#7a2b00" stroke-width="3"/></g><g class="wh2"><circle cx="84" cy="122" r="20" fill="#ffb51f"/><path d="M84 102v40M64 122h40M70 108l28 28M98 108l-28 28" stroke="#7a2b00" stroke-width="3"/></g>',
    modak: '<g class="float"><path d="M60 14C66 34 102 56 102 92C102 116 84 124 60 124C36 124 18 116 18 92C18 56 54 34 60 14Z" fill="#fff1d0"/><path d="M60 22C58 60 44 84 40 120M60 22C62 60 76 84 80 120M58 30C44 58 28 76 24 108M62 30C76 58 92 76 96 108" fill="none" stroke="#e0a94a" stroke-width="3" stroke-linecap="round"/></g><path d="M8 122h104l-12 20H20z" fill="#1c8f52"/>',
    bow: '<g class="float"><path d="M34 8C98 34 98 118 34 144" fill="none" stroke="#ffb51f" stroke-width="8" stroke-linecap="round"/><path d="M34 8L22 76L34 144" fill="none" stroke="#fff" stroke-width="2"/><path d="M12 76H104" stroke="#ffe27a" stroke-width="5"/><path d="M118 76L98 64V88Z" fill="#ff7a3c"/><path d="M8 66l14 10-14 10z" fill="#0b8f86"/></g>',
    moon: '<circle cx="60" cy="62" r="50" fill="#fff6da"/><g fill="#efdcae"><circle cx="44" cy="48" r="9"/><circle cx="76" cy="72" r="12"/><circle cx="48" cy="84" r="6"/></g><path d="M22 112h76q-4 32-38 32t-38-32z" fill="#c8d0dc"/><path d="M22 112q38-14 76 0-38 10-76 0z" fill="#fff"/>',
    phool: '<g class="spin">' + Array.from({ length: 12 }, (_, i) => `<ellipse cx="60" cy="32" rx="12" ry="24" fill="${i % 2 ? '#ff8a00' : '#ffb51f'}" transform="rotate(${i * 30} 60 72)"/>`).join('') + '</g><circle cx="60" cy="72" r="20" fill="#ffcf4d"/><circle cx="60" cy="72" r="9" fill="#ff8a00"/>',
    gada: '<g class="float"><path d="M60 70V146" stroke="#ffb51f" stroke-width="10" stroke-linecap="round"/><circle cx="60" cy="46" r="36" fill="#ffd964"/><path d="M60 10v72M36 20q-14 26 0 52M84 20q14 26 0 52" fill="none" stroke="#c97a2b" stroke-width="3"/><path d="M60 0l9 14H51z" fill="#ff7a3c"/><path d="M42 84h36v8H42z" fill="#ff7a3c"/></g>' });
  const HUE = { kite: '#1672a8', diya: '#4a1457', garbo: '#8c1238', holi: '#5b2a86', shiv: '#28356b', rakhi: '#a8123f', morpankh: '#4a1457', kalash: '#c40f3e', rath: '#0a7d75', modak: '#a83c08', bow: '#930a2e', moon: '#1c2352', phool: '#1c6b45', gada: '#a3104a' };
  const artOf = x => ({ vasant: 'phool', guru: 'phool', bhadarvi: 'phool', ram: 'bow', dussehra: 'bow', rath: 'rath', ganesh: 'modak', anant: 'modak', hanuman: 'gada', sarva: 'diya', fx114: 'kite', sank9: 'kite', holi: 'holi', dhuleti: 'holi', shivratri: 'shiv', raksha: 'rakhi', bhaibij: 'rakhi', janm: 'morpankh', shitala: 'morpankh', navratri: 'garbo', atham: 'garbo', sharad: 'moon', dhan: 'diya', kali: 'diya', diwali: 'diya', devdiwali: 'diya', bestu: 'diya', vagh: 'diya' })[x.id] || 'kalash';
  const art = k => `<svg class="art" viewBox="0 0 120 152" aria-hidden="true">${ART[k]}</svg>`;

  /* ---------- Month ---------- */
  function monthDays() {
    if (S.cal === 'en') { const a = P.toDn(S.cy, S.cm, 1), b = S.cm === 12 ? P.toDn(S.cy + 1, 1, 1) : P.toDn(S.cy, S.cm + 1, 1); return { a, b, title: `${t(D.gmonths[S.cm - 1])} ${N(S.cy)}` }; }
    const M = p.sun(S.gm || S.sel).mo; let a = P.dnOf(M.s, S.loc.tz); while (p.sun(a).mo.s !== M.s && p.sun(a).sr < M.e) a++; let b = a + 27; while (p.sun(b).sr < M.e) b++;
    return { a, b, title: `${mon(M)}, ${T('Samvat', 'સંવત')} ${N(p.sun(a + 1).vs)}` };
  }
  const ph = s => { const e = P.mod(P.moonT(s.sr) - P.sunT(s.sr), 360); return `<svg class="ph" viewBox="-11 -11 22 22" aria-hidden="true"><circle r="10" fill="#4a1457"/>${moonPath(e, 10)}</svg>`; };
  function vMonth() {
    const { a, b, title } = monthDays(), td = today(), cells = [], ys = [...new Set([P.fromDn(a).y, P.fromDn(b - 1).y])], ev = ys.flatMap(y => F.list(p, y)).filter(x => x.dn >= a && x.dn < b);
    if (S.sel < a || S.sel >= b) S.sel = td >= a && td < b ? td : a;
    for (let k = 0; k < P.fromDn(a).w; k++) cells.push('<span></span>');
    for (let dn = a; dn < b; dn++) {
      const s = p.sun(dn), e = ev.filter(x => x.dn === dn && x.c !== 'sank'), big = e.find(x => x.c === 'big' || (x.big && x.c !== 'vrat' && x.c !== 'yog')), c = big ? 'big' : s.ti === 14 ? 'punam' : s.ti === 29 ? 'amas' : '';
      cells.push(`<button class="cell ${c} ${dn === td ? 'today' : ''}" data-a="sel" data-v="${dn}" aria-pressed="${dn === S.sel}" aria-label="${long(dn)}, ${gdate(s)}${e.length ? ', ' + e.map(x => t(x.n)).join(', ') : ''}"><b>${N(s.d)}</b><span>${S.lang === 'gu' ? (s.ti === 14 || s.ti === 29 ? tithi(s.ti) : `${t(pk(s.ti))} ${N(s.ti % 15 + 1)}`) : s.ti === 14 || s.ti === 29 ? tithi(s.ti) : `${t(pk(s.ti))} ${s.ti % 15 + 1}`}</span>${ph(s)}<em>${e[0] && e[0].c !== 'punam' && e[0].c !== 'amas' ? t(e[0].n) : ''}</em><i class="${e.length ? '' : 'none'}"></i></button>`);
    }
    const d = p.day(S.sel), e = evOn(S.sel), list = ev.filter(x => !['vrat', 'sank'].includes(x.c) || x.big);
    return `<section class="band mth"><div class="wrap"><div class="mhead"><h1><small>${T('Gujarati calendar', 'ગુજરાતી કેલેન્ડર')}</small> ${title}</h1><div class="when"><button class="btn" data-a="mon" data-v="-1" aria-label="${T('Month before', 'આગલો મહિનો')}">‹</button>${td >= a && td < b ? '' : `<button class="btn" data-a="mon" data-v="0">${T('Today', 'આજે')}</button>`}<button class="btn" data-a="mon" data-v="1" aria-label="${T('Month after', 'પછીનો મહિનો')}">›</button></div></div>
      <div class="pick">${seg([['en', T('English month', 'અંગ્રેજી મહિનો')], ['gu', T('Gujarati month', 'ગુજરાતી મહિનો')]], S.cal, 'cal')}</div>
      <div class="grid">${D.dshort.map((x, i) => `<span class="dw ${i ? '' : 'su'}">${t(x)}</span>`).join('')}${cells.join('')}</div>
      <div class="key"><span><i style="background:var(--kum)"></i>${T('Festival', 'તહેવાર')}</span><span><i style="background:var(--mari)"></i>${T('Punam', 'પૂનમ')}</span><span><i style="background:#2f0a3a"></i>${T('Amas', 'અમાસ')}</span><span><i style="background:var(--teal);width:9px;height:9px;border-radius:50%"></i>${T('Something on this day', 'આ દિવસે કંઈક છે')}</span></div>
      <div class="sheet"><div class="head" style="margin:0"><div><h3 class="soft">${long(S.sel)}</h3><h2>${gdate(d)}</h2></div><button class="btn main" data-a="open" data-v="${S.sel}">${T('Open full day', 'આખો દિવસ જુઓ')}</button></div>
      <ul style="margin-top:12px"><li class="row"><b>${T('Nakshatra', 'નક્ષત્ર')}</b><span class="t">${d.naks.map(x => t(D.nak[x.i])).join(T(', then ', ', પછી '))}</span></li><li class="row"><b>${T('Sunrise and sunset', 'સૂર્યોદય અને સૂર્યાસ્ત')}</b><span class="t">${span(d.sr, d.ss)}</span></li><li class="row"><b>${t(D.times.rahu)}</b><span class="t">${span(...d.rahu)}</span></li>${e.map(x => `<li class="row"><b>${t(x.n)}</b><small>${t(x.d)}</small></li>`).join('')}</ul></div></div></section>
      <section class="band tint"><div class="wrap"><h2 style="margin-bottom:16px">${T('Main days this month', 'આ મહિનાના મુખ્ય દિવસો')}</h2><div class="months halves">${[list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))].map(l => `<div>${l.map(x => evRow(x, false, true)).join('')}</div>`).join('')}</div></div></section>`;
  }

  /* ---------- Festivals ---------- */
  const FF = { main: ['Main festivals', 'મુખ્ય તહેવારો', x => x.c === 'big' || x.c === 'fest'], agi: ['Agiyaras', 'અગિયારસ', x => x.c === 'agiyaras'], moon: ['Punam and Amas', 'પૂનમ અને અમાસ', x => x.c === 'punam' || x.c === 'amas'], vrat: ['Vrat', 'વ્રત', x => x.c === 'vrat'], gra: ['Grahan', 'ગ્રહણ', x => x.c === 'grahan'], gold: ['Gold days', 'સોનું ખરીદવા', x => x.c === 'yog' || ['akhatrij', 'dhan', 'dussehra', 'bestu'].includes(x.id)], sank: ['Sankranti', 'સંક્રાંતિ', x => x.c === 'sank' || x.id === 'sank9'], civ: ['Holidays', 'જાહેર દિવસો', x => x.c === 'civic'], all: ['Everything', 'બધું', () => true] };
  function evList() {
    const q = S.fq.trim().toLowerCase(), l = F.list(p, S.fy).filter(x => q ? (x.n[0] + ' ' + x.n[1]).toLowerCase().includes(q) : FF[S.ff][2](x));
    if (!l.length) return `<p class="empty">${q ? T('No festival with that name this year. Try a shorter word, or change the year.', 'આ નામનો તહેવાર મળ્યો નથી. ટૂંકો શબ્દ લખો અથવા વર્ષ બદલો.') : T('None this year.', 'આ વર્ષે નથી.')}</p>`;
    const by = D.gmonths.map((m, i) => [m, i, l.filter(x => P.fromDn(x.dn).m === i + 1)]).filter(x => x[2].length), nx = l.find(x => x.dn >= today()) || l[0], first = P.fromDn(nx.dn).m - 1, all = q || l.length < 13;
    return `<div class="mos">${by.map(([m, i, e]) => { const k = `f${S.ff}${S.fy}-${i}`, top = e.filter(x => x.c === 'big' || x.big); return `<details class="mo" data-f="${k}" ${(q || (S.fold[k] ?? (all || i === first))) ? 'open' : ''}><summary><h2>${t(m)}</h2><span class="pv">${(top.length ? top : e).slice(0, 3).map(x => t(x.n).replace(/\s*\(.*?\)/g, '')).join(', ')}</span><span class="n">${N(e.length)}</span></summary>${e.map(x => evRow(x, false, true)).join('')}</details>`; }).join('')}</div>`;
  }
  function yearNav(k) { return `<div class="when"><button class="btn" data-a="yr" data-k="${k}" data-v="-1" aria-label="${T('Year before', 'આગલું વર્ષ')}">‹</button><b class="yr">${N(S[k])}</b><button class="btn" data-a="yr" data-k="${k}" data-v="1" aria-label="${T('Year after', 'પછીનું વર્ષ')}">›</button></div>`; }
  const pan = k => `<span class="pan"><button data-a="pan" data-v="${k}|-1" aria-label="${T('Scroll back', 'પાછળ')}">‹</button><button data-a="pan" data-v="${k}|1" aria-label="${T('Scroll on', 'આગળ')}">›</button></span>`;
  function vFest() {
    const td = today(), y = P.fromDn(td).y, up = [...F.list(p, y), ...F.list(p, y + 1)].filter(x => x.dn >= td && x.c === 'big').slice(0, 12);
    return `<section class="stage"><div class="wrap"><h1>${T('Gujarati festivals coming up', 'આવતા ગુજરાતી તહેવાર')}</h1>${pan('posters')}</div><div class="posters" tabindex="0" role="region" aria-label="${T('Next festivals, scroll sideways', 'આવતા તહેવાર, બાજુ પર સરકાવો')}">${up.map((x, i) => { const a = artOf(x), n = x.dn - td; return `<button class="poster" style="--h:${HUE[a]}" data-a="open" data-v="${x.dn}"><span class="pn"><b>${t(x.n).replace(/\s*\(.*?\)/g, '')}</b><span>${long(x.dn)}</span></span>${art(a)}<span class="pd">${n ? `<strong class="${i ? '' : 'count'}">${N(n)}</strong> ${n === 1 ? T('day to go', 'દિવસ બાકી') : T('days to go', 'દિવસ બાકી')}` : `<strong>${T('Today', 'આજે')}</strong>`}</span></button>`; }).join('')}</div></section>
      <section class="band"><div class="wrap"><div class="head"><h2>${T('Festivals and vrat', 'તહેવાર અને વ્રત')}</h2>${yearNav('fy')}</div><div class="tools"><input class="find" id="fq" type="search" placeholder="${T('Find a festival, such as Diwali', 'તહેવાર શોધો, જેમ કે દિવાળી')}" aria-label="${T('Find a festival', 'તહેવાર શોધો')}" value="${esc(S.fq)}">${seg(Object.entries(FF).map(([k, v]) => [k, t(v)]), S.ff, 'ff')}</div><div id="evs">${evList()}</div>
      <div style="margin-top:28px" id="icsBox" ${window.claude?.use && !dl ? 'hidden' : ''}><button class="btn main" data-a="ics">${T(`Save ${S.fy} festivals to your phone calendar`, `${N(S.fy)}ના તહેવાર ફોન કૅલેન્ડરમાં સાચવો`)}</button></div></div></section>`;
  }

  /* ---------- Muhurat ---------- */
  const pct = (x, y) => Math.max(0, Math.min(100, (x - P.wall(P.toDn(y, 1, 1), 0, 0, S.loc.tz)) / (P.toDn(y + 1, 1, 1) - P.toDn(y, 1, 1)) / DAY * 100));
  const OI = { vivah: '<circle cx="8.500" cy="14" r="5.500"/><circle cx="15.500" cy="14" r="5.500"/><path d="M8.500 8.500l-2-3h4z"/>', vastu: '<path d="M3 11l9-7.500 9 7.500M5.500 9.500V20h13V9.500M10 20v-6h4v6"/>', khat: '<path d="M3 20h18M5 20v-4h6v4M13 20v-4h6v4M9 16v-4h6v4M12 4v5M9.500 6.500L12 9l2.500-2.500"/>', dukan: '<path d="M4 9.500L5.500 4h13L20 9.500M4 9.500a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0M5.500 12.500V20h13v-7.500"/>', vahan: '<path d="M3 16v-3.500l2-1L7 7h9l3 4.500 2 1V16zM7 11.500h11"/><circle cx="7.500" cy="17" r="2"/><circle cx="16.500" cy="17" r="2"/>', sonu: '<path d="M6 5c0 9 2.500 13 6 13s6-4 6-13"/><circle cx="12" cy="19.500" r="2"/><circle cx="7.500" cy="13" r="1"/><circle cx="16.500" cy="13" r="1"/>', milkat: '<path d="M6 3h9l3.500 3.500V21H6zM9 10h6.500M9 13.500h6.500M9 17h3"/>', namkaran: '<path d="M4 11h16c0 4-3.500 6-8 6s-8-2-8-6zM12 11c0-4 3-6.500 8-6.500V11M7 20l2-3M17 20l-2-3"/>', simant: '<path d="M12 20S4 15 4 9.500A4 4 0 0 1 12 8a4 4 0 0 1 8 1.500C20 15 12 20 12 20z"/><circle cx="12" cy="12.500" r="2"/>', babri: '<circle cx="6.500" cy="17.500" r="2.500"/><circle cx="17.500" cy="17.500" r="2.500"/><path d="M8 15.500L16.500 4M16 15.500L7.500 4"/>', janoi: '<circle cx="12" cy="5.500" r="2.500"/><path d="M5 20c0-6 3-9 7-9s7 3 7 9M8.500 12L16 20"/>', pravas: '<path d="M4 8.500h16V19H4zM9 8.500V5h6v3.500M9 8.500V19M15 8.500V19"/>' };
  // a tear-off wall calendar
  const leaf = dn => { const d = P.fromDn(dn); return `<button class="datto" data-a="open" data-v="${dn}" aria-label="${T('Open', 'જુઓ')} ${long(dn)}"><span class="lf"><small>${t(D.gmonths[d.m - 1])} ${N(d.y)}</small><b>${N(d.d)}</b><span>${t(D.days[d.w])}</span><em>${gdate(p.sun(dn))}</em></span></button>`; };
  function tear(old) { const h = $('.datto'); if (!old || !h || calm.matches || old.textContent === h.textContent) return; old.classList.add('torn'); h.append(old); const a = move(old, [{ transform: 'none' }, { transform: 'rotate(-7deg) translateY(10px)', offset: .25 }, { transform: 'translate(30px,190px) rotate(17deg)', opacity: 1, offset: .7 }, { transform: 'translate(46px,340px) rotate(28deg)', opacity: 0 }], 760, { easing: 'cubic-bezier(.5,0,.7,.6)', fill: 'forwards' }); if (a) a.onfinish = () => old.remove(); else old.remove(); }
  const occs = () => `<div class="occ">${D.occ.map(x => `<button data-a="occ" data-v="${x.id}" aria-pressed="${x.id === S.occ}"><svg viewBox="0 0 24 24" aria-hidden="true">${OI[x.id] || ''}</svg>${t(x.n)}</button>`).join('')}</div>`;
  const waiting = h => `<section class="mu" role="status"><div class="wrap"><div><h1>${h}</h1><p class="wait">${T('Reading the sky for you', 'ગ્રહોની ગણતરી ચાલે છે')}</p></div></div></section>`;
  const muh = o => `${t(o.n)} ${T('muhurat', 'મુહૂર્ત')}`;
  function vMuh() {
    const o = D.occ.find(x => x.id === S.occ), Y0 = P.fromDn(today()).y; if (!need([[S.my, o.id], [Y0, o.id], [Y0 + 1, o.id]])) return waiting(muh(o)) + `<section class="band"><div class="wrap"><h2 style="margin-bottom:16px">${T('What is the occasion?', 'કયો પ્રસંગ છે?')}</h2>${occs()}</div></section>`;
    const all = p.muhurat(S.my, o), td = today(), list = all.filter(x => (!S.best || x.best) && x.dn >= td), bl = p.blocks(S.my).filter(x => o.block.includes(x.id) || (o.soft || []).includes(x.id)), ids = [...new Set(bl.map(x => x.id))], fut = [0, 1].flatMap(k => p.muhurat(P.fromDn(td).y + k, o)).filter(x => x.dn >= td), nx = fut.find(x => x.best) || fut[0];
    const past = all.filter(x => x.dn < td).length;
    return `<section class="mu"><div class="wrap"><div><p>${T('Next strong date', 'હવે પછીની સારી તારીખ')}</p><h1>${muh(o)}</h1><p>${nx ? `${away(nx.dn).replace(/^i/, 'I')}. ${nx.naks.map(i => t(D.nak[i])).join(', ')} ${T('nakshatra', 'નક્ષત્ર')}.` : T('None soon.', 'નજીકમાં નથી.')} ${T(`${all.length - past} dates left in ${S.my}.`, `${N(S.my)}માં ${N(all.length - past)} તારીખ બાકી.`)}</p></div>${nx ? leaf(nx.dn) : ''}</div></section>
    <section class="band tint"><div class="wrap"><h2 style="margin-bottom:16px">${T('What is the occasion?', 'કયો પ્રસંગ છે?')}</h2>${occs()}</div></section>
    <section class="band"><div class="wrap"><div class="head"><h2>${T('The year at a glance', 'આખું વર્ષ એક નજરે')}</h2>${yearNav('my')}</div><div class="yearbar"><div class="lane ax"><span></span><div class="axis">${D.gmonths.map(m => `<span>${S.lang === 'gu' ? (Intl.Segmenter ? [...new Intl.Segmenter('gu').segment(m[1])].slice(0, 2).map(x => x.segment).join('') : m[1].slice(0, 2)) : m[0].slice(0, 1)}</span>`).join('')}</div></div>
      <div class="lane"><span>${T('Good dates (red is best)', 'સારી તારીખ (લાલ ઉત્તમ)')}</span><div class="track">${all.map(x => `<i class="t ${x.best ? 'b' : ''}" style="left:${pct(p.sun(x.dn).sr, S.my).toFixed(2)}%"></i>`).join('')}</div></div>
      ${ids.map(id => `<div class="lane"><span>${t(D.blocks[id])}</span><div class="track">${bl.filter(x => x.id === id).map(x => { const a = pct(x.s, S.my), b = pct(x.e, S.my); return `<i style="left:${a.toFixed(2)}%;width:${(b - a).toFixed(2)}%" title="${dm(P.dnOf(x.s, S.loc.tz))} ${T('to', 'થી')} ${dm(P.dnOf(x.e, S.loc.tz))}"></i>`; }).join('')}</div></div>`).join('')}</div>
      ${ids.length ? `<details class="more"><summary>${T('Why some weeks are blocked', 'અમુક અઠવાડિયાં કેમ બંધ છે')}</summary><ul class="facts">${bl.map(x => `<li class="row"><b>${t(D.blocks[x.id])}</b><small><b>${dm(P.dnOf(x.s, S.loc.tz))} ${T('to', 'થી')} ${dm(P.dnOf(x.e, S.loc.tz))}</b><br>${D.blocks[x.id][T(2, 3)]}</small></li>`).join('')}</ul></details>` : ''}</div></section>
    <section class="band tint"><div class="wrap"><div class="head"><h2>${t(o.n)}, ${N(S.my)}</h2>${seg([[0, T('All dates', 'બધી તારીખ')], [1, T('Best only', 'ફક્ત ઉત્તમ')]], +S.best, 'best')}</div>
      ${list.length ? `<div class="mos">${D.gmonths.map((m, i) => { const e = list.filter(x => P.fromDn(x.dn).m === i + 1); return e.length ? `<details class="mo" data-f="m${o.id}${S.my}-${i}" ${S.fold[`m${o.id}${S.my}-${i}`] ?? i + 1 === P.fromDn(list[0].dn).m ? 'open' : ''}><summary><h3>${t(m)}</h3><span class="dts">${e.slice(0, 12).map(x => `<i class="${x.best ? 'b' : ''}"></i>`).join('')}</span><span>${N(e.length)} ${e.length === 1 ? T('date', 'તારીખ') : T('dates', 'તારીખ')}</span></summary>${e.map(mRow).join('')}</details>` : ''; }).join('')}</div>` : `<p class="empty">${T('No dates left. Try all dates, or the next year.', 'કોઈ તારીખ બાકી નથી. બધી તારીખ અથવા આવતું વર્ષ જુઓ.')}</p>`}
      <p class="soft" style="margin-top:26px;max-width:72ch">${o.id === 'namkaran' ? T('On the 11th or 12th day after birth no muhurat is needed. Use these dates if the naming is later.', 'જન્મ પછી 11મા કે 12મા દિવસે મુહૂર્ત જોવાની જરૂર નથી. મોડું થાય તો આ તારીખો લેવી.') : o.id === 'babri' ? T('Daytime only, by common muhurat rules. Many families go by their kuldevi custom, so ask your pandit before you book.', 'માત્ર દિવસે, સામાન્ય મુહૂર્ત નિયમ પ્રમાણે. ઘણા પરિવાર કુળદેવીની રીત પ્રમાણે કરે છે, એટલે નક્કી કરતાં પહેલાં ગોર મહારાજને પૂછો.') : o.id === 'janoi' ? T('Morning is best, midday is fine, late afternoon is avoided. For the eldest son, skip the weeks when the Sun is in Vrushabh (mid May to mid June). Follows common muhurat rules. Ask your pandit before you book.', 'સવાર ઉત્તમ, બપોર ચાલે, સાંજ પહેલાંનો સમય ટાળવો. મોટા દીકરા માટે સૂર્ય વૃષભમાં હોય તે દિવસો ટાળવા (મે મધ્યથી જૂન મધ્ય). સામાન્ય મુહૂર્ત નિયમ પ્રમાણે. નક્કી કરતાં પહેલાં ગોર મહારાજને પૂછો.') : ['khat', 'dukan', 'sonu', 'simant', 'pravas'].includes(o.id) ? T('This list follows the common muhurat rules. Panchangs differ more here than for weddings, so ask your pandit before you book.', 'આ યાદી સામાન્ય મુહૂર્ત નિયમ પ્રમાણે છે. આમાં પંચાંગો વચ્ચે વધારે ફેર હોય છે, એટલે નક્કી કરતાં પહેલાં ગોર મહારાજને પૂછો.') : o.id === 'vivah' ? T('These dates pass the tithi, nakshatra, yog and planet checks. Lagna and the couple\'s kundli still need your pandit.', 'આ તારીખો તિથિ, નક્ષત્ર, યોગ અને ગ્રહ પ્રમાણે સારી છે. લગ્નશુદ્ધિ અને કુંડળી માટે તમારા ગોર મહારાજને પૂછો.') : T('Vasant Pancham, Akha Trij and Dussehra are self-made muhurats. Many families use them even when they are not in this list.', 'વસંત પંચમી, અખા ત્રીજ અને દશેરા વણજોયાં મુહૂર્ત છે. ઘણા પરિવારો આ યાદી સિવાય પણ તે લે છે.')}</p></div></section>`;
  }
  const mRow = x => { const d = P.fromDn(x.dn); return `<button class="md ${x.best ? 'best' : ''}" data-a="open" data-v="${x.dn}"><span class="d"><b>${N(d.d)}</b><small>${t(D.dshort[d.w])}</small></span><span><h3>${x.win.map(w => span(w[0], w[1], x.dn)).join('<br>')}</h3><p class="soft">${gdate(p.sun(x.dn))}. ${x.naks.map(i => t(D.nak[i])).join(', ')}</p>${x.wait ? `<p><span class="tag" style="margin:0">${T(`${t(D.blocks[x.wait])}: many families wait`, `${t(D.blocks[x.wait])}: ઘણા પરિવાર ટાળે છે`)}</span></p>` : ''}${x.slots.length ? `<span class="slots">${x.slots.slice(0, 5).map(s => `<span>${t(D.chog[s.i])} ${span(s.s, s.e, x.dn)}</span>`).join('')}</span>` : ''}</span></button>`; };

  /* ---------- Planets ---------- */
  const COL = ['#c40f3e', '#0b7f78', '#d06a00', '#5b2a86', '#b3124f', '#2f7d32', '#1d6fa5', '#7a0826', '#b54708', '#374a9c', '#00778a', '#8a3b9b'];
  const A = l => -l * Math.PI / 180;
  const spots = pos => { const used = []; return [...pos].sort((a, b) => a.l - b.l).map(x => { let R = 126; while (used.some(u => Math.hypot(u.R * Math.cos(A(u.l)) - R * Math.cos(A(x.l)), u.R * Math.sin(A(u.l)) - R * Math.sin(A(x.l))) < 34.5)) R -= 6; used.push({ R, l: x.l }); return { ...x, R }; }); };
  const put = x => { const [a, b] = pt(x.R, A(x.l)).split(' '); return `translate(${a}px,${b}px)`; };
  function wheel(pos) {
    const r = 205; let o = '';
    for (let i = 0; i < 12; i++) { const a = A(i * 30 + 30), b = A(i * 30), m = A(i * 30 + 15); o += `<path d="${arc(150, r, a + .008, b - .008)}" fill="${COL[i]}"/><g transform="translate(${pt(178, m)})"><text text-anchor="middle" dominant-baseline="central" font-size="${t(D.rashi[i]).length > 7 ? 12.5 : 15}" fill="#fff">${t(D.rashi[i])}</text></g>`; }
    const ps = spots(pos);
    const C = { Sun: ['#ffb51f', '#3a1500'], Moon: ['#fff6da', '#3a1500'], Mars: ['#e0342b', '#fff'], Mercury: ['#2f9e5b', '#fff'], Jupiter: ['#ffd964', '#3a1500'], Venus: ['#ffc4dd', '#3a1500'], Saturn: ['#28356b', '#fff'], Rahu: ['#3b3038', '#fff'], Ketu: ['#8d7f86', '#fff'] };
    o += ps.map(x => `<g class="gp ${x.b === S.pb ? 'on' : ''}" data-a="gp" data-v="${x.b}" tabindex="0" role="button" aria-label="${t(D.graha[x.b])}, ${t(D.rashi[x.sign])}" style="transform:${put(x)}"><circle r="26" fill="transparent"/><circle class="c" r="17" fill="${C[x.b][0]}" stroke="var(--bg)" stroke-width="2"/><text text-anchor="middle" dominant-baseline="central" font-size="${S.lang === 'gu' ? 11 : 12}" fill="${C[x.b][1]}">${S.lang === 'gu' ? D.graha[x.b][1] : D.graha[x.b][0].slice(0, 3)}</text></g>`).join('');
    return `<svg class="wheel" viewBox="-210 -210 420 420" role="group" aria-label="${T('Planets in the twelve rashis', 'બાર રાશિમાં ગ્રહો')}"><circle r="148" fill="var(--panel)"/>${o}</svg>`;
  }
  const EK = { sign: x => T(`${t(D.graha[x.b])} enters ${t(D.rashi[x.i])}`, `${t(D.graha[x.b])}નો ${t(D.rashi[x.i])}માં પ્રવેશ`), retro: x => T(`${t(D.graha[x.b])} turns back (vakri)`, `${t(D.graha[x.b])} વક્રી`), direct: x => T(`${t(D.graha[x.b])} moves forward (margi)`, `${t(D.graha[x.b])} માર્ગી`), set: x => T(`${t(D.graha[x.b])} sets (ast)`, `${t(D.graha[x.b])}નો અસ્ત`), rise: x => T(`${t(D.graha[x.b])} rises (uday)`, `${t(D.graha[x.b])}નો ઉદય`) };
  const EN = { sign: x => ({ Jupiter: ['Guru guides weddings, study and children.', 'ગુરુ લગ્ન, ભણતર અને સંતાન પર અસર કરે.'], Saturn: ['Sade Sati and Dhaiya change with this move.', 'સાડાસાતી અને ઢૈયા બદલાય છે.'], Rahu: ['Changes every 18 months. Ketu moves too.', 'દર 18 મહિને બદલાય. કેતુ પણ બદલાય.'], Sun: ['A new Sankranti. Daan and snan.', 'નવી સંક્રાંતિ. દાન અને સ્નાન.'] })[x.b], retro: () => ['Finish old work. Go slow with new deals.', 'જૂનું કામ પૂરું કરો. નવા સોદામાં ઉતાવળ નહીં.'], direct: () => ['Held up work starts to move.', 'અટકેલું કામ આગળ વધે.'], set: x => x.b === 'Jupiter' || x.b === 'Venus' ? ['Weddings, vastu and janoi stop until it rises.', 'ઉદય સુધી લગ્ન, વાસ્તુ અને જનોઈ બંધ.'] : null, rise: x => x.b === 'Jupiter' || x.b === 'Venus' ? ['Weddings can start again after three days.', 'ત્રણ દિવસ પછી લગ્ન ફરી શરૂ.'] : null };
  const plAt = () => now() + S.po * DAY, bodies = () => P.BODIES.map(b => p.position(b, plAt()));
  const plRows = pos => pos.map(x => `<button class="pl ${x.b === S.pb ? 'on' : ''}" data-a="gp" data-v="${x.b}"><b>${t(D.graha[x.b])}${S.lang === 'en' ? `<small>${D.graha[x.b][2]}</small>` : ''}</b><span><b>${t(D.rashi[x.sign])}</b><small class="num">${N(Math.floor(x.deg) + '° ' + String(Math.floor(x.deg % 1 * 60)).padStart(2, '0') + "'")}</small></span><span>${t(D.nak[x.nak])}<small>${T('Part ', 'ચરણ ')}${N(x.pada)}${x.retro && !['Rahu', 'Ketu'].includes(x.b) ? `<span class="tag m">${T('Vakri', 'વક્રી')}</span>` : ''}${x.burnt ? `<span class="tag">${T('Ast', 'અસ્ત')}</span>` : ''}</small></span></button>`).join('');
  const plHead = () => S.po ? T(`Planets on ${dm(P.dnOf(plAt(), S.loc.tz))} ${P.fromDn(P.dnOf(plAt(), S.loc.tz)).y}`, `${dm(P.dnOf(plAt(), S.loc.tz))} ${N(P.fromDn(P.dnOf(plAt(), S.loc.tz)).y)}ના ગ્રહો`) : T('Where the planets are now', 'અત્યારે ગ્રહો ક્યાં છે');
  function plInfo(pos) {
    const x = pos.find(q => q.b === S.pb), n = plAt(), y = P.fromDn(P.dnOf(n, S.loc.tz)).y, b = x.b === 'Ketu' ? 'Rahu' : x.b;
    const e = b === 'Moon' ? null : [0, 1, 2, 3].flatMap(k => p.planets(y + k)[b]?.ev || []).find(q => q.k === 'sign' && q.t > n);
    const to = e && t(D.rashi[x.b === 'Ketu' ? (e.i + 6) % 12 : e.i]), dn = e && P.dnOf(e.t, S.loc.tz);
    return `<b>${T(`${t(D.graha[x.b])} is in ${t(D.rashi[x.sign])}, ${t(D.nak[x.nak])} nakshatra`, `${t(D.graha[x.b])} ${t(D.rashi[x.sign])} રાશિમાં, ${t(D.nak[x.nak])} નક્ષત્રમાં`)}</b>${e ? `<br>${T(`Enters ${to} on ${dm(dn)} ${P.fromDn(dn).y}`, `${dm(dn)} ${N(P.fromDn(dn).y)}એ ${to}માં પ્રવેશ`)}` : ''}`;
  }
  function plPaint() {
    const w = $('.wheel'); if (!w) return; const pos = bodies();
    for (const x of spots(pos)) { const g = w.querySelector(`[data-v="${x.b}"]`); g.style.transform = put(x); g.classList.toggle('on', x.b === S.pb); g.setAttribute('aria-label', `${t(D.graha[x.b])}, ${t(D.rashi[x.sign])}`); }
    $('#plh').textContent = plHead(); $('#pinfo').innerHTML = plInfo(pos); $('#plt').innerHTML = plRows(pos); const r = $('#psl'); r.value = S.po; r.setAttribute('aria-valuetext', plHead()); $('#pnow').hidden = !S.po;
  }
  let run = null;
  const stop = () => { clearInterval(run); run = null; const b = $('#play'); if (b) b.textContent = T('Play the year', 'વર્ષ ચલાવો'); };
  const play = () => { if (run) return stop(); if (S.po >= 730) S.po = 0; $('#play').textContent = T('Pause', 'થોભો'); run = setInterval(() => { S.po = Math.min(730, S.po + 1); if (S.tab !== 'planets' || S.po === 730) stop(); plPaint(); }, 50); };
  function vPlan() {
    const Yn = P.fromDn(today()).y; if (!need([[S.py], ...[0, 1, 2, 3].map(k => [Yn + k])])) return waiting(T('Planets now', 'અત્યારના ગ્રહો'));
    const n = now(), pos = bodies(), sat = p.position('Saturn', n).sign, PL = p.planets(S.py), y0 = P.wall(P.toDn(S.py, 1, 1), 0, 0, S.loc.tz), y1 = P.wall(P.toDn(S.py + 1, 1, 1), 0, 0, S.loc.tz);
    const lanes = ['Jupiter', 'Saturn', 'Rahu', 'Mars', 'Venus', 'Mercury', 'Sun'].map(b => { let c = PL[b].start.sign, s = y0, o = ''; const push = (e, i) => { if (e > s) { const w = (e - s) / (y1 - y0) * 100; o += `<i style="width:${w.toFixed(2)}%;background:${COL[i]}">${w * 7.2 > t(D.rashi[i]).length * 8 + 4 ? t(D.rashi[i]) : ''}</i>`; s = e; } }; for (const e of PL[b].ev) if (e.k === 'sign') { if (e.t > y0) push(Math.min(e.t, y1), c); c = e.i; if (e.t >= y1) break; } push(y1, c); return `<div class="lane"><span>${t(D.graha[b])}</span><div class="strip">${o}</div></div>`; }).join('');
    const ev = Object.entries(PL).filter(([b]) => b !== 'Ketu').flatMap(([, v]) => v.ev).filter(e => e.t >= Math.max(y0, S.py === P.fromDn(today()).y ? n - DAY : 0) && e.t < y1).sort((a, b) => a.t - b.t);
    const my = S.moon, h = P.mod(sat - my, 12) + 1, st = h === 12 ? T('Sade Sati, first phase', 'સાડાસાતી, પહેલો તબક્કો') : h === 1 ? T('Sade Sati, middle phase', 'સાડાસાતી, વચ્ચેનો તબક્કો') : h === 2 ? T('Sade Sati, last phase', 'સાડાસાતી, છેલ્લો તબક્કો') : h === 4 || h === 8 ? T('Dhaiya (small Panoti)', 'ઢૈયા (નાની પનોતી)') : T('No Panoti now', 'હાલ પનોતી નથી');
    const R = i => t(D.rashi[P.mod(i, 12)]), evLi = e => { const nt = EN[e.k](e); return `<li class="row"><b>${EK[e.k](e)}</b><span class="t">${dm(P.dnOf(e.t, S.loc.tz))}${e.k === 'sign' ? `, ${tm(e.t)}` : ''}</span>${nt ? `<small>${t(nt)}</small>` : ''}</li>`; }, cols = l => `<div class="months halves">${[l.slice(0, Math.ceil(l.length / 2)), l.slice(Math.ceil(l.length / 2))].map(x => `<ul>${x.map(evLi).join('')}</ul>`).join('')}</div>`;
    return `<section class="band"><div class="wrap"><h1 id="plh" style="margin-bottom:20px">${plHead()}</h1><div class="two" style="align-items:center"><div>${wheel(pos)}<p id="pinfo" aria-live="polite">${plInfo(pos)}</p><div class="scrub flat"><label for="psl">${T('Move through time', 'સમયમાં આગળ પાછળ')}</label><input type="range" id="psl" min="-730" max="730" step="1" value="${S.po}" aria-valuetext="${plHead()}"><button class="btn" id="play" data-a="play">${T('Play the year', 'વર્ષ ચલાવો')}</button><button class="btn" id="pnow" data-a="pnow" ${S.po ? '' : 'hidden'}>${T('Back to today', 'આજ પર પાછા')}</button></div></div><div id="plt">${plRows(pos)}</div></div></div></section>
    <section class="band sade"><div class="wrap"><h2>${T(`Shani is in ${R(sat)}`, `શનિ ${R(sat)} રાશિમાં છે`)}</h2><div class="big3"><div><span class="soft">${T('Sade Sati', 'સાડાસાતી')}</span><strong>${R(sat + 1)}, ${R(sat)}, ${R(sat - 1)}</strong></div><div><span class="soft">${T('Dhaiya', 'ઢૈયા')}</span><strong>${R(sat - 3)}, ${R(sat - 7)}</strong></div><div><label class="fld" for="moon">${T('Your Moon rashi', 'તમારી ચંદ્ર રાશિ')}<select id="moon">${D.rashi.map((r, i) => `<option value="${i}" ${i === my ? 'selected' : ''}>${t(r)} (${S.lang === 'gu' ? r[3] : LET[i]})</option>`).join('')}</select></label><strong style="font-size:16px;margin-top:8px">${st}</strong></div></div></div></section>
    <section class="band"><div class="wrap"><div class="head"><h2>${T('Rashi of each planet through the year', 'આખા વર્ષમાં ગ્રહોની રાશિ')}</h2>${yearNav('py')}</div><div class="gr" tabindex="0" role="region" aria-label="${T('Year chart, scroll sideways', 'વર્ષનો ચાર્ટ')}"><div class="lanes"><div class="lane"><span></span><div class="axis">${D.gmonths.map(m => `<span>${S.lang === 'gu' ? m[1] : m[0].slice(0, 3)}</span>`).join('')}</div></div>${lanes}</div></div></div></section>
    <section class="band tint"><div class="wrap"><h2 style="margin-bottom:16px">${T(`Planet changes, ${S.py}`, `ગ્રહોના ફેરફાર, ${N(S.py)}`)}</h2>${cols(ev.slice(0, 8))}${ev.length > 8 ? `<details class="more"><summary>${T(`Show all ${ev.length} changes`, `બધા ${N(ev.length)} ફેરફાર જુઓ`)}</summary>${cols(ev.slice(8))}</details>` : ''}</div></section>`;
  }

  /* ---------- Family ---------- */
  const KIND = { birthday: ['Birthday', 'જન્મદિવસ'], anniv: ['Wedding anniversary', 'લગ્નતિથિ'], shradh: ['Punyatithi (yearly Shradh)', 'પુણ્યતિથિ (વાર્ષિક શ્રાદ્ધ)'] };
  const toMs = f => { const [y, m, d] = f.date.split('-').map(Number), dn = P.toDn(y, m, d); if (f.time) { const [h, i] = f.time.split(':').map(Number); return P.wall(dn, h, i, S.loc.tz); } return p.sun(dn).sr; };
  const valid = f => { const m = /^(\d{4})-\d\d-\d\d$/.exec(f.date || ''); return !!m && +m[1] >= 1800 && +m[1] <= 2199; };
  function next(f) { const M = p.moment(toMs(f)), td = today(); for (let y = P.fromDn(td).y; y < P.fromDn(td).y + 3; y++) for (const dn of p.repeat(y, M.m, M.ti, f.kind)) if (dn >= td) return { M, dn }; return { M, dn: null }; }
  const DEF = { name: '', kind: 'birthday', date: '1990-01-14', time: '' };
  function result() {
    const f = { ...DEF, ...S.draft }; if (!valid(f)) return `<p>${T('Enter a date between 1800 and 2199.', '1800 થી 2199 વચ્ચેની તારીખ લખો.')}</p>`;
    const { M, dn } = next(f), T1 = toMs(f), y = P.fromDn(today()).y, sh = F.shradh(p, S.sy).find(x => x.ti === (M.ti < 14 ? M.ti + 15 : M.ti));
    return `<p>${T('That day was', 'તે દિવસે હતી')}</p><strong>${(M.adhik ? T('Adhik ', 'અધિક ') : '') + t(D.months[M.m])} ${tithi(M.ti)}</strong><ul style="margin-top:12px"><li class="row"><b>${T('Nakshatra', 'નક્ષત્ર')}</b><span class="t">${t(D.nak[M.nak])}, ${T('part', 'ચરણ')} ${N(M.pada)}</span></li><li class="row"><b>${T('Moon rashi', 'ચંદ્ર રાશિ')}</b><span class="t">${t(D.rashi[M.rashi])}</span></li>${f.kind === 'birthday' ? `<li class="row"><b>${T('Name letter', 'નામનો અક્ષર')}</b><span class="t">${D.aksh[M.nak][M.pada - 1]} (${D.akshEn[M.nak][M.pada - 1]})</span></li>` : ''}<li class="row"><b>${f.kind === 'shradh' ? T('Next yearly Shradh', 'હવે પછીનું વાર્ષિક શ્રાદ્ધ') : T('Comes next on', 'હવે પછી ક્યારે')}</b><span class="t">${dn ? `${dm(dn)} ${N(P.fromDn(dn).y)}` : ''}</span>${dn ? `<small>${t(D.days[P.fromDn(dn).w])}, ${away(dn)}</small>` : ''}</li>${f.kind === 'shradh' && sh ? `<li class="row"><b>${T('In Shradh Paksh', 'શ્રાદ્ધ પક્ષમાં')}</b><span class="t">${dm(sh.dn)} ${N(S.sy)}</span></li>` : ''}</ul>${f.time ? '' : `<p style="margin-top:10px">${T('No time given, so this uses sunrise. Add the time to be exact.', 'સમય ન હોવાથી સૂર્યોદયની તિથિ લીધી છે. ચોક્કસ તિથિ માટે સમય લખો.')}</p>`}`;
  }
  function vFam() {
    const sh = F.shradh(p, S.sy), f = { ...DEF, ...S.draft }, ppl = S.fam.filter(valid).map(x => ({ x, ...next(x) })).sort((a, b) => (a.dn || 9e9) - (b.dn || 9e9));
    const form = `<section class="band"><div class="wrap"><h1 class="pg">${T('Family dates by tithi', 'પરિવારની તિથિઓ')}</h1><p class="soft" style="margin:8px 0 22px;max-width:62ch">${T('Enter any date. See its tithi, nakshatra and rashi, and when it comes back.', 'કોઈ પણ તારીખ લખો. તેની તિથિ, નક્ષત્ર, રાશિ અને ફરી ક્યારે આવશે તે જુઓ.')}</p><div class="two"><form id="ff" autocomplete="off">
      <label class="fld" for="f-kind">${T('Occasion', 'પ્રસંગ')}<select id="f-kind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}" ${k === f.kind ? 'selected' : ''}>${t(v)}</option>`).join('')}</select></label>
      <div class="f2"><label class="fld" for="f-date">${T('Date', 'તારીખ')}<input id="f-date" type="date" min="1800-01-01" max="2199-12-31" value="${esc(f.date)}"></label><label class="fld" for="f-time">${T('Time, if known', 'સમય, ખબર હોય તો')}<input id="f-time" type="time" value="${esc(f.time)}"></label></div>
      <label class="fld" for="f-name">${T('Name', 'નામ')}<input id="f-name" maxlength="60" value="${esc(f.name)}" placeholder="${T('Such as Dada or Asha', 'જેમ કે દાદા અથવા આશા')}"></label><button class="btn main" style="min-height:50px">${T('Save to family list', 'પરિવારની યાદીમાં સાચવો')}</button></form><div class="res" id="res" aria-live="polite">${result()}</div></div></div></section>`, mine = `<section class="band tint"><div class="wrap"><h2 style="margin-bottom:14px">${T('Your family list', 'તમારા પરિવારની યાદી')}</h2>${ppl.length ? ppl.map(({ x, M, dn }) => `<div class="person"><div><h3>${esc(x.name)}</h3><p>${t(KIND[x.kind] || KIND.birthday)}, ${mon(M)} ${tithi(M.ti)}</p><p class="soft">${dn ? long(dn) : ''}</p></div><div style="text-align:end"><p class="left">${dn ? away(dn) : ''}</p><button class="x" data-a="del" data-v="${esc(x.id)}" aria-label="${T('Remove', 'કાઢો')} ${esc(x.name)}">${T('Remove', 'કાઢો')}</button></div></div>`).join('') : `<p class="empty">${T('No dates saved yet. Fill in the form above and save. Birthdays, anniversaries and punyatithi will count down here.', 'હજી કોઈ તારીખ નથી. ઉપરનું ફૉર્મ ભરી સાચવો. જન્મદિવસ, લગ્નતિથિ અને પુણ્યતિથિ અહીં દેખાશે.')}</p>`}${ppl.length && !(window.claude?.use && !dl) ? `<button class="btn main" data-a="fics" style="margin-top:16px">${T('Save reminders for 10 years', '10 વર્ષનાં રિમાઇન્ડર સાચવો')}</button><p class="soft" style="margin-top:8px;max-width:62ch">${T('Adds each date to your phone calendar, with an alert at 9 am the day before. Google Calendar uses its own alert setting.', 'દરેક તારીખ ફોન કૅલેન્ડરમાં ઉમેરાશે અને આગલા દિવસે સવારે 9 વાગ્યે યાદ કરાવશે. Google Calendar તેના પોતાના સેટિંગ પ્રમાણે યાદ કરાવે છે.')}</p>` : ''}<p class="soft" id="where" style="margin-top:14px">${where()}</p>${acct()}</div></section>`;
    return `${ppl.length ? mine + form : form + mine}
      <section class="band"><div class="wrap"><div class="head"><div><h2>${T(`Shradh Paksh ${S.sy}`, `શ્રાદ્ધ પક્ષ ${N(S.sy)}`)}</h2><p class="soft">${sh.length ? `${long(sh[0].dn)} ${T('to', 'થી')} ${long(sh[sh.length - 1].dn)}` : ''}</p></div>${yearNav('sy')}</div>
      <p style="max-width:66ch;margin-bottom:18px">${T('Do Shradh on the tithi when the person passed away. Kutup and Rohin are the best windows, then Aparahn.', 'જે તિથિએ અવસાન થયું હોય તે તિથિએ શ્રાદ્ધ કરવું. કુતુપ અને રોહિણ ઉત્તમ સમય, પછી અપરાહ્ન.')}</p><div class="months halves">${[sh.slice(0, 8), sh.slice(8)].map(l => `<div>${l.map(x => { const d = P.fromDn(x.dn), nt = x.ti !== 18 && D.shradhNote[x.ti]; return `<button class="ev ${x.ti === 29 ? 'big' : ''}" data-a="open" data-v="${x.dn}"><span class="d"><b>${N(d.d)}</b><small>${t(D.dshort[d.w])}</small></span><span><h3>${t(tn(x.ti))} ${T('Shradh', 'શ્રાદ્ધ')}</h3>${nt ? `<p>${t(nt)}</p>` : ''}<p class="w">${T('Kutup and Rohin', 'કુતુપ અને રોહિણ')} ${span(x.kutup[0], x.rohin[1])}</p><p>${T('Aparahn', 'અપરાહ્ન')} ${span(...x.aparahn)}</p></span></button>`; }).join('')}</div>`).join('')}</div></div></section>`;
  }
  const acct = () => !Backend.accounts ? '' : Backend.user ? `<button class="btn" data-a="account" style="margin-top:10px">${T('Your account', 'તમારું એકાઉન્ટ')}</button>` : `<button class="btn main" data-a="account" style="margin-top:10px">${T('Sign in to keep this list safe', 'યાદી સાચવવા સાઇન ઇન કરો')}</button>`;
  const where = () => !S.fam.length ? T('Only you can see this list.', 'આ યાદી ફક્ત તમે જોઈ શકો.') : store && !wait.size ? T('Saved to your account. Only you can see this list.', 'તમારા એકાઉન્ટમાં સચવાય છે. ફક્ત તમે જોઈ શકો.') : T('Saved on this device only.', 'ફક્ત આ ફોન કે કમ્પ્યૂટર પર સચવાય છે.');

  /* ---------- saving family dates ---------- */
  // An entry counts as saved to the account only after the account says yes. Until then it stays in `wait`, so it cannot be lost.
  let store = null, told = false; const wait = new Map(S.fam.filter(x => x.pending).map(x => [x.id, x]));
  const label = () => { const e = $('#where'); if (e) e.innerHTML = where(); };
  async function send(x) {
    const { pending, id: k, ...v } = x, col = store;
    try { await col.doc(k).set(v); } catch { if (!told && store === col) { told = true; toast(T('This list is kept on this device only.', 'આ યાદી ફક્ત આ ફોનમાં સચવાય છે.')); } return; }
    if (store !== col) return; if (!wait.delete(k)) return col.doc(k).delete().catch(() => { }); S.fam = S.fam.map(y => y.id === k ? { id: k, ...v } : y); keep('fam', S.fam); label();
  }
  function attach(col) {
    let first = true;
    col.onSnapshot(s => {
      const rows = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(x => x && valid(x) && typeof x.name === 'string');
      if (s.metadata?.fromCache && !rows.length) return; store = col;
      S.fam = [...rows.filter(x => !wait.has(x.id)), ...wait.values()]; keep('fam', S.fam);
      if (first) { first = false; [...wait.values()].forEach(send); }
      if (S.tab === 'family' && !document.activeElement?.closest?.('#ff')) draw(true);
    }, () => { });
  }
  async function wipe() {
    if (Backend.accounts && Backend.user) await Backend.erase();
    else if (store) for (const x of S.fam) if (!wait.has(x.id)) await store.doc(x.id).delete();
    wait.clear(); S.fam = []; talk.length = 0; busy?.abort(); for (const k of Object.keys(localStorage)) if (k.startsWith('gp.')) localStorage.removeItem(k);
  }
  (async () => { try { if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (id) attach(db.collection('data/users/' + id)); } catch { } })();
  Backend.ready.then(() => { if (Backend.user) attach(Backend.family()); if (Backend.kind !== 'off') { fab(); if (['ask', 'family', 'science', 'privacy', 'terms', 'kundli'].includes(S.tab) && !document.activeElement?.closest?.('form')) draw(true); } });
  function saveP(f) { const x = { id: 'p' + now().toString(36) + Math.random().toString(36).slice(2, 6), name: f.name.trim(), kind: f.kind, date: f.date, time: f.time, pending: true }; wait.set(x.id, x); S.fam = [...S.fam, x]; keep('fam', S.fam); if (store) send(x); }

  /* ---------- calendar file ---------- */
  let dl = null; if (window.claude?.use) claude.use('downloads').then(x => { dl = x; const b = document.getElementById('icsBox'); if (b) b.hidden = !x; }).catch(() => { });
  function ics() {
    const z = s => s.replace(/<[^>]+>/g, '').replace(/([,;\\])/g, '\\$1'), dd = dn => new Date(dn * DAY).toISOString().slice(0, 10).replace(/-/g, '');
    const l = F.list(p, S.fy).filter(x => ['big', 'fest', 'agiyaras', 'punam', 'amas'].includes(x.c));
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tithi ane Tarikh//EN', ...l.flatMap(x => ['BEGIN:VEVENT', `UID:${x.id}-${x.dn}@gujarati-panchang`, `DTSTAMP:${dd(today())}T000000Z`, `DTSTART;VALUE=DATE:${dd(x.dn)}`, `DTEND;VALUE=DATE:${dd(x.dn + 1)}`, `SUMMARY:${z(t(x.n))}`, `DESCRIPTION:${z(t(x.d))}`, 'TRANSP:TRANSPARENT', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  }
  function famIcs() {
    const z = s => String(s).replace(/[\r\n]+/g, ' ').replace(/([,;\\])/g, '\\$1'), dd = dn => new Date(dn * DAY).toISOString().slice(0, 10).replace(/-/g, ''), y0 = P.fromDn(today()).y, out = [];
    for (const f of S.fam.filter(valid)) { const M = p.moment(toMs(f)); for (let y = y0; y <= y0 + 10; y++) for (const dn of p.repeat(y, M.m, M.ti, f.kind)) if (dn >= today()) out.push('BEGIN:VEVENT', `UID:${f.id}-${dn}@gujarati-panchang`, `DTSTAMP:${dd(today())}T000000Z`, `DTSTART;VALUE=DATE:${dd(dn)}`, `DTEND;VALUE=DATE:${dd(dn + 1)}`, `SUMMARY:${z(f.name)}, ${z(t(KIND[f.kind] || KIND.birthday))}`, `DESCRIPTION:${z(mon(M))} ${z(tithi(M.ti))}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'); }
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tithi ane Tarikh//EN', ...out, 'END:VCALENDAR'].join('\r\n');
  }
  const saveIcs = () => saveFile(`gujarati-festivals-${S.fy}.ics`, ics(), 'text/calendar');
  /* ---------- motion ---------- */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const move = (el, k, ms, o) => { if (el && el.animate && !calm.matches) return el.animate(k, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', ...o }); };
  const slide = (el, dir) => move(el, [{ opacity: 0, transform: `translateX(${dir * 36}px)` }, { opacity: 1, transform: 'none' }], 320);
  const sway = () => document.querySelectorAll('.toran').forEach(e => move(e, [0, 7, -5, 3, -1.5, 0].map(x => ({ transform: `skewX(${x}deg)` })), 1500, { easing: 'ease-out' }));
  // one opening: slots land in order and the hand sweeps from sunrise to its place
  function sweep() {
    const d = S.dn === today() ? liveDay() : p.day(S.dn), h = $('.dial .hand'); if (!h) return; sway();
    document.querySelectorAll('.dial .slot').forEach((e, i) => move(e, [{ opacity: 0, transform: 'scale(.72)' }, { opacity: 1, transform: 'scale(1)' }], 420, { delay: i * 34, fill: 'backwards', easing: 'cubic-bezier(.2,1.3,.4,1)' }));
    move(h, [{ transform: `rotate(${(angle(d, d.sr) * 180 / Math.PI).toFixed(1)}deg)` }, { transform: h.style.transform }], 1100, { easing: 'cubic-bezier(.4,0,.1,1)' });
  }
  function petals() {
    const h = $('.hero'); if (!h || calm.matches || !h.animate) return; h.querySelector('.fall')?.remove(); const b = document.createElement('div'); b.className = 'fall'; b.setAttribute('aria-hidden', 'true'); h.append(b); const H = h.clientHeight, C = ['#ff8a00', '#ffb51f', '#ffcf4d', '#ff9db4'];
    for (let i = 0; i < 34; i++) { const e = document.createElement('i'), x = (i * 61.8 + 7) % 100, k = i % 5; e.style.cssText = `left:${x}%;background:${C[i % 4]};width:${10 + k * 2}px;height:${14 + k * 2}px`; b.append(e); e.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: `translate(${(k - 2) * 30}px,${H * .5}px) rotate(${200 + k * 60}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${(2 - k) * 22}px,${H + 40}px) rotate(${420 + k * 80}deg)`, opacity: .2 }], { duration: 2600 + k * 420, delay: i * 55, fill: 'both', easing: 'ease-in' }); }
    setTimeout(() => b.remove(), 6800);
  }
  const feast = () => { if (evOn(S.dn).some(x => x.c === 'big')) petals(); };
  // the hero takes the colour of the sky at the chosen time
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  function skyAt(d, n) {
const l = [[d.sr - DAY / 2, '#04061a', '#1d1547'], [d.sr - 80 * MIN, '#070a26', '#2c1c5c'], [d.sr - 10 * MIN, '#241c58', '#b8483c'], [d.sr + 45 * MIN, '#1d3f8c', '#b9617a'], [d.sr + 95 * MIN, '#13489a', '#7a74b8'], [d.sr + 150 * MIN, '#0b4595', '#377fc8'], [d.ss - 110 * MIN, '#0b4595', '#377fc8'], [d.ss - 62 * MIN, '#17459a', '#8a70a8'], [d.ss - 20 * MIN, '#25357f', '#b9563a'], [d.ss + 25 * MIN, '#1a134a', '#96364e'], [d.ss + 90 * MIN, '#04061a', '#1d1547'], [d.nsr - 80 * MIN, '#070a26', '#2c1c5c'], [d.nsr, '#241c58', '#b8483c'], [d.nsr + DAY, '#241c58', '#b8483c']];
    const i = Math.max(0, l.findIndex((x, k) => l[k + 1] && n < l[k + 1][0])), a = l[i], b = l[i + 1], k = Math.max(0, Math.min(1, (n - a[0]) / (b[0] - a[0]))); return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
  }
  const theme = c => { const m = $('meta[name=theme-color]'); if (m) m.content = c; };
  // the live sky: sun, moon, stars and clouds where they are at the chosen time
  const sky = (() => {
    const c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }), puff = document.createElement('canvas'); c.id = 'sky'; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c);
    let W = 0, H = 0, q = 1, day = null, to = 0, f = null, raf = 0, last = 0, moons = [], shot = null, col = '';
    const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(77), stars = Array.from({ length: 170 }, () => [rnd(), rnd() * .92, .5 + rnd() ** 3 * 1.5, rnd() * 6.3]), clouds = Array.from({ length: 7 }, (_, i) => [rnd(), .05 + i * .11, .7 + rnd() * .9, .5 + rnd()]);
    puff.width = 320; puff.height = 150; { const g = puff.getContext('2d'); for (let i = 0; i < 60; i++) { const n = i % 30 / 29, up = i < 30, u = 46 + n * 228, v = up ? 88 - Math.sin(n * Math.PI) * 14 - Math.sin(n * 9) * 8 : 100, r = up ? 26 + Math.sin(n * Math.PI) * 24 : 30, k = g.createRadialGradient(u, v, 0, u, v, r); k.addColorStop(0, 'rgba(255,255,255,.11)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(u - r, v - r, 2 * r, 2 * r); } }
    const fit = () => { q = Math.min(devicePixelRatio || 1, innerWidth > 900 ? 1 : 1.5); W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight; c.width = Math.round(W * q); c.height = Math.round(H * q); };
    const glow = (u, v, r, a, b) => { const g = x.createRadialGradient(u, v, 0, u, v, r); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(u - r, v - r, 2 * r, 2 * r); };
    function paintSky(ts) {
      const d = day, n = d.sr + f * (d.nsr - d.sr), [a, b] = skyAt(d, n), g = x.createLinearGradient(0, 0, 0, H), up = Math.min(scrollY * .12, H * .3), dark = Math.max(0, Math.min(1, n < d.sr ? (d.sr - n) / (70 * MIN) : n > d.ss ? Math.min((n - d.ss) / (70 * MIN), (d.nsr - n) / (70 * MIN)) : 0));
      if (a !== col) { col = a; document.documentElement.style.setProperty('--s1', a); theme(a); }
      x.setTransform(q, 0, 0, q, 0, 0); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (dark > .02) { x.fillStyle = '#fff'; for (const [u, v, r, k] of stars.slice(0, W > 900 ? 110 : 45)) { x.globalAlpha = dark * (.2 + .16 * Math.sin(ts / 900 * (1 + r / 4) + k)); x.beginPath(); x.arc((u + f * .25) % 1 * W, v * H - up * .4, r * .7, 0, 7); x.fill(); } x.globalAlpha = 1;
        if (!calm.matches && dark > .9) { if (!shot && Math.random() < .0016) shot = [Math.random() * W * .7, Math.random() * H * .3, ts]; if (shot) { const k = (ts - shot[2]) / 750; if (k > 1) shot = null; else { const u = shot[0] + k * 260, v = shot[1] + k * 120, l = x.createLinearGradient(u, v, u - 90, v - 42); l.addColorStop(0, `rgba(255,255,255,${(.9 * (1 - k)).toFixed(2)})`); l.addColorStop(1, 'rgba(255,255,255,0)'); x.strokeStyle = l; x.lineWidth = 2; x.beginPath(); x.moveTo(u, v); x.lineTo(u - 90, v - 42); x.stroke(); } } } }
      const s = (n - d.sr) / (d.ss - d.sr), at = k => [W * (.1 + .8 * k), H * (.8 - (W > 900 ? .69 : .7) * Math.sin(Math.PI * Math.max(0, Math.min(1, k))) ** .5 + Math.max(0, -k, k - 1) * 2) - up];
      if (s > -.08 && s < 1.08) { const [u, v] = at(s), low = 1 - Math.sin(Math.PI * Math.max(0, Math.min(1, s))), R = 190 + low * 190, pulse = 1 + .03 * Math.sin(ts / 1700); glow(u, v, R * pulse, low > .6 ? 'rgba(255,170,84,.32)' : 'rgba(170,212,255,.34)', low > .6 ? 'rgba(255,170,84,0)' : 'rgba(170,212,255,0)'); }
      const m = moons.find(k => n >= k[0] && n < k[1]);
      if (m) { const [u, v] = at((n - m[0]) / (m[1] - m[0])), e = P.mod(P.moonT(n) - P.sunT(n), 360), wax = e < 180, k = Math.cos((wax ? e : 360 - e) * Math.PI / 180), R = 21, lit = (1 - Math.cos(e * Math.PI / 180)) / 2; if (dark > .1) glow(u, v, 110, `rgba(230,225,255,${(.18 * lit * dark).toFixed(2)})`, 'rgba(230,225,255,0)');  }
      for (const [u, v, z, k] of clouds) { const w = 320 * z * (W > 700 ? 1.5 : 1), p2 = ((u + (calm.matches ? 0 : ts * k / 160000)) % 1) * (W + w) - w; x.globalAlpha = .26 - .24 * dark; x.drawImage(puff, p2, v * H - up * k, w, w * .47); } x.globalAlpha = 1;
    }
    function loop(ts) { raf = 0; if (!day || document.hidden || !document.documentElement.classList.contains('sky')) return; if (ts - last > 30) { last = ts; const k = to - f; f = Math.abs(k) < .0004 ? to : f + k * .11; paintSky(ts); } raf = requestAnimationFrame(loop); }
    const wake = () => { if (!day) return; if (calm.matches) { f = to; paintSky(0); } else if (!raf) raf = requestAnimationFrame(loop); };
    addEventListener('resize', () => { if (Math.abs(innerWidth - W) > 1 || innerHeight > H + 1) { fit(); wake(); } }); document.addEventListener('visibilitychange', wake); calm.addEventListener?.('change', wake); if (calm.matches) addEventListener('scroll', () => S.tab === 'today' && wake(), { passive: true });
    return { aim(d, n) { if (!W || c.width < 2) fit(); if (day !== d) { day = d; const l = [-1, 0, 1].map(k => p.day(d.dn + k)), up = l.map(y => y.moonrise).filter(Boolean), dn = l.map(y => y.moonset).filter(Boolean); moons = up.map(a => [a, dn.find(b => b > a)]).filter(k => k[1]); } to = Math.max(0, Math.min(1, (n - d.sr) / (d.nsr - d.sr))); if (f == null) f = calm.matches ? to : Math.max(0, to - .3); wake(); }, fit };
  })();
  function light() {
    const on = S.tab === 'today', root = document.documentElement; if (root.classList.contains('sky') !== on) { root.classList.toggle('sky', on); if (on) sky.fit(); }
    if (!on) return theme(getComputedStyle(document.body).backgroundColor); const isT = S.dn === today(), d = heroDay(); sky.aim(d, S.at ?? (isT ? now() : d.noon));
  }
  // a chosen pill slides from its old place to the new one
  const spotsNow = () => { const o = {}; document.querySelectorAll('.seg [aria-pressed=true],.cell[aria-pressed=true],.tabs [aria-current]').forEach(e => { o[e.dataset.a || 'tab'] = [e.getBoundingClientRect(), e.dataset.v || e.hash]; }); return o; };
  function glide(old, stay) {
    if (calm.matches) return;
    document.querySelectorAll('.seg [aria-pressed=true],.cell[aria-pressed=true],.tabs [aria-current]').forEach(e => { const k = e.dataset.a || 'tab', q = old[k]; if (!q || q[1] === (e.dataset.v || e.hash) || (k !== 'tab' && !stay)) return; const a = q[0], b = e.getBoundingClientRect(); if (!a.width || !b.width) return;
      try { e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scaleX(${(a.width / b.width).toFixed(3)})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 380, easing: 'cubic-bezier(.3,1.25,.4,1)', pseudoElement: '::before' }); } catch { } });
  }
  const fly = () => document.querySelectorAll('.wheel .gp,.orb .pp').forEach((e, i) => move(e, [{ transform: 'translate(0px,0px) scale(.3)', opacity: 0 }, { transform: e.style.transform + ' scale(1)', opacity: 1 }], 800, { delay: 60 + i * 45, fill: 'backwards', easing: 'cubic-bezier(.2,1.1,.3,1)' }));
  // small bar with the time now, on every page once the dial is out of sight
  let away1 = true, eye = null;
  function status() {
    const d = liveDay(), n = now(), l = goods(d).concat(goods(p.day(d.dn + 1))), bh = d.avoid.some(x => x.id === 'bhadra' && x.x === 'earth' && x.s <= n && x.e > n), c = !bh && l.find(x => x.s <= n && x.e > n), nx = l.find(x => x.s > n);
    return c ? { ok: 1, a: t(D.chog[c.i]), b: `${left(c.e - n)}${T(' left', ' બાકી')}`, k: (n - c.s) / (c.e - c.s) } : { ok: 0, a: T('Wait', 'થોભો'), b: nx ? T(`${t(D.chog[nx.i])} at ${tm(nx.s, today())}`, `${t(D.chog[nx.i])} ${tm(nx.s, today())}`) : '', k: 0 };
  }
  function bar() {
    let e = $('#nowbar'); const show = S.tab !== 'today' && S.tab !== 'ask'; if (!show) return e?.classList.remove('in'); const s = status();
    if (!e) { e = document.createElement('button'); e.id = 'nowbar'; e.dataset.a = 'home'; e.dataset.v = ''; $('.top').after(e); }
    e.className = `${s.ok ? 'ok' : 'no'} in`; e.style.setProperty('--k', s.k.toFixed(3)); const h = `<i></i><b>${T('Now: ', 'અત્યારે: ')}${s.a}</b><span>${s.b}</span>`; if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } e.setAttribute('aria-label', `${T('Time now', 'અત્યારે')}: ${s.a}, ${s.b.replace(/<[^>]+>/g, '')}. ${T('Open today', 'આજ ખોલો')}`);
  }
  function watch() { eye?.disconnect(); const v = $('.dialbox'); away1 = !v; if (v) { eye = new IntersectionObserver(x => { away1 = !x[x.length - 1].isIntersecting; bar(); }, { rootMargin: '-90px 0px -90px' }); eye.observe(v); } bar(); }
  setInterval(() => { if (!document.hidden) bar(); }, 15000);
  function countUp() { const e = $('.count'); if (!e || calm.matches) return; const end = e.textContent, n = +end.replace(/[૦-૯]/g, c => '૦૧૨૩૪૫૬૭૮૯'.indexOf(c)), t0 = performance.now(); if (!(n > 1)) return; const f = q => { if (!e.isConnected) return; const k = Math.min(1, (q - t0) / 800); e.textContent = k === 1 ? end : N(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function turn(dir) { slide($('.hero .txt'), dir); slide($('.hero .say'), dir); sway(); move($('.slots16'), [{ transform: `rotate(${dir * 24}deg)`, opacity: .3 }, { transform: 'none', opacity: 1 }], 620); feast(); }

  /* ---------- live dial: moves in place, no redraw ---------- */
  const heroDay = () => S.dn === today() ? liveDay() : p.day(S.dn);
  function paint(drag) {
    const v = $('.dial'); if (!v) return; const isT = S.dn === today(), d = heroDay(), on = isT || S.at != null, n = S.at ?? (isT ? now() : d.sr);
    v.classList.toggle('drag', !!drag); v.querySelector('.hand').style.transform = `rotate(${(angle(d, n) * 180 / Math.PI).toFixed(2)}deg)`; v.querySelector('.bead').setAttribute('fill', n < d.ss ? '#fff2b3' : '#e7dcff');
    v.querySelector('.mid').innerHTML = mid(d, n, on); v.querySelectorAll('.mk').forEach(e => e.style.opacity = +(Math.abs(e.dataset.x - n) > 55 * MIN)); tint(); light(); v.querySelectorAll('.slot').forEach((e, k) => e.classList.toggle('on', on && n >= d.chog[k].s && n < d.chog[k].e));
    $('#ver').innerHTML = verdict(d, isT); const r = $('#scr'); r.value = Math.round((n - d.sr) / MIN); r.setAttribute('aria-valuetext', tm(n, d.dn).replace(/<[^>]+>/g, '')); $('#scrt').innerHTML = tm(n, d.dn); $('#atnow').hidden = S.at == null;
  }
  const tint = () => { const g = $('#ver .verdict'), b = $('#hero .scrub'); if (b) { b.classList.toggle('good', !!g?.classList.contains('good') && (S.at != null || S.dn === today())); b.classList.toggle('bad', !!g && !g.classList.contains('good')); } };
  let slot0 = -1;
  const seek = (x, drag) => { const d = heroDay(), k = d.chog.findIndex(c => x >= c.s && x < c.e); if (drag && k !== slot0 && navigator.userActivation?.isActive !== false) try { navigator.vibrate?.(8); } catch { } slot0 = k; S.at = Math.max(d.sr, Math.min(d.nsr - MIN, x)); paint(drag); };
  let grab = null, quiet = 0;
  document.addEventListener('pointerdown', e => { const v = e.target.closest?.('.dial'); if (v && (e.target.classList.contains('grab') || e.pointerType === 'mouse')) grab = { x: e.clientX, y: e.clientY, on: false }; });
  document.addEventListener('pointermove', e => {
    if (!grab) return; if (!grab.on && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return; grab.on = true; e.preventDefault();
    const b = $('.dial').getBoundingClientRect(), d = heroDay(); let a = Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)), x = d.noon + a / 2 / Math.PI * DAY; if (x < d.sr) x += DAY;
    if (S.at != null && Math.abs(x - S.at) > DAY * .75) return; seek(Math.round(x / MIN) * MIN, true);   // stop at sunrise, do not jump across it
  });
  const drop = () => { if (grab?.on) { quiet = Date.now(); $('.dial')?.classList.remove('drag'); } grab = null; };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  let tch = null;
  document.addEventListener('touchstart', e => { const q = e.target; tch = e.touches.length === 1 && !q.closest('input,.grab,.seg,.gr,dialog') && q.closest(S.tab === 'today' ? '#hero' : S.tab === 'month' ? '.grid' : '#none') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  const held = () => S.tab === 'today' ? [$('.hero .txt'), $('.hero .say')] : [$('.grid')], hold = x => held().forEach(e => { if (e) { e.style.transform = x ? `translateX(${x * .55}px)` : ''; e.style.opacity = x ? Math.max(.35, 1 - Math.abs(x) / 340) : ''; } });
  document.addEventListener('touchmove', e => { if (!tch || calm.matches) return; const c = e.touches[0], x = c.clientX - tch[0], y = c.clientY - tch[1]; if (tch[2] === undefined && Math.hypot(x, y) > 10) tch[2] = Math.abs(x) > Math.abs(y) * 1.4; if (tch[2]) { tch[3] = x; hold(x); } }, { passive: true });
  document.addEventListener('touchcancel', () => { tch = null; hold(0); });
  document.addEventListener('touchend', e => { if (!tch) return; const c = e.changedTouches[0], x = c.clientX - tch[0], y = c.clientY - tch[1], was = tch[3]; tch = null; if (was) { hold(0); if (Math.abs(x) <= 56) held().forEach(q => move(q, [{ transform: `translateX(${was * .55}px)` }, { transform: 'none' }], 300, { easing: 'cubic-bezier(.3,1.3,.4,1)' })); } if (Math.abs(x) > 56 && Math.abs(x) > Math.abs(y) * 2) { quiet = Date.now(); step(x < 0 ? 1 : -1); } }, { passive: true });
  const step = dir => S.tab === 'today' ? act('day', dir, document.body) : act('mon', String(dir), document.body);

  let tt; function toast(m) { document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = m; (dlg.open ? dlg : document.body).append(e); clearTimeout(tt); tt = setTimeout(() => e.remove(), 3200); }

  /* ---------- city and slot dialogs ---------- */
  const dlg = $('#dlg');
  const cityRows = q => D.cities.filter(c => !q || (c[0] + ' ' + c[1]).toLowerCase().includes(q)).map(c => `<button data-a="city" data-v="${c[0]}" aria-pressed="${c[0] === S.loc.n[0]}">${S.lang === 'gu' ? c[1] : c[0]}</button>`).join('') || `<p class="soft">${T('Not in the list. Enter it below.', 'યાદીમાં નથી. નીચે લખો.')}</p>`;
  function openCity() {
    dlg.innerHTML = `<div class="head"><h2 id="dlgt">${T('Your city', 'તમારું શહેર')}</h2><button class="btn" data-a="close">${T('Close', 'બંધ')}</button></div><p class="soft" style="margin-bottom:12px">${T('Sunrise decides every tithi and choghadiya, so the city matters.', 'સૂર્યોદય પરથી તિથિ અને ચોઘડિયાં નક્કી થાય, એટલે શહેર સાચું રાખો.')}</p><input class="find" id="cq" type="search" placeholder="${T('Search a city', 'શહેર શોધો')}" aria-label="${T('Search a city', 'શહેર શોધો')}"><div class="cities" id="cl">${cityRows('')}</div>
      <details><summary style="min-height:44px;font-weight:600;cursor:pointer">${T('City not here? Add your own', 'શહેર નથી? જાતે ઉમેરો')}</summary><form id="own" style="margin-top:10px"><label class="fld" for="o-n">${T('Name', 'નામ')}<input id="o-n" required maxlength="40"></label><div class="f2"><label class="fld" for="o-a">${T('Latitude (north is +)', 'અક્ષાંશ')}<input id="o-a" type="number" step="any" min="-65" max="65" required></label><label class="fld" for="o-o">${T('Longitude (east is +)', 'રેખાંશ')}<input id="o-o" type="number" step="any" min="-180" max="180" required></label></div><label class="fld" for="o-z">${T('Time zone', 'ટાઇમ ઝોન')}<select id="o-z">${(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [...new Set(D.cities.map(c => c[4]))]).concat('Asia/Kolkata').filter((x, i, a) => a.indexOf(x) === i).map(z => `<option ${z === S.loc.tz ? 'selected' : ''}>${z}</option>`).join('')}</select></label><button class="btn main">${T('Use this place', 'આ સ્થળ વાપરો')}</button></form></details>
      <div class="head" style="margin:16px 0 0"><b>${T('Clock', 'ઘડિયાળ')}</b>${seg([[0, T('12 hour', '12 કલાક')], [1, T('24 hour', '24 કલાક')]], +S.h24, 'h24')}</div>`; dlg.showModal();
  }
  function setLoc(l) { S.loc = l; keep('loc', l); p = P.place(l); reset(); dlg.close(); draw(); if (!due) warm(); }
  function openSlot(k) { const d = S.dn === today() ? liveDay() : p.day(S.dn), c = d.chog[k], x = D.chog[c.i]; dlg.innerHTML = `<div class="head"><h2 id="dlgt">${t(x)}</h2><button class="btn" data-a="close">${T('Close', 'બંધ')}</button></div><p style="font-size:15px;font-weight:600">${span(c.s, c.e, d.dn)}</p><p style="margin-top:8px">${x[T(3, 4)]}</p>${c.vela ? `<p style="margin-top:8px"><span class="tag" style="margin:0 6px 0 0">${t(D.times[c.vela])}</span> ${D.times[c.vela][T(2, 3)]}</p>` : ''}${c.s < d.rahu[1] - MIN && c.e > d.rahu[0] + MIN ? `<p style="margin-top:8px"><span class="tag" style="margin:0 6px 0 0">${t(D.times.rahu)}</span> ${span(...d.rahu)}</p>` : ''}`; dlg.showModal(); }

  /* ---------- ask the panchang ---------- */
  const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.500 6l6 6-6 6"/></svg>', CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.500h16v11H11l-4.500 3.500v-3.500H4z"/><path d="M8.500 11h.01M12 11h.01M15.500 11h.01"/></svg>';
  const talk = []; let busy = null;
  const fmt = x => { let out = '', ul = false; for (const l of esc(x).split(/\n+/)) { const m = /^\s*(?:[-*•]|\d+[.)])\s+(.*)/.exec(l), b = (m ? m[1] : l.replace(/^#+\s*/, '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); if (!b.trim()) continue; if (m && !ul) out += '<ul>'; if (!m && ul) out += '</ul>'; ul = !!m; out += m ? `<li>${b}</li>` : `<p>${b}</p>`; } return out + (ul ? '</ul>' : ''); };
  const DID = { get_day: ['Day panchang', 'દિવસનું પંચાંગ'], find_muhurat: ['Muhurat dates', 'મુહૂર્તની તારીખો'], find_festival: ['Festival dates', 'તહેવારની તારીખો'], get_shradh: ['Shradh dates', 'શ્રાદ્ધની તારીખો'], get_planets: ['Planet places', 'ગ્રહોનું સ્થાન'], get_eclipses: ['Eclipses', 'ગ્રહણ'], get_sources: ['Sources', 'સ્રોત'] };
  const WHY = { sign_in: ['Please sign in again.', 'ફરી સાઇન ઇન કરો.'], limit: ['You have used all your questions for this month.', 'આ મહિનાના બધા પ્રશ્નો વપરાઈ ગયા.'], ai_busy: ['Too many people are asking right now. Try again in a few minutes.', 'અત્યારે ઘણા લોકો પૂછે છે. થોડી વારે ફરી પૂછો.'], ai_off: ['The helper is switched off right now.', 'સહાયક અત્યારે બંધ છે.'], not_granted: ['Allow this page to use Claude, then ask again.', 'આ પેજને Claude વાપરવા દો, પછી ફરી પૂછો.'], offline: ['No connection. Check your internet and ask again.', 'ઇન્ટરનેટ નથી. તપાસીને ફરી પૂછો.'], refused: ['The helper cannot answer that one. Try asking about a date, festival or muhurat.', 'આનો જવાબ આપી શકાતો નથી. તારીખ, તહેવાર કે મુહૂર્ત વિશે પૂછો.'] };
  const bubble = m => m.role === 'user' ? `<div class="me"><p>${esc(m.content)}</p></div>` : `<div class="ai">${m.tools?.length ? `<p class="did">${T('Checked in the panchang:', 'પંચાંગમાં તપાસ્યું:')} ${[...new Set(m.tools)].map(k => t(DID[k] || [k, k])).join(', ')}</p>` : ''}${m.content ? fmt(m.content) : m.err ? '' : `<p class="wait">${T('Looking it up', 'જોઈ રહ્યા છીએ')}</p>`}${m.err ? `<p class="err">${t(WHY[m.err] || ['That did not work. Please ask again.', 'કામ ન થયું. ફરી પૂછો.'])}</p>` : ''}</div>`;
  function vAsk() {
    const y = P.fromDn(today()).y, tips = [[`Good wedding dates in ${y + 1}?`, `${N(y + 1)}માં લગ્નનાં સારાં મુહૂર્ત?`], ['Is today good to buy a car?', 'આજે ગાડી ખરીદવી સારી?'], ['When is the next Agiyaras?', 'હવે પછીની અગિયારસ ક્યારે?'], ['How do you work out the tithi?', 'તિથિ કેવી રીતે ગણાય છે?']];
    const need = Backend.kind === 'server' && Backend.ai && !Backend.user;
    return `<section class="band ask"><div class="wrap"><div class="head"><h1 class="pg">${T('Ask the panchang', 'પંચાંગને પૂછો')}</h1>${talk.length ? `<button class="btn" data-a="fresh">${T('Start again', 'નવી વાત')}</button>` : ''}</div>
      <p class="soft lead">${T('Ask in Gujarati or English. Every date comes from this app’s own calculation. The words are written by AI, so check big decisions with your pandit.', 'ગુજરાતી કે અંગ્રેજીમાં પૂછો. દરેક તારીખ આ ઍપની પોતાની ગણતરીમાંથી આવે છે. શબ્દો AI લખે છે, એટલે મોટા નિર્ણય ગોર મહારાજને પૂછીને લેવા.')}</p>
      ${!Backend.ai ? `<p class="empty">${T('The helper is not connected here. Everything else in the app works without it.', 'સહાયક અહીં જોડાયેલ નથી. બાકીની ઍપ તેના વગર ચાલે છે.')}</p>` : need ? `<p class="empty">${T('Sign in to ask. You get free questions every month.', 'પૂછવા માટે સાઇન ઇન કરો. દર મહિને મફત પ્રશ્નો મળે છે.')}</p><button class="btn main" data-a="account">${T('Sign in', 'સાઇન ઇન')}</button>` : `
      <div class="thread" id="thread" aria-live="polite" aria-busy="${!!busy}">${talk.map(bubble).join('')}</div>
      ${talk.length ? '' : `<div class="tips">${tips.map(x => `<button data-a="tip" data-v="${esc(t(x))}">${t(x)}</button>`).join('')}</div>`}
      <form id="askf"><label class="vh" for="ask-q">${T('Your question', 'તમારો પ્રશ્ન')}</label><input id="ask-q" maxlength="800" autocomplete="off" enterkeyhint="send" placeholder="${T('Type your question', 'તમારો પ્રશ્ન લખો')}"><button class="go" aria-label="${busy ? T('Stop', 'રોકો') : T('Ask', 'પૂછો')}">${busy ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>' : SEND}</button></form>
      <p class="soft" id="left">${leftLine()}</p>`}</div></section>`;
  }
  const leftLine = () => Backend.left == null ? '' : T(`${Backend.left} questions left this month`, `આ મહિને ${N(Backend.left)} પ્રશ્નો બાકી`);
  async function ask(q) {
    if (busy) return busy.abort(); q = q.trim(); if (!q) return; const c = busy = new AbortController(), history = talk.filter(m => m.content && !m.err).slice(-12).map(({ role, content }) => ({ role, content })), m = { role: 'assistant', content: '', tools: [] };
    while (history.length && history[0].role !== 'user') history.shift(); for (let i = history.length - 1; i > 0; i--) if (history[i].role === history[i - 1].role) history.splice(i - 1, 1); if (history.length && history[history.length - 1].role === 'user') history.pop();
    talk.push({ role: 'user', content: q }, m); draw(true); $('.ask .me:nth-last-child(2)')?.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
    const show = () => { const e = $('#thread')?.lastElementChild; if (e && talk[talk.length - 1] === m) e.outerHTML = bubble(m); };
    try { m.content = await Backend.ask({ question: q, history, place: S.loc, lang: S.lang, signal: c.signal, onText: x => { m.content = x; show(); }, onTool: k => { m.tools.push(k); show(); } }) || m.content; if (!m.content) m.err = 'error'; }
    catch (e) { if (e.name !== 'AbortError') m.err = e.code || 'error'; else if (!m.content) talk.splice(-2); }
    if (busy === c) busy = null; if (S.tab === 'ask') { const v = $('#ask-q')?.value || ''; draw(true); if ($('#ask-q')) { $('#ask-q').value = v; $('#ask-q').focus({ preventScroll: true }); } }
  }
  function fab() { let e = $('#fab'); const bar = $('#askbar'); if (bar) bar.hidden = !Backend.ai; if (!Backend.ai || S.tab === 'ask' || S.tab === 'today') return e?.remove(); if (!e) { e = document.createElement('a'); e.id = 'fab'; e.href = '#ask'; document.body.append(e); } e.innerHTML = `${CHAT}<span>${T('Ask', 'પૂછો')}</span>`; e.setAttribute('aria-label', T('Ask the panchang', 'પંચાંગને પૂછો')); }

  /* ---------- account ---------- */
  function openAccount(mail) {
    const u = Backend.user, h = u ? T('Your account', 'તમારું એકાઉન્ટ') : mail ? T('Enter the code', 'કોડ લખો') : T('Sign in', 'સાઇન ઇન');
    dlg.innerHTML = `<div class="head"><h2 id="dlgt">${h}</h2><button class="btn" data-a="close">${T('Close', 'બંધ')}</button></div>${u ? `<p>${esc(u.email)}</p><p class="soft" style="margin:4px 0 16px">${leftLine()}</p><button class="btn main" data-a="out">${T('Sign out', 'સાઇન આઉટ')}</button>
      <details style="margin-top:18px"><summary style="min-height:44px;font-weight:600;cursor:pointer">${T('Delete account', 'એકાઉન્ટ કાઢી નાખો')}</summary><p style="margin-bottom:10px">${T('This removes your family list and your questions from our database. It cannot be undone.', 'તમારી પરિવારની યાદી અને પ્રશ્નો અમારા ડેટાબેઝમાંથી નીકળી જશે. પાછું લાવી શકાશે નહીં.')}</p><button class="btn" data-a="erase">${T('Delete everything', 'બધું કાઢી નાખો')}</button></details>`
      : mail ? `<form id="codef" data-mail="${esc(mail)}"><p class="soft" style="margin-bottom:12px">${T(`We sent a code to ${esc(mail)}.`, `${esc(mail)} પર કોડ મોકલ્યો છે.`)}</p><label class="fld" for="s-code">${T('Code', 'કોડ')}<input id="s-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><button class="btn main" style="min-height:50px">${T('Sign in', 'સાઇન ઇન')}</button></form>`
      : `<form id="mailf"><p class="soft" style="margin-bottom:12px">${T('No password. We email you a code.', 'પાસવર્ડની જરૂર નથી. ઇમેઇલ પર કોડ આવશે.')}</p><label class="fld" for="s-mail">${T('Email', 'ઇમેઇલ')}<input id="s-mail" type="email" autocomplete="email" required maxlength="200"></label><button class="btn main" style="min-height:50px">${T('Send me a code', 'કોડ મોકલો')}</button></form>`}`;
    if (!dlg.open) dlg.showModal();
  }
  const authErr = e => toast(e.code === 'slow_down' ? T('Please wait a minute and try again.', 'એક મિનિટ પછી ફરી કરો.') : e.code === 'refused' ? T('That code or email did not work. Check it and try again.', 'કોડ કે ઇમેઇલ બરાબર નથી. તપાસીને ફરી કરો.') : t(WHY.offline));
  const leave = () => { store = null; wait.clear(); S.fam = []; keep('fam', []); talk.length = 0; busy?.abort(); dlg.close(); draw(true); };

  /* ---------- sources ---------- */
  function vScience() {
    const Q = SOURCES, card = x => `<li><h3><a href="${x.url}" target="_blank" rel="noopener">${t(x.n)}</a></h3><p class="soft">${esc(x.by)}</p><p>${t(x.d)}</p><p class="soft">${esc(x.licence)}</p></li>`;
    return `<section class="band"><div class="wrap"><h1 class="pg">${T('Sources and science', 'સ્રોત અને ગણતરી')}</h1><p class="lead soft">${T('The app does not copy dates from another panchang. Its Sun, Moon and lagna positions agree with the Swiss Ephemeris, a separate professional tool, from 1800 to 2200. It works them out from the Sun and Moon for your city, on your own phone.', 'ઍપ બીજા પંચાંગની તારીખો ઉતારતી નથી. તમારા શહેર માટે સૂર્ય અને ચંદ્ર પરથી તમારા ફોનમાં જ ગણે છે.')}</p>
      <div class="how">${Q.how.map(x => `<details><summary>${t(x.n)}</summary><p>${t(x.d)}</p>${[['calc', T('Worked out with', 'ગણતરી')], ['text', T('Book to check it against', 'ચકાસવા માટેનો ગ્રંથ')]].map(([r, l]) => { const L = x.src.map(k => Q.list.find(s => s.id === k)).filter(s => s.role === r); return L.length ? `<p class="soft">${l}: ${L.map(s => t(s.n)).join(', ')}</p>` : ''; }).join('')}</details>`).join('')}</div></div></section>
      <section class="band tint"><div class="wrap"><h2>${T('What the numbers use', 'ગણતરીનો આધાર')}</h2><ul class="src">${Q.list.filter(x => x.role === 'calc').map(card).join('')}</ul></div></section>
      <section class="band"><div class="wrap"><h2>${T('Books for the rules', 'નિયમોના ગ્રંથ')}</h2><p class="lead soft">${T('These are the standard texts on festival and muhurat rules. The app’s rules have not been checked against them line by line yet.', 'તહેવાર અને મુહૂર્તના નિયમોના આ મુખ્ય ગ્રંથો છે. ઍપના નિયમો હજી તેમની સાથે લીટી પ્રમાણે ચકાસાયા નથી.')}</p><ul class="src">${Q.list.filter(x => x.role === 'text').map(card).join('')}</ul></div></section>
      <section class="band tint"><div class="wrap"><h2>${T('Reviewed by a pandit', 'પંડિત દ્વારા ચકાસણી')}</h2><p class="lead">${Q.review.by ? `${esc(Q.review.by)}, ${esc(Q.review.on)}` : T('Not yet. Until then, confirm weddings, vastu, janoi and Shradh with your own pandit.', 'હજી બાકી છે. ત્યાં સુધી લગ્ન, વાસ્તુ, જનોઈ અને શ્રાદ્ધ માટે તમારા ગોર મહારાજને પૂછી લેવું.')}</p>
      <h2 style="margin-top:32px">${T('Your data', 'તમારી માહિતી')}</h2><p class="lead">${T('We do not sell it and we show no ads.', 'અમે તેને વેચતા નથી અને જાહેરાત બતાવતા નથી.')} <a href="#privacy">${T('Read the privacy policy', 'ગોપનીયતા નીતિ વાંચો')}</a></p></div></section>`;
  }
  function vLegal(k) {
    const srv = Backend.kind === 'server', web = Backend.kind === 'web', priv = k === 'privacy', who = LEGAL.owner || LEGAL.email ? `${esc(LEGAL.owner || '')}${LEGAL.email ? `<br><a href="mailto:${esc(LEGAL.email)}">${esc(LEGAL.email)}</a>` : ''}` : T('The owner’s name and email will be added here before launch.', 'લૉન્ચ પહેલાં માલિકનું નામ અને ઇમેઇલ અહીં ઉમેરાશે.');
    return `<section class="band legal"><div class="wrap"><h1 class="pg">${priv ? T('Privacy policy', 'ગોપનીયતા નીતિ') : T('Terms of use', 'વાપરવાની શરતો')}</h1><p class="soft">${T('Last updated', 'છેલ્લો ફેરફાર')}: ${t(LEGAL.date)}</p>
      ${LEGAL[k](srv, web && Backend.accounts ? 'accounts' : web).map(([h, ps]) => `<h2>${t(h)}</h2>${ps.map(x => `<p>${t(x)}</p>`).join('')}`).join('')}
      ${priv ? `<p><a href="${web ? 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement' : 'https://www.anthropic.com/legal/privacy'}" target="_blank" rel="noopener">${web ? T('GitHub’s privacy policy', 'GitHubની ગોપનીયતા નીતિ') : T('Anthropic’s privacy policy', 'Anthropicની ગોપનીયતા નીતિ')}</a></p>` : ''}
      <h3>${T('Contact', 'સંપર્ક')}</h3><p>${who}</p>
      ${priv ? `<details class="wipe"><summary>${T('Delete my data', 'મારી માહિતી કાઢી નાખો')}</summary><p>${T('This removes your family list, city and settings. It cannot be undone.', 'તમારી પરિવારની યાદી, શહેર અને સેટિંગ નીકળી જશે. પાછું લાવી શકાશે નહીં.')}</p><button class="btn main" data-a="wipe">${T('Delete everything', 'બધું કાઢી નાખો')}</button></details>` : ''}
      <p><a href="#${priv ? 'terms' : 'privacy'}">${priv ? T('Terms of use', 'વાપરવાની શરતો') : T('Privacy policy', 'ગોપનીયતા નીતિ')}</a></p></div></section>`;
  }
  /* ---------- date finder ---------- */
  const opts = (l, v) => l.map(([k, n]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${n}</option>`).join('');
  function foundTithi() {
    const q = S.find, l = Kundli.find(p, q.vs, q.m, q.ti), g = q.vs - (q.m >= 7 ? 57 : 56), near = []; for (let k = -5; k <= 10; k++) if (k) for (const x of Kundli.find(p, q.vs + k, q.m, q.ti)) near.push({ ...x, vs: q.vs + k });
    return `<div class="res">${l.length ? l.map(x => `<p>${T('That is', 'તે દિવસ છે')}${x.adhik ? T(' (Adhik month)', ' (અધિક માસ)') : ''}</p><strong>${long(x.dn)}</strong><p>${T('The tithi runs', 'તિથિનો સમય')} ${span(x.s, x.e, x.dn)}</p><button class="btn" data-a="open" data-v="${x.dn}" style="margin:12px 0">${T('Open this day', 'આ દિવસ જુઓ')}</button>`).join('') : `<p>${T('That year has no such tithi. The month was dropped that year.', 'તે વર્ષે આ તિથિ નથી. તે મહિનો ક્ષય હતો.')}</p>`}</div>
      <div><h2 style="font-size:16px;margin-bottom:10px">${T('Same tithi in other years', 'બીજા વર્ષોમાં આ તિથિ')}</h2><ul>${near.map(x => `<li class="row"><b>${T('Samvat', 'સંવત')} ${N(x.vs)}${x.adhik ? T(', Adhik', ', અધિક') : ''}</b><span class="t">${dm(x.dn)} ${N(P.fromDn(x.dn).y)}, ${t(D.dshort[P.fromDn(x.dn).w])}</span></li>`).join('')}</ul></div>`;
  }
  function vFind() {
    const n = p.sun(today()); S.find ||= { vs: n.vs, m: n.mo.m, ti: n.ti }; const q = S.find, order = [7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6];
    return `<section class="band"><div class="wrap"><h1 class="pg">${T('Tithi to date', 'તિથિથી તારીખ')}</h1><p class="lead soft">${T('Know the tithi but not the date? Pick it here. Works from 1800 to 2199.', 'તિથિ ખબર છે પણ તારીખ નથી? અહીં પસંદ કરો. 1800 થી 2199 સુધી.')}</p>
      <form id="findf" class="f3"><label class="fld" for="t-vs">${T('Vikram Samvat year', 'વિક્રમ સંવત')}<input id="t-vs" type="number" inputmode="numeric" min="1857" max="2255" value="${q.vs}"></label><label class="fld" for="t-m">${T('Month', 'મહિનો')}<select id="t-m">${opts(order.map(k => [k, t(D.months[k])]), q.m)}</select></label><label class="fld" for="t-ti">${T('Tithi', 'તિથિ')}<select id="t-ti">${opts(Array.from({ length: 30 }, (_, k) => [k, tithi(k)]), q.ti)}</select></label></form>
      <p class="soft" style="margin:10px 0 22px">${T('Have the English date instead? The Family page gives its tithi.', 'અંગ્રેજી તારીખ ખબર છે? પરિવારના પેજ પર તેની તિથિ મળશે.')} <a class="ln" href="#family">${T('Open Family', 'પરિવાર ખોલો')}</a></p><div class="two" id="fout">${foundTithi()}</div></div></section>`;
  }

  /* ---------- kundli and matching ---------- */
  const SH = { Sun: ['Su', 'સૂ'], Moon: ['Mo', 'ચં'], Mars: ['Ma', 'મં'], Mercury: ['Me', 'બુ'], Jupiter: ['Ju', 'ગુ'], Venus: ['Ve', 'શુ'], Saturn: ['Sa', 'શ'], Rahu: ['Ra', 'રા'], Ketu: ['Ke', 'કે'] };
  const HP = [[200, 95], [100, 42], [42, 100], [100, 200], [42, 300], [100, 358], [200, 305], [300, 358], [358, 300], [300, 200], [358, 100], [300, 42]];
  function diamond(first, put, name) {
    return `<svg class="kun" viewBox="-4 -4 408 408" role="img" aria-label="${name}"><rect width="400" height="400" fill="var(--bg)" stroke="var(--kum)" stroke-width="4"/><path d="M0 0L400 400M400 0L0 400M200 0L400 200L200 400L0 200Z" fill="none" stroke="var(--kum)" stroke-width="3"/>${HP.map(([x, y], h) => { const l = put[h], w = [2, 4, 8, 10].includes(h) ? 2 : 3, rows = []; for (let i = 0; i < l.length; i += w) rows.push(l.slice(i, i + w).join(' ')); return `<text x="${x}" y="${y - rows.length * 10 + 4}" class="sg">${N((first + h) % 12 + 1)}</text>${rows.map((r, i) => `<text x="${x}" y="${y - rows.length * 10 + 24 + i * 20}" class="gr">${r}</text>`).join('')}`; }).join('')}</svg>`;
  }
  const kPlace = c => { const x = D.cities.find(y => y[0] === c); return x ? cityLoc(x) : S.loc; };
  const kValid = f => valid(f) && /^\d\d:\d\d$/.test(f.time || '');
  function kCalc(f) { const L = kPlace(f.city), q = P.place(L), [y, m, d] = f.date.split('-').map(Number), [h, i] = f.time.split(':').map(Number), at = P.wall(P.toDn(y, m, d), h, i, L.tz); return { L, q, at, c: Kundli.chart(at, q) }; }
  function kForm(id, f, title) {
    const cs = [...D.cities].sort((a, b) => t(a) < t(b) ? -1 : 1).map(c => [c[0], t(c)]); if (!D.cities.some(c => c[0] === S.loc.n[0])) cs.unshift(['', esc(t(S.loc.n))]);
    return `<fieldset class="kf"><legend>${title}</legend><div class="f3"><label class="fld" for="${id}-d">${T('Birth date', 'જન્મ તારીખ')}<input id="${id}-d" type="date" min="1800-01-01" max="2199-12-31" value="${esc(f.date)}"></label><label class="fld" for="${id}-t">${T('Birth time', 'જન્મ સમય')}<input id="${id}-t" type="time" value="${esc(f.time)}"></label><label class="fld" for="${id}-c">${T('Birth city', 'જન્મ સ્થળ')}<select id="${id}-c">${opts(cs, f.city)}</select></label></div></fieldset>`;
  }
  const here = () => D.cities.some(c => c[0] === S.loc.n[0]) ? S.loc.n[0] : '';
  const deg = x => N(`${Math.floor(x)}°${String(Math.floor(x % 1 * 60)).padStart(2, '0')}′`), yr = ms => { const d = P.fromDn(P.dnOf(ms, S.loc.tz)); return `${t(D.gmonths[d.m - 1])} ${N(d.y)}`; };
  function kOut() {
    const f = S.kun; if (!kValid(f)) return `<div class="ghost">${diamond(0, Array.from({ length: 12 }, () => []), '').replace('role="img" aria-label=""', 'aria-hidden="true"')}<p class="empty">${T('Enter the birth date and time to see the chart. A few minutes can change the lagna, so use the time on the birth record.', 'જન્મની તારીખ અને સમય લખો. થોડી મિનિટમાં લગ્ન બદલાઈ શકે, એટલે જન્મના દાખલાનો સમય લખો.')}</p></div>`;
    const { c, at, L } = kCalc(f), put = Array.from({ length: 12 }, () => []), nav = Array.from({ length: 12 }, () => []); for (const g of c.g) { put[g.house - 1].push(t(SH[g.b])); nav[P.mod(g.nav - c.lagna.nav, 12)].push(t(SH[g.b])); }
    const M = c.moon, d9 = S.kv === 'd9', n = now(), let1 = D[T('akshEn', 'aksh')][M.nak][M.pada - 1], soon = Kundli.lagna(at - 4 * MIN, L), late = Kundli.lagna(at + 4 * MIN, L), edge = Math.floor(soon / 30) !== Math.floor(late / 30);
    return `<div class="two"><div><div class="head"><h2>${d9 ? T('Navamsa', 'નવમાંશ') : T('Birth chart', 'જન્મ કુંડળી')}</h2>${seg([['d1', T('Birth chart', 'જન્મ')], ['d9', T('Navamsa', 'નવમાંશ')]], d9 ? 'd9' : 'd1', 'kv')}</div>${diamond(d9 ? c.lagna.nav : c.lagna.sign, d9 ? nav : put, T('Kundli with 12 houses. The list beside it says the same in words.', '12 ભાવની કુંડળી. બાજુની યાદીમાં વિગત છે.'))}<p class="soft" style="margin-top:8px">${T('Numbers are rashis. The top middle box is the lagna.', 'આંકડા રાશિના છે. ઉપરનું વચ્ચેનું ખાનું લગ્ન છે.')}</p></div>
      <div><div class="res"><p>${T('Lagna', 'લગ્ન')}</p><strong>${t(D.rashi[c.lagna.sign])}</strong><ul style="margin-top:10px"><li class="row"><b>${T('Janma rashi', 'જન્મ રાશિ')}</b><span class="t">${t(D.rashi[M.sign])}</span></li><li class="row"><b>${T('Nakshatra', 'નક્ષત્ર')}</b><span class="t">${t(D.nak[M.nak])}, ${T('part', 'ચરણ')} ${N(M.pada)}</span></li><li class="row"><b>${T('Name letter', 'નામનો અક્ષર')}</b><span class="t">${let1}</span></li><li class="row"><b>${T('Mangal', 'મંગળ')}</b><span class="t">${T(`House ${c.g[2].house}`, `${N(c.g[2].house)}મો ભાવ`)}</span><small>${c.mangal ? T('Many families call this Mangal dosh. Rules differ and it can cancel. Ask a pandit before you worry.', 'ઘણા તેને મંગળ દોષ કહે છે. નિયમ જુદા હોય છે અને દોષ રદ પણ થાય. ચિંતા કરતા પહેલાં પંડિતને પૂછો.') : T('Not a Mangal dosh house.', 'મંગળ દોષનો ભાવ નથી.')}</small></li></ul></div>
      ${edge ? `<p class="note">${T('The lagna changes within 4 minutes of this time. Check the birth time again.', 'આ સમયની 4 મિનિટમાં લગ્ન બદલાય છે. જન્મ સમય ફરી તપાસો.')}</p>` : ''}${Backend.ai ? `<button class="btn main" data-a="names" data-v="${esc(D.akshEn[M.nak][M.pada - 1])}|${esc(D.aksh[M.nak][M.pada - 1])}" style="margin-top:16px">${T(`Suggest names with ${let1}`, `${let1} પરથી નામ સૂચવો`)}</button>` : ''}</div></div>
      <div class="two" style="margin-top:36px"><div><h2 style="font-size:16px">${T('Where each graha is', 'ગ્રહોનું સ્થાન')}</h2><ul style="margin-top:10px">${c.g.map(g => `<li class="row"><b>${t(D.graha[g.b])}${g.retro ? `<span class="tag">${T('Vakri', 'વક્રી')}</span>` : ''}</b><span class="t">${t(D.rashi[g.sign])} ${deg(g.deg)}</span><small>${t(D.nak[g.nak])}, ${T(`house ${g.house}`, `${N(g.house)}મો ભાવ`)}</small></li>`).join('')}</ul></div>
      <div><h2 style="font-size:16px">${T('Mahadasha', 'મહાદશા')}</h2><ul style="margin-top:10px">${c.dasha.map(x => { const on = x.s <= n && x.e > n; return `<li class="row ${on ? 'on' : ''}"><b>${t(D.graha[x.b])}${on ? `<span class="tag g">${T('Now', 'અત્યારે')}</span>` : ''}</b><span class="t">${yr(x.s)} ${T('to', 'થી')} ${yr(x.e)}</span></li>`; }).join('')}</ul><p class="soft" style="margin-top:10px">${T('Vimshottari, with years of 365.25 days.', 'વિંશોત્તરી, 365.25 દિવસનું વર્ષ.')}</p></div></div>`;
  }
  const KD = () => ({ date: '', time: '', city: here() });
  const vKun = () => { S.kun ||= KD(); return `<section class="band"><div class="wrap"><h1 class="pg">${T('Janma kundli', 'જન્મ કુંડળી')}</h1><p class="lead soft">${T('Lagna, rashi, grahas and mahadasha. Nothing you type here is saved or sent.', 'લગ્ન, રાશિ, ગ્રહ અને મહાદશા. અહીં લખેલું કંઈ સચવાતું કે મોકલાતું નથી.')}</p><form id="kf">${kForm('k', S.kun, T('Birth details', 'જન્મની વિગત'))}</form><div id="kout" style="margin-top:28px">${kOut()}</div><p style="margin-top:28px"><a class="ln" href="#milan">${T('Match two kundlis for marriage', 'લગ્ન માટે બે કુંડળી મેળવો')}</a></p></div></section>`; };
  const KUTA = { varna: ['Varna', 'વર્ણ', 'Outlook', 'સ્વભાવનો મેળ'], vashya: ['Vashya', 'વશ્ય', 'Pull towards each other', 'એકબીજા પ્રત્યે ખેંચાણ'], tara: ['Tara', 'તારા', 'Wellbeing', 'સુખાકારી'], yoni: ['Yoni', 'યોનિ', 'Closeness', 'નિકટતા'], maitri: ['Graha maitri', 'ગ્રહ મૈત્રી', 'Friendship', 'મિત્રતા'], gana: ['Gana', 'ગણ', 'Temperament', 'પ્રકૃતિ'], bhakoot: ['Bhakoot', 'ભકૂટ', 'Family life', 'કૌટુંબિક જીવન'], nadi: ['Nadi', 'નાડી', 'Health and children', 'આરોગ્ય અને સંતાન'] };
  // 36 beads, one for each point
  const beads = n => `<svg class="beads" viewBox="-110 -110 220 220" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<circle cx="${(92 * Math.sin(i * Math.PI / 18)).toFixed(1)}" cy="${(-92 * Math.cos(i * Math.PI / 18)).toFixed(1)}" r="6.500" class="${i + 1 <= n ? 'on' : i + .5 <= n ? 'on hf' : ''}" style="--i:${i}"/>`).join('')}<text text-anchor="middle" dominant-baseline="central" y="4">${n == null ? N(36) : N(n)}</text></svg>`;
  function mOut() {
    const [a, b] = S.mil; if (!kValid(a) || !kValid(b)) return `<div class="ghost">${beads(null)}<p class="empty">${T('Enter both birth dates and times to see the score out of 36.', '36માંથી ગુણ જોવા બંનેની જન્મ તારીખ અને સમય લખો.')}</p></div>`;
    const x = kCalc(a).c, y = kCalc(b).c, r = Kundli.milan(x.moon, y.moon), z = id => !r.k.find(k => k.id === id).got, who = (n, c) => `<li class="row"><b>${n}</b><span class="t">${t(D.rashi[c.moon.sign])}, ${t(D.nak[c.moon.nak])}</span><small>${c.mangal ? T(`Mangal in house ${c.mangal}`, `મંગળ ${N(c.mangal)}મા ભાવમાં`) : T('No Mangal dosh', 'મંગળ દોષ નથી')}</small></li>`;
    return `<div class="two"><div class="res">${beads(r.total)}<p>${T('Guna that match', 'મળતા ગુણ')}</p><strong>${N(r.total)} / ${N(36)}</strong><p>${r.total >= 18 ? T('Tradition looks for 18 or more. This pair has it.', 'પરંપરા પ્રમાણે 18 કે વધુ ગુણ જોઈએ. અહીં છે.') : T('Tradition looks for 18 or more. This pair has less.', 'પરંપરા પ્રમાણે 18 કે વધુ ગુણ જોઈએ. અહીં ઓછા છે.')}</p><ul style="margin-top:12px">${who(T('Boy', 'વર'), x)}${who(T('Girl', 'કન્યા'), y)}</ul></div>
      <div><ul>${r.k.map(k => `<li class="row"><b>${t(KUTA[k.id])}</b><span class="t">${N(k.got)} / ${N(k.max)}</span><small>${KUTA[k.id][T(2, 3)]}</small><i class="gb"><i style="width:${k.got / k.max * 100}%"></i></i></li>`).join('')}</ul></div></div>
      <div class="note">${z('nadi') ? `<p>${T('Same nadi gives 0. Families often ask a pandit about this one, as there are exceptions.', 'એક જ નાડી હોય તો 0 ગુણ. તેમાં અપવાદ હોય છે, એટલે પંડિતને પૂછો.')}</p>` : ''}${!!x.mangal !== !!y.mangal ? `<p>${T('Mangal dosh shows in one chart only. Ask a pandit to check it.', 'મંગળ દોષ એક જ કુંડળીમાં છે. પંડિત પાસે તપાસ કરાવો.')}</p>` : ''}<p>${T('A score is a tradition, not a verdict on two people. Books also differ by a point or two on Vashya, Yoni and Gana.', 'ગુણ એ પરંપરા છે, બે વ્યક્તિ વિશેનો ચુકાદો નથી. વશ્ય, યોનિ અને ગણમાં ગ્રંથો વચ્ચે એક બે ગુણનો ફેર હોય છે.')}</p></div>`;
  }
  const vMil = () => { S.mil ||= [KD(), KD()]; return `<section class="band"><div class="wrap"><h1 class="pg">${T('Kundli matching', 'કુંડળી મેળાપક')}</h1><p class="lead soft">${T('Eight checks, 36 points. Nothing you type here is saved or sent.', 'આઠ કૂટ, 36 ગુણ. અહીં લખેલું કંઈ સચવાતું કે મોકલાતું નથી.')}</p><form id="mf">${kForm('a', S.mil[0], T('Boy', 'વર'))}${kForm('b', S.mil[1], T('Girl', 'કન્યા'))}</form><div id="mout" style="margin-top:28px">${mOut()}</div><p style="margin-top:28px"><a class="ln" href="#kundli">${T('See one full kundli', 'એક પૂરી કુંડળી જુઓ')}</a></p></div></section>`; };
  const readK = id => ({ date: $(`#${id}-d`).value, time: $(`#${id}-t`).value, city: $(`#${id}-c`).value });
  // the chart draws itself once, when the details are complete
  function reveal(k, h) { const e = $(k), was = !!e.querySelector('.ghost'); e.innerHTML = h; e.classList.toggle('go1', was && !e.querySelector('.ghost')); }
  function typed(i) {
    if (/^t-/.test(i)) { const vs = +$('#t-vs').value; if (vs >= 1857 && vs <= 2255) { S.find = { vs, m: +$('#t-m').value, ti: +$('#t-ti').value }; $('#fout').innerHTML = foundTithi(); } }
    else if (/^k-[dtc]$/.test(i)) { S.kun = readK('k'); reveal('#kout', kOut()); } else if (/^[ab]-[dtc]$/.test(i)) { S.mil = [readK('a'), readK('b')]; reveal('#mout', mOut()); }
  }

  /* ---------- share card ---------- */
  let wish = load('wish', ''), cardAt = 0;
  async function card(dn) {
    const d = p.day(dn), c = document.createElement('canvas'), x = c.getContext('2d'), W = 1080, H = 1350, fest = evOn(dn).filter(e => ['big', 'fest', 'agiyaras', 'punam'].includes(e.c)).map(e => t(e.n).replace(/\s*\(.*?\)/g, '')), z = s => s.replace(/<[^>]+>/g, ''), all = fest.join('') + gdate(d) + long(dn) + 'અઆ Aa 0૦' + wish;
    await Promise.all([document.fonts.load('800 80px Inter', all), document.fonts.load('800 80px "Anek Gujarati"', all), document.fonts.load('600 40px "Anek Gujarati"', all + t(S.loc.n))]).catch(() => { });
    c.width = W; c.height = H; x.fillStyle = '#c40f3e'; x.fillRect(0, 0, W, H);
    for (let k = 0; k < 13; k++) { const r = 210 + k * 62, n = 30 + k * 9; for (let j = 0; j < n; j++) { const a = (j + k % 2 / 2) / n * 2 * Math.PI; if (360 - r * Math.cos(a) > 450) continue; x.beginPath(); x.arc(540 + r * Math.sin(a), 360 - r * Math.cos(a), k % 3 === 2 ? 9 : 5, 0, 7); if (k % 3 === 2) { x.strokeStyle = '#ffb51f88'; x.lineWidth = 4; x.stroke(); } else { x.fillStyle = '#ff9db455'; x.fill(); } } }
    x.fillStyle = '#ffb51f'; x.fillRect(0, 0, W, 20); for (let k = 0; k < 12; k++) { const u = 45 + k * 90; x.fillStyle = '#1c8f52'; x.beginPath(); x.ellipse(u + 45, 52, 14, 36, 0, 0, 7); x.fill(); for (const [y, r] of [[34, 17], [62, 15], [86, 12]]) { x.fillStyle = '#ff8a00'; x.beginPath(); x.arc(u, y, r, 0, 7); x.fill(); x.fillStyle = '#ffcf4d'; x.beginPath(); x.arc(u, y, r / 2, 0, 7); x.fill(); } }
    const e = P.mod(P.moonT(d.sr) - P.sunT(d.sr), 360), wax = e < 180, k = Math.cos((wax ? e : 360 - e) * Math.PI / 180), R = 120; x.save(); x.translate(540, 290); x.fillStyle = '#1d0526'; x.beginPath(); x.arc(0, 0, 150, 0, 7); x.fill(); x.fillStyle = '#4a1457'; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); if (!wax) x.scale(-1, 1); x.fillStyle = '#fff6da'; x.beginPath(); x.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); x.ellipse(0, 0, Math.max(.01, Math.abs(k) * R), R, 0, Math.PI / 2, -Math.PI / 2, k > 0); x.fill(); x.restore();
    x.textAlign = 'center'; const put = (s, y, size, font, col, max = 960) => { do x.font = font.replace('#', size--); while (x.measureText(s).width > max && size > 20); x.fillStyle = col; x.fillText(s, 540, y); }, DISP = '800 #px Inter,"Anek Gujarati","Noto Sans Gujarati",sans-serif', BODY = '600 #px Inter,"Anek Gujarati","Noto Sans Gujarati",sans-serif';
    const big = fest[0] || gdate(d); put(long(dn), 510, 42, BODY, '#ffe08a'); put(big, 645, 110, DISP, '#fff'); put(fest[0] ? gdate(d) : `${T('Vikram Samvat', 'વિક્રમ સંવત')} ${N(d.vs)}`, 725, 46, BODY, '#ffdce5'); if (fest[1]) put(fest.slice(1, 3).join(T(' and ', ' અને ')), 785, 36, BODY, '#ffe08a');
    x.fillStyle = '#7a0826'; x.beginPath(); x.roundRect ? x.roundRect(60, 830, 960, 270, 40) : x.rect(60, 830, 960, 270); x.fill(); const g = [[T('Sunrise', 'સૂર્યોદય'), z(tm(d.sr))], [T('Sunset', 'સૂર્યાસ્ત'), z(tm(d.ss))], [t(D.times.rahu), z(span(...d.rahu))], [T('Nakshatra', 'નક્ષત્ર'), t(D.nak[p.at(d.naks, d.sr).i])]];
    g.forEach(([a, b], i) => { const u = i % 2 ? 780 : 300, v = 900 + (i > 1 ? 125 : 0); x.font = BODY.replace('#', 30); x.fillStyle = '#ffb9c9'; x.fillText(a, u, v); let q = 42; do x.font = BODY.replace('#', q--); while (x.measureText(b).width > 430); x.fillStyle = '#fff'; x.fillText(b, u, v + 50); });
    if (wish.trim()) put(T(`Warm wishes from ${wish.trim()}`, `${wish.trim()} તરફથી શુભેચ્છા`), 1190, 44, BODY, '#ffe08a'); put(`${T('Tithi ane Tarikh', 'તિથિ અને તારીખ')}, ${t(S.loc.n)}`, 1290, 32, BODY, '#ffdce5'); return c;
  }
  async function openCard() {
    dlg.innerHTML = `<div class="head"><h2 id="dlgt">${T('Card to share', 'શેર કરવાનું કાર્ડ')}</h2><button class="btn" data-a="close">${T('Close', 'બંધ')}</button></div><img id="cimg" class="cimg" alt="${long(S.dn)}, ${gdate(p.day(S.dn))}"><label class="fld" for="c-w">${T('Your name on the card, if you like', 'કાર્ડ પર તમારું નામ, જો લખવું હોય')}<input id="c-w" maxlength="40" value="${esc(wish)}" placeholder="${T('Such as the Patel family', 'જેમ કે પટેલ પરિવાર')}"></label><div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px">${navigator.canShare ? `<button class="btn main" data-a="cshare" hidden id="cs">${T('Share', 'શેર કરો')}</button>` : ''}${window.claude?.use && !dl ? '' : `<button class="btn main" data-a="csave">${T('Save image', 'ફોટો સાચવો')}</button>`}</div><p class="soft" style="margin-top:10px">${T('On a phone you can also press and hold the image.', 'ફોનમાં ફોટો દબાવી રાખીને પણ સાચવી શકાય.')}</p>`;
    dlg.showModal(); await paintCard();
  }
  let cardBlob = null; async function paintCard() { const me = ++cardAt, c = await card(S.dn), b = await new Promise(r => c.toBlob(r, 'image/png')); if (me !== cardAt) return; cardBlob = b; const i = $('#cimg'); if (i) i.src = c.toDataURL('image/png'); const s = $('#cs'); if (s) try { s.hidden = !navigator.canShare({ files: [new File([b], 'a.png', { type: 'image/png' })] }); } catch { } }
  const cardName = () => `tithi-${new Date(S.dn * DAY).toISOString().slice(0, 10)}.png`;
  async function saveFile(filename, data, type) {
    if (window.claude?.use) { if (!dl) return toast(T('Saving files is not available here.', 'અહીં ફાઇલ સાચવી શકાતી નથી.')); try { await dl.save({ filename, data }); } catch { toast(T('The file was not saved.', 'ફાઇલ સચવાઈ નથી.')); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = filename; a.click();
  }

  /* ---------- coming up, and the way to the other tools ---------- */
  function soon() {
    const t0 = today(), y = P.fromDn(t0).y, l = [...F.list(p, y), ...F.list(p, Math.min(2199, y + 1))].filter(x => x.dn > t0), one = f => l.find(f), pick = [...l.filter(x => x.c === 'big').slice(0, 3), one(x => x.c === 'agiyaras'), one(x => x.c === 'punam'), one(x => x.c === 'amas')].filter(Boolean).map(x => ({ dn: x.dn, n: t(x.n), k: x.c === 'amas' ? 'dk' : x.c === 'punam' ? 'mr' : x.c === 'agiyaras' ? 'tq' : 'rd', h: x.c === 'big' ? HUE[artOf(x)] : '', svg: x.c === 'punam' || x.c === 'amas' ? `<svg class="art" viewBox="-38 -38 76 76" aria-hidden="true"><circle r="34" fill="${x.c === 'amas' ? '#4a1457' : '#fff6da'}"/></svg>` : art(x.c === 'agiyaras' ? 'morpankh' : artOf(x)) }));
    for (const f of S.fam.filter(valid)) { const { dn } = next(f); if (dn && dn - t0 <= 30) pick.push({ dn, n: `${esc(f.name)}, ${t(KIND[f.kind] || KIND.birthday)}`, k: 'pn', svg: art(f.kind === 'shradh' ? 'diya' : 'kalash') }); }
    return `<div class="soon" tabindex="0" role="region" aria-label="${T('Coming up, scroll sideways', 'હવે પછી, બાજુ પર સરકાવો')}">${pick.sort((a, b) => a.dn - b.dn).map(x => { const k = x.dn - t0; return `<button class="sc ${x.k}" ${x.h ? `style="background:${x.h}"` : ''} data-a="open" data-v="${x.dn}">${x.svg}<b>${x.n}</b><span>${long(x.dn)}</span><strong>${k === 1 ? T('Tomorrow', 'આવતી કાલે') : `${N(k)} <small>${T('days', 'દિવસ')}</small>`}</strong></button>`; }).join('')}</div>`;
  }
  // everything that is not a daily need, with live details on each tile
  function vMore() {
    const pos = spots(bodies()), who = S.fam.filter(valid).map(f => ({ f, ...next(f) })).filter(x => x.dn).sort((a, b) => a.dn - b.dn)[0], q = p.sun(today());
    const C = { Sun: '#ffb51f', Moon: '#fff6da', Mars: '#ff5a4d', Mercury: '#4fc27d', Jupiter: '#ffd964', Venus: '#ffc4dd', Saturn: '#8fa0ea', Rahu: '#a892a0', Ketu: '#c9bcc3' };
    const orb = `<svg class="orb" viewBox="-160 -160 320 320" aria-hidden="true"><circle r="150" class="o"/><circle r="92" class="o"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${pt(92, A(i * 30))}L${pt(150, A(i * 30))}" class="o"/>`).join('')}${pos.map(x => `<circle class="pp" r="${x.b === 'Sun' || x.b === 'Moon' ? 15 : 11}" fill="${C[x.b]}" style="transform:${put(x)}"/>`).join('')}</svg>`;
    return `<section class="band"><div class="wrap"><h1 class="pg" style="margin-bottom:20px">${T('More panchang tools', 'પંચાંગની વધુ સુવિધા')}</h1><div class="hub">
      <a class="h1t" href="#family"><span><b>${T('Family dates', 'પરિવારની તિથિ')}</b>${who ? T('Next in your family', 'પરિવારમાં હવે પછી') : T('Save birthdays, anniversaries and punyatithi by tithi', 'જન્મદિવસ, લગ્નતિથિ અને પુણ્યતિથિ તિથિ પ્રમાણે સાચવો')}</span>${who ? `<strong>${esc(who.f.name)}</strong><em>${away(who.dn)}, ${dm(who.dn)}</em>` : `<strong>${T('Add your first', 'પહેલી ઉમેરો')}</strong>`}</a>
      <a class="h2t" href="#planets"><span><b>${T('Planets now', 'અત્યારે ગ્રહો')}</b>${T('Rashi changes, Sade Sati and Dhaiya', 'રાશિ પરિવર્તન, સાડાસાતી અને ઢૈયા')}</span>${orb}</a>
      <a class="h3t" href="#kundli"><svg viewBox="-4 -4 108 108" aria-hidden="true"><path d="M0 0H100V100H0ZM0 0L100 100M100 0L0 100M50 0L100 50L50 100L0 50Z"/></svg><span><b>${T('Janma kundli', 'જન્મ કુંડળી')}</b>${T('Lagna, rashi and mahadasha', 'લગ્ન, રાશિ અને મહાદશા')}</span></a>
      <a class="h3t" href="#milan"><svg viewBox="-4 -4 108 108" aria-hidden="true"><circle cx="36" cy="50" r="32"/><circle cx="64" cy="50" r="32"/></svg><span><b>${T('Kundli matching', 'કુંડળી મેળાપક')}</b>${T('Guna milan out of 36', '36માંથી ગુણ મેળવો')}</span></a>
      <a class="h4t" href="#find"><span><b>${T('Tithi to date', 'તિથિથી તારીખ')}</b>${T(`Today is ${mon(q.mo)} ${tithi(q.ti)}. Find the English date of any tithi, 1800 to 2199.`, `આજે ${mon(q.mo)} ${tithi(q.ti)} છે. 1800 થી 2199 સુધીની કોઈ પણ તિથિની તારીખ શોધો.`)}</span></a>
      </div></div></section>`;
  }
  const MORE = { ask: vAsk, science: vScience, privacy: () => vLegal('privacy'), terms: () => vLegal('terms'), find: vFind, kundli: vKun, milan: vMil, planets: vPlan, family: vFam };
  const inMore = k => !!MORE[k];

  /* ---------- drawing the page ---------- */
  const TABS = { today: ['Today', 'આજે', '<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>', vToday], month: ['Month', 'મહિનો', '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 2.800v4M16 2.800v4"/>', vMonth], festivals: ['Festivals', 'તહેવાર', '<path d="M4 13h16c0 4.500-3.500 7-8 7s-8-2.500-8-7zM12 10.500c-2.500-2-2-5 0-8 2 3 2.500 6 0 8z"/>', vFest], muhurat: ['Muhurat', 'મુહૂર્ત', '<circle cx="12" cy="12" r="9"/><path d="M12 6.800V12l3.500 2.200"/>', vMuh], more: ['More', 'વધુ', '<rect x="4" y="4" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="2"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="2"/>', vMore] };
  const TITLE = document.title;
  function draw(stay) {
    const old = spotsNow();
    const h = location.hash.slice(1); S.tab = TABS[h] || MORE[h] ? h : 'today';
    document.documentElement.lang = S.lang; $('#brand').textContent = T('Tithi ane Tarikh', 'તિથિ અને તારીખ'); $('#city span').textContent = t(S.loc.n); $('#city').setAttribute('aria-label', T('City: ', 'શહેર: ') + t(S.loc.n)); $('#lang').textContent = T('ગુજરાતી', 'English');
    $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<a href="#${k}" ${k === S.tab ? 'aria-current="page"' : k === 'more' && inMore(S.tab) ? 'aria-current="true"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${v[2]}</svg>${t(v)}</a>`).join('');
    const y = scrollY; $('#main').innerHTML = (inMore(S.tab) ? `<div class="wrap back"><a href="#more">‹ ${T('More', 'વધુ')}</a></div>` : '') + (MORE[S.tab] || TABS[S.tab][3])(); fab(); if (stay) scrollTo(0, y); tint(); light(); watch(); if (stay && S.tab === 'today' && history.state) mark(history.state.v); queueMicrotask(() => glide(old, stay));
    const H = $('#main h1'), sm = H && H.querySelector('small'); document.title = S.tab === 'today' || !H ? TITLE : `${(sm ? H.textContent.replace(sm.textContent, '').trim() + ', ' + sm.textContent : H.textContent).trim()} | ${T('Tithi ane Tarikh', 'તિથિ અને તારીખ')}`;
    $('#foot').innerHTML = `<p>© ${new Date().getFullYear()} SEO Rise</p><p>${T(`All times are for ${esc(t(S.loc.n))} and use its own sunrise. Lahiri ayanamsha, Amant months, Kartak new year.`, `બધા સમય ${esc(t(S.loc.n))}ના સૂર્યોદય પ્રમાણે છે. લાહિરી અયનાંશ, અમાંત માસ, કારતકથી નવું વર્ષ.`)}</p><p>${T('Panchangs and sampradays can differ by a day. For weddings, vastu, janoi and Shradh, please confirm with your pandit.', 'પંચાંગ અને સંપ્રદાય પ્રમાણે એક દિવસનો ફેર હોઈ શકે. લગ્ન, વાસ્તુ, જનોઈ અને શ્રાદ્ધ માટે ગોર મહારાજને પૂછી લેવું.')} </p><p class="links"><a href="#science">${T('Sources and science', 'સ્રોત અને ગણતરી')}</a><a href="#privacy">${T('Privacy', 'ગોપનીયતા')}</a><a href="#terms">${T('Terms', 'શરતો')}</a></p><svg class="full" role="img" aria-label="Tithi ane Tarikh"><use href="#lgf"/></svg><p class="made"><span>${T('Created with love and devotion by <a href="https://seorise.io" target="_blank" rel="noopener">SEO Rise</a>', '<a href="https://seorise.io" target="_blank" rel="noopener">SEO Rise</a> દ્વારા પ્રેમ અને ભક્તિથી બનાવેલ')}</span></p>`;
  }
  const go = (tab, stay) => { if (location.hash.slice(1) === tab) draw(stay); else location.hash = tab; };
  function act(a, v, el) {
    const again = () => { const k = `[data-a="${a}"][data-v="${v}"]${el.dataset.k ? `[data-k="${el.dataset.k}"]` : ''}`, sx = el.closest('.seg')?.scrollLeft; draw(true); const e = document.querySelector('#main ' + k); if (e) { e.focus({ preventScroll: true }); const s = e.closest('.seg'); if (s && sx) s.scrollLeft = sx; } };
    switch (a) {
      case 'day': S.dn += +v; S.at = null; again(); return turn(+v); case 'now': { const k = Math.sign(today() - S.dn) || 1; S.dn = today(); S.at = null; draw(true); return turn(k); }
      case 'home': mark(); S.src = null; S.dn = today(); S.at = null; if (location.hash.slice(1) !== 'today') location.hash = 'today'; else { draw(true); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); } return;
      case 'pan': { const [k, d] = v.split('|'), e = $('.' + k); return e.scrollBy({ left: d * e.clientWidth * .7, behavior: calm.matches ? 'auto' : 'smooth' }); }
      case 'back': { const h = location.hash, to = S.src; history.back(); return void setTimeout(() => { if (location.hash === h && S.tab === 'today' && to) location.hash = to; }, 400); }
      case 'atnow': S.at = null; paint(); return $('#scr').focus({ preventScroll: true });
      case 'gp': S.pb = v; return plPaint(); case 'play': return play(); case 'pnow': stop(); S.po = 0; return plPaint();
      case 'view': S.view = v; return again(); case 'slot': return openSlot(+v);
      case 'copy': return navigator.clipboard.writeText(plain(S.dn)).then(() => toast(T('Copied. Paste it in WhatsApp.', 'કૉપી થયું. વૉટ્સએપમાં પેસ્ટ કરો.')), () => toast(T('Copy did not work in this browser.', 'આ બ્રાઉઝરમાં કૉપી થયું નહીં.')));
      case 'open': { const same = S.tab === 'today'; if (!same) { mark(v); lift = el.closest('.fr') || el; S.src = S.tab; } S.dn = +v; S.at = null; if (!same) return void (location.hash = 'today'); draw(); scrollTo(0, 0); return enter(); }
      case 'sel': S.sel = +v; again(); return move($('.sheet'), [{ opacity: .4, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 240);
      case 'cal': S.cal = v; S.gm = S.sel; { const d = P.fromDn(S.sel); S.cy = d.y; S.cm = d.m; } return again();
      case 'mon': if (v === '0') { S.sel = S.gm = today(); const d = P.fromDn(S.sel); S.cy = d.y; S.cm = d.m; } else if (S.cal === 'en') { const k = S.cy * 12 + S.cm - 1 + +v; S.cy = Math.floor(k / 12); S.cm = k % 12 + 1; } else { const { a, b } = monthDays(); S.gm = +v > 0 ? b + 1 : a - 2; } again(); return slide($('.grid'), +v || 1);
      case 'ff': S.ff = v; S.fq = ''; return again(); case 'yr': S[el.dataset.k] = Math.max(1800, Math.min(2199, S[el.dataset.k] + +v)); return again();
      case 'card': return openCard(); case 'csave': return cardBlob && saveFile(cardName(), cardBlob); case 'cshare': return cardBlob && navigator.share({ files: [new File([cardBlob], cardName(), { type: 'image/png' })] }).catch(() => { });
      case 'kv': S.kv = v; return again(); case 'names': { const [a, b] = v.split('|'); location.hash = 'ask'; return setTimeout(() => ask(T(`Suggest 10 Gujarati baby names, boys and girls, that start with ${a} (${b}). Give each meaning.`, `${b} અક્ષર પરથી શરૂ થતાં 10 ગુજરાતી નામ સૂચવો, છોકરા અને છોકરી બંને માટે, અર્થ સાથે.`)), 60); }
      case 'fics': return saveFile('family-tithi-reminders.ics', famIcs(), 'text/calendar'); case 'ics': return saveIcs(); case 'occ': { const old = $('.datto .lf')?.cloneNode(true); S.occ = v; keep('occ', v); again(); tear(old); } return $('.yearbar')?.classList.add('grow'); case 'best': S.best = v === '1'; return again();
      case 'wipe': el.disabled = true; return wipe().then(() => location.reload(), () => { el.disabled = false; toast(T('Not deleted. Please try again.', 'કાઢી શકાયું નહીં. ફરી કરો.')); });
      case 'del': wait.delete(v); S.fam = S.fam.filter(x => x.id !== v); keep('fam', S.fam); if (store) store.doc(v).delete().catch(() => { }); return draw(true);
      case 'city': return setLoc(cityLoc(D.cities.find(c => c[0] === v))); case 'close': return dlg.close();
      case 'tip': return ask(v); case 'fresh': talk.length = 0; Backend.newChat(); busy?.abort(); return draw(true);
      case 'account': return openAccount(); case 'out': Backend.signOut(); return leave(); case 'erase': el.disabled = true; return Backend.erase().then(() => { leave(); toast(T('Your account is deleted.', 'તમારું એકાઉન્ટ કાઢી નાખ્યું.')); }, () => { el.disabled = false; toast(T('Not deleted. Please try again.', 'કાઢી શકાયું નહીં. ફરી કરો.')); });
      case 'h24': S.h24 = v === '1'; keep('h24', S.h24); dlg.close(); return draw(true);
    }
  }
  document.addEventListener('click', e => { if (Date.now() - quiet < 350 && e.target.closest('.dial,.grid,#hero')) return; const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b.dataset.v, b); else if (e.target === dlg) dlg.close(); });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.slot')) { e.preventDefault(); openSlot(+e.target.dataset.v); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.gp')) { e.preventDefault(); act('gp', e.target.dataset.v, e.target); } else if (/^Arrow(Left|Right)$/.test(e.key) && !dlg.open && !e.ctrlKey && !e.metaKey && !e.altKey && ['today', 'month'].includes(S.tab) && !e.target.closest?.('input,select,textarea,.seg')) step(e.key === 'ArrowRight' ? 1 : -1); });
  $('#city').onclick = openCity; $('#lang').onclick = () => { S.lang = S.lang === 'gu' ? 'en' : 'gu'; keep('lang', S.lang); draw(true); };
  const readForm = () => S.draft = { kind: $('#f-kind').value, date: $('#f-date').value, time: $('#f-time').value, name: $('#f-name').value };
  document.addEventListener('input', e => { const i = e.target.id; if (i === 'scr') seek(heroDay().sr + +e.target.value * MIN, true); else if (i === 'psl') { stop(); S.po = +e.target.value; plPaint(); } else if (/^([tkab])-/.test(i)) typed(i); else if (i === 'c-w') { wish = e.target.value; keep('wish', wish); paintCard(); } else if (i === 'fq') { S.fq = e.target.value; $('#evs').innerHTML = evList(); } else if (i === 'cq') $('#cl').innerHTML = cityRows(e.target.value.trim().toLowerCase()); else if (i.startsWith('f-')) { readForm(); $('#res').innerHTML = result(); } });
  document.addEventListener('change', e => { const i = e.target.id; if (i === 'pick' && /^\d{4}-/.test(e.target.value)) { const [y, m, d] = e.target.value.split('-').map(Number); if (y >= 1800 && y < 2200) { S.dn = P.toDn(y, m, d); S.at = null; draw(true); turn(1); } } else if (i === 'moon') { S.moon = +e.target.value; keep('moon', S.moon); draw(true); $('#moon').focus({ preventScroll: true }); } });
  document.addEventListener('submit', e => { e.preventDefault(); const go1 = e.target.querySelector('.btn.main');
    if (e.target.id === 'askf') { const i = $('#ask-q'), v = i.value; if (!busy) i.value = ''; return ask(v); }
    if (e.target.id === 'mailf') { const m = $('#s-mail').value.trim(); go1.disabled = true; return Backend.sendCode(m).then(() => openAccount(m), x => { go1.disabled = false; authErr(x); }); }
    if (e.target.id === 'codef') { go1.disabled = true; return Backend.verify(e.target.dataset.mail, $('#s-code').value.trim()).then(() => { dlg.close(); attach(Backend.family()); draw(true); toast(T('Signed in', 'સાઇન ઇન થયું')); }, x => { go1.disabled = false; authErr(x); }); }
    if (e.target.id === 'ff') { readForm(); if (!valid(S.draft)) return toast(T('Enter a date first.', 'પહેલાં તારીખ લખો.')); if (!S.draft.name.trim()) { $('#f-name').focus(); return toast(T('Add a name, then save.', 'નામ લખો, પછી સાચવો.')); } saveP(S.draft); S.draft = { ...S.draft, name: '' }; draw(true); toast(T('Saved', 'સચવાયું')); } else if (e.target.id === 'own') { const n = $('#o-n').value.trim(), a = +$('#o-a').value, o = +$('#o-o').value; if (n) setLoc({ n: [n, n], lat: a, lon: o, tz: $('#o-z').value }); } });
  let lift = null, from = 'today'; const order = ['today', 'month', 'festivals', 'muhurat', 'more', 'planets', 'family', 'kundli', 'milan', 'find'];
  function enter(morph) { stop(); const k = Math.sign(order.indexOf(S.tab) - order.indexOf(from)) || 1; if (from !== S.tab && !morph) slide($('#main'), k); from = S.tab; if (S.tab === 'today') { sweep(); feast(); } else { sway(); countUp(); $('.yearbar')?.classList.add('grow'); if (S.tab === 'planets' || S.tab === 'more') fly(); } }
  // each screen remembers its scroll place, so Back returns to the same spot
  const mark = v => { try { history.replaceState({ y: scrollY, dn: S.dn, src: S.src, v }, ''); } catch { } };
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; const k = a.hash.slice(1), nav = a.closest('.tabs');
    if (k === S.tab) { e.preventDefault(); if (k === 'today' && S.dn !== today()) { S.src = null; S.dn = today(); S.at = null; draw(true); turn(1); } return scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); }
    mark(); if (nav && k === 'today') { S.src = null; S.dn = today(); }
  });
  addEventListener('hashchange', () => {
    const st = history.state, el = lift, root = document.documentElement, fromDay = S.tab === 'today', card = st?.v; lift = null; S.at = null; if (st?.dn) { S.dn = st.dn; S.src = st.src || null; }
    const go2 = m => { draw(); scrollTo(0, st?.y || 0); enter(m); mark(st?.v); };
    if (!document.startViewTransition || calm.matches || document.hidden || !(el || card && fromDay)) return go2();
    root.classList.add('vt'); const a = el || $('#hero'); if (a) a.style.viewTransitionName = 'card';
    const v = document.startViewTransition(() => { go2(true); let b = el ? $('#hero') : [...document.querySelectorAll(`#main [data-a="open"][data-v="${card}"]`)].map(x => x.closest('.fr') || x).find(x => { const q = x.getBoundingClientRect(); return q.height && q.bottom > 0 && q.top < innerHeight; }); if (b) b.style.viewTransitionName = 'card'; });
    v.ready.catch(() => { }); v.updateCallbackDone.catch(() => { }); v.finished.catch(() => { }).then(() => { root.classList.remove('vt'); document.querySelectorAll('#main [style*="view-transition"]').forEach(x => x.style.viewTransitionName = ''); });
  });
  document.addEventListener('toggle', e => { const k = e.target.dataset?.f; if (k) S.fold[k] = e.target.open; }, true);
  let ly = 0; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - ly) > 12) { document.documentElement.classList.toggle('down', y > ly && y > 160); ly = y; } }, { passive: true });
  // every second: countdown. When a slot, tithi or window changes, the page redraws so no row goes stale.
  const sig = () => { const d = liveDay(), n = now(), f = l => l.map(x => +(x.s <= n && x.e > n)).join(''); return [today(), d.dn, f(d.chog), f(d.hora), f(d.tithis), f(d.naks), f(d.yogas), f(d.karans), f(d.good), f(d.avoid)].join(); };
  let last = today(), was = sig(), secs = 0;
  setInterval(() => {
    if (S.tab !== 'today' || document.hidden) return; const n = today(); let s = null;
    if (!grab && !dlg.open && (s = sig()) !== was) { was = s; if (S.dn === last && n !== last) S.dn = n; last = n; const q = document.activeElement, k = q?.dataset?.a ? `[data-a="${q.dataset.a}"][data-v="${q.dataset.v}"]` : q?.id ? '#' + q.id : ''; if (S.dn === n) { draw(true); if (k) $('#main ' + k)?.focus({ preventScroll: true }); } return; }
    if (S.dn !== n || S.at != null) return; const e = $('.tick'); if (e) e.textContent = ticking(+e.dataset.t, ...e.dataset.w.split('|')); if (++secs % 20 === 0 && !grab) paint();
  }, 1000);
  setTimeout(() => { if (!due) warm(); }, 900);
  const boot = s => { if (s && typeof s === 'object') for (const k of ['cal', 'cy', 'cm', 'gm', 'sel', 'fy', 'ff', 'fq', 'my', 'best', 'py', 'draft', 'sy', 'view']) if (s[k] !== undefined) S[k] = s[k]; draw(); from = S.tab; enter(); };
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ...S, fam: undefined, loc: undefined })); if (hot?.ready) { draw(); hot.ready(boot); } else boot(hot?.data);
}
