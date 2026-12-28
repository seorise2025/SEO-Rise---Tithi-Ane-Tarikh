// Checks the static site. Needs no database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from './export.mjs';

for (const site of ['https://tithi.example', 'https://owner.example/Some-Repo/']) test(`static site at ${site}`, async () => {
  const out = await mkdtemp(join(tmpdir(), 'site-'));
  try {
    const { base, pages } = await build(out, site), sub = new URL(base).pathname.replace(/\/$/, ''), files = new Set((await readdir(out, { recursive: true })).map(f => f.replaceAll('\\', '/')));
    assert.ok(pages > 300);
    // GitHub Pages serves /name from name.html
    const has = p => p === '' || files.has(p + '.html') || (files.has(p) && /\.\w+$/.test(p)) || p === 'app', broken = new Set();
    for (const f of files) if (f.endsWith('.html')) for (const m of (await readFile(join(out, f), 'utf8')).matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      let u = m[1]; if (u.startsWith(base + '/')) u = u.slice(base.length - sub.length); if (!u.startsWith('/')) continue;
      if (!u.startsWith(sub + '/') || !has(u.slice(sub.length + 1).split(/[?#]/)[0])) broken.add(`${f}: ${u}`);
    }
    assert.deepEqual([...broken].slice(0, 5), []);
    const locs = [...(await readFile(join(out, 'sitemap.xml'), 'utf8')).matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]); assert.ok(locs.length > 150);
    for (const u of locs) { const p = u.slice(base.length + 1), h = await readFile(join(out, p ? p + '.html' : 'index.html'), 'utf8'); assert.ok(h.includes(`<link rel="canonical" href="${u}">`) && !h.includes('noindex'), u); assert.equal(h.match(/<h1/g).length, 1, u); }
    assert.match(await readFile(join(out, 'app.html'), 'utf8'), /<html lang="en" data-host="static">/); assert.match(await readFile(join(out, 'index.html'), 'utf8'), /id="datto"/);
    assert.match(await readFile(join(out, 'choghadiya/london.html'), 'utf8'), /<main id="main" data-day="\d{4}-\d\d-\d\d" data-tz="Europe\/London">/);
    for (const f of files) assert.doesNotMatch(f, /server|node_modules|\.env|db\//);
  } finally { await rm(out, { recursive: true, force: true }); }
});
