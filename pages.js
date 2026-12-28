// Marks the choghadiya that is running now, and turns on the print button.
(() => {
  const gu = document.documentElement.lang === 'gu', rows = [...document.querySelectorAll('tr[data-s]')];
  const mark = () => { const t = Date.now(); for (const r of rows) { const on = +r.dataset.s <= t && t < +r.dataset.e; if (on === r.classList.contains('now')) continue; r.classList.toggle('now', on); r.querySelector('.tag')?.remove(); if (on) { const s = document.createElement('span'); s.className = 'tag'; s.textContent = gu ? 'અત્યારે' : 'Now'; r.cells[0].append(s); } } };
  if (rows.length) { mark(); setInterval(mark, 20000); }
  for (const b of document.querySelectorAll('[data-print]')) { b.hidden = false; b.addEventListener('click', () => print()); }
})();
