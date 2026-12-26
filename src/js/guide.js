/* The guided tour of a notebook (D-28, his words of 21 December: marks that point out every key, tab and feature, so that a new student finds
   everything). A light on one thing after another, each with a line or two; the page behind it is his own and nothing on it is changed.
   It begins by itself once, in the first notebook of a new student (DATA.guide 1, set by the welcome; 2 when seen or skipped), and again from
   Settings, The app. Loaded only then. */
const $ = s => document.querySelector(s);
const key = k => `#kb .k[data-k="${k}"]`;
const keys = on => { if (S.kb !== on) { stopHolds(); S.kb = on; if (on) kbOpened(); else S.cur = true; } if (on && S.tab !== 'Basic') S.tab = 'Basic'; };
/* on: what the light falls on (the first that is there; all of `all` together) · kb: the keys open or closed */
export const STEPS = [
  { on: '.pgst', kb: false, t: 'Write anywhere', s: 'Touch a line and begin there. Hold a note and drag it to move it. Two fingers zoom.' },
  { all: '#kb .row', kb: true, t: 'Keys made for maths', s: 'Fractions, powers and roots open with empty boxes. Fill one, and the arrows take you to the next.' },
  { on: '#kb .k.f', kb: true, t: 'A corner means more', s: 'Hold a key with a small corner, slide to the one you want, and lift your finger.' },
  { on: '#tabs', kb: true, t: 'More keys, tab by tab', s: 'Algebra, geometry, sets, and ABC for words. Swipe the row to see them all.' },
  { on: key('↵ next line'), kb: true, t: 'Next line', s: 'It takes you to the line below, right under your working.' },
  { on: '.work .tools', kb: true, t: 'Undo, marks and inks', s: 'Undo and redo, a box around an answer, underline, highlight, and four inks.' },
  { on: '.work .tools .aa', kb: true, t: 'Your writing', s: 'Choose the handwriting, its size, and the paper of this page.' },
  { on: '.work .tools .mn', kb: true, t: 'Pages, and the way back', s: 'Add, move or delete pages, save them as a PDF, or go back to your shelf.' },
  { on: '.dkh', kb: false, t: 'Your tools', s: 'Touch this edge for shapes, the calculator, tables, rough paper and Check my working. Hold a tool for its settings.' },
  { on: '.am-fab', kb: false, t: 'Amani is here', s: 'Touch her when you are stuck. She gives a hint first, and the whole solution when you ask for it.' },
];
let at = -1, list = [], box = null, was = null;
const G = {
  get at() { return at; }, get list() { return list; },
  /** Shows it over the open notebook. */
  async begin() {
    if (box || S.screen !== 'book2') return false;
    if (!$('link[href="css/guide.css"]')) await new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/guide.css'; l.onload = l.onerror = ok; document.head.appendChild(l); });
    /* the book has to be open and still, and nothing else may stand over it */
    for (let i = 0; i < 100 && ($('.sh-fly') || !$('.pgst') || UP.open || S.sheet); i++) { await new Promise(r => setTimeout(r, 100)); if (S.screen !== 'book2') return false; }
    if (box || S.screen !== 'book2' || UP.open || S.sheet) return false;
    const noKeys = (window.EXER && EXER.isList()) || !!RO; was = { kb: S.kb, tab: S.tab, cur: S.cur };
    S.panel = S.bars = S.desk = false; list = STEPS.filter(x => !(noKeys && x.kb));
    box = document.createElement('div'); box.id = 'guide'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'A look around your notebook');
    box.innerHTML = '<i class="gd-light"></i><div class="gd-card"><div aria-live="polite"><h2></h2><p></p></div><div class="gd-foot"><span class="gd-n"></span><button class="gd-skip">Skip</button><button class="gd-next">Next</button></div></div>';
    document.body.appendChild(box); box.querySelector('.gd-skip').onclick = () => G.end(); box.querySelector('.gd-next').onclick = () => G.go(at + 1); box.querySelector('.gd-light').onclick = () => G.go(at + 1);
    addEventListener('resize', G.place); G.go(0); return true;
  },
  go(n) {
    if (!box) return; if (n >= list.length) return G.end(); const dir = n < at ? -1 : 1; at = Math.max(0, n); const x = list[at];
    keys(x.kb); render();
    if (!G.what(x).length) { if (at + dir < 0) return G.end(); return G.go(at + dir); }   /* not on this page, or on this phone */
    box.querySelector('h2').textContent = x.t; box.querySelector('p').textContent = x.s; box.querySelector('.gd-n').textContent = `${at + 1} of ${list.length}`;
    const last = at === list.length - 1; box.querySelector('.gd-next').textContent = last ? 'Start writing' : 'Next'; box.querySelector('.gd-skip').hidden = last;
    G.place(); requestAnimationFrame(G.place); setTimeout(G.place, 320); box.querySelector('.gd-next').focus({ preventScroll: true });
  },
  what: x => (x.all ? [...document.querySelectorAll(x.all)] : [$(x.on)]).filter(e => e && e.getClientRects().length),
  place() {
    if (!box) return; const W = innerWidth, H = innerHeight, rs = G.what(list[at]).map(e => e.getBoundingClientRect()); if (!rs.length) return;
    const lim = (v, a, b) => Math.max(a, Math.min(b, v)), out = list[at].on === '.dkh' ? 0 : 5;
    const l = lim(Math.min(...rs.map(r => r.left)) - out, 3, W - 20), r = lim(Math.max(...rs.map(r => r.right)) + out, 20, W - 3), t = lim(Math.min(...rs.map(r => r.top)) - out, 3, H - 20), b = lim(Math.max(...rs.map(r => r.bottom)) + out, 20, H - 3);
    Object.assign(box.querySelector('.gd-light').style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: b - t + 'px' });
    /* the card stands where there is the most room beside the light; over a light as large as the page it stands in its middle */
    const c = box.querySelector('.gd-card'), h = c.offsetHeight, w = c.offsetWidth, up = t, down = H - b;
    let y, x = lim((l + r) / 2 - w / 2, 12, W - w - 12);
    if (down >= h + 24 && down >= up) y = b + 12; else if (up >= h + 24) y = t - h - 12; else if (l >= w + 24) { y = lim((t + b) / 2 - h / 2, 12, H - h - 12); x = l - w - 12; } else if (W - r >= w + 24) { y = lim((t + b) / 2 - h / 2, 12, H - h - 12); x = r + 12; } else y = lim((t + b) / 2 - h / 2, 12, H - h - 12);
    c.style.left = x + 'px'; c.style.top = y + 'px';
  },
  back() { if (!box) return false; if (at > 0) { const n = at; G.go(at - 1); if (at === n) G.end(); } else G.end(); return true; },
  end() {
    if (!box) return; box.remove(); box = null; at = -1; removeEventListener('resize', G.place);
    if (S.screen === 'book2') { stopHolds(); S.kb = was.kb; S.tab = was.tab; S.cur = was.cur; render(); } DATA.guide = 2; save();
  },
};
window.GUIDE = G;
export default G;
