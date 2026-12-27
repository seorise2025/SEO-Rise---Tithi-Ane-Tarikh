// Fills the knowledge tables from the app's own engine. Usage: node db/seed.mjs [first year] [last year] [city ...]
import { createRequire } from 'node:module';
import pg from 'pg';
const need = createRequire(import.meta.url), P = need('../engine.js'), D = need('../data.js'), F = need('../festivals.js'), S = need('../sources.js');
if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL first.');
const now = new Date().getUTCFullYear(), [a = now, b = +a + 2, ...only] = process.argv.slice(2), y0 = +a, y1 = +b;
if (!(y0 >= 1950 && y1 <= 2098 && y1 >= y0)) throw Error('Years must be between 1950 and 2098.');
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const put = async (table, cols, rows) => { for (let i = 0; i < rows.length; i += 500) await c.query(`insert into ${table} select * from jsonb_populate_recordset(null::${table}, $1::jsonb)`.replace(' select *', ` (${cols}) select ${cols}`), [JSON.stringify(rows.slice(i, i + 500))]); };
const v = S.version, iso = dn => new Date(dn * P.DAY).toISOString().slice(0, 10), ts = t => t ? new Date(t).toISOString() : null;

await c.query('begin');
await c.query('delete from method_sources'); await c.query('delete from methods'); await c.query('delete from sources');
await put('sources', 'id,role,name_en,name_gu,author,url,licence,about_en,about_gu', S.list.map(x => ({ id: x.id, role: x.role, name_en: x.n[0], name_gu: x.n[1], author: x.by, url: x.url, licence: x.licence, about_en: x.d[0], about_gu: x.d[1] })));
await put('methods', 'id,name_en,name_gu,how_en,how_gu', S.how.map(x => ({ id: x.id, name_en: x.n[0], name_gu: x.n[1], how_en: x.d[0], how_gu: x.d[1] })));
await put('method_sources', 'method_id,source_id', S.how.flatMap(x => x.src.map(s => ({ method_id: x.id, source_id: s }))));
await c.query('delete from occasion_rules where version = $1', [v]);
await put('occasion_rules', 'id,version,name_en,name_gu,rule,reviewed_by,reviewed_on', D.occ.map(({ id, n, ...rule }) => ({ id, version: v, name_en: n[0], name_gu: n[1], rule, reviewed_by: S.review.by, reviewed_on: S.review.on })));
await c.query(`insert into cities (name_en, name_gu, lat, lon, tz) select * from jsonb_to_recordset($1::jsonb) as x(name_en text, name_gu text, lat float8, lon float8, tz text)
  on conflict (name_en) do update set name_gu = excluded.name_gu, lat = excluded.lat, lon = excluded.lon, tz = excluded.tz`, [JSON.stringify(D.cities.map(x => ({ name_en: x[0], name_gu: x[1], lat: x[2], lon: x[3], tz: x[4] })))]);
await c.query('commit');

const ids = Object.fromEntries((await c.query('select id, name_en from cities')).rows.map(r => [r.name_en, r.id])); let n = 0;
for (const x of D.cities.filter(x => !only.length || only.includes(x[0]))) {
  const id = ids[x[0]];
  for (let y = y0; y <= y1; y++) {
    const p = P.place({ lat: x[2], lon: x[3], tz: x[4] }), days = [], fest = new Map(), muh = [];
    for (let dn = P.toDn(y, 1, 1); dn <= P.toDn(y, 12, 31); dn++) { const d = p.day(dn);
      days.push({ city_id: id, day: iso(dn), version: v, tithi: d.ti, month: d.mo.m, adhik: !!d.mo.adhik, nakshatra: P.mod(Math.floor(P.moonS(d.sr) / (360 / 27)), 27), sunrise: ts(d.sr), sunset: ts(d.ss), moonrise: ts(d.moonrise),
        detail: { tithis: d.tithis, nakshatras: d.naks, yogs: d.yogas, karans: d.karans, choghadiya: d.chog, rahu: d.rahu, good: d.good, avoid: d.avoid } }); }
    for (const f of F.list(p, y)) fest.set(`${f.dn} ${f.id} ${f.n[0]}`, { city_id: id, day: iso(f.dn), festival_id: String(f.id), version: v, name_en: f.n[0], name_gu: f.n[1], kind: f.c });
    for (const o of D.occ) for (const m of p.muhurat(y, o)) muh.push({ city_id: id, occasion_id: o.id, day: iso(m.dn), version: v, windows: m.win.map(w => w.map(ts)), strong: !!m.best, waits_for: m.wait });
    await c.query('begin');
    for (const t of ['panchang_days', 'festival_days', 'muhurat_days']) await c.query(`delete from ${t} where city_id = $1 and day between $2 and $3`, [id, `${y}-01-01`, `${y}-12-31`]);
    await put('panchang_days', 'city_id,day,version,tithi,month,adhik,nakshatra,sunrise,sunset,moonrise,detail', days);
    await put('festival_days', 'city_id,day,festival_id,version,name_en,name_gu,kind', [...fest.values()]);
    await put('muhurat_days', 'city_id,occasion_id,day,version,windows,strong,waits_for', muh);
    await c.query('commit'); n += days.length;
  }
  console.log(`${x[0]}: ${y0} to ${y1} stored`);
}
await c.end(); console.log(`Done. ${n} days stored.`);
