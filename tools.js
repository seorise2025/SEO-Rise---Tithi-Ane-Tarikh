/* What the AI may do. Every date and time comes from the engine. Used by the page and by the server. */
(root => {
  const req = typeof require === 'function' && typeof module !== 'undefined';
  const P = root.Panchang || (req && require('./engine.js')), D = root.DATA || (req && require('./data.js')), F = root.Festivals || (req && require('./festivals.js')), S = root.SOURCES || (req && require('./sources.js'));
  const pad = n => String(n).padStart(2, '0');
  const iso = dn => { const d = P.fromDn(dn); return `${d.y}-${pad(d.m)}-${pad(d.d)}`; };
  const parse = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) throw Error('Give the date as YYYY-MM-DD.'); const dn = P.toDn(+m[1], +m[2], +m[3]); if (iso(dn) !== s) throw Error(`${s} is not a real date.`); if (+m[1] < 1950 || +m[1] > 2098) throw Error('Dates must be between 1950 and 2098.'); return dn; };
  const year = y => { if (!Number.isInteger(y) || y < 1950 || y > 2098) throw Error('Year must be between 1950 and 2098.'); return y; };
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
        return { city: l.n[0], total: r.length, festivals: r.slice(0, 60).map(x => ({ date: iso(x.dn), weekday: wd(x.dn), name: nm(x.n), about: String(x.d?.[0] || '').replace(/<[^>]+>/g, '') })) };
      }),
      def('get_shradh', 'Shradh Paksh dates of a year, with Kutup and Rohin times. Give death_date to get the right tithi for one person.', { year: { type: 'integer' }, death_date: dateP, ...cityP }, ['year'], i => {
        const { p, l } = at(i.city), L = F.shradh(p, year(i.year)); let ti = null; if (i.death_date) { ti = p.day(parse(i.death_date)).ti; }
        const k = ti === null ? null : ti < 14 ? ti + 15 : ti; return { city: l.n[0], ...(ti !== null ? { tithi_of_death: tith(ti), note: 'Taken at sunrise of that day. If the time is known, the tithi may differ.' } : {}), shradh: L.filter(x => k === null || x.ti === k).map(x => ({ date: iso(x.dn), weekday: wd(x.dn), tithi: tith(x.ti), kutup: `${hm(x.kutup[0], l, x.dn)} to ${hm(x.kutup[1], l, x.dn)}`, rohin: `${hm(x.rohin[0], l, x.dn)} to ${hm(x.rohin[1], l, x.dn)}` })) };
      }),
      def('get_planets', 'Rashi and nakshatra of all nine grahas on a date, and each change of rashi, vakri or ast in that year.', { date: dateP, ...cityP }, ['date'], i => {
        const dn = parse(i.date), { p, l } = at(i.city), t = p.sun(dn).sr, W = { sign: 'enters', retro: 'turns vakri', direct: 'turns margi', set: 'becomes ast', rise: 'rises again' }, Y = P.fromDn(dn).y;
        return { city: l.n[0], at_sunrise: Object.keys(D.graha).map(b => { const x = p.position(b, t); return { graha: nm(D.graha[b]), rashi: nm(D.rashi[x.sign]), nakshatra: D.nak[x.nak][0], vakri: x.retro, ast: x.burnt }; }),
          changes: Object.entries(p.planets(Y)).flatMap(([b, x]) => x.ev.map(e => ({ t: e.t, text: `${D.graha[b][0]} ${W[e.k]}${e.k === 'sign' ? ' ' + D.rashi[e.i][0] : ''}` }))).filter(e => P.fromDn(P.dnOf(e.t, l.tz)).y === Y).sort((a, b) => a.t - b.t).map(e => `${iso(P.dnOf(e.t, l.tz))}: ${e.text}`) };
      }),
      def('get_eclipses', 'Solar and lunar eclipses of a year, whether each can be seen from the city, and sutak.', { year: { type: 'integer' }, ...cityP }, ['year'], i => { const { p, l } = at(i.city); return { city: l.n[0], eclipses: p.eclipses(year(i.year)).filter(x => P.fromDn(P.dnOf(x.t, l.tz)).y === i.year).map(x => { const dn = P.dnOf(x.t, l.tz); return { date: iso(dn), of: x.body, kind: x.kind, seen_here: x.seen, ...(x.seen ? { from: hm(x.s, l, dn), to: hm(x.e, l, dn), sutak_from: hm(x.sutak, l, dn) } : {}) }; }) }; }),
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
- If the question is not about the panchang, Hindu calendar, festivals or rituals, say what you can help with in one line.

Style
- Reply in the language and script the user wrote in: Gujarati, English, or Gujarati in English letters.
- Give the answer in the first line. Short sentences and simple words. Under 150 words unless asked for more. Use a short list for dates and **bold** for the main date. No tables, headings, links or emoji.
- Use Gujarati names such as Agiyaras, Punam and Amas.`;
  const context = (l, lang, now) => { const dn = P.dnOf(now, l.tz); return `[Today is ${wd(dn)} ${iso(dn)} in ${String(l.n[0]).slice(0, 40)}, the user's city. App language: ${lang === 'gu' ? 'Gujarati' : 'English'}.]`; };
  root.AITools = { make, system, context, iso, parse }; if (typeof module !== 'undefined' && module.exports) module.exports = root.AITools;
})(typeof globalThis !== 'undefined' ? globalThis : this);
