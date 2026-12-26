/* Snapping questions from a book (spec EX-04), loaded when first used. He takes a photo or picks one, frames the part with the questions, and
   an AI service of his own reads it. What it read goes into the box of "Questions to solve", never straight into the notebook: the photo stands
   above the box, and he corrects it there. The photo is kept nowhere: it is gone when the sheet closes. */
import * as N from '../engine/snap.js';

const g$ = s => document.querySelector(s), VIEW = 2200, P = { pic: null, f: null, run: null, turn: 0, strip: '', note: '', cb: null, drag: null };
if (!g$('link[href="css/snap.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/snap.css'; document.head.appendChild(l); }
const say = t => NB2.hint(t), btn = (a, t, cls = '') => `<button class="${cls}" data-sn="${a}">${t}</button>`;
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---------- the photo ---------- */
/* the camera app leaves its photo in the app's own folder (Capacitor makes the file): it is deleted as soon as it is on the screen */
async function sweep() {
  if (typeof FilesPlugin === 'undefined' || !FilesPlugin) return; const directory = 'EXTERNAL';
  try { const { files } = await FilesPlugin.readdir({ path: 'Pictures', directory }); for (const f of files) if (/^JPEG_[\d_]+.*\.jpg$/.test(f.name)) await FilesPlugin.deleteFile({ path: 'Pictures/' + f.name, directory }); } catch (e) { /* no photo was taken yet */ }
}
function choose(camera, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'snfile'; i.hidden = true; if (camera) i.setAttribute('capture', 'environment'); g$('#snfile')?.remove(); document.body.appendChild(i);
  i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (f) take(f, cb); }); i.addEventListener('cancel', () => { i.remove(); sweep(); }); i.click();
}
async function take(file, cb) {
  let im = null; try {
    im = await createImageBitmap(file, { imageOrientation: 'from-image' }); const [w, h] = N.sizeFor(im.width, im.height, VIEW); const c = sheet(w, h); c.getContext('2d').drawImage(im, 0, 0, w, h); P.pic = c; P.f = { l: .04, t: .04, r: .96, b: .96 }; P.cb = cb; frame();
  } catch (e) { say('That picture could not be opened. Try another one.'); } finally { if (im) im.close(); sweep(); }
}
function rotate() { const o = P.pic, c = sheet(o.height, o.width), x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(o, 0, 0); P.pic = c; const f = P.f; P.f = { l: 1 - f.b, r: 1 - f.t, t: f.l, b: f.r }; frame(); }
/* the framed part, as it is sent */
function cut() { const p = P.pic, f = P.f, sw = (f.r - f.l) * p.width, sh = (f.b - f.t) * p.height, [w, h] = N.sizeFor(sw, sh), c = sheet(w, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(p, f.l * p.width, f.t * p.height, sw, sh, 0, 0, w, h); return c.toDataURL('image/jpeg', .85); }

/* ---------- the frame over it ---------- */
const GRIPS = ['tl', 'tr', 'bl', 'br', 'l', 'r', 't', 'b'];
function frame() {
  let el = g$('#snap'); if (!el) { el = document.createElement('div'); el.id = 'snap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Frame the questions'); document.body.appendChild(el); el.addEventListener('click', onClick); el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, () => { P.drag = null; }); }
  el.innerHTML = `<p class="sntop">${P.cb.say || (P.cb.photo ? 'Frame what she should see' : 'Frame the questions')}</p><div class="snview"><div class="snpic"><div class="snf"><i data-g="all"></i>${GRIPS.map(g => `<i class="g ${g}" data-g="${g}"></i>`).join('')}</div></div></div><p class="snsay" role="status"></p><div class="snacts">${btn('close', 'Cancel')}${btn('turn', 'Turn')}${btn('read', P.cb.go || (P.cb.photo ? 'Use it' : 'Read it'), 'go')}</div>`;
  g$('.snpic').prepend(P.pic); fit(); place();
}
function fit() { const v = g$('.snview'), p = P.pic; if (!v || !p) return; const k = Math.min(v.clientWidth / p.width, v.clientHeight / p.height); Object.assign(g$('.snpic').style, { width: p.width * k + 'px', height: p.height * k + 'px' }); }
function place() { const e = g$('.snf'), f = P.f; if (e) Object.assign(e.style, { left: f.l * 100 + '%', top: f.t * 100 + '%', right: (1 - f.r) * 100 + '%', bottom: (1 - f.b) * 100 + '%' }); }
function down(ev) { const g = ev.target.dataset && ev.target.dataset.g; if (!g || P.run || P.drag) return; ev.preventDefault(); P.drag = { g, x: ev.clientX, y: ev.clientY, id: ev.pointerId, f: P.f }; try { ev.target.setPointerCapture(ev.pointerId); } catch (e) { /* the pointer is gone already */ } }
function move(ev) { const d = P.drag; if (!d || d.id !== ev.pointerId) return; const r = g$('.snpic').getBoundingClientRect(); P.f = N.pull(d.f, d.g, (ev.clientX - d.x) / r.width, (ev.clientY - d.y) / r.height); place(); }
const onClick = ev => { const b = ev.target.closest('[data-sn]'); if (!b) return; const a = b.dataset.sn; if (a === 'close') close(); else if (a === 'turn') rotate(); else if (a === 'read') read(); };
addEventListener('resize', () => { if (P.pic && g$('#snap')) fit(); });
/* Back and Cancel: reading stops first, then the photo goes. → was there anything to close */
function close() { if (P.run) { P.run.abort(); return true; } const el = g$('#snap'); if (!el) return false; el.remove(); P.pic = null; P.drag = null; return true; }

