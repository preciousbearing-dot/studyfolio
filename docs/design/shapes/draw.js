state = { done: [@DONE@], raw: [], cur: null, msg: '' };
WORD = { tri: 'Triangle', rect: 'Rectangle', circle: 'Circle', line: 'Line', angle: 'Angle' };
rdp(p, e) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, k = 0; p.forEach((q, i) => { const d = L < 1 ? Math.hypot(q[0] - a[0], q[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / L; if (d > m) { m = d; k = i; } }); return m <= e ? [a, b] : [...this.rdp(p.slice(0, k + 1), e).slice(0, -1), ...this.rdp(p.slice(k), e)]; }
read(p) {
const xs = p.map(q => q[0]), ys = p.map(q => q[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys), D = Math.hypot(r - l, b - t); if (D < 34) return null;
const gap = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]), closed = gap < D * 0.24;
if (closed) {
const c = [(l + r) / 2, (t + b) / 2], rad = p.map(q => Math.hypot(q[0] - c[0], q[1] - c[1])), R = rad.reduce((x, y) => x + y, 0) / rad.length, sd = Math.sqrt(rad.reduce((x, y) => x + (y - R) ** 2, 0) / rad.length) / R;
const far = p.reduce((m, q, i) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > Math.hypot(p[m][0] - p[0][0], p[m][1] - p[0][1]) ? i : m, 0); let q = [...this.rdp(p.slice(0, far + 1), D * 0.09).slice(0, -1), ...this.rdp(p.slice(far), D * 0.09).slice(0, -1)];
q = q.filter((a, i) => { const x = q[(i + q.length - 1) % q.length], y = q[(i + 1) % q.length]; const u = Math.atan2(a[1] - x[1], a[0] - x[0]), v = Math.atan2(y[1] - a[1], y[0] - a[0]); let d = Math.abs(u - v) * 180 / Math.PI; if (d > 180) d = 360 - d; return d > 24 && Math.hypot(a[0] - x[0], a[1] - x[1]) > D * 0.13; });
const box = { k: 'rect', p: [[l, t], [r, t], [r, b], [l, b]] }, tri = q.length === 3 ? { k: 'tri', p: q } : null, cir = { k: 'circle', c, R };
if (sd < 0.085 && q.length !== 3) return [cir, box]; if (tri) return [tri, cir]; if (q.length === 4) return [box, cir]; if (sd < 0.13) return [cir, box]; return null;
}
const q = this.rdp(p, D * 0.09); if (q.length === 2) return [{ k: 'line', p: q }]; if (q.length === 3) return [{ k: 'angle', p: q }, { k: 'tri', p: q }]; return null;
}
renderVals() {
const s = this.state, C = @COL@, out = { lines: [], circ: [], arcs: [], labs: [], raws: [], area: null }, path = p => 'M' + p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
const lab = (x, y, t) => out.labs.push({ x, y, t }), last = s.done[s.done.length - 1]; let n = 0; const nm = () => 'ABCDEFGHIJKLMNPQRSTUVWXYZ'[n++ % 25];
for (const f of s.done) {
const v = f.of[f.at]; if (f.mine) { out.raws.push({ d: path(f.raw), o: 1 }); continue; } if (f === last && s.done.length && !s.cur) out.raws.push({ d: path(f.raw), o: 0.3 });
if (v.k === 'circle') { out.circ.push({ x: v.c[0], y: v.c[1], r: v.R }, { x: v.c[0], y: v.c[1], r: 1.6 }); lab(v.c[0] - 11, v.c[1] + 5, 'O'); continue; }
const p = v.p, m = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length], open = v.k === 'line' || v.k === 'angle'; p.forEach((a, i) => { if (open && i === p.length - 1) return; const b = p[(i + 1) % p.length]; out.lines.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] }); }); for (const a of p) { const l = Math.hypot(a[0] - m[0], a[1] - m[1]) || 1; lab(a[0] + (a[0] - m[0]) / l * 15, a[1] + (a[1] - m[1]) / l * 15 + 6, nm()); }
}
for (const r of s.raw) out.raws.push({ d: path(r), o: 1 }); if (s.cur && s.cur.length > 1) out.raws.push({ d: path(s.cur), o: 1 });
const at = ev => { const r = ev.currentTarget.getBoundingClientRect(), k = r.width / 360 || 1; return [(ev.clientX - r.left) / k, (ev.clientY - r.top) / k]; }, edit = f => this.setState({ done: [...s.done.slice(0, -1), { ...last, ...f }] });
return Object.assign(out, { tidy: !!last && !last.mine && !s.cur && !s.msg, word: last ? this.WORD[last.of[last.at].k] : '', two: !!last && last.of.length > 1, otherWord: last && last.of.length > 1 ? this.WORD[last.of[(last.at + 1) % last.of.length].k] : '', say: s.msg || (s.done.length || s.raw.length ? 'Kept as you drew it. Draw another.' : 'Draw a triangle, a circle, a rectangle, a line or an angle.'), quiet: !(last && !last.mine && !s.cur && !s.msg),
mine: () => edit({ mine: true }), swap: () => edit({ at: (last.at + 1) % last.of.length }), undo: () => this.setState(s.msg && s.raw.length ? { raw: s.raw.slice(0, -1), msg: '' } : { done: s.done.slice(0, -1), msg: '' }),
down: ev => { try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (x) {} this.p = [at(ev)]; this.setState({ cur: this.p, msg: '' }); }, move: ev => { if (!this.p) return; const q = at(ev), z = this.p[this.p.length - 1]; if (Math.hypot(q[0] - z[0], q[1] - z[1]) < 2.5) return; this.p = [...this.p, q]; this.setState({ cur: this.p }); },
up: () => { const p = this.p; this.p = null; if (!p) return; const of = p.length > 5 ? this.read(p) : null; if (of) this.setState({ cur: null, done: [...s.done, { raw: p, of, at: 0 }] }); else this.setState({ cur: null, raw: p.length > 5 ? [...s.raw, p] : s.raw, msg: p.length > 5 ? 'Not a clear shape, so your drawing is left alone.' : '' }); } });
}
