/* Birth chart, guna milan, lagna times and the tithi finder. Uses the same engine as the rest of the app. */
(root => {
  const req = typeof require === 'function' && typeof module !== 'undefined';
  const P = root.Panchang || (req && require('./engine.js')), A = root.Astronomy || (req && require('./astronomy.browser.min.js')), { DAY, MIN, mod } = P, R = Math.PI / 180;
  const BODIES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

  /* The point of the zodiac rising in the east */
  function lagna(t, loc) {
    const T = A.MakeTime(new Date(t)), e = A.e_tilt(T).tobl * R, q = (A.SiderealTime(T) * 15 + loc.lon) * R;
    return mod(Math.atan2(Math.cos(q), -(Math.sin(q) * Math.cos(e) + Math.tan(loc.lat * R) * Math.sin(e))) / R - P.ayan(t), 360);
  }
  function lagnas(d, loc) {
    const sg = t => Math.floor(lagna(t, loc) / 30), out = []; let s = d.sr, i = sg(s);
    for (let t = d.sr; t < d.nsr; t += 5 * MIN) { const j = sg(t + 5 * MIN); if (j !== i) { let a = t, b = t + 5 * MIN; while (b - a > 1000) { const m = (a + b) / 2; sg(m) === i ? a = m : b = m; } if (b >= d.nsr) break; out.push({ i, s, e: b }); s = b; i = j; } }
    if (s < d.nsr) out.push({ i, s, e: d.nsr }); return out;
  }
  function chart(t, p) {
    const at = l => ({ l, sign: Math.floor(l / 30), deg: l % 30, nak: Math.floor(l * 27 / 360), pada: Math.floor(l * 108 / 360) % 4 + 1, nav: Math.floor(l * 108 / 360) % 12 });
    const L = at(lagna(t, p.loc)), g = BODIES.map(b => { const l = P.sid(b, t), x = at(l); return { b, ...x, house: mod(x.sign - L.sign, 12) + 1, retro: !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(b) && P.speed(b, t) < 0 }; });
    return { t, lagna: L, g, moon: g[1], mangal: [1, 4, 7, 8, 12].includes(g[2].house) ? g[2].house : 0, dasha: dasha(t, g[1].l) };
  }
  /* Vimshottari: 120 years shared by nine grahas, from the Moon's nakshatra */
  const VIM = [['Ketu', 7], ['Venus', 20], ['Sun', 6], ['Moon', 10], ['Mars', 7], ['Rahu', 18], ['Jupiter', 16], ['Saturn', 19], ['Mercury', 17]];
  function dasha(t, l) { const x = l * 27 / 360, k = Math.floor(x); let s = t - (x - k) * VIM[k % 9][1] * 365.25 * DAY; return VIM.map((_, j) => { const [b, y] = VIM[(k + j) % 9], e = s + y * 365.25 * DAY, r = { b, s: Math.max(s, t), e }; s = e; return r; }); }

  /* ---------- guna milan, 36 points ---------- */
  const VARNA = [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0], LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const vashya = m => m.sign === 8 ? (m.deg < 15 ? 1 : 0) : m.sign === 9 ? (m.deg < 15 ? 0 : 2) : [0, 0, 1, 2, 3, 1, 1, 4, 0, 0, 1, 2][m.sign];   // animal, person, water, lion, insect
  const VASH = [[2, 1, 1, 0, 1], [1, 2, .5, 0, 1], [1, .5, 2, 1, 1], [0, 0, 1, 2, 0], [1, 1, 1, 0, 2]];
  const YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];                 // horse elephant sheep snake dog cat rat cow buffalo tiger deer monkey mongoose lion
  const YP = ['42232221011321', '24332222312320', '23421213312031', '33242111122202', '22124212210211', '22212402213321', '22111042222212', '12312224303221', '03312223412221', '11121120141121', '12220323214221', '33022322212432', '22301212222342', '10121121111224'];
  const GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0], GP = [[6, 5, 1], [6, 6, 0], [0, 0, 6]];     // [groom][bride]: dev, manushya, rakshas
  const FR = { Sun: ['Moon Mars Jupiter', 'Venus Saturn'], Moon: ['Sun Mercury', ''], Mars: ['Sun Moon Jupiter', 'Mercury'], Mercury: ['Sun Venus', 'Moon'], Jupiter: ['Sun Moon Mars', 'Mercury Venus'], Venus: ['Mercury Saturn', 'Sun Moon'], Saturn: ['Mercury Venus', 'Sun Moon Mars'] };
  const feel = (a, b) => FR[a][0].includes(b) ? 1 : FR[a][1].includes(b) ? -1 : 0, MAI = { '2': 5, '1': 4, '-2': 0, '-1': .5 };
  const maitri = (a, b) => { if (a === b) return 5; const x = feel(a, b), y = feel(b, a); return x + y === 0 ? (x ? 1 : 3) : MAI[x + y]; };
  const NADI = k => [0, 1, 2, 2, 1, 0][k % 6];
  function milan(boy, girl) {                                  // each: { sign, deg, nak }
    const tara = (a, b) => [3, 5, 7].includes((mod(b - a, 27) + 1) % 9) ? 0 : 1.5, far = mod(girl.sign - boy.sign, 12) + 1;
    const k = [['varna', 1, VARNA[boy.sign] <= VARNA[girl.sign] ? 1 : 0], ['vashya', 2, VASH[vashya(boy)][vashya(girl)]], ['tara', 3, tara(boy.nak, girl.nak) + tara(girl.nak, boy.nak)], ['yoni', 4, +YP[YONI[boy.nak]][YONI[girl.nak]]],
      ['maitri', 5, maitri(LORD[boy.sign], LORD[girl.sign])], ['gana', 6, GP[GANA[boy.nak]][GANA[girl.nak]]], ['bhakoot', 7, [2, 12, 5, 9, 6, 8].includes(far) ? 0 : 7], ['nadi', 8, NADI(boy.nak) === NADI(girl.nak) ? 0 : 8]].map(([id, max, got]) => ({ id, max, got }));
    return { k, total: k.reduce((a, x) => a + x.got, 0) };
  }

  /* English date of a tithi in a Vikram Samvat year. m counts from Chaitra = 0, ti from Sud Padvo = 0. */
  function find(p, vs, m, ti) {
    const out = [], seen = new Set();
    for (const y of [vs - 57, vs - 56]) for (const ad of [false, true]) for (const s of p.tithiSegs(y, m, ti, ad)) { const dn = p.choose(s, 'sunrise', 'first'); if (!seen.has(dn) && p.sun(dn).vs === vs) { seen.add(dn); out.push({ dn, adhik: ad, s: s.s, e: s.e }); } }
    return out.sort((a, b) => a.dn - b.dn);
  }
  root.Kundli = { lagna, lagnas, chart, milan, find, YP }; if (req) module.exports = root.Kundli;
})(typeof globalThis !== 'undefined' ? globalThis : this);
