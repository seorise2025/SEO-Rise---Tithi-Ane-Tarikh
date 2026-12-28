// phones before iOS 15.4 have no .at()
if (![].at) Object.defineProperty(Array.prototype, 'at', { value(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; }, writable: true, configurable: true });
/* Panchang engine. Works from the real positions of the Sun, Moon and planets.
   Sidereal zodiac: Lahiri (Chitrapaksha). Months: Amanta, year starts in Kartak (Gujarat).
   All times are UTC milliseconds. A "day number" dn is Date.UTC(y,m,d)/864e5. */
(function (root) {
  const A = root.Astronomy || require('./astronomy.browser.min.js');
  const DAY = 864e5, HR = 36e5, MIN = 6e4, NK = 360 / 27, R = Math.PI / 180;
  const mod = (a, n) => ((a % n) + n) % n;
  const J2000 = Date.UTC(2000, 0, 1, 12);

  // How far clocks run from the even time of the planets. Measured up to 2026, best estimate after that (Stephenson, Morrison and Hohenkerk).
  const DT = [[2000, 63.8], [2010, 66.1], [2020, 69.4], [2026, 68.9], [2030, 69.3], [2040, 71.8], [2060, 77.6], [2080, 84.7], [2100, 93.2], [2120, 103.3], [2140, 115.1], [2160, 128.8], [2180, 144.7], [2200, 163], [2220, 183.5]];
  A.SetDeltaTFunction(u => { const y = 2000 + u / 365.2425; if (y < 2000 || y > 2220) return A.DeltaT_EspenakMeeus(u); const k = Math.max(1, DT.findIndex(x => x[0] >= y)), [a, p] = DT[k - 1], [b, q] = DT[k]; return p + (q - p) * (y - a) / (b - a); });

  /* ---------- time zones ---------- */
  const fmtCache = {};
  function offset(t, tz) {
    const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
    const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
  }
  const local = (t, tz) => new Date(t + offset(t, tz));            // read with getUTC*
  const dnOf = (t, tz) => Math.floor((t + offset(t, tz)) / DAY);
  const toDn = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
  const fromDn = dn => { const d = new Date(dn * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() }; };
  function wall(dn, h, mi, tz) { const g = dn * DAY + h * HR + mi * MIN; let t = g - offset(g, tz); return g - offset(t, tz); }

  /* ---------- longitudes ---------- */
  const node = t => { const d = (t - J2000) / DAY, c = d / 36525; return mod(125.04452 - 0.0529537649 * d + 0.0020708 * c * c, 360); };      // mean Rahu
  const nut = t => -17.2 / 3600 * Math.sin(node(t) * R) - 1.32 / 3600 * Math.sin(2 * A.SunPosition(new Date(t)).elon * R);
  // Lahiri ayanamsha: 23°15'00.658" on 21 March 1956, the Government of India value, with nutation so that it pairs with apparent longitudes
  const ayan = t => { const y = (t - J2000) / DAY / 365.25; return 23.857092 + y * 50.28796 / 3600 + 1.11e-4 * y * y / 3600 - 17.2 / 3600 * Math.sin(node(t) * R); };
  const sunT = t => A.SunPosition(new Date(t)).elon;
  const moonT = t => A.EclipticGeoMoon(new Date(t)).lon;
  const sunS = t => mod(sunT(t) - ayan(t), 360), moonS = t => mod(moonT(t) - ayan(t), 360);
  const BODIES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  function trop(b, t) {
    if (b === 'Sun') return sunT(t); if (b === 'Moon') return moonT(t);
    if (b === 'Rahu') return mod(node(t) + nut(t), 360); if (b === 'Ketu') return mod(node(t) + nut(t) + 180, 360);
    return A.Ecliptic(A.GeoVector(b, new Date(t), true)).elon;
  }
  const sid = (b, t) => mod(trop(b, t) - ayan(t), 360);
  const diff = (a, b) => mod(a - b + 180, 360) - 180;
  const speed = (b, t) => diff(trop(b, t + 6 * HR), trop(b, t - 6 * HR)) * 2;

  const F = {
    tithi: { f: t => mod(moonT(t) - sunT(t), 360), rate: 12.19, n: 30 },
    nak: { f: moonS, rate: 13.18, n: 27 },
    yoga: { f: t => mod(moonS(t) + sunS(t), 360), rate: 14.16, n: 27 }
  };
  function segs(kind, t0, t1) {
    const { f, rate, n } = F[kind], w = 360 / n, out = [];
    let v = f(t0), i = Math.floor(v / w), s = solve(f, i * w, t0 - (v - i * w) / rate * DAY, rate);
    while (s < t1) { const j = (i + 1) % n, e = solve(f, j * w, s + w / rate * DAY, rate); out.push({ i, s, e }); s = e; i = j; }
    return out;
  }
  function solve(f, target, t, rate) {
    for (let k = 0; k < 8; k++) { const d = diff(target, f(t)); t += d / rate * DAY; if (Math.abs(d) < 2e-5) break; }
    return Math.round(t);
  }

  /* ---------- rise and set ---------- */
  function sunEvent(dn, loc, dir) {           // dir -1 rise, 0 noon, 1 set
    let t = dn * DAY + 12 * HR - loc.lon / 15 * HR + dir * 6 * HR;
    for (let k = 0; k < 5; k++) {
      const l = sunT(t) * R, eps = (23.4393 - 3.56e-7 * (t - J2000) / DAY) * R;
      const dec = Math.asin(Math.sin(eps) * Math.sin(l)), ra = Math.atan2(Math.cos(eps) * Math.sin(l), Math.cos(l)) / R;
      const c = (Math.sin(-0.8333 * R) - Math.sin(loc.lat * R) * Math.sin(dec)) / (Math.cos(loc.lat * R) * Math.cos(dec));
      const H = Math.acos(Math.max(-1, Math.min(1, c))) / R;
      const ha = A.SiderealTime(new Date(t)) * 15 + loc.lon - ra;
      const d = diff(dir * H, ha); t += d / 360.98565 * DAY; if (Math.abs(d) < 0.002) break;
    }
    return Math.round(t);
  }
  /* The Moon's centre on the true horizon, looked for between two dawns */
  function moonEvent(t0, t1, loc, dir) {
    const r = A.SearchAltitude('Moon', new A.Observer(loc.lat, loc.lon, 0), dir, new Date(t0), (t1 - t0) / DAY, 0);
    return r && r.date.getTime() < t1 ? r.date.getTime() : null;
  }

  /* ---------- one place, many years ---------- */
  // Tithi, nakshatra, yog and months are the same moment everywhere, so all places share them
  const ctxs = new Map();
  function place(loc) {
    const dayC = {}, fest = {}, bad = {}, plan = {};
    const at = (list, t) => { let a = 0, b = list.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (list[m].s <= t) a = m; else b = m - 1; } return list[a]; };
    const within = (list, a, b) => { const o = []; for (let k = list.indexOf(at(list, a)); k < list.length && list[k].s < b; k++) if (list[k].e > a) o.push(list[k]); return o; };

    function ctx(y) {
      if (ctxs.has(y)) return ctxs.get(y);
      const t0 = Date.UTC(y - 1, 10, 20), t1 = Date.UTC(y + 1, 1, 10), c = { y };
      c.tithi = segs('tithi', t0, t1); c.nak = segs('nak', t0, t1); c.yoga = segs('yoga', t0, t1);
      // lunar months, Amanta. A month with no Sankranti is Adhik.
      const nm = c.tithi.filter(x => x.i === 0).map(x => x.s); nm.unshift(solve(F.tithi.f, 0, nm[0] - 29.53 * DAY, 12.19)); nm.push(solve(F.tithi.f, 0, nm[nm.length - 1] + 29.53 * DAY, 12.19));
      c.months = nm.slice(0, -1).map((s, k) => { const a = Math.floor(sunS(s) / 30), b = Math.floor(sunS(nm[k + 1]) / 30); return { s, e: nm[k + 1], m: (a + 1) % 12, adhik: a === b }; });
      if (ctxs.size > 40) ctxs.delete(ctxs.keys().next().value);
      ctxs.set(y, c); return c;
    }
    const ctxDn = dn => ctx(fromDn(dn).y);

    function sun(dn) {
      const k = 's' + dn; if (dayC[k]) return dayC[k];
      const c = ctxDn(dn), sr = sunEvent(dn, loc, -1), ss = sunEvent(dn, loc, 1), nsr = sunEvent(dn + 1, loc, -1);
      const T = at(c.tithi, sr), M = at(c.months, sr), g = fromDn(dn);
      return dayC[k] = { dn, ...g, sr, ss, nsr, D: ss - sr, N: nsr - ss, ti: T.i, T, mo: M, vs: g.y + (M.m >= 7 && g.m >= 9 ? 57 : 56), shak: g.y - (M.m >= 7 && g.m <= 4 ? 79 : 78) };
    }
    const moonrise = dn => dayC['r' + dn] || (dayC['r' + dn] = moonEvent(sun(dn).sr, sun(dn).nsr, loc, 1) || sun(dn).ss + 6 * HR);

    /* windows used to choose the day of a vrat */
    const W = {
      sunrise: d => [d.sr, d.sr + 1], sunset: d => [d.ss, d.ss + 1],
      forenoon: d => [d.sr, d.sr + d.D / 3],
      midday: d => [d.sr + d.D * .4, d.sr + d.D * .6], afternoon: d => [d.sr + d.D * .6, d.sr + d.D * .8],
      pradosh: d => [d.ss, d.ss + d.N * .2], midnight: d => [d.ss + d.N * 7 / 15, d.ss + d.N * 8 / 15],
      moonrise: d => { const r = moonrise(d.dn); return [r, r + 1]; }
    };
    function choose(seg, win, mode) {
      const a = dnOf(seg.s, loc.tz) - 1, b = dnOf(seg.e, loc.tz) + 1, hits = [];
      for (let dn = a; dn <= b; dn++) { const d = sun(dn), [x, y] = W[win](d), o = Math.min(y, seg.e) - Math.max(x, seg.s); if (o > 0) hits.push([dn, o / (y - x)]); }
      if (!hits.length) { if (mode === 'purva') { let dn = b; while (sun(dn).sr > seg.s) dn--; return dn; } if (win !== 'sunrise') return choose(seg, 'sunrise', 'first'); let dn = dnOf(seg.s, loc.tz); if (seg.s < sun(dn).sr) dn--; return dn; }
      if (mode === 'three') { const h = hits[hits.length - 1][0], d = sun(h); return hits.length > 1 && seg.e < d.sr + d.D / 5 ? h - 1 : seg.e < d.sr + d.D / 5 && seg.s < sun(h - 1).ss ? h - 1 : h; }
      if (mode === 'purva') return hits.reduce((p, q) => q[1] > p[1] + .05 ? q : p)[0];
      if (mode === 'last') return hits[hits.length - 1][0];
      if (mode === 'max') return hits.reduce((p, q) => q[1] > p[1] + .05 ? q : p)[0];
      return hits[0][0];
    }
    /* The Mataji day. A short tithi that ends soon after dawn counts for the day before */
    function atham(seg) { const dn = choose(seg, 'sunrise', 'first'), d = sun(dn); return seg.s > sun(dn - 1).sr && seg.e < d.sr + 135 * MIN && seg.e - seg.s < DAY ? dn - 1 : dn; }
    /* First evening the new Moon can be seen */
    function chandra(M) {
      let k = dnOf(M.s, loc.tz) - 1; while (sun(k).ss < M.s) k++;
      const see = q => { const t = sun(q).ss, o = new A.Observer(loc.lat, loc.lon, 0), T = A.MakeTime(new Date(t)), e = A.Equator('Moon', T, o, true, true); return [A.Horizon(T, o, e.ra, e.dec, null).altitude, mod(moonT(t) - sunT(t), 360)]; };
      const [h, el] = see(k); if (h >= 8 && h + el > 18.3) return k;
      return el >= 6 || see(k + 1)[0] >= 7 ? k + 1 : k + 2;
    }
    const tithiSegs = (y, m, i, adhik) => { const c = ctx(y); return c.tithi.filter(s => { if (s.i !== i) return false; const M = at(c.months, s.s + 1000); return M.m === m && M.adhik === !!adhik; }); };
    const occur = (y, m, i, win, mode, adhik) => tithiSegs(y, m, i, adhik).map(s => ({ dn: choose(s, win, mode), seg: s })).filter(o => fromDn(o.dn).y === y);

    /* Agiyaras. Smarta day, Vaishnav day (when Dasham touches dawn), and parana */
    function agiyaras(seg) {
      let dn = choose(seg, 'sunrise', 'last'), sm = dn;
      const c = ctxDn(dn), next = c.tithi[c.tithi.indexOf(seg) + 1], d = sun(dn);
      if (seg.s < d.sr && next.e < d.nsr && seg.s < d.sr - DAY + d.D) sm = dn - 1;       // Baras is lost, so householders fast a day early
      const v = sm === dn && (seg.s > d.sr - 96 * MIN || (seg.e < d.nsr && next.e > sun(dn + 1).nsr)) ? dn + 1 : dn;
      const p = sun(sm + 1), hv = next.s + (next.e - next.s) / 4;
      let from = Math.max(p.sr, Math.min(hv, p.ss)), to = Math.min(next.e, p.sr + p.D * .4);
      if (to <= from) to = Math.max(from + 60 * MIN, p.sr + p.D * .4);
      return { dn: sm, vaish: v !== sm ? v : null, parana: [from, to] };
    }

    /* ---------- a full day ---------- */
    const RAHU = [8, 2, 7, 5, 6, 4, 3], YAMA = [5, 4, 3, 2, 1, 7, 6], GULI = [7, 6, 5, 4, 3, 2, 1];
    const VAAR = [4, 7, 2, 5, 8, 3, 6], KAAL = [[5], [2], [6], [3], [7], [4], [1, 8]], RATRI = [[6], [4], [2], [7], [5], [3], [1, 8]];
    const START = [0, 3, 6, 2, 5, 1, 4];                      // first choghadiya and hora of each weekday
    const DUR = [[14], [9, 12], [4], [8], [6, 12], [4, 9], [1, 2]];
    const VISH = [50, 24, 30, 40, 14, 21, 30, 20, 32, 30, 20, 18, 21, 20, 14, 14, 10, 14, 20, 24, 20, 10, 10, 18, 16, 24, 30];
    const AMRT = [42, 48, 54, 52, 38, 35, 54, 44, 56, 54, 44, 42, 45, 44, 38, 38, 34, 38, 44, 48, 44, 34, 34, 42, 40, 48, 54];
    const SARV = [[12, 18, 20, 11, 25, 7, 0], [21, 3, 4, 7, 16], [0, 25, 2, 8], [3, 16, 12, 2, 4], [26, 16, 0, 6, 7], [26, 16, 0, 6, 21], [21, 3, 14]];
    const AMSI = [12, 4, 0, 16, 7, 26, 3];

    function day(dn) {
      const k = 'd' + dn; if (dayC[k]) return dayC[k];
      const d = { ...sun(dn) }, c = ctxDn(dn), a = d.sr, b = d.nsr, w = d.w, m = d.D / 15, n = d.N / 15, e8 = d.D / 8, n8 = d.N / 8;
      d.tithis = within(c.tithi, a, b); d.naks = within(c.nak, a, b); d.yogas = within(c.yoga, a, b);
      d.karans = []; for (const T of within(c.tithi, a, b)) { const mid = solve(F.tithi.f, T.i * 12 + 6, (T.s + T.e) / 2, 12.19); d.karans.push({ i: T.i * 2, s: T.s, e: mid }, { i: T.i * 2 + 1, s: mid, e: T.e }); }
      d.karans = d.karans.filter(x => x.e > a && x.s < b);
      const part = q => [a + (q - 1) * e8, a + q * e8], mu = q => [a + (q - 1) * m, a + q * m];
      d.chog = []; for (let q = 0; q < 16; q++) { const nt = q > 7, s = nt ? d.ss + (q - 8) * n8 : a + q * e8, r = nt ? q - 7 : q + 1; d.chog.push({ s, e: s + (nt ? n8 : e8), night: nt, i: nt ? (START[w] + 5 + (q - 8) * 5) % 7 : (START[w] + q) % 7, vela: nt ? (RATRI[w].includes(r) ? 'ratri' : '') : KAAL[w].includes(r) ? 'kaal' : VAAR[w] === r ? 'vaar' : '' }); }
      d.hora = []; for (let q = 0; q < 24; q++) { const nt = q > 11, u = (nt ? d.N : d.D) / 12, s = nt ? d.ss + (q - 12) * u : a + q * u; d.hora.push({ s, e: s + u, night: nt, i: (START[w] + q) % 7 }); }
      d.rahu = part(RAHU[w]); d.yama = part(YAMA[w]); d.gulik = part(GULI[w]);
      d.noon = (a + d.ss) / 2;
      const pn = a - sun(dn - 1).ss;
      const clip = (s, e) => [Math.max(s, a), Math.min(e, b)];
      const good = [], avoid = [], G = (id, s, e) => e > s && good.push({ id, s, e }), B = (id, s, e, x) => e > s && avoid.push({ id, s, e, x });
      G('brahma', a - pn / 15 * 2, a - pn / 15); G('pratah', a - pn / 10, a);
      if (w !== 3) G('abhijit', ...mu(8)); G('vijay', ...mu(11));
      G('godhuli', d.ss - 1.2 * MIN, d.ss + d.N / 30 - 1.2 * MIN); G('sandhya', d.ss, d.ss + d.N / 10); G('nishita', d.ss + 7 * n, d.ss + 8 * n);
      B('rahu', ...d.rahu); B('yama', ...d.yama); B('gulik', ...d.gulik);
      DUR[w].forEach(q => B('dur', ...mu(q))); if (w === 2) B('dur', d.ss + 6 * n, d.ss + 7 * n);
      d.chog.forEach(x => x.vela && B(x.vela, x.s, x.e));
      const z0 = Math.floor(sunS(a) / NK), z1 = Math.floor(sunS(b) / NK), zt = z0 === z1 ? b : solve(sunS, z1 * NK, a, .9856), sunN = z0 === z1 ? [[a, b, z0]] : [[a, zt, z0], [zt, b, z1]];
      for (const N of d.naks) {
        const g = (N.e - N.s) / 60, v = N.s + VISH[N.i] * g, am = N.s + AMRT[N.i] * g, [s, e] = clip(N.s, N.e);
        if (v >= a && v < b) B('varjyam', v, v + 4 * g); if (am >= a && am < b) G('amrit', am, am + 4 * g);
        if (SARV[w].includes(N.i)) G('sarvartha', s, e); if (AMSI[w] === N.i) G('amritsiddhi', s, e);
        if (N.i === 7 && w === 4) G('gurupushya', s, e); if (N.i === 7 && w === 0) G('ravipushya', s, e);
        for (const [x, y, z] of sunN) { const cnt = mod(N.i - z, 27) + 1; if ([4, 6, 9, 10, 13, 20].includes(cnt)) G('ravi', Math.max(s, x), Math.min(e, y)); }
        if ([0, 2, 6].includes(w)) for (const T of d.tithis) if ([2, 7, 12].includes(T.i % 15 + 1)) { const x = Math.max(s, T.s), y = Math.min(e, T.e); if ([4, 13, 22].includes(N.i)) G('dwi', x, y); if ([2, 6, 11, 15, 20, 24].includes(N.i)) G('tri', x, y); }
        if ([0, 8, 9, 17, 18, 26].includes(N.i)) B('mool', s, e);
      }
      // Moon sign parts
      d.rashis = moonSigns(a, b);
      for (const r of d.rashis) { const [s, e] = clip(r.s, r.e); if (r.i === 7) B('vinchhudo', s, e); if (r.i >= 10) B('panchak', s, e); }
      for (const K of d.karans) if (K.i % 7 === 0 && K.i > 0 && K.i < 57) { const r = Math.floor(moonS((K.s + K.e) / 2) / 30); B('bhadra', ...clip(K.s, K.e), [3, 4, 10, 11].includes(r) ? 'earth' : [0, 1, 2, 7].includes(r) ? 'heaven' : 'below'); }
      for (const Y of d.yogas) if (Y.i === 16 || Y.i === 26) B(Y.i === 16 ? 'vyatipat' : 'vaidhriti', ...clip(Y.s, Y.e));
      const o = (p, q) => p.s - q.s; // two pieces that touch are one
      const join = L => { const out = []; for (const x of L.sort(o)) { const y = out.find(z => z.id === x.id && Math.abs(z.e - x.s) < 2000 && !['rahu', 'kaal', 'vaar', 'ratri', 'dur'].includes(x.id)); if (y) y.e = x.e; else out.push(x); } return out; };
      d.good = join(good); d.avoid = join(avoid);
      d.moonrise = moonEvent(a, b, loc, 1); d.moonset = moonEvent(a, b, loc, -1);
      d.sunSign = Math.floor(sunS(a) / 30); d.sunNak = Math.floor(sunS(a) / NK);
      const pt = sun(dn - 1).ti; d.vriddhi = pt === d.ti; d.lost = mod(sun(dn + 1).ti - d.ti, 30) === 2 ? (d.ti + 1) % 30 : null;
      d.ritu = (Math.floor(mod(sunT(a) + 30, 360) / 60) + (loc.lat < 0 ? 3 : 0)) % 6;        // 0 Vasant, seasons turn over south of the equator
      d.uttarayan = sunS(a) >= 270 || sunS(a) < 90;
      return dayC[k] = d;
    }
    function moonSigns(a, b) {
      const out = []; let v = moonS(a), i = Math.floor(v / 30), s = solve(moonS, i * 30, a - (v - i * 30) / 13.18 * DAY, 13.18);
      while (s < b) { const j = (i + 1) % 12, e = solve(moonS, j * 30, s + 30 / 13.18 * DAY, 13.18); out.push({ i, s, e }); s = e; i = j; } return out;
    }

    /* ---------- Sun into each rashi ---------- */
    function sankranti(y) {
      if (plan['k' + y]) return plan['k' + y];
      const out = []; let t = Date.UTC(y, 0, 1) - 20 * DAY, i = Math.floor(sunS(t) / 30) + 1;
      for (let k = 0; k < 14; k++) { const s = solve(sunS, (i + k) % 12 * 30, t + (k * 30.4 + 5) * DAY, .9856); out.push({ i: (i + k) % 12, t: s }); } return plan['k' + y] = out;
    }

    /* ---------- planets over a year ---------- */
    function planets(y) {
      if (plan[y]) return plan[y];
      const t0 = Date.UTC(y, 0, 1) - 45 * DAY, t1 = Date.UTC(y + 1, 0, 1) + 20 * DAY, step = 2 * DAY, res = {};
      const refine = (f, a, b) => { const v = f(a); while (b - a > 20000) { const m = (a + b) / 2; if (f(m) === v) a = m; else b = m; } return Math.round(b); };
      for (const b of ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
        const sign = t => Math.floor(sid(b, t) / 30), ev = [], outer = !['Sun', 'Rahu', 'Ketu'].includes(b);
        const retro = t => speed(b, t) < 0;
        let ps = sign(t0), pr = outer && retro(t0), ast = outer ? astOf(b, y) : []; const st = { sign: ps, retro: pr, burnt: !!ast.start };
        for (let t = t0; t < t1; t += step) {
          const s = sign(t + step); if (s !== ps) { ev.push({ b, k: 'sign', t: refine(sign, t, t + step), i: s, from: ps }); ps = s; }
          if (outer) { const r = retro(t + step); if (r !== pr) { ev.push({ b, k: r ? 'retro' : 'direct', t: refine(retro, t, t + step), i: s }); pr = r; } }
        }
        for (const e of ast) if (e.t > t0 && e.t < t1) ev.push({ b, ...e, i: sign(e.t) }); ev.sort((p, q) => p.t - q.t);
        res[b] = { start: st, ev };
      }
      return plan[y] = res;
    }
    // Ast and uday: a planet is ast when the Sun is not deep enough below the horizon as the planet sets (evening) or rises (dawn).
    // [evening last, evening first, dawn first, dawn last] in degrees of Sun depth
    const DEPTH = { Jupiter: [7.76, 7.76, 9.57, 9.57], Venus: [5.8, 6.33, 5.8, 6.52], Mars: [13.53, 13.53, 14.85, 14.85], Mercury: [11.42, 10.84, 13.31, 10.37], Saturn: [10.2, 10.2, 13.37, 13.37] };
    const obs = new A.Observer(loc.lat, loc.lon, 0);
    const dpt = {}, depth = (b, dn, dir) => { const k = b + dn + dir; return k in dpt ? dpt[k] : dpt[k] = depth0(b, dn, dir); };
    function depth0(b, dn, dir) {               // dir -1 evening, 1 dawn
      const h = sun(dn), a = dir < 0 ? h.ss - 5 * HR : h.sr - 7 * HR, q = A.SearchRiseSet(b, obs, dir, new Date(a), 1); if (!q) return null;
      const e = A.Equator('Sun', q.date, obs, true, true); return { x: -A.Horizon(q.date, obs, e.ra, e.dec, null).altitude, t: +q.date };
    }
    function astOf(b, y) {
      const key = 'ast' + b + y; if (plan[key]) return plan[key];
      const out = [], D = DEPTH[b], a0 = toDn(y, 1, 1) - 70, a1 = toDn(y, 12, 31) + 25; let on = null;
      for (let dn = a0; dn <= a1; dn++) {
        const g = diff(trop(b, sun(dn).ss), sunT(sun(dn).ss)); let hid = false, q = null;
        if (Math.abs(g) < (b === 'Mercury' || b === 'Venus' ? 32 : Math.abs(loc.lat) < 36 ? 28 : 90)) { const dir = g > 0 ? -1 : 1; const w = sun(dn).ss + DAY, grow = Math.abs(diff(trop(b, w), sunT(w))) > Math.abs(g); q = depth(b, dn, dir); const next = dir < 0 && !grow && depth(b, dn + 1, dir); if (next) q = { x: next.x, t: q ? q.t : next.t };   // last evening seen
          hid = !q || q.x < (dir < 0 ? D[grow ? 1 : 0] : D[grow ? 2 : 3]); }
        if (on !== null && hid !== on) out.push({ k: hid ? 'set' : 'rise', t: q ? q.t : sun(dn).ss }); on = hid; if (dn === a0) out.start = hid;
      }
      return plan[key] = out;
    }
    function combust(b, t) { if (!DEPTH[b]) return false; const l = astOf(b, fromDn(dnOf(t, loc.tz)).y); let v = l.start; for (const e of l) if (e.t <= t) v = e.k === 'set'; return v; }
    const position = (b, t) => { const l = sid(b, t); return { b, l, sign: Math.floor(l / 30), deg: l % 30, nak: Math.floor(l / NK), pada: Math.floor(l % NK / (NK / 4)) + 1, retro: b === 'Rahu' || b === 'Ketu' || (b !== 'Sun' && b !== 'Moon' && speed(b, t) < 0), burnt: combust(b, t) }; };

    /* ---------- times of the year when big events wait ---------- */
    function blocks(y) {
      if (bad[y]) return bad[y];
      const o = [], P = planets(y), sk = sankranti(y), add = (id, s, e) => o.push({ id, s, e });
      for (const s of [8, 11]) { sk.forEach((x, k) => { if (x.i === s && sk[k + 1]) add(s === 8 ? 'dhanarak' : 'minarak', x.t, sk[k + 1].t); }); }
      const T = (m, i) => tithiSegs(y, m, i)[0];
      const g1 = T(3, 10), g2 = g1 && tithiSegs(y, 7, 10).find(x => x.s > g1.s); if (g1 && g2) add('chaturmas', g1.s, g2.s);
      const h1 = T(11, 7), h2 = T(11, 14); if (h1 && h2) add('holashtak', h1.s, h2.e);
      const p1 = T(5, 15), p2 = T(5, 29); if (p1 && p2) add('shradh', p1.s, p2.e);
      for (const M of ctx(y).months) if (M.adhik) add('adhik', M.s, M.e);
      for (const b of ['Jupiter', 'Venus']) { let s = P[b].start.burnt ? Date.UTC(y - 1, 10, 1) : null; for (const e of P[b].ev) { if (e.k === 'set') s = e.t; if (e.k === 'rise') { add(b === 'Jupiter' ? 'guruast' : 'shukraast', s - 3 * DAY, e.t + 3 * DAY); s = null; } } if (s) add(b === 'Jupiter' ? 'guruast' : 'shukraast', s - 3 * DAY, Date.UTC(y + 1, 1, 1)); }
      return bad[y] = o.filter(x => x.e > Date.UTC(y, 0, 1) && x.s < Date.UTC(y + 1, 0, 1)).sort((p, q) => p.s - q.s);
    }

    /* ---------- shubh dates for an occasion ---------- */
    const pday = t => { const k = dnOf(t, loc.tz); return t < sun(k).sr ? k - 1 : k; };
    function muhurat(y, r) {
      const key = 'm' + y + r.id; if (fest[key]) return fest[key];
      const out = [], bl = blocks(y).filter(x => r.block.includes(x.id)).map(x => ({ ...x, s: sun(x.id === 'shradh' ? dnOf(x.s, loc.tz) : pday(x.s)).sr, e: sun(x.id === 'shradh' ? dnOf(x.e, loc.tz) : pday(x.e)).nsr })), soft = blocks(y).filter(x => (r.soft || []).includes(x.id)), a0 = toDn(y, 1, 1), a1 = toDn(y, 12, 31), ecl = r.clean ? eclipses(y).filter(x => x.seen) : [];
      for (let dn = a0; dn <= a1; dn++) {
        const d0 = sun(dn); if (!r.days.includes(d0.w)) continue; if (r.solar && (!r.solar.includes(Math.floor(sunS(d0.sr) / 30)) || sankranti(y).some(x => x.t >= d0.sr && x.t < d0.nsr))) continue; if (r.clean && ecl.some(x => x.s < d0.nsr && x.e > d0.sr)) continue; if (r.months && !r.months.includes(d0.mo.m)) continue;
        const c = ctxDn(dn); if (!within(c.nak, d0.sr, d0.nsr).some(x => r.nak.includes(x.i))) continue;
        const d = day(dn), end = ['vivah', 'vastu', 'vahan', 'milkat'].includes(r.id) ? d.nsr : r.part ? d.sr + d.D * r.part : d.ss, cuts = new Set([d.sr, end]);
        for (const l of [d.tithis, d.naks, d.yogas, d.karans, bl]) for (const x of l) { if (x.s > d.sr && x.s < end) cuts.add(x.s); if (x.e > d.sr && x.e < end) cuts.add(x.e); }
        for (const N of d.naks) if ((N.i === 9 || N.i === 18 || N.i === 26) && r.id === 'vivah') { const q = N.s + (N.e - N.s) * (N.i === 26 ? .75 : .25); if (q > d.sr && q < end) cuts.add(q); }
        const p = [...cuts].sort((u, v) => u - v), win = [];
        for (let k = 0; k < p.length - 1; k++) {
          const t = (p[k] + p[k + 1]) / 2, ti = at(d.tithis, t).i, tn = ti % 15 + 1, N = at(d.naks, t), Y = at(d.yogas, t).i, K = at(d.karans, t).i;
          let ok = (ti !== 29 ? r.tithi.includes(tn) && !(r.not || []).includes(ti) : r.amas) && r.nak.includes(N.i) && !r.yoga.includes(Y) && (r.free || !(K % 7 === 0 && K > 0 && K < 57) && K !== 0 && K < 57) && !(r.last && ti > r.last) && !bl.some(x => x.s <= t && x.e > t);
          if (ok && r.sud && ti > 14 && tn > 5) ok = false;
          if (ok && r.id === 'vivah' && (N.i === 9 || N.i === 18) && t < N.s + (N.e - N.s) / 4) ok = false;
          if (ok && r.id === 'vivah' && N.i === 26 && t > N.s + (N.e - N.s) * .75) ok = false;
          if (!ok) continue; const l = win[win.length - 1]; if (l && l.e === p[k]) { l.e = p[k + 1]; l.ns.add(N.i); l.ts.add(ti); } else win.push({ s: p[k], e: p[k + 1], ns: new Set([N.i]), ts: new Set([ti]) });
        }
        let W2 = win.filter(x => x.e - x.s > (r.id === 'vastu' ? 20 : r.free || r.id === 'vivah' ? 5 : 45) * MIN); if (!W2.length) continue; if (['vivah', 'vastu', 'vahan', 'milkat'].includes(r.id)) W2 = W2.slice(0, 1);
        if (r.id === 'vahan') { const x = W2[0], h = local(x.s, loc.tz).getUTCHours(); if (x.s > d.ss && (h >= 22 || h < 12 || x.e - x.s < 2 * HR)) continue; }   // too late in the night
        const naks = [...new Set(W2.flatMap(x => [...x.ns]))], tis = [...new Set(W2.flatMap(x => [...x.ts]))];
        const slots = d.chog.filter(x => [1, 2, 3, 5].includes(x.i) && !x.vela).flatMap(x => W2.map(z => ({ i: x.i, s: Math.max(x.s, z.s), e: Math.min(x.e, z.e) }))).flatMap(x => x.s < d.rahu[1] && x.e > d.rahu[0] ? [{ ...x, e: d.rahu[0] }, { ...x, s: d.rahu[1] }] : [x]).filter(x => x.e - x.s > 20 * MIN);
        const best0 = tis.every(t => ![4, 9, 14].includes(t % 15 + 1)) && [1, 3, 4, 5].includes(d.w) && W2.some(x => x.e - x.s > 3 * HR) && slots.length > 0, wait = soft.find(x => x.s < d.nsr && x.e > d.sr);
        out.push({ dn, win: W2.map(x => [x.s, x.e]), naks, tis, slots, best: best0 && !wait, wait: wait ? wait.id : null });
      }
      return fest[key] = out;
    }

    /* ---------- eclipses ---------- */
    function eclipses(y) {
      const out = [], t0 = Date.UTC(y, 0, 1), t1 = Date.UTC(y + 1, 0, 1), obs = new A.Observer(loc.lat, loc.lon, 0);
      const alt = (b, t) => { const q = A.Equator(b, new Date(t), obs, true, true); return A.Horizon(new Date(t), obs, q.ra, q.dec, 'normal').altitude; };
      for (let e = A.SearchLunarEclipse(new Date(t0)); e.peak.date.getTime() < t1; e = A.NextLunarEclipse(e.peak)) {
        const t = e.peak.date.getTime(), h = (e.sd_partial || e.sd_penum) * MIN, s = t - h, f = t + h;
        const seen = e.kind !== 'penumbral' && [s, t, f].some(x => alt('Moon', x) > 0);
        out.push({ body: 'moon', kind: e.kind, t, s, e: f, seen, sutak: seen ? s - 9 * HR : null });
      }
      for (let e = A.SearchGlobalSolarEclipse(new Date(t0)); e.peak.date.getTime() < t1; e = A.NextGlobalSolarEclipse(e.peak)) {
        const t = e.peak.date.getTime(), L = A.SearchLocalSolarEclipse(new Date(t - 1.2 * DAY), obs), lt = L.peak.time.date.getTime();
        const near = Math.abs(lt - t) < .5 * DAY, s = L.partial_begin.time.date.getTime(), f = L.partial_end.time.date.getTime();
        const seen = near && (L.partial_begin.altitude > 0 || L.peak.altitude > 0 || L.partial_end.altitude > 0);
        out.push({ body: 'sun', kind: e.kind, lk: seen ? L.kind : null, ob: seen ? L.obscuration : 0, t: seen ? lt : t, s: seen ? s : null, e: seen ? f : null, seen, sutak: seen ? s - 12 * HR : null });
      }
      return out.sort((a, b) => a.t - b.t);
    }

    /* ---------- tithi of any moment, and its return each year ---------- */
    function moment(t) {
      const c = ctx(local(t, loc.tz).getUTCFullYear()), T = at(c.tithi, t), M = at(c.months, t), l = moonS(t);
      return { ti: T.i, m: M.m, adhik: M.adhik, seg: T, nak: Math.floor(l / NK), pada: Math.floor(l % NK / (NK / 4)) + 1, rashi: Math.floor(l / 30), yoga: at(c.yoga, t).i };
    }
    const repeat = (y, m, ti, kind) => { const o = occur(y, m, ti, kind === 'shradh' ? 'afternoon' : 'sunrise', kind === 'shradh' ? 'max' : 'first'); return o.map(x => x.dn); };

    // a year worked out elsewhere (work.js) can be packed there and taken in here
    const pack = (y, o) => { blocks(y); planets(y); for (const b in DEPTH) astOf(b, y); if (o) muhurat(y, o); const r = { plan: { [y]: plan[y] }, bad: { [y]: bad[y] }, fest: {} }; for (const b in DEPTH) r.plan['ast' + b + y] = plan['ast' + b + y]; if (o) r.fest['m' + y + o.id] = fest['m' + y + o.id]; return r; };
    const take = r => { Object.assign(plan, r.plan); Object.assign(bad, r.bad); Object.assign(fest, r.fest); }, has = (y, id) => !!(plan[y] && bad[y] && plan['astSaturn' + y] && (!id || fest['m' + y + id]));
    return { pack, take, has, loc, ctx, sun, day, W, choose, atham, chandra, tithiSegs, occur, agiyaras, sankranti, planets, position, blocks, muhurat, eclipses, moment, repeat, moonrise, at, combust };
  }

  const API = { place, offset, local, dnOf, toDn, fromDn, wall, mod, DAY, HR, MIN, BODIES, sid, sunS, moonS, sunT, moonT, trop, diff, ayan, speed };
  root.Panchang = API; if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
