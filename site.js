// The website: the datto you can tear, today's times, and the contact form. The page is complete without it.
(() => {
  const $ = q => document.querySelector(q), data = $('#days');
  if (data) {
    const L = JSON.parse(data.textContent), iso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format();
    const stack = $('.stack'), tear = $('#tear'), back = $('#back'); let day = iso(), k = L.findIndex(x => x.i === day), cur;
    const fill = (e, r) => { for (const x of e.querySelectorAll('[data-f]')) x.textContent = r[x.dataset.f]; e.classList.toggle('red', !!r.s); };
    const show = n => { cur = n; fill(stack.querySelector('.leaf:not(.gone)'), L[n]); tear.hidden = n >= L.length - 1; back.hidden = n === k; };
    const rip = dx => {
      if (cur >= L.length - 1) return; const a = stack.querySelector('.leaf:not(.gone)'), g = a.cloneNode(true); a.style.transform = ''; g.style.transform = ''; g.classList.add('gone'); g.setAttribute('aria-hidden', 'true');
      g.style.setProperty('--dx', `${dx * 90}px`); g.style.setProperty('--dr', `${dx * 26}deg`); stack.append(g); g.addEventListener('animationend', () => g.remove()); show(cur + 1); const r = L[cur]; $('#said').textContent = `${r.w}, ${r.d} ${r.m} ${r.y}. ${r.g} ${r.t}. ${r.f}`;
    };
    const today = () => {
      for (const e of document.querySelectorAll('.strip')) e.hidden = e.dataset.day !== day; if (!$('.strip:not([hidden])')) $('.strip')?.closest('.sec').remove();
      let n = 0; for (const e of document.querySelectorAll('.moons li')) e.hidden = e.dataset.day < day || ++n > 30; };
    if (k >= 0) { show(k); today(); setInterval(() => { const d = iso(); if (d !== day) { const at = cur === k; day = d; k = L.findIndex(x => x.i === d); if (k < 0) return location.reload(); today(); show(at ? k : cur); } }, 30000); }
    else { tear.hidden = true; $('#datto').hidden = true; $('.strip')?.closest('.sec').remove(); $('.moons')?.closest('.sec').remove(); }
    let side = 1; tear.onclick = () => rip(side = -side); back.onclick = () => show(k);
    let s = null; stack.addEventListener('pointerdown', e => { if (e.button === 0 && k >= 0) s = [e.clientX, e.clientY]; });
    addEventListener('pointermove', e => { if (s) { const x = e.clientX - s[0]; stack.querySelector('.leaf:not(.gone)').style.transform = `rotate(${Math.max(-9, Math.min(9, x / 14))}deg) translateX(${x / 5}px)`; } });
    addEventListener('pointerup', e => { if (!s) return; const x = e.clientX - s[0]; s = null; if (Math.abs(x) > 60) rip(Math.sign(x)); else stack.querySelector('.leaf:not(.gone)').style.transform = ''; });
    addEventListener('pointercancel', () => { if (s) { s = null; stack.querySelector('.leaf:not(.gone)').style.transform = ''; } });
    $('#city')?.addEventListener('submit', e => { e.preventDefault(); location.href = $('.brand').getAttribute('href').replace(/\/$/, '') + '/' + e.target.querySelector('option:checked').value; });
    // Running choghadiya, checked against the clock
    const gu = document.documentElement.lang === 'gu', now = () => { const t = Date.now(); for (const e of document.querySelectorAll('.strip li')) { const on = +e.dataset.s <= t && t < +e.dataset.e; if (on !== e.classList.contains('now')) { e.classList.toggle('now', on); e.querySelector('.tag')?.remove(); if (on) { const x = document.createElement('i'); x.className = 'tag'; x.textContent = gu ? 'અત્યારે' : 'Now'; e.append(x); } } } };
    now(); setInterval(now, 20000);
  }
  const f = $('#write'); if (f) {
    const topic = new URLSearchParams(location.search).get('topic'); if ([...f.elements.topic.options].some(o => o.value === topic)) f.elements.topic.value = topic;
    f.addEventListener('submit', async e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f)), out = $('#sent'), b = f.querySelector('button'), say = (c, m) => { out.className = c; out.textContent = m; b.disabled = false; };
      if (v.site) return; delete v.site; v.lang = document.documentElement.lang; b.disabled = true;
      try { const r = await fetch(f.dataset.url + '/rest/v1/rpc/send_enquiry', { method: 'POST', headers: { apikey: f.dataset.key, 'content-type': 'application/json' }, body: JSON.stringify(v) }), x = r.ok ? await r.json() : ''; if (x === 'ok') { f.reset(); say('ok', f.dataset.ok); } else say('no', x === 'slow_down' ? f.dataset.slow : f.dataset.bad); } catch { say('no', f.dataset.bad); }
    });
  }
})();
