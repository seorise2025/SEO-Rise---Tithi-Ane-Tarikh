// Checks the engine against known positions. Needs no database.
import test from 'node:test';
import assert from 'node:assert/strict';

const REF = [["1850-03-05T02:30:00Z", 322.4368, 224.2754, 341.6577], ["1947-08-14T18:30:00Z", 117.989, 93.9835, 29.8689], ["1990-01-14T04:00:00Z", 269.9991, 126.8414, 304.9037], ["2027-10-29T12:00:00Z", 191.5875, 190.7288, 2.2289], ["2150-06-01T20:00:00Z", 45.4134, 128.6791, 324.5203]];
// Reference values come from the Swiss Ephemeris, not from this app.
test('kundli, matching and the tithi finder', async () => {
  const { createRequire } = await import('node:module'), rq = createRequire(import.meta.url), P = rq('../engine.js'), K = rq('../kundli.js'), D = rq('../data.js');
  const c = D.cities.find(x => x[0] === 'Ahmedabad'), p = P.place({ n: [c[0], c[1]], lat: c[2], lon: c[3], tz: c[4] });
  for (const [iso, sun, moon, asc] of REF) { const t = Date.parse(iso), near = (a, b) => assert.ok(Math.abs(P.diff(a, b)) < 0.006, `${iso} ${a} ${b}`); near(P.sid('Sun', t), sun); near(P.sid('Moon', t), moon); near(K.lagna(t, p.loc), asc); }
  for (let y = 1801; y < 2199; y += 13) { const d = p.day(P.toDn(y, 7, 9)), h = K.find(p, d.vs, d.mo.m, d.ti).map(x => x.dn); assert.ok(h.includes(d.dn) || h.includes(d.dn - 1), String(y)); assert.equal(K.lagnas(d, p.loc).reduce((a, x) => a + x.e - x.s, 0), d.nsr - d.sr); }
  const m = (sign, nak) => ({ sign, deg: 5, nak }); assert.equal(K.milan(m(0, 0), m(0, 0)).total, 28);
});
