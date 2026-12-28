// Writes the whole site as plain files for free static hosting, such as GitHub Pages. No server, database or key.
// Use: SITE_URL=https://example.com node server/export.mjs out
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FILES, page, routes, shorts, appPage, DB, sitemap, robots, llms, missing } from './pages.mjs';

const ROOT = new URL('../', import.meta.url);
export async function build(out, site, { now = Date.now(), verify = {} } = {}) {
  const url = new URL(site); if (url.protocol !== 'https:') throw Error('SITE_URL must start with https://');
  const base = url.origin + url.pathname.replace(/\/+$/, ''), sub = base.slice(url.origin.length);
  // On a free github.io address the site sits in a folder, so links from the root need that folder in front.
  const put = async (file, text) => { const f = join(out, file); await mkdir(dirname(f), { recursive: true }); await writeFile(f, file.endsWith('.html') && sub ? text.replace(/(\s(?:href|src)=")\/(?!\/)/g, `$1${sub}/`) : text); };
  for (const f of FILES) { await mkdir(dirname(join(out, f)), { recursive: true }); await cp(new URL(f, ROOT), join(out, f)); }
  await put('app.html', appPage(await readFile(new URL('index.html', ROOT), 'utf8'), base, now, ` data-host="static"${DB.accounts ? ` data-db="${DB.url}" data-key="${DB.key}"` : ''}`));
  const all = new Set(routes(now).flatMap(r => [r.key, 'gu/' + r.key])), folder = k => [...all].some(x => x.startsWith(k + '/') && x !== k + '/');
  let n = 0; for (const r of routes(now)) for (const g of ['', 'gu']) {
    const key = [g, r.key].filter(Boolean).join('/'), html = page('/' + key, base, now, verify); n++;
    if (key) await put(key + '.html', html); if (!key || key === 'gu' || folder(key)) await put(join(key, 'index.html'), html); // a page that is also a folder opens with or without a slash
  }
  for (const [from, to] of shorts(now)) await put(`${from}.html`, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tithi ane Tarikh</title><link rel="canonical" href="${base}${to}"><meta http-equiv="refresh" content="0;url=${base}${to}"></head><body><a href="${to}">Go to the page</a></body></html>`);
  await put('404.html', missing(base)); await put('sitemap.xml', sitemap(base, now)); await put('robots.txt', robots(base)); await put('llms.txt', llms(base, now));
  return { base, pages: n };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  if (!process.env.SITE_URL || !process.argv[2]) { console.error('Use: SITE_URL=https://example.com node server/export.mjs out'); process.exit(1); }
  const r = await build(process.argv[2], process.env.SITE_URL, { verify: { google: process.env.GOOGLE_SITE_VERIFICATION, bing: process.env.BING_SITE_VERIFICATION } });
  console.log(`${r.pages} pages written for ${r.base}`);
}