/* ---------- reading ---------- */
async function read() {
  if (P.run) return; if (P.cb.photo) { const cb = P.cb, url = cut(); close(); return cb.photo(url); } const url = cut(), run = P.run = new AbortController(), el = g$('#snap'), tell = t => { const s = g$('.snsay'); if (s) s.textContent = t; }; el.classList.add('busy'); tell('Reading the questions…'); el.querySelectorAll('.snacts button').forEach(b => { if (b.dataset.sn === 'close') b.textContent = 'Stop'; else b.disabled = true; });
  const slow = setTimeout(() => tell('Still reading. A full page can take half a minute.'), 9000); let out = null, bad = '';
  try {
    const r = await AI.json({ system: N.SYSTEM, name: 'questions', shape: N.SHAPE, verify: async v => N.faults(v), rounds: 3, max: 6000, temperature: 0, capabilities: ['vision'], signal: run.signal, messages: [{ role: 'user', content: [{ type: 'text', text: 'Copy the questions in this photo.' }, { type: 'image_url', image_url: { url } }] }] });
    out = r.value;
  } catch (e) { const t = AI.explain(e); bad = t.code === 'stopped' ? '' : e.code === 'json_never_fitted' ? 'The photo could not be read well enough. Try again closer, with more light.' : t.say; }
  clearTimeout(slow); if (P.run === run) P.run = null; if (g$('#snap') !== el) return;
  const d = out && N.toDraft(out, ...P.cb.after()); if (out && !d.n) bad = 'No question was found there. Frame the questions only, and keep the page flat and bright.';
  if (!d || !d.n) { el.classList.remove('busy'); tell(bad); el.querySelectorAll('.snacts button').forEach(b => { b.disabled = false; if (b.dataset.sn === 'close') b.textContent = 'Cancel'; }); return; }
  const list = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' : '') + l[l.length - 1]; P.strip = url;
  P.note = ['Compare it with the photo and correct it before it goes in.', d.unsure.length ? `Look closely at ${list(d.unsure)}: hard to read.` : '', d.figure.length ? `${list(d.figure)} ${d.figure.length > 1 ? 'need drawings' : 'needs a drawing'} from the book.` : ''].filter(Boolean).join(' ');
  const cb = P.cb; close(); cb.done(d);
}

window.SNAP = {
  back: close, forget() { P.strip = ''; P.note = ''; },
  /* above the box: the photo, to compare; a touch makes it big and small again */
  strip: () => (P.strip ? `<p class="snnote" role="note">${esc(P.note)}</p><button class="snstrip${P.big ? ' big' : ''}" data-do="ex" data-arg="photo" aria-label="The photo. Touch to make it ${P.big ? 'smaller' : 'bigger'}"><img alt="" src="${P.strip}"></button>` : ''),
  bigger() { P.big = !P.big; const e = g$('.snstrip'); if (e) e.classList.toggle('big', P.big); },
  /* a photo that no AI reads (papers.js) */
  shoot: choose,
  /* → '' when it can start, else what is missing. camera: true, false, or the picture itself (a page of one of his files) */
  async start(camera, cb) { await import('./ai.js'); await AI.ready; if (!AI.sees().length) return AI.can() ? 'key' : 'none'; if (camera instanceof Blob) take(camera, cb); else choose(camera, cb); return ''; },
};
