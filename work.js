// Works out a whole year of planets and good dates away from the screen, so nothing freezes.
importScripts('astronomy.browser.min.js', 'engine.js', 'data.js', 'festivals.js');
let key = '', p = null;
onmessage = e => { const { loc, y, id } = e.data, k = JSON.stringify(loc); if (k !== key) { key = k; p = Panchang.place(loc); } postMessage({ key, y, id, r: p.pack(y, id && DATA.occ.find(x => x.id === id)) }); };
