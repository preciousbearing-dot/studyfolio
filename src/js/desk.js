/* The desk (spec tools.md, DESK): a small handle at the side of the page, the toolbar it opens, and the Working tables sheet.
   The handle lies over the page but takes no touch itself (app.css): nb2.js asks at() where a touch began, so a swipe that starts
   on it still turns the page and only a tap opens the toolbar (DESK-03). Held, it can be moved up, down or to the other side
   (DESK-04). A tool is in the toolbar only once it is built, and its code loads when it is first opened (DESK-08). */
const g$ = s => document.querySelector(s);
const svg = d => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  rough: svg('<path d="M7 3h12v18H7l-1.5-1.5L7 18l-1.5-1.5L7 15l-1.5-1.5L7 12l-1.5-1.5L7 9 5.5 7.5 7 6z"/><path d="M11 8h5M11 12h5M11 16h3"/>'),
  calc: svg('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h.01M15.500 16.500h.01"/>'),
  shapes: svg('<path d="M3.500 19.500 10 7l6.500 12.500z"/><circle cx="16.500" cy="8" r="4.500"/>'),
  kit: svg('<path d="M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2"/>'),
  check: svg('<path d="M4 6h9M4 11h6M4 16h5"/><path d="M11.500 15.500l3.500 3.500 6-8"/>'),
  question: svg('<path d="M4 5h16v11H11l-4 4v-4H4z"/><path d="M10 9.200c.3-2.200 4-2 4 .2 0 1.300-2 1.500-2 2.700M12 13.900v.1"/>'),
  exercise: svg('<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 5.500l1.300 1.300L7.500 4.500M4 11.500l1.300 1.300 2.200-2.300M4.500 18h2.500"/>'),
  tables4: svg('<path d="M4 4h16v16H4zM4 9h16M9.500 4v16M14.700 9v11"/><path d="M4 14.500h16"/>'),
  formulas: svg('<path d="M17 4.500H7l6 7.500-6 7.500h10.500"/>'),
  tables: svg('<path d="M9 3v18M3 9h18M3 15h18"/><path d="M13 6h4"/>'),
};
const TOOLS = [['rough', 'Rough'], ['tables', 'Tables'], ['calc', 'Calculate'], ['check', 'Check'], ['shapes', 'Shapes'], ['kit', 'Ruler'], ['formulas', 'Formulas'], ['tables4', 'Log tables'], ['question', 'Question'], ['exercise', 'Exercise']];
/* the bar grows no longer than four tools and a half: the rest are scrolled to, and an arrow says that they are there (TD-16) */
const MORE = [['up', 'More tools above', '<path d="M6 14.500 12 9l6 5.500"/>'], ['down', 'More tools below', '<path d="M6 9.500 12 15l6-5.500"/>']];
const arrow = i => `<button class="dkm ${MORE[i][0]}" data-do="desk" data-arg="${MORE[i][0]}" aria-label="${MORE[i][1]}" hidden>${svg(MORE[i][2])}</button>`;   /* inside the list, so a finger that starts on it scrolls too */
const SHOWN = 4.5, oneTool = l => l.children[2].offsetTop - l.children[1].offsetTop;
let rolled = 0;                            /* how far the bar was scrolled when he last used it */
/* the shapes, in the order of his book: kind, name, [the kinds beside it] (spec FIG-01) */
const SHAPES = [['Graphs and sets', ['graph', 'nline', 'venn', 'venn3']], ['Charts from a table', ['bar', 'pie', 'hist', 'cum']], ['Triangles', ['tri', 'right', 'iso', 'equi']], ['Four sides', ['square', 'rect', 'para', 'rhom', 'trap', 'kite', 'quad']], ['More sides', ['penta', 'hexa', 'octa', 'poly']], ['Lines and angles', ['line', 'angle', 'elev', 'dep', 'bear']], ['Circles', ['circle', 'diam', 'chord', 'tang', 'sect']], ['Circle theorems', ['cen', 'same', 'semi', 'cyc', 'alt', 'tans']], ['Solids', ['cuboid', 'cube', 'cyl', 'cone', 'sph', 'hemi', 'pyr', 'prism', 'frus']]];
const place0 = () => { const d = DATA.desk; return { side: d && d.side === 'l' ? 'l' : 'r', y: d && Number.isFinite(d.y) ? Math.max(0, Math.min(1, d.y)) : 0.5 }; };
const WIDE = [[0.34, 'A third'], [0.5, 'Half'], [0.75, 'Three quarters'], [1, 'Widest']];
const T = { n: 2, r: 3, c: 3 };            /* the tables sheet's choices, as he left them */
const ST = { q: '', topic: '' }; let STARTS = null;      /* the starter diagrams: what he looks for, and engine/starters.js once it is here (DIA-07) */
let HELD = null, opened = 0, KIND = null; let was = '';  /* KIND: the tool whose settings are open */

