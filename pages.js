// Marks the choghadiya that is running now, says so when a saved page is from another day, and turns on the print button.
(() => {
  const gu = document.documentElement.lang === 'gu', rows = [...document.querySelectorAll('tr[data-s]')];
  const mark = () => { const t = Date.now(); for (const r of rows) { const on = +r.dataset.s <= t && t < +r.dataset.e; if (on === r.classList.contains('now')) continue; r.classList.toggle('now', on); r.querySelector('.tag')?.remove(); if (on) { const s = document.createElement('span'); s.className = 'tag'; s.textContent = gu ? 'અત્યારે' : 'Now'; r.cells[0].append(s); } } };
  if (rows.length) { mark(); setInterval(mark, 20000); }
  const main = document.querySelector('main[data-day]'), app = document.querySelector('.act .btn');
  if (main && app && new Intl.DateTimeFormat('en-CA', { timeZone: main.dataset.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format() !== main.dataset.day) { const p = document.createElement('p'), a = document.createElement('a'); p.className = 'note'; a.href = app.href; a.textContent = gu ? 'આજના સમય માટે ઍપ ખોલો.' : 'Open the app for today.'; p.append(gu ? 'આ પેજ આજના દિવસનું નથી. ' : 'This page was made on another day. ', a); main.querySelector('h1').after(p); }
  for (const b of document.querySelectorAll('[data-print]')) { b.hidden = false; b.addEventListener('click', () => print()); }
})();
