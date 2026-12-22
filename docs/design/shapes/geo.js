state = { kind: '@KIND@', v: @V@, sel: '@SEL@', fresh: true, unit: '@UNIT@', pop: false, rest: false, alt: 0, g: { AB: 5, BC: 6.4, B: 62 }, note: '', ox: 0, oy: 0, text: '@TEXT@' };
N = { any: ['AB', 'B', 'BC', 'C', 'CA', 'A'], right: ['AB', 'BC', 'CA', 'A', 'C'], iso: ['AB', 'BC', 'B'], equi: ['AB'], circle: ['r'], angle: ['B'] };
side = k => k.length === 2;
say = k => k === 'r' ? 'Radius' : (this.side(k) ? 'Side ' + (k === 'CA' ? 'AC' : k) : 'Angle ' + k);
fmt = x => String(Math.round(x * 100) / 100);
num = x => { const n = /^\d*\.?\d+\.?$/.test(x || '') ? parseFloat(x) : NaN; return n > 0 ? n : undefined; };
given(s) { const o = {}; for (const k in s.v) { const n = this.num(s.v[k]); if (n) o[k] = n; } if (s.kind === 'right') o.B = 90; if (s.kind === 'iso' && o.AB) o.CA = o.AB; if (s.kind === 'equi' && o.AB) { o.BC = o.AB; o.CA = o.AB; } return o; }
fit(P, alt) {
const R = Math.PI / 180, opp = { A: 'BC', B: 'CA', C: 'AB' }, L = 'ABC'.split(''), q = { ...P }, n = k => k === 'CA' ? 'AC' : k, f = this.fmt;
const as = L.filter(k => q[k]), sum = as.reduce((t, k) => t + q[k], 0);
if (as.length === 3 && Math.abs(sum - 180) > 0.6) return { err: `The three angles make ${f(sum)}°. In a triangle they make 180°.` };
if (as.length < 3 && as.length && sum >= 180) return { err: as.length === 1 ? 'An angle in a triangle is less than 180°.' : `These two angles already make ${f(sum)}°. A triangle has 180° in all.` };
if (as.length === 2) q[L.find(k => !q[k])] = 180 - sum;
const S = ['AB', 'BC', 'CA'].filter(k => q[k]), A = L.filter(k => q[k]); let r = null, two = false;
const sss = (c, a, b) => ({ AB: c, BC: a, CA: b, A: Math.acos((b * b + c * c - a * a) / (2 * b * c)) / R, B: Math.acos((a * a + c * c - b * b) / (2 * a * c)) / R, C: Math.acos((a * a + b * b - c * c) / (2 * a * b)) / R });
if (S.length === 3) { const t = S.slice().sort((x, y) => q[y] - q[x]); if (q[t[0]] >= q[t[1]] + q[t[2]] - 1e-9) return { err: `${n(t[1])} and ${n(t[2])} together are ${f(q[t[1]] + q[t[2]])}. That cannot reach across ${n(t[0])} = ${f(q[t[0]])}.`, apart: t }; r = sss(q.AB, q.BC, q.CA); }
else if (A.length >= 2 && S.length) { const k = q[S[0]] / Math.sin(q[L.find(x => opp[x] === S[0])] * R); r = { ...q }; for (const x of L) r[opp[x]] = k * Math.sin(q[x] * R); }
else if (S.length === 2 && A.length === 1) {
const x = A[0], far = opp[x], z = { ...q };
if (!q[far]) { z[far] = Math.sqrt(q[S[0]] ** 2 + q[S[1]] ** 2 - 2 * q[S[0]] * q[S[1]] * Math.cos(q[x] * R)); r = sss(z.AB, z.BC, z.CA); }
else { const o = S.find(k => k !== far), y = L.find(k => opp[k] === o), s = q[o] * Math.sin(q[x] * R) / q[far]; if (s > 1 + 1e-9 || (q[x] >= 90 && q[far] <= q[o])) return { err: `${n(far)} = ${f(q[far])} is too short to reach. It needs more than ${f(q[x] >= 90 ? q[o] : q[o] * Math.sin(q[x] * R))}.` }; let t = Math.asin(Math.min(1, s)) / R; two = t < 89.9 && q[x] + 180 - t < 179.9; if (two && alt) t = 180 - t; r = this.fit({ [x]: q[x], [y]: t, [far]: q[far] }).r; }
}
if (!r) return { need: S.length ? Math.max(1, 3 - Object.keys(P).length) : A.length >= 2 ? 0 : 3 - A.length };
for (const k in P) if (Math.abs(r[k] - P[k]) > (this.side(k) ? P[k] * 0.012 + 0.006 : 0.6)) return { err: `The other values make ${this.say(k).toLowerCase().replace(/[a-c]+$/, m => m.toUpperCase())} ≈ ${f(r[k])}${this.side(k) ? '' : '°'}, not ${f(P[k])}.` };
return { r, two };
}
shape(s) {
const P = this.given(s), a = this.fit(P, s.alt); if (a.r) return { ...a, done: true };
const g = s.g, U = (P.AB || P.CA || (P.BC ? P.BC * 5 / 6.4 : 5)) / 5, ot = P.A || P.C, G = { B: ot ? (180 - ot) * 0.45 : g.B, AB: g.AB * U, BC: g.BC * U }, base = a.err ? {} : P;
if (s.kind === 'iso' && !base.CA) base.CA = base.AB = 5; if (s.kind === 'equi' && !base.AB) base.AB = base.BC = base.CA = 5;
for (const c of [['B'], ['AB'], ['BC'], ['B', 'AB'], ['B', 'BC'], ['AB', 'BC'], ['B', 'AB', 'BC']]) { if (c.some(k => base[k])) continue; const q = { ...base }; for (const k of c) q[k] = G[k]; const b = this.fit(q); if (b.r) return { ...a, r: b.r }; }
return { ...a, r: this.fit({ AB: 5, BC: 6.4, B: 62 }).r };
}
start(kind) { this.setState({ kind, v: {}, sel: this.N[kind][0], fresh: true, pop: false, rest: false, alt: 0, note: '', ox: 0, oy: 0, g: { AB: 5, BC: 6.4, B: 62 } }); }
go(d) { const s = this.state, o = this.N[s.kind]; if (!o) return; let i = o.indexOf(s.sel) + d; this.setState({ sel: i >= o.length || i < 0 ? '' : o[i], fresh: true, note: '' }); }
press(k) {
const s = this.state; if (k === '△') return; if (k === '∠') return this.start('angle'); if (k === '○') return this.start('circle');
if (!s.kind) return; if (k === 'next') return this.go(1); if (k === 'left') return this.go(-1); if (k === 'right') return this.go(1); if (!s.sel) return;
const was = s.v[s.sel] || ''; let t = null; if (k === '⌫') t = was.slice(0, -1); else if (/^[\d.]$/.test(k)) t = (s.fresh || /[^\d.]/.test(was) ? '' : was) + k; else if (/^[θxy]$/.test(k)) t = k; else return;
if (t.length > 5 || (k === '.' && was.includes('.') && !s.fresh)) return; this.setState({ v: { ...s.v, [s.sel]: t }, fresh: false, note: '', alt: 0, rest: false, ox: 0, oy: 0 });
}
read(t) {
const v = {}, bad = []; let kind = '';
for (const p of t.split(',').map(x => x.trim()).filter(Boolean)) {
let m; if (/^(right[- ]angled )?triangle( abc)?$/i.test(p)) kind = /^right/i.test(p) ? 'right' : 'any'; else if (/^circle$/i.test(p)) kind = 'circle';
else if ((m = /^(ab|ba|bc|cb|ca|ac)\s*=\s*([\d.]+)\s*(cm|m)?$/i.exec(p))) v[{ AB: 'AB', BA: 'AB', BC: 'BC', CB: 'BC', CA: 'CA', AC: 'CA' }[m[1].toUpperCase()]] = m[2];
else if ((m = /^(?:∠|angle\s*|<)?\s*([abc]{3}|[abc])\s*=\s*([\d.]+)\s*°?$/i.exec(p))) v[(m[1].length === 3 ? m[1][1] : m[1]).toUpperCase()] = m[2];
else if ((m = /^(?:radius|r)\s*=?\s*([\d.]+)\s*(cm|m)?$/i.exec(p))) v.r = m[1]; else bad.push(p);
}
return { kind: kind || (v.r ? 'circle' : Object.keys(v).length ? 'any' : ''), v, bad };
}
renderVals() {
let s = this.state; const set = o => () => this.setState(o), C = @COL@, out = { lines: [], hits: [], arcs: [], labs: [], hands: [], boxes: [], circ: [] };
const D = @DESC@; let bad = []; if (D) { const q = this.read(s.text); bad = q.bad; s = { ...s, kind: q.kind, v: q.v, sel: '' }; }
const X0 = 205, Y0 = @BASE@, W = 215, H = @HIGH@, ink = C.ink, pt = (x, y) => [+x.toFixed(1), +y.toFixed(1)];
const lab = (x, y, t, z = 16, c = ink) => { [x, y] = pt(x, y); out.labs.push({ x, y, t, z, c }); };
const line = (a, b, o = {}) => out.lines.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], w: 2.1, c: ink, o: 1, d: '0', ...o });
const val = k => { const t = s.v[k], n = this.num(t); if (!t && s.sel !== k) return null; return (t || '') + (n || !t ? (k === 'r' || this.side(k) ? (t ? ' ' + s.unit : '') : t ? '°' : '') : ''); };
const put = (x, y, k, r) => { let t = val(k), c = ink; if (k === 'CA' && s.kind === 'iso' && s.v.AB) t = val('AB'); if (t === null && s.rest && r) { t = '≈ ' + this.fmt(r[k]) + (this.side(k) ? ' ' + s.unit : '°'); c = C.brt; } if (t === null) return; if (s.sel === k) { const w = Math.max(34, t.length * 8 + 16); out.boxes.push({ x: x - w / 2, y: y - 18, w, h: 26 }); } lab(x, y, t || '?', 16, t ? c : C.br); };
let msg = '', tone = C.mute, res = null;
if (s.kind === 'circle') {
const n = this.num(s.v.r), R = 66, o = [X0 - 10 + s.ox, Y0 - 74 + s.oy]; out.circ.push({ x: o[0], y: o[1], r: R, d: n ? '0' : '6 6' }); const e = [o[0] + R * Math.cos(-0.5), o[1] + R * Math.sin(-0.5)]; if (s.sel === 'r') line(o, e, { w: 10, c: C.br, o: 0.28 }); line(o, e); out.circ.push({ x: o[0], y: o[1], r: 1.8, d: '0' }); lab(o[0] - 12, o[1] + 6, 'O', 17); put((o[0] + e[0]) / 2 - 8, (o[1] + e[1]) / 2 - 12, 'r', null); out.hits.push({ x1: o[0], y1: o[1], x2: e[0], y2: e[1], pick: set({ sel: 'r', fresh: true }) }); msg = n ? 'The circle is complete.' : 'Type the radius.';
} else if (s.kind === 'angle') {
const n = Math.min(this.num(s.v.B) || 50, 360), o = [X0 - 60, Y0 - 20], L = 120, q = -n * Math.PI / 180, a = [o[0] + L * Math.cos(q), o[1] + Math.max(-150, L * Math.sin(q))], b = [o[0] + L, o[1]], dash = this.num(s.v.B) ? '0' : '6 6'; line(o, a, { d: dash }); line(o, b); lab(o[0] - 14, o[1] + 8, 'B', 17); lab(a[0] + 4, a[1] - 9, 'A', 17); lab(b[0] + 14, b[1] + 6, 'C', 17); const p = t => [o[0] + 24 * Math.cos(t), o[1] + 24 * Math.sin(t)], e = p(q); if (n < 360) out.arcs.push({ d: `M${p(0).join(' ')}A24 24 0 ${n > 180 ? 1 : 0} 0 ${e.join(' ')}` }); put(o[0] + 50 * Math.cos(q / 2), o[1] + 44 * Math.sin(q / 2) + 5, 'B', null); msg = this.num(s.v.B) ? 'Angle ABC is complete.' : 'Type the angle.';
} else if (s.kind) {
const z = res = this.shape(s), r = z.r, R = Math.PI / 180, A0 = [r.AB * Math.cos(r.B * R), -r.AB * Math.sin(r.B * R)], xs = [0, r.BC, A0[0]], mn = Math.min(...xs), wide = Math.max(...xs) - mn;
if (!this.g || !this.k) this.k = Math.min(W / wide, H / -A0[1]); const k = this.k, bx = this.g && this.bx !== undefined ? this.bx : X0 - (mn + wide / 2) * k; this.bx = bx;
const at = p => pt(bx + p[0] * k + s.ox, Y0 + p[1] * k + s.oy), B = at([0, 0]), Cc = at([r.BC, 0]), A = at(A0), pts = { A, B, C: Cc }, m = [(A[0] + B[0] + Cc[0]) / 3, (A[1] + B[1] + Cc[1]) / 3], dash = z.done ? '0' : '6 6';
const E = { AB: [A, B], BC: [B, Cc], CA: [Cc, A] };
if (z.apart) {
let t = z.apart; if (!t[1].includes(t[0][0])) t = [t[0], t[2], t[1]]; const P = this.given(s), kk = W / P[t[0]], l = [X0 - W / 2, Y0 - 24], rr = [X0 + W / 2, Y0 - 24], nm = q => q === 'CA' ? 'AC' : q, sh = t[0][0], ot = t[0].replace(sh, '');
line(l, rr); const e1 = [l[0] + P[t[1]] * kk * Math.cos(0.35), l[1] - P[t[1]] * kk * Math.sin(0.35)], e2 = [rr[0] - P[t[2]] * kk * Math.cos(0.35), rr[1] - P[t[2]] * kk * Math.sin(0.35)]; line(l, e1); line(rr, e2); lab((e1[0] + e2[0]) / 2, Math.min(e1[1], e2[1]) - 12, 'gap', 14, C.bad); line(e1, e2, { c: C.bad, w: 1.6, d: '3 5' }); lab(l[0] - 10, l[1] + 16, sh, 17); lab(rr[0] + 8, rr[1] + 16, ot, 17); lab(X0, l[1] + 22, this.fmt(P[t[0]]) + ' ' + s.unit); lab((l[0] + e1[0]) / 2 - 12, (l[1] + e1[1]) / 2 - 10, this.fmt(P[t[1]]) + ' ' + s.unit); lab((rr[0] + e2[0]) / 2 + 12, (rr[1] + e2[1]) / 2 - 12, this.fmt(P[t[2]]) + ' ' + s.unit);
} else {
if (z.two) { const q = this.fit(this.given(s), 1 - s.alt).r, bb = [q.AB * Math.cos(q.B * R), -q.AB * Math.sin(q.B * R)], o = [B, at([q.BC, 0])], a2 = at(bb); line(o[0], a2, { o: 0.28, d: '4 5', w: 1.6 }); line(a2, o[1], { o: 0.28, d: '4 5', w: 1.6 }); }
for (const e in E) { if (s.sel === e) line(...E[e], { w: 10, c: C.br, o: 0.28 }); line(...E[e], { d: dash }); out.hits.push({ x1: E[e][0][0], y1: E[e][0][1], x2: E[e][1][0], y2: E[e][1][1], pick: set({ sel: e, fresh: true, note: '' }) }); }
if (s.kind === 'iso' || s.kind === 'equi') for (const e of s.kind === 'equi' ? ['AB', 'BC', 'CA'] : ['AB', 'CA']) { const [a, b] = E[e], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * 5, ny = (b[0] - a[0]) / l * 5, c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; line([c[0] - nx, c[1] - ny], [c[0] + nx, c[1] + ny], { w: 1.6 }); }
for (const e in E) { const [a, b] = E[e]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (nx * (c[0] - m[0]) + ny * (c[1] - m[1]) < 0) { nx = -nx; ny = -ny; } const far = 17 + Math.abs(nx) * ((val(e) || '').length * 3.4 + (s.rest ? 14 : 0)); put(c[0] + nx * far, c[1] + ny * far + 5, e, r); }
for (const n of 'ABC') {
const o = pts[n], [p, q] = 'ABC'.replace(n, '').split('').map(x => Math.atan2(pts[x][1] - o[1], pts[x][0] - o[0])); let a = Math.min(p, q), b = Math.max(p, q); if (b - a > Math.PI) { const t = a; a = b; b = t + 2 * Math.PI; } const rr = Math.max(16, Math.min(24, 24)), M = (a + b) / 2, sq = Math.abs(r[n] - 90) < 0.05 && (s.kind === 'right' ? n === 'B' : this.num(s.v[n])), show = val(n) !== null || s.rest || sq, P = (t, d = rr) => pt(o[0] + d * Math.cos(t), o[1] + d * Math.sin(t));
if (s.sel === n) out.circ.push({ x: o[0], y: o[1], r: 30, d: '0', f: C.br });
if (sq) out.arcs.push({ d: `M${P(a, 13).join(' ')}L${P(M, 18.4).join(' ')}L${P(b, 13).join(' ')}` }); else if (show) out.arcs.push({ d: `M${P(a).join(' ')}A${rr} ${rr} 0 0 1 ${P(b).join(' ')}` });
const nr = b - a < 0.75 ? 48 : 42; if (!(sq && s.kind === 'right' && n === 'B')) put(o[0] + nr * Math.cos(M), o[1] + nr * Math.sin(M) + 5, n, r);
const l = Math.hypot(o[0] - m[0], o[1] - m[1]) || 1; lab(o[0] + (o[0] - m[0]) / l * 17, o[1] + (o[1] - m[1]) / l * 17 + 6, n, 17);
out.hands.push({ x: o[0], y: o[1], tap: ev => ev.stopPropagation(), down: ev => { try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (x) {} this.g = { n, x: ev.clientX, y: ev.clientY, ox: s.ox, oy: s.oy, z: ev.currentTarget.getBoundingClientRect().width / 44 || 1, m: false, pts, r }; }, move: ev => this.drag(ev), up: () => { const g = this.g; this.g = null; if (g && !g.m && !(s.kind === 'right' && n === 'B')) this.setState({ sel: n, fresh: true, note: '' }); else this.setState({}); } });
}
}
if (z.err) { msg = z.err; tone = C.bad; } else if (z.two) msg = 'Two triangles fit these values.'; else if (z.done) msg = 'Complete, drawn to scale.'; else msg = s.kind === 'equi' ? 'Type one side.' : z.need === 0 ? 'The shape is known. One side gives its size.' : `Give ${z.need === 1 ? '1 more value' : z.need + ' more values'}.`;
if (s.note) { msg = s.note; tone = C.mute; }
}
const o = this.N[s.kind] || [], i = o.indexOf(s.sel);
Object.assign(out, { any: !!s.kind, none: !s.kind, msg: bad.length ? `Not understood: “${bad.join('”, “')}”. The rest is used.` : msg, tone: bad.length ? C.bad : tone, title: s.sel ? this.say(s.sel) : s.kind ? { any: 'Triangle ABC', right: 'Right-angled triangle', iso: 'Isosceles triangle', equi: 'Equilateral triangle', circle: 'Circle, centre O', angle: 'Angle ABC' }[s.kind] : '', typed: s.sel ? (s.v[s.sel] || '') : '', editing: !!s.sel, resting: !s.sel, unit: s.unit, units: !!s.sel && this.side(s.sel) || s.sel === 'r', turnUnit: set({ unit: { cm: 'm', m: 'km', km: 'cm' }[s.unit] }), isTwo: !!(res && res.two), full: !!(res && res.done && !res.two && s.kind !== 'equi'), restWord: s.rest ? 'Hide the rest' : 'Show the rest', toRest: set({ rest: !s.rest, sel: '' }), other: set({ alt: 1 - s.alt }), next: () => this.go(1), prev: () => this.go(-1), nextWord: i === o.length - 1 && s.sel ? 'done' : 'next part', clear: set({ kind: '', v: {}, sel: '', note: '', rest: false }), pop: s.pop, shut: set({ pop: false }), text: s.text, typeText: ev => this.setState({ text: ev.target.value }), bg: () => s.sel && this.setState({ sel: '' }) });
out.triDown = () => { this.held = setTimeout(() => { this.held = 0; this.setState({ pop: true }); }, 450); }; out.triUp = () => { if (this.held) { clearTimeout(this.held); this.held = 0; this.start('any'); } };
for (const k of ['any', 'right', 'iso', 'equi']) out['make_' + k] = () => this.start(k);
@KEYS@.forEach((k, n) => { out['k' + n] = () => this.press(k); });
return out;
}
drag(ev) {
const g = this.g, s = this.state; if (!g) return; const dx = (ev.clientX - g.x) / g.z, dy = (ev.clientY - g.y) / g.z; if (!g.m && Math.hypot(dx, dy) < 5) return; g.m = true;
const z = this.shape(s); if (z.done || z.err || s.kind !== 'any') return this.setState({ ox: Math.max(-60, Math.min(50, g.ox + dx)), oy: Math.max(-14, Math.min(14, g.oy + dy)), sel: '', note: z.done && s.kind === 'any' ? 'These values fix the shape, so the whole figure moves.' : '' });
const P = this.given(s), U = (P.AB || P.CA || (P.BC ? P.BC * 5 / 6.4 : 5)) / 5, o = { ...s.g }, b = g.pts.B, p = [g.pts[g.n][0] + dx - b[0], g.pts[g.n][1] + dy - b[1]];
if (g.n === 'C' && !P.BC) o.BC = Math.max(2, Math.min(9, p[0] / this.k / U)); else if (g.n === 'A') { if (!P.AB) o.AB = Math.max(2, Math.min(8, Math.hypot(...p) / this.k / U)); if (!P.B) o.B = Math.max(20, Math.min(150, Math.atan2(-p[1], p[0]) * 180 / Math.PI)); } else return this.setState({ ox: g.ox + dx, oy: Math.max(-14, Math.min(14, g.oy + dy)) });
this.setState({ g: o, sel: '', note: 'Only what you have not given changes.' });
}