const DESK = {
  html() {
    if (S.panel || S.pnav || window.EXER && EXER.isList()) return '';
    const p = place0();
    const bar = S.desk ? `<button class="dkscrim" data-do="desk" data-arg="close" aria-label="Close the tools"></button><div class="dkbar ${p.side}" role="toolbar" aria-label="Tools"><div class="dkl">${arrow(0)}${TOOLS.map(([k, n]) =>
      `<button data-do="desk" data-arg="${k}"${k === 'rough' ? ` aria-pressed="${!!(window.NB2 && NB2.rough.on)}"` : k === 'calc' || k === 'check' ? ` aria-pressed="${!!(k === 'calc' ? S.calc : S.mark)}"` : ''}>${IC[k]}<span>${n}</span></button>`).join('')}${arrow(1)}</div><small>Hold for settings</small></div>` : '';
    return `<button class="dkh ${p.side}${S.kb ? ' soft' : ''}" data-do="desk" data-arg="toggle" aria-label="Open the tools" aria-expanded="${!!S.desk}"><i></i></button>${bar}`;
  },
  /* the middle of the page that shows, above the keys and clear of its ends */
  place() {
    const h = g$('.dkh'), w = g$('.work'), st = g$('.pgst'); if (!h || !w || !st) return;
    const p = HELD || place0(), o = w.getBoundingClientRect(), r = st.getBoundingClientRect(), half = Math.min(44, r.height / 2);
    const y = Math.max(half, Math.min(r.height - half, r.height * p.y)), left = r.left - o.left, right = o.right - r.right;
    const at = (e, side) => { e.style.left = side === 'l' ? left + 'px' : ''; e.style.right = side === 'l' ? '' : right + 'px'; };
    h.classList.toggle('l', p.side === 'l'); h.classList.toggle('r', p.side !== 'l');
    h.style.top = r.top - o.top + y - 40 + 'px'; at(h, p.side);
    const spot = p.side + Math.round(r.top + y); if (spot !== was) { was = spot; if (!HELD) requestAnimationFrame(() => window.SHELL?.refresh?.()); }   /* Amani stands clear of it */
    const b = g$('.dkbar'); if (!b) return;
    /* the new look shows every tool at once; over open keys on a small phone it draws them lower, and lets them scroll if even that is too tall */
    b.classList.remove('tight'); b.style.setProperty('--room', r.height - 34 + 'px'); if (b.offsetHeight > r.height - 12) b.classList.add('tight');
    const l = b.querySelector('.dkl'), one = oneTool(l), small = b.querySelector('small'); small.hidden = r.height < 230;
    const room = r.height - 12 - (b.offsetHeight - l.offsetHeight), all = l.scrollHeight; let fit = Math.min(room, SHOWN * one);
    /* a tool cut through its middle shows that the list goes on; never a clean edge that looks like the end */
    if (all > fit + 1) fit = Math.max(one, (Math.floor(fit / one - 0.5) + 0.5) * one); l.style.maxHeight = Math.max(44, Math.min(room, fit)) + 'px';
    if (!l._on) { l._on = true; l.scrollTop = rolled; l.addEventListener('scroll', () => { rolled = l.scrollTop; letGo(); DESK.hints(); }, { passive: true }); } DESK.hints();
    const bh = b.offsetHeight; b.style.top = r.top - o.top + Math.max(6, Math.min(r.height - bh - 6, y - bh / 2)) + 'px'; at(b, p.side);
  },
  hints() {
    const b = g$('.dkbar'), l = b && b.querySelector('.dkl'); if (!l) return; const up = l.scrollTop > 4, down = l.scrollTop + l.clientHeight < l.scrollHeight - 4;
    b.querySelector('.dkm.up').hidden = !up; b.querySelector('.dkm.down').hidden = !down;
  },
  /* does a touch at (x, y) belong to the handle? Its outer 22 px always; the rest only where there is no writing under it */
  at(x, y, target) {
    const h = g$('.dkh'); if (!h || S.desk || NB2.state.armMove) return false;
    const r = h.getBoundingClientRect(); if (y < r.top || y > r.bottom || x < r.left || x > r.right) return false;
    const deep = h.classList.contains('l') ? x - r.left : r.right - x;
    return deep <= 22 || !(target.closest && target.closest('.blk'));
  },
  toggle() { S.desk = !S.desk; opened = S.desk ? Date.now() : 0; if (S.desk) { stopHolds(); NB2.menusOff(); S.bars = false; } render(); },
  close() { S.desk = false; render(); },
  grab() { HELD = place0(); navigator.vibrate && navigator.vibrate(12); g$('.dkh')?.classList.add('held'); },
  move(x, y) {
    const st = g$('.pgst'); if (!HELD || !st) return; const r = st.getBoundingClientRect();
    HELD = { side: x < r.left + r.width / 2 ? 'l' : 'r', y: Math.max(0, Math.min(1, (y - r.top) / r.height)) }; DESK.place();
  },
  drop(cancelled) { const at = HELD; HELD = null; g$('.dkh')?.classList.remove('held'); if (at && !cancelled) { DATA.desk = { side: at.side, y: Math.round(at.y * 1000) / 1000 }; save(); } was = ''; DESK.place(); },
  async act(a) {
    if (Date.now() - opened < 350) return;                /* the click that follows the tap which opened it, on whatever now lies there */
    if (a === 'toggle') return DESK.toggle();
    if (window.EXER && EXER.resting(a)) { S.desk = false; return render(); }
    if (a === 'close') return DESK.close();
    if (a === 'up' || a === 'down') { const l = g$('.dkl'); if (l) l.scrollBy({ top: (a === 'up' ? -2 : 2) * oneTool(l), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
    if (a === 'rough') {
      S.desk = false; render();
      await import('./rough.js');
      if (S.screen !== 'book2') return;
      return NB2.rough.on ? NB2.roughClose() : ROUGH.open();
    }
    if (a === 'calc') {
      S.desk = false; render();
      try { await import('./calc.js'); await CALC.ready; } catch (e) { return NB2.hint('The calculator could not be opened. Close the app and open it again.'); }
      if (S.screen === 'book2') CALC.toggle();
      return;
    }
    if (a.startsWith('set ')) return DESK.set(...a.split(' ').slice(1));
    if (a === 'shapes') { stopHolds(); S.desk = false; S.sheet = 'shapes'; return render(); }
    if (a === 'starters') { try { STARTS = STARTS || await import('../engine/starters.js'); } catch (e) { return NB2.hint('The starters could not be opened. Close the app and open it again.'); } if (S.screen !== 'book2' || S.sheet !== 'shapes') return; ST.q = ''; ST.topic = ''; S.sheet = 'starters'; return render(); }
    if (a.startsWith('topic ')) { ST.topic = ST.topic === a.slice(6) ? '' : a.slice(6); ST.q = ''; const s = g$('#app > .sheet'); if (s) s.innerHTML = DESK.starters(); return; }
    if (a.startsWith('start ')) { const g = STARTS && STARTS.build(a.slice(6), NB2.starterSet()); if (!g) return; S.sheet = null; render(); return NB2.addFigure(g); }
    if (a === 'check') { S.desk = false; render(); if (S.mark) return MARKER.close(); try { await import('./marker.js'); } catch (e) { return NB2.hint('Check could not be opened. Close the app and open it again.'); } if (S.screen === 'book2') MARKER.open(); return; }
    if (a === 'exercise') { S.desk = false; render(); return EXER.act('new'); }
    if (a === 'question') { S.desk = false; return QCARD.act('edit'); }
    if (a === 'formulas' || a === 'tables4') {
      stopHolds(); S.desk = false; render(); try { await import('./refs.js'); if (!document.querySelector('link[href*="calc.css"]')) await new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/calc.css'; l.onload = ok; l.onerror = no; document.head.appendChild(l); }); } catch (e) { return NB2.hint('The formulas could not be opened. Close the app and open it again.'); }
      if (S.screen !== 'book2' || S.sheet) return; if (a === 'tables4') return REFS.table('log'); REFS.open(); S.sheet = 'formulas'; render(); return REFS.drawn();
    }
    if (a.startsWith('ftable ')) return REFS.table(a.slice(7));
    if (a === 'ffbar') return REFS.bar();
    if (a === 'ffput') { S.sheet = null; render(); return REFS.putTable(); }
    if (a.startsWith('ftopic ')) return REFS.topic(a.slice(7));
    if (a.startsWith('formula ')) { S.sheet = null; render(); return REFS.put(a.slice(8)); }
    if (a === 'kit') { S.desk = false; render(); return NB2.kit(); }
    if (a === 'draw') { S.sheet = null; render(); return NB2.draw(); }
    if (a.startsWith('shape ')) { S.sheet = null; render(); const k = a.slice(6); return NB2.addFigure(k === 'words' ? 'tri' : k, k === 'words'); }
    if (a === 'tables') { stopHolds(); S.desk = false; S.sheet = 'tables'; return render(); }
    const step = { 'r-': ['r', -1, 1, 12], 'r+': ['r', 1, 1, 12], 'c-': ['c', -1, 1, 6], 'c+': ['c', 1, 1, 6] }[a];
    if (step) { const [k, d, lo, hi] = step; T[k] = Math.max(lo, Math.min(hi, T[k] + d)); return DESK.again(); }
    if (/^n[1-5]$/.test(a)) { T.n = +a[1]; return DESK.again(); }
    if (a === 'ladder' || a === 'longdiv' || a === 'grid') {
      S.sheet = null; render();
      NB2.addTable(a, a === 'ladder' ? { cols: T.n } : a === 'grid' ? { rows: T.r, cols: T.c } : {});
    }
  },
  /* a tool held: its settings (DESK-09). The tables' own sheet already has everything there is to choose */
  settings(k) {
    if (k === 'tables') { opened = 0; return DESK.act('tables'); }
    if (k === 'kit' || k === 'formulas' || k === 'tables4' || k === 'question' || k === 'exercise') { opened = 0; return DESK.act(k); }      /* everything there is to choose is on its own card */
    stopHolds(); KIND = k; opened = 0; S.desk = false; S.sheet = 'toolset'; render();
  },
  toolset() {
    const row = (name, key, now, l) => `<div class="dks" role="group" aria-label="${name}"><b>${name}</b><div class="chips">${l.map(([v, t]) => `<button class="chip${v === now ? ' on' : ''}" data-do="desk" data-arg="set ${key} ${v}"${now === undefined ? '' : ` aria-pressed="${v === now}"`}>${t}</button>`).join('')}</div></div>`;
    if (KIND === 'rough') return '<h3>Rough paper</h3>' + row('Paper for new sheets', 'paper', DATA.rgpaper || 'grid', PAPERS.map(p => [p, { ruled: 'Ruled', grid: 'Squared', graph: 'Graph', dotted: 'Dotted', blank: 'Blank' }[p]]))
      + row('Width', 'width', WIDE.find(w => Math.abs(w[0] - (Number.isFinite(DATA.rgw) ? DATA.rgw : 0.75)) < 0.02)?.[0] ?? null, WIDE) + '<p class="hint">Pull the handle on its torn edge to any width. Two quick taps on it close the paper.</p>';
    if (KIND === 'shapes') { const o = DATA.shapes || {}; return '<h3>Shapes</h3>' + row('Drawing', 'free', o.free === true ? 'on' : 'off', [['off', 'True scale'], ['on', 'Free sketch']]) + row('Unit to start with', 'unit', o.unit === undefined ? 'cm' : o.unit || 'none', [['none', 'None'], ['mm', 'mm'], ['cm', 'cm'], ['m', 'm'], ['km', 'km']]) + row('Size on the page', 'size', o.size || 'm', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']]) + row('Corner names', 'names', o.names || 'ABC', [['ABC', 'A B C'], ['PQR', 'P Q R'], ['XYZ', 'X Y Z']]) + row('Finger drawing', 'finger', o.finger === 'keep' ? 'keep' : 'tidy', [['tidy', 'Tidy it'], ['keep', 'Keep mine']]) + '<p class="hint">For new shapes. Each shape can be changed on the page.</p>'; }
    const c = DATA.calc || {};
    return '<h3>Calculator</h3>' + row('Design', 'skin', c.skin === 'dial' ? 'dial' : 'slip', [['slip', 'The Slip'], ['dial', 'The Night Dial']]) + row('Angles', 'deg', c.deg === 0 ? 0 : 1, [[1, 'Degrees'], [0, 'Radians']])
      + row('Decimal places', 'dp', [2, 3, 4, 6].includes(c.dp) ? c.dp : 3, [[2, '2'], [3, '3'], [4, '4'], [6, '6']]) + row('Its place on the page', 'home', undefined, [['1', 'Back to the corner']]);
  },
  set(key, v) {
    if (key === 'paper') { if (!PAPERS.includes(v)) return; DATA.rgpaper = v; save(); }
    else if (key === 'width') { const f = WIDE.find(w => String(w[0]) === v); if (!f) return; if (window.ROUGH) ROUGH.width(f[0]); else { DATA.rgw = f[0]; save(); } }
    else if (key === 'free') { DATA.shapes = { ...(DATA.shapes || {}), free: v === 'on' }; save(); }
    else if (['unit', 'size', 'names', 'finger'].includes(key)) { DATA.shapes = { ...(DATA.shapes || {}), [key]: v === 'none' ? '' : v }; save(); }
    else {
      const d = { skin: { skin: v === 'dial' ? 'dial' : 'slip' }, deg: { deg: v === '0' ? 0 : 1 }, dp: { dp: +v }, home: { x: 1, y: 1 } }[key]; if (!d) return;
      DATA.calc = { ...(DATA.calc || {}), ...d }; save(); if (window.CALC) CALC.changed();
      if (key === 'home') { S.sheet = null; return render(); }
    }
    DESK.again();
  },
  again() { const s = g$('#app > .sheet'); if (s) s.innerHTML = S.sheet === 'toolset' ? DESK.toolset() : DESK.tables(); },
  shapes() {
    const b = k => `<button data-do="desk" data-arg="shape ${k}" aria-label="Add: ${shapeName(k)}">${shapeIcon(k)}<span>${shapeName(k, true)}</span></button>`;
    return `<h3>Shapes</h3>${SHAPES.map(([t, l]) => `<div class="dksh"><b>${t}</b><div>${l.map(b).join('')}</div></div>`).join('')}<button class="dkwords" data-do="desk" data-arg="starters">${shapeIcon('starters')}<span><b>Starter diagrams</b><i>ladder, bearings, two tangents, histogram</i></span></button><button class="dkwords" data-do="desk" data-arg="draw">${shapeIcon('draw')}<span><b>Draw it</b><i>with your finger, on the page</i></span></button><button class="dkwords" data-do="desk" data-arg="shape words">${shapeIcon('words')}<span><b>Describe it</b><i>triangle ABC, AB = 5, angle B = 60</i></span></button>`;
  },
  /* starter diagrams, by topic, with a search over them and over the plain shapes (DIA-07) */
  starters() {
    return `<h3>Starter diagrams</h3><input id="stq" class="shq" type="search" maxlength="40" value="${esc(ST.q)}" placeholder="Search: ladder, tangent, histogram" aria-label="Search the starter diagrams" autocomplete="off" autocapitalize="off" enterkeyhint="search"><div class="sttop" role="group" aria-label="Topics">${STARTS.TOPICS.map(t => `<button class="chip${t === ST.topic ? ' on' : ''}" data-do="desk" data-arg="topic ${t}" aria-pressed="${t === ST.topic}">${t}</button>`).join('')}</div><div id="stl" aria-live="polite">${DESK.found()}</div>`;
  },
  found() {
    const row = (arg, icon, name) => `<button data-do="desk" data-arg="${arg}" aria-label="Add: ${name}">${shapeIcon(icon)}<span>${name}</span></button>`, one = s => row('start ' + s.id, STARTS.iconOf(s.id), s.name), box = (t, l) => (l.length ? `<div class="strow"><b>${t}</b>${l.join('')}</div>` : '');
    if (!ST.q.trim()) return STARTS.TOPICS.filter(t => !ST.topic || t === ST.topic).map(t => box(t, STARTS.STARTERS.filter(s => s.topic === t).map(one))).join('') + '<p class="hint">Each comes with no values. You type your own.</p>';
    const l = STARTS.find(ST.q), have = new Set(STARTS.STARTERS.map(s => s.name)), kinds = STARTS.find(ST.q, SHAPES.flatMap(([topic, ks]) => ks.map(k => ({ id: k, topic, name: shapeName(k), words: '' }))).filter(s => !have.has(s.name))); return box('Starters', l.map(one)) + box('Shapes', kinds.map(s => row('shape ' + s.id, s.id, s.name))) || '<p class="hint">Nothing by that name. Try one word, such as circle or marks. Under Shapes you can also describe it or draw it.</p>';
  },
  tables() {
    const b = (a, t, l, off) => `<button data-do="desk" data-arg="${a}" aria-label="${l}"${off ? ' disabled' : ''}>${t}</button>`;
    const card = (a, name, text, more = '') => `<div class="dkt"><div><b>${name}</b><p>${text}</p></div><button class="chip on" data-do="desk" data-arg="${a}" aria-label="Add: ${name}">Add</button>${more}</div>`;
    return `<h3>Working tables</h3>`
      + card('ladder', 'LCM and HCF ladder', 'Divide the numbers down, line by line.', `<div class="dkn" role="group" aria-label="How many numbers"><span>Numbers</span>${[1, 2, 3, 4, 5].map(n => `<button class="${n === T.n ? 'on' : ''}" data-do="desk" data-arg="n${n}" aria-pressed="${n === T.n}" aria-label="${n} number${n > 1 ? 's' : ''}">${n}</button>`).join('')}</div>`)
      + card('longdiv', 'Long division', 'Answer on top, each step under the last.')
      + card('grid', 'Plain table', 'Any rows and columns.', `<div class="dkn"><span>Rows</span><i>${b('r-', '−', 'Fewer rows', T.r <= 1)}<b>${T.r}</b>${b('r+', '+', 'More rows', T.r >= 12)}</i><span>Columns</span><i>${b('c-', '−', 'Fewer columns', T.c <= 1)}<b>${T.c}</b>${b('c+', '+', 'More columns', T.c >= 6)}</i></div>`)
      + '<p class="hint">You do the working. ↵ takes you to the next box.</p>';
  },
};
/* a tool held for half a second opens its settings, and the click that follows is not a tap on anything (DESK-09) */
let hold = 0, eat = false;
const letGo = () => { clearTimeout(hold); hold = 0; document.querySelectorAll('.dkheld').forEach(e => e.classList.remove('dkheld')); };
document.addEventListener('pointerdown', ev => {
  eat = false; letGo(); const b = ev.target.closest?.('.dkl button:not(.dkm)'); if (!b || (ev.pointerType === 'mouse' && ev.button)) return;
  const x = ev.clientX, y = ev.clientY, k = b.dataset.arg; b.classList.add('dkheld');
  hold = setTimeout(() => { letGo(); eat = true; navigator.vibrate && navigator.vibrate(12); DESK.settings(k); }, 480);
  const off = e2 => { if (Math.hypot(e2.clientX - x, e2.clientY - y) > 12) { letGo(); document.removeEventListener('pointermove', off, true); } };
  document.addEventListener('pointermove', off, true); addEventListener('pointerup', () => document.removeEventListener('pointermove', off, true), { once: true });
}, true);
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, letGo, true);
document.addEventListener('click', ev => { if (eat) { eat = false; ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
document.addEventListener('contextmenu', ev => { if (ev.target.closest?.('.dkbar')) ev.preventDefault(); }, true);
document.addEventListener('input', e => { if (e.target.id !== 'stq') return; ST.q = e.target.value; const l = g$('#stl'); if (l) { if (ST.topic) { ST.topic = ''; document.querySelectorAll('.sttop .chip').forEach(c => { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); }); } l.innerHTML = DESK.found(); } });
document.addEventListener('keydown', e => { if (e.target.id === 'stq' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } });      /* the keyboard goes, and what was found is there to touch */
window.DESK = DESK;
