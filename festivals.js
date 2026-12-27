/* Turns the rules in data.js into dated lists for a place and a year. */
(function (root) {
  const P = root.Panchang || require('./engine.js'), D = root.DATA || require('./data.js');
  const { MIN, HR, DAY } = P;
  const cache = new WeakMap();

  /* the part of [s,e] left after taking out bhadra */
  const cut = (w, bad) => { let r = [w]; for (const b of bad) r = r.flatMap(([s, e]) => b.s >= e || b.e <= s ? [[s, e]] : [[s, b.s], [b.e, e]].filter(x => x[1] - x[0] > 10 * MIN)); return r[0] || null; };
  const meet = (a, b) => { const s = Math.max(a[0], b[0]), e = Math.min(a[1], b[1]); return e - s > 10 * MIN ? [s, e] : a; };

  function window(p, dn, tm, seg) {
    const d = p.day(dn), S = [seg.s, seg.e], bh = d.avoid.filter(x => x.id === 'bhadra');
    switch (tm) {
      case 'morning': { const c = d.chog.find(x => !x.night && [2, 3, 5, 1].includes(x.i) && !x.vela); return c ? [c.s, c.e] : [d.sr, d.sr + d.D / 8]; }
      case 'forenoon': return meet(p.W.forenoon(d), S);
      case 'ghat': return meet([d.sr, d.sr + d.D / 3], S);
      case 'day': return [d.sr, d.ss];
      case 'midday': return meet(p.W.midday(d), S);
      case 'afternoon': return meet(p.W.afternoon(d), S);
      case 'vijay': { const v = d.good.find(x => x.id === 'vijay'); return [v.s, v.e]; }
      case 'pradosh': case 'diwali': return meet(p.W.pradosh(d), S);
      case 'midnight': return p.W.midnight(d);
      case 'moonrise': { const r = p.moonrise(dn); return [r, null]; }
      case 'holi': { const w = cut(p.W.pradosh(d), bh), mid = p.W.midnight(d)[1]; return w || (bh[0] && bh[0].e < mid ? [bh[0].e, mid] : p.W.pradosh(d)); }
      case 'rakhi': return cut([Math.max(d.sr, seg.s), Math.min(d.ss + d.N * .2, seg.e)], bh) || [d.sr, d.ss];
    } return null;
  }

  function list(p, y) {
    let by = cache.get(p); if (!by) cache.set(p, by = {}); if (by[y]) return by[y];
    const out = [], c = p.ctx(y), inY = dn => P.fromDn(dn).y === y;
    const add = (dn, o) => { if (inY(dn)) out.push({ dn, ...o }); };
    const seen = new Set();
    for (const f of D.fest) for (const seg of p.tithiSegs(y, f.m, f.t)) {
      let dn;
      if (f.w === 'agiyaras') dn = p.agiyaras(seg).dn;
      else if (f.p === 'randhan') { const s = p.at(c.tithi, seg.e + 1000); dn = p.choose(s, 'sunset', 'last') - 1; }          // the day before Shitala Satam
      else if (f.p === 'gauri') { const s = p.at(c.tithi, seg.s + 4.5 * DAY), g = p.tithiSegs(y, 3, 14)[0] || s; dn = p.choose(g, 'sunrise', 'first') - 4; }     // five days up to Guru Purnima
      else if (f.w === 'dawn') { dn = P.dnOf(seg.e, p.loc.tz); if (p.sun(dn).sr - 48 * MIN > seg.e) dn--; if (p.sun(dn).sr - 48 * MIN < seg.s) dn++; }
      else dn = p.choose(seg, f.w, f.p);
      if (!inY(dn)) continue;
      add(dn, { id: f.id, c: f.c, n: f.n, d: f.d, seg, win: f.tm && window(p, dn, f.tm, seg), bhadra: f.id === 'holi' && p.day(dn).avoid.filter(x => x.id === 'bhadra').map(x => x.e).pop() });
      if (f.id === 'ram') { const l = p.choose(seg, 'sunrise', 'last'); if (l > dn) add(l, { id: 'ram2', c: 'fest', n: ['Ram Navami (Vaishnav day)', 'રામ નવમી (વૈષ્ણવ)'], d: ['Many Vaishnav mandirs keep it today.', 'ઘણાં વૈષ્ણવ મંદિરો આજે ઊજવે છે.'], seg }); }
      if (f.id === 'holi') add(dn + 1, { id: 'dhuleti', c: 'big', n: ['Dhuleti', 'ધૂળેટી'], d: ['Colours, water, dhani and khajur.', 'રંગ, પાણી, ધાણી અને ખજૂર.'] });
      if (f.id === 'janm') add(dn + 1, { id: 'nand', c: 'fest', n: ['Nand Mahotsav (Parna Nom)', 'નંદ મહોત્સવ (પારણાં નોમ)'], d: ['Break the fast. Matki and panjiri.', 'પારણાં કરો. મટકી ફોડ અને પંજરી.'] });
    }
    // the empty day that sometimes sits between Diwali and New Year
    const dv = out.find(x => x.id === 'diwali'), bv = out.find(x => x.id === 'bestu');
    if (dv && bv && bv.dn - dv.dn === 2) add(dv.dn + 1, { id: 'dhoko', c: 'fest', n: ['Dhoko (gap day)', 'ધોકો (પડતર દિવસ)'], d: ['Amas is not over by sunrise, so New Year waits a day.', 'સૂર્યોદયે અમાસ પૂરી નથી, એટલે નવું વર્ષ એક દિવસ પછી.'] });
    if (bv) { const s = p.sun(bv.dn); bv.n = [`Bestu Varsh (Samvat ${s.vs})`, `બેસતું વર્ષ (સંવત ${s.vs})`]; }

    for (const M of c.months) for (const T of c.tithi) {
      if (T.s < M.s - 1000 || T.s >= M.e - 1000) continue;
      const k = M.adhik ? 'a' : M.m, sg = T.i < 15 ? 's' : 'v', t15 = T.i % 15;
      const name = M.adhik ? ['Adhik ' + D.months[M.m][0], 'અધિક ' + D.months[M.m][1]] : D.months[M.m];
      if (t15 === 10) { const e = p.agiyaras(T); const big = ['7s', '2s', '3s'].includes(k + sg); add(e.dn, { id: 'agi' + k + sg, c: 'agiyaras', big, n: D.agiyaras[k + sg], d: ['Vishnu fast. No grains. Break the fast next day in the parana time.', 'વિષ્ણુનો ઉપવાસ. અનાજ નહીં. બીજા દિવસે પારણાંના સમયે પારણાં.'], seg: T, parana: e.parana, vaish: e.vaish }); }
      if (T.i === 14) { const dn = p.choose(T, 'sunrise', 'first'); add(dn, { id: 'punam', c: 'punam', n: [name[0] + ' Punam', name[1] + ' પૂનમ'], d: ['Full moon. Satyanarayan katha, daan, darshan.', 'પૂનમ. સત્યનારાયણ કથા, દાન, દર્શન.'], seg: T, full: T.e }); }
      if (T.i === 29) { const dn = p.choose(T, 'sunrise', 'first'), w = p.sun(dn).w; const sp = w === 1 ? ['Somvati Amas', 'સોમવતી અમાસ'] : w === 6 ? ['Shani Amas', 'શનિ અમાસ'] : null; add(dn, { id: 'amas', c: 'amas', n: sp ? [`${sp[0]} (${name[0]})`, `${sp[1]} (${name[1]})`] : [name[0] + ' Amas', name[1] + ' અમાસ'], big: !!sp, d: ['New moon. Tarpan for ancestors, daan. Avoid new work.', 'અમાસ. પિતૃ તર્પણ, દાન. નવું કામ ટાળવું.'], seg: T, dark: T.e }); }
      if (T.i === 3) add(p.choose(T, 'midday', 'purva'), { id: 'vinayak', c: 'vrat', n: ['Vinayak Choth', 'વિનાયક ચોથ'], d: ['Ganesh puja at midday.', 'બપોરે ગણેશ પૂજા.'], seg: T });
      if (T.i === 18) { const dn = p.choose(T, 'moonrise', 'first'), an = p.sun(dn).w === 2; add(dn, { id: 'sankat', c: 'vrat', big: an, n: an ? ['Angarki Choth', 'અંગારકી ચોથ'] : ['Sankat Choth', 'સંકટ ચોથ'], d: ['Ganesh fast. Eat after you see the Moon.', 'ગણેશનો ઉપવાસ. ચંદ્ર દર્શન પછી જમવું.'], seg: T, win: [p.moonrise(dn), null] }); }
      if (t15 === 12) { const dn = p.choose(T, 'pradosh', 'max'), w = p.sun(dn).w, sp = { 1: ['Som Pradosh', 'સોમ પ્રદોષ'], 2: ['Bhom Pradosh', 'ભોમ પ્રદોષ'], 6: ['Shani Pradosh', 'શનિ પ્રદોષ'] }[w]; add(dn, { id: 'pradosh', c: 'vrat', n: sp || ['Pradosh Vrat', 'પ્રદોષ વ્રત'], d: ['Shiv puja at dusk.', 'સાંજે શિવ પૂજા.'], seg: T, win: p.W.pradosh(p.sun(dn)) }); }
      if (T.i === 28 && M.m !== 10) { const dn = p.choose(T, 'midnight', 'first'); add(dn, { id: 'mshiv', c: 'vrat', n: ['Masik Shivratri', 'માસિક શિવરાત્રી'], d: ['Monthly night of Shiv.', 'દર મહિનાની શિવરાત્રી.'], seg: T, win: p.W.midnight(p.sun(dn)) }); }
      if (T.i === 7) add(p.atham(T), { id: 'durga', c: 'vrat', n: ['Sud Atham (Mataji)', 'સુદ આઠમ (માતાજી)'], d: ['Monthly day of Mataji.', 'દર મહિનાની માતાજીની આઠમ.'], seg: T });
      if (T.i === 22 && M.m !== 7) add(p.choose(T, 'pradosh', 'max'), { id: 'kalash', c: 'vrat', n: ['Vad Atham (Kalashtami)', 'વદ આઠમ (કાળાષ્ટમી)'], d: ['Kal Bhairav puja at dusk.', 'સાંજે કાળ ભૈરવની પૂજા.'], seg: T });
      if (T.i === 1) add(p.choose(T, 'sunrise', 'first'), { id: 'bij', c: 'vrat', n: ['Sud Bij (Ramdev Pir)', 'સુદ બીજ (રામદેવ પીર)'], d: ['Monthly day of Ramdev Pir.', 'દર મહિનાની રામદેવ પીરની બીજ.'], seg: T });
      if (T.i === 0) { const dn = p.chandra(M), u = p.sun(dn).ss, z = p.day(dn).moonset; add(dn, { id: 'chandra', c: 'vrat', n: ['Chandra Darshan', 'ચંદ્ર દર્શન'], d: ['First evening to see the new Moon. Look west after sunset.', 'નવા ચંદ્રનાં પહેલાં દર્શન. સૂર્યાસ્ત પછી પશ્ચિમમાં જુઓ.'], win: z > u ? [u, z] : null }); }
    }
    // Shravan month, Dashama
    for (const M of c.months) if (M.adhik || M.m === 4) { const T = p.at(c.tithi, M.s + 1000), a = p.choose(T, 'sunrise', 'first'); add(a, M.adhik ? { id: 'adhik', c: 'fest', n: ['Adhik (Purushottam) month begins', 'અધિક (પુરુષોત્તમ) માસ શરૂ'], d: ['Extra month. Bhakti, katha and daan. No weddings.', 'વધારાનો મહિનો. ભક્તિ, કથા અને દાન. લગ્ન નહીં.'] } : { id: 'shravan', c: 'fest', n: ['Shravan month begins', 'શ્રાવણ માસ શરૂ'], d: ['A month of Shiv. Monday fasts, jal abhishek.', 'શિવનો મહિનો. સોમવારના ઉપવાસ, જળ અભિષેક.'] }); if (!M.adhik) for (let dn = a; p.sun(dn).sr < M.e; dn++) if (p.sun(dn).w === 1) add(dn, { id: 'somvar', c: 'vrat', n: ['Shravan Somvar', 'શ્રાવણ સોમવાર'], d: ['Shiv fast and jal abhishek.', 'શિવનો ઉપવાસ અને જળ અભિષેક.'] }); }
    // Sun into each rashi
    for (const s of p.sankranti(y)) { const dn0 = P.dnOf(s.t, p.loc.tz), dn = s.t > p.sun(dn0).ss ? dn0 + 1 : dn0, R = D.rashi[s.i]; add(dn, { id: 'sank' + s.i, c: s.i === 9 ? 'fest' : 'sank', n: s.i === 9 ? ['Makar Sankranti (punya kaal)', 'મકર સંક્રાંતિ (પુણ્ય કાળ)'] : [`${R[0]} Sankranti`, `${R[1]} સંક્રાંતિ`], d: s.i === 8 ? ['Kamurta begins. No weddings until Makar Sankranti.', 'કમુરતાં શરૂ. મકર સંક્રાંતિ સુધી લગ્ન નહીં.'] : s.i === 11 ? ['Minarak Kamurta begins. No weddings for a month.', 'મીનારક કમુરતાં શરૂ. એક મહિનો લગ્ન નહીં.'] : s.i === 9 ? ['Kamurta ends. Snan, til and daan.', 'કમુરતાં પૂરાં. સ્નાન, તલ અને દાન.'] : ['Sun changes rashi. Daan and snan.', 'સૂર્ય રાશિ બદલે. દાન અને સ્નાન.'], at: s.t }); }
    const kite = y >= 1935 && y <= 2080 ? 14 : P.fromDn(P.dnOf(p.sankranti(y).find(s => s.i === 9 && new Date(s.t).getUTCFullYear() === y).t, 'Asia/Kolkata')).d;
    const SINCE = { 126: 1950, 51: 1960, 815: 1947, 102: 1948, 1031: 1951 };
    for (const [m, d0, k, en, gu, a, b] of D.fixed) for (const d of [m === 1 && d0 < 20 ? kite + d0 - 14 : d0]) if (y >= (SINCE[`${m}${d0}`] || 0)) add(P.toDn(y, m, d), { id: 'fx' + m + d, c: k, n: [en, gu], d: [a, b] });
    // Pushya with Thursday or Sunday
    for (const N of c.nak) if (N.i === 7) for (let dn = P.dnOf(N.s, p.loc.tz) - 1; dn <= P.dnOf(N.e, p.loc.tz); dn++) { const s = p.sun(dn), a = Math.max(N.s, s.sr), b = Math.min(N.e, s.nsr); if ((s.w === 4 || s.w === 0) && b - a > 20 * MIN) add(dn, { id: 'pushya', c: 'yog', big: true, n: s.w === 4 ? ['Guru Pushya Yog', 'ગુરુ પુષ્ય યોગ'] : ['Ravi Pushya Yog', 'રવિ પુષ્ય યોગ'], d: ['Best day to buy gold and start work. Not for weddings.', 'સોનું ખરીદવા અને કામ શરૂ કરવા ઉત્તમ. લગ્ન માટે નહીં.'], win: [a, b] }); }
    for (const e of p.eclipses(y)) { const dn = P.dnOf(e.t, p.loc.tz), sun = e.body === 'sun'; add(dn, { id: 'grahan', c: 'grahan', big: e.seen, e, n: sun ? ['Surya Grahan', 'સૂર્ય ગ્રહણ'] : ['Chandra Grahan', 'ચંદ્ર ગ્રહણ'], d: e.seen ? ['Seen from your city. Follow sutak.', 'તમારા શહેરમાં દેખાશે. સૂતક પાળવું.'] : ['Not seen from your city, so no sutak.', 'તમારા શહેરમાં નહીં દેખાય, એટલે સૂતક નહીં.'], win: e.seen ? [e.s, e.e] : null }); }
    const rank = { big: 0, grahan: 1, agiyaras: 2, fest: 3, punam: 4, amas: 5, yog: 6, civic: 7, vrat: 8, sank: 9 };
    out.sort((a, b) => a.dn - b.dn || rank[a.c] - rank[b.c]);
    return by[y] = out;
  }

  function shradh(p, y) {
    const out = [];
    const pu = p.tithiSegs(y, 5, 14)[0]; if (!pu) return out;
    for (let i = 14; i < 30; i++) { const seg = p.tithiSegs(y, 5, i)[0]; if (!seg) continue; let dn = p.choose(seg, 'afternoon', 'max'); const d = p.sun(dn), m = d.D / 15; out.push({ dn, ti: i, seg, kutup: [d.sr + 7 * m, d.sr + 8 * m], rohin: [d.sr + 8 * m, d.sr + 9 * m], aparahn: [d.sr + 9 * m, d.sr + 12 * m] }); }
    return out;
  }
  root.Festivals = { list, shradh }; if (typeof module !== 'undefined' && module.exports) module.exports = root.Festivals;
})(typeof globalThis !== 'undefined' ? globalThis : this);
