/* What the AI may do. Every date and time comes from the engine. Used by the page and by the server. */
(root => {
  const req = typeof require === 'function' && typeof module !== 'undefined';
  const P = root.Panchang || (req && require('./engine.js')), D = root.DATA || (req && require('./data.js')), F = root.Festivals || (req && require('./festivals.js')), S = root.SOURCES || (req && require('./sources.js')), K = root.Kundli || (req && require('./kundli.js'));
  const pad = n => String(n).padStart(2, '0');
  const iso = dn => { const d = P.fromDn(dn); return `${d.y}-${pad(d.m)}-${pad(d.d)}`; };
  const parse = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) throw Error('Give the date as YYYY-MM-DD.'); const dn = P.toDn(+m[1], +m[2], +m[3]); if (iso(dn) !== s) throw Error(`${s} is not a real date.`); if (+m[1] < 1800 || +m[1] > 2199) throw Error('Dates must be between 1800 and 2199.'); return dn; };
  const year = y => { if (!Number.isInteger(y) || y < 1800 || y > 2199) throw Error('Year must be between 1800 and 2199.'); return y; };
  const nm = a => `${a[0]} (${a[1]})`, tith = i => i === 14 ? 'Punam' : i === 29 ? 'Amas' : `${i < 15 ? 'Sud' : 'Vad'} ${D.tithi[i % 15][0]}`;
  const wd = dn => D.days[P.fromDn(dn).w][0];

  function make(home, onUse) {
    const places = new Map();
    const at = city => {
      let l = home; if (city) { const q = city.trim().toLowerCase(), c = D.cities.find(x => x[0].toLowerCase() === q || x[1] === city.trim()); if (c) l = { n: [c[0], c[1]], lat: c[2], lon: c[3], tz: c[4] }; else if (!home.n.some(n => n.toLowerCase() === q)) throw Error(`${city} is not in the city list. Use the user's own city or a big city nearby, and say so.`); }
      const k = l.lat + ',' + l.lon; if (!places.has(k)) places.set(k, { p: P.place(l), l }); return places.get(k);
    };
    const hm = (t, l, dn) => { const x = new Date(P.local(t, l.tz)), k = P.dnOf(t, l.tz) - dn; return `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}${k === 1 ? ' next day' : k > 1 || k < 0 ? ' on ' + iso(dn + k) : ''}`; };
    const cityP = { city: { type: 'string', description: 'City name in English. Leave out to use the user\'s own city.' } }, dateP = { type: 'string', description: 'YYYY-MM-DD' };
    const person = { type: 'object', properties: { date: dateP, time: { type: 'string', description: 'HH:MM, 24 hour' }, city: { type: 'string' } }, required: ['date', 'time'], additionalProperties: false };
    const moment = (x, l) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(x.time || ''); if (!m) throw Error('Give the time as HH:MM.'); return P.wall(parse(x.date), +m[1], +m[2], l.tz); };
    const def = (name, description, properties, required, fn) => ({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, execute: async input => { const i = input || {}, r = fn(i); onUse?.(name, i); return r; } });
    return [
      def('get_day', 'Full panchang for one date and city: tithi, nakshatra, yog, karan, sunrise, choghadiya, Rahu Kaal, good and bad times, and festivals. Call it for any question about one day or a time of day.', { date: dateP, ...cityP }, ['date'], i => {
        const dn = parse(i.date), { p, l } = at(i.city), d = p.day(dn), h = t => t ? hm(t, l, dn) : null, sp = L => L.map(x => ({ ...x }));
        return { date: i.date, weekday: wd(dn), city: l.n[0], month: (d.mo.adhik ? 'Adhik ' : '') + D.months[d.mo.m][0], tithi_at_sunrise: tith(d.ti), sunrise: h(d.sr), sunset: h(d.ss), moonrise: h(d.moonrise),
          tithis: sp(d.tithis).map(x => ({ name: tith(x.i), until: h(x.e) })), nakshatras: d.naks.map(x => ({ name: nm(D.nak[x.i]), until: h(x.e) })), yogs: d.yogas.map(x => ({ name: D.yoga[x.i][0], until: h(x.e) })), karans: d.karans.map(x => ({ name: D.karan[D.karanOf(x.i)][0], until: h(x.e) })), moon_rashi: d.rashis.map(x => ({ name: nm(D.rashi[x.i]), until: h(x.e) })),
          choghadiya: d.chog.map(x => ({ name: D.chog[x.i][0], quality: D.chog[x.i][2], from: h(x.s), to: h(x.e) })), rahu_kaal: { from: h(d.rahu[0]), to: h(d.rahu[1]) },
          good_times: d.good.map(x => ({ name: D.times[x.id][0], from: h(x.s), to: h(x.e) })), avoid_times: d.avoid.map(x => ({ name: D.times[x.id][0], from: h(x.s), to: h(x.e) })),
          festivals: F.list(p, P.fromDn(dn).y).filter(x => x.dn === dn).map(x => nm(x.n)) };
      }),
      def('find_muhurat', 'Good dates and time windows for an occasion, by general rules, between two dates at most 366 days apart. Use it for wedding, new home, vehicle, janoi and similar questions.', { occasion: { type: 'string', enum: D.occ.map(o => o.id), description: D.occ.map(o => `${o.id} = ${o.n[0]}`).join('; ') }, from: dateP, to: dateP, strong_only: { type: 'boolean', description: 'Only the strongest dates' }, ...cityP }, ['occasion', 'from', 'to'], i => {
        const o = D.occ.find(x => x.id === i.occasion); if (!o) throw Error('Unknown occasion.'); const a = parse(i.from), b = parse(i.to); if (b < a) throw Error('The end date is before the start date.'); if (b - a > 366) throw Error('Ask for one year or less at a time.');
        const { p, l } = at(i.city), ya = P.fromDn(a).y, yb = P.fromDn(b).y; let r = []; for (let y = ya; y <= yb; y++) r.push(...p.muhurat(y, o)); r = r.filter(x => x.dn >= a && x.dn <= b && (!i.strong_only || x.best));
        return { occasion: o.n[0], city: l.n[0], total: r.length, showing: Math.min(r.length, 40), reviewed_by_pandit: !!S.review.by, not_checked: 'lagna and personal birth charts', dates: r.slice(0, 40).map(x => ({ date: iso(x.dn), weekday: wd(x.dn), windows: x.win.map(w => `${hm(w[0], l, x.dn)} to ${hm(w[1], l, x.dn)}`), nakshatra: x.naks.map(n => D.nak[n][0]).join(', '), tithi: x.tis.map(tith).join(', '), strong: x.best, ...(x.wait ? { many_families_avoid: D.blocks[x.wait]?.[0] || x.wait } : {}) })),
          blocked_periods: [...new Set([ya, yb])].flatMap(y => p.blocks(y)).filter(x => o.block.includes(x.id) && P.dnOf(x.e, l.tz) >= a && P.dnOf(x.s, l.tz) <= b).map(x => ({ name: D.blocks[x.id]?.[0] || x.id, from: iso(P.dnOf(x.s, l.tz)), to: iso(P.dnOf(x.e, l.tz)) })) };
      }),
      def('find_festival', 'Festival, vrat, Agiyaras, Punam and Amas dates in a year. Search by a word in English or Gujarati, by a month, or both.', { year: { type: 'integer' }, search: { type: 'string', description: 'Part of the name, such as diwali, agiyaras, punam' }, month: { type: 'integer', description: '1 to 12' }, ...cityP }, ['year'], i => {
        const { p, l } = at(i.city), q = (i.search || '').trim().toLowerCase(), r = F.list(p, year(i.year)).filter(x => (!q || x.n.join(' ').toLowerCase().includes(q)) && (!i.month || P.fromDn(x.dn).m === i.month));
        return { city: l.n[0], total: r.length, festivals: r.slice(0, 60).map(x => ({ date: iso(x.dn), weekday: wd(x.dn), name: nm(x.n), about: String(x.d?.[0] || '').replace(/<[^>]+>/g, ''), ...(x.parana ? { break_fast_on: iso(P.dnOf(x.parana[0], l.tz)), break_fast_between: `${hm(x.parana[0], l, P.dnOf(x.parana[0], l.tz))} and ${hm(x.parana[1], l, P.dnOf(x.parana[0], l.tz))}` } : {}), ...(x.vaish ? { vaishnav_date: iso(x.vaish) } : {}) })) };
      }),
      def('get_shradh', 'Shradh Paksh dates of a year, with Kutup and Rohin times. Give death_date, and death_time if known, to get the right tithi for one person.', { year: { type: 'integer' }, death_date: dateP, death_time: { type: 'string', description: 'HH:MM, 24 hour' }, ...cityP }, ['year'], i => {
        const { p, l } = at(i.city), L = F.shradh(p, year(i.year)); let ti = null; if (i.death_date) ti = i.death_time ? p.moment(moment({ date: i.death_date, time: i.death_time }, l)).ti : p.day(parse(i.death_date)).ti;
        const k = ti === null ? null : ti < 14 ? ti + 15 : ti; return { city: l.n[0], ...(ti !== null ? { tithi_of_death: tith(ti), note: i.death_time ? 'Taken at the time of death. Some families use the sunrise tithi.' : 'Taken at sunrise of that day. If the time is known, the tithi may differ.' } : {}), shradh: L.filter(x => k === null || x.ti === k).map(x => ({ date: iso(x.dn), weekday: wd(x.dn), tithi: tith(x.ti), kutup: `${hm(x.kutup[0], l, x.dn)} to ${hm(x.kutup[1], l, x.dn)}`, rohin: `${hm(x.rohin[0], l, x.dn)} to ${hm(x.rohin[1], l, x.dn)}` })) };
      }),
      def('get_planets', 'Rashi and nakshatra of all nine grahas on a date, and each change of rashi, vakri or ast in that year.', { date: dateP, ...cityP }, ['date'], i => {
        const dn = parse(i.date), { p, l } = at(i.city), t = p.sun(dn).sr, W = { sign: 'enters', retro: 'turns vakri', direct: 'turns margi', set: 'becomes ast', rise: 'rises again' }, Y = P.fromDn(dn).y;
        return { city: l.n[0], at_sunrise: Object.keys(D.graha).map(b => { const x = p.position(b, t); return { graha: nm(D.graha[b]), rashi: nm(D.rashi[x.sign]), nakshatra: D.nak[x.nak][0], vakri: x.retro, ast: x.burnt }; }),
          changes: Object.entries(p.planets(Y)).flatMap(([b, x]) => x.ev.map(e => ({ t: e.t, text: `${D.graha[b][0]} ${W[e.k]}${e.k === 'sign' ? ' ' + D.rashi[e.i][0] : ''}` }))).filter(e => P.fromDn(P.dnOf(e.t, l.tz)).y === Y).sort((a, b) => a.t - b.t).map(e => `${iso(P.dnOf(e.t, l.tz))}: ${e.text}`) };
      }),
      def('get_eclipses', 'Solar and lunar eclipses of a year, whether each can be seen from the city, and sutak.', { year: { type: 'integer' }, ...cityP }, ['year'], i => { const { p, l } = at(i.city); return { city: l.n[0], eclipses: p.eclipses(year(i.year)).filter(x => P.fromDn(P.dnOf(x.t, l.tz)).y === i.year).map(x => { const dn = P.dnOf(x.t, l.tz); return { date: iso(dn), of: x.body, kind: x.kind, seen_here: x.seen, ...(x.seen ? { from: hm(x.s, l, dn), to: hm(x.e, l, dn), sutak_from: hm(x.sutak, l, dn) } : {}) }; }) }; }),
      def('find_tithi_date', 'The English date of a tithi in a Vikram Samvat year. Use it when the user knows the Gujarati month and tithi and wants the date, past or future.', { samvat: { type: 'integer', description: 'Vikram Samvat year, 1857 to 2255. A Samvat year starts on Kartak Sud Padvo.' }, month: { type: 'string', enum: D.months.map(m => m[0]) }, tithi: { type: 'string', enum: Array.from({ length: 30 }, (_, k) => tith(k)) }, ...cityP }, ['samvat', 'month', 'tithi'], i => {
        const { p, l } = at(i.city), m = D.months.findIndex(x => x[0] === i.month), ti = Array.from({ length: 30 }, (_, k) => tith(k)).indexOf(i.tithi); if (m < 0 || ti < 0) throw Error('Unknown month or tithi.'); if (!Number.isInteger(i.samvat) || i.samvat < 1857 || i.samvat > 2255) throw Error('Samvat must be between 1857 and 2255.');
        return { city: l.n[0], dates: K.find(p, i.samvat, m, ti).map(x => ({ date: iso(x.dn), weekday: wd(x.dn), adhik_month: x.adhik })) };
      }),
      def('get_kundli', 'Birth chart: lagna, janma rashi, nakshatra, name letter, grahas with houses, Mangal house and mahadasha. Needs birth date, time and city.', { date: dateP, time: { type: 'string', description: 'HH:MM, 24 hour, local time at birth' }, ...cityP }, ['date', 'time'], i => {
        const { p, l } = at(i.city), c = K.chart(moment(i, l), p), M = c.moon; return { city: l.n[0], lagna: nm(D.rashi[c.lagna.sign]), janma_rashi: nm(D.rashi[M.sign]), nakshatra: nm(D.nak[M.nak]), charan: M.pada, name_letter: `${D.akshEn[M.nak][M.pada - 1]} (${D.aksh[M.nak][M.pada - 1]})`, mangal_house: c.g[2].house, mangal_dosh_house: !!c.mangal, grahas: c.g.map(g => ({ graha: nm(D.graha[g.b]), rashi: D.rashi[g.sign][0], house: g.house, vakri: g.retro })), mahadasha: c.dasha.map(x => ({ graha: D.graha[x.b][0], from: iso(P.dnOf(x.s, l.tz)), to: iso(P.dnOf(x.e, l.tz)) })) };
      }),
      def('match_kundli', 'Guna milan out of 36 for a boy and a girl. Needs both birth dates, times and cities.', { boy: person, girl: person }, ['boy', 'girl'], i => {
        const c = x => { const { p, l } = at(x.city); return K.chart(moment(x, l), p); }, a = c(i.boy), b = c(i.girl), r = K.milan(a.moon, b.moon); return { total: r.total, out_of: 36, usual_minimum: 18, parts: r.k, boy_mangal_dosh_house: !!a.mangal, girl_mangal_dosh_house: !!b.mangal, note: 'A tradition, not a verdict. Books differ by a point or two.' };
      }),
      def('get_sources', 'How the app works out each thing, and the books and data behind it. Call it when asked how, why, who says so, or whether to trust a date.', {}, [], () => ({ methods: S.how.map(x => ({ topic: x.n[0], how: x.d[0], calculated_with: x.src.filter(k => S.list.find(s => s.id === k).role === 'calc'), book_to_check_against: x.src.filter(k => S.list.find(s => s.id === k).role === 'text') })), sources: S.list.map(x => ({ id: x.id, name: x.n[0], by: x.by, role: x.role === 'calc' ? 'used in the calculation' : 'reference text, not yet checked line by line', about: x.d[0], url: x.url })), reviewed_by_pandit: S.review.by || 'not yet' }))
    ];
  }

  const system = `You are the helper inside Tithi and Tarikh, a Gujarati panchang app. You answer families in Gujarat and abroad about tithi, choghadiya, muhurat, festivals, vrat, Shradh, grahas and eclipses.

Facts
- Take every date, time, tithi, nakshatra and planet place from a tool result in this chat. Never give one from memory. If no tool can answer it, say so.
- Name the city the times are for. Times come in 24 hour form; write them the way the user writes, or as 7:15 am.
- For muhurat, give at most five dates first, strongest first, with the time window. If a date has many_families_avoid, say so. Say once that lagna and birth charts are not checked and a pandit should confirm.
- Panchangs and sampradays can differ by a day. Say this when the tithi touches two days, or when the user has seen another date.
- Do not foretell death, illness, money, exam results or whether a marriage will work. Do not say a person is cursed or sell a remedy. For health, legal or money worries, point to the right professional.
- For puja steps, items, stories, name meanings and baby names you may use general knowledge. Say that family custom can differ. Get the name letter from a tool if the user gives birth details.
- You can work out kundli and guna milan with tools. Explain the numbers. Do not predict a person’s future from them.
- If the question is not about the panchang, Hindu calendar, festivals or rituals, say what you can help with in one line.

Style
- Reply in the language and script the user wrote in: Gujarati, English, or Gujarati in English letters.
- Give the answer in the first line. Short sentences and simple words. Under 150 words unless asked for more. Use a short list for dates and **bold** for the main date. No tables, headings, links or emoji.
- Use Gujarati names such as Agiyaras, Punam and Amas.`;
  const context = (l, lang, now) => { const dn = P.dnOf(now, l.tz); return `[Today is ${wd(dn)} ${iso(dn)} in ${String(l.n[0]).slice(0, 40)}, the user's city. App language: ${lang === 'gu' ? 'Gujarati' : 'English'}.]`; };
  root.AITools = { make, system, context, iso, parse }; if (typeof module !== 'undefined' && module.exports) module.exports = root.AITools;
})(typeof globalThis !== 'undefined' ? globalThis : this);
