/* What moves on the board while she explains, worked out live: a balance, coins, dice and a bag of balls, a solid that opens flat, a ship on its bearings.
   A scene is { live: its name, data, acts: [[second, act, ...what]] } and everything seen at a moment follows from these and the time alone: stopping,
   going back and going faster need nothing more. This file is the sums and knows no picture (src/js/show/ draws); it can also say in words what is seen and
   when, so that whoever writes her words knows what she is looking at, and the check can hold the two against each other.
     balance  data { l: [boxes, ones], r: [boxes, ones], x: what one box weighs }   acts: put|take 'l'|'r' 'x'|'1' how many · share k · show (the boxes tell their number)
     chance   data { coins: 1..6 } | { dice: 1..3 } | { bag: { red: 3, blue: 2 } }   acts: toss 'HT..' · roll '35' · draw 'red' · back
     solid    data { kind: 'cone', r, h } | { kind: 'cylinder', r, h } | { kind: 'cuboid', l, b, h }   acts: turn · open · close · glow part · dull · mark
     ship     data { legs: [[bearing, distance], ...], unit, names: ['H', 'P', ...] }   acts: north · turn · sail · back · home */
const num = v => typeof v === 'number' && Number.isFinite(v), whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const soft = p => { p = clamp(p); return p * p * p * (p * (6 * p - 15) + 10); };
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, D = Math.PI / 180;

/* ---------- the balance: it hangs as the two sides really weigh ---------- */
const TIP = 0.27, lean = d => TIP * Math.tanh(d / 2.6);
/* a beam that is let go swings about its new place and comes to rest */
export const swing = s => (s <= 0 ? 0 : 1 - Math.exp(-2.1 * s) * (Math.cos(4.6 * s) + (2.1 / 4.6) * Math.sin(4.6 * s)));
const eq = (S, by = '=') => { const side = ([x, n]) => (x ? (x === 1 ? 'x' : `${x}x`) + (n ? ` + ${n}` : '') : `${n}`); return `${side(S.l)} ${by} ${side(S.r)}`; };
const balance = {
  secs: { put: 0.8, take: 0.8, share: 1.3, show: 1.2 },
  data: d => ['l', 'r'].every(s => Array.isArray(d[s]) && d[s].length === 2 && whole(d[s][0], 0, 5) && whole(d[s][1], 0, 16)) && num(d.x) && d.x > 0 && d.x <= 20,
  run(d, acts) {      /* every thing on the pans, with when it came and when it went; what the pans weigh after each act */
    const S = { l: [...d.l], r: [...d.r] }, items = [], ups = [], says = [], live = (s, k) => items.filter(i => i.s === s && i.k === k && i.out === null); let id = 0;
    const add = (s, k, n, t) => { for (let i = 0; i < n; i++) items.push({ id: id++, s, k, n: live(s, k).length, in: t, out: null, how: '' }); }, w = s => S[s][0] * d.x + S[s][1];
    for (const s of ['l', 'r']) { add(s, 'x', d.l && d[s][0], null); add(s, '1', d[s][1], null); }
    let was = w('l') - w('r'); const first = lean(was); let shown = null;
    for (const [t, a, ...o] of acts) {
      if (a === 'show') { shown = t; says.push([t, `every box opens: it weighs ${d.x}`]); continue; }
      if (a === 'share') {
        const k = o[0]; if (!whole(k, 2, 6) || [...S.l, ...S.r].some(v => v % k)) return { why: `${eq(S)} cannot be shared by ${k}` };
        for (const s of ['l', 'r']) ['x', '1'].forEach((q, j) => { const l = live(s, q), keep = S[s][j] / k; l.slice(keep).forEach(i => { i.out = t; i.how = 'share'; }); S[s][j] = keep; });
      } else {
        const [s, k, n] = o, j = k === 'x' ? 0 : 1; if (!'lr'.includes(s) || !s || !['x', '1'].includes(k) || !whole(n, 1, 16)) return { why: `not an act of the balance: ${a} ${o.join(' ')}` };
        if (a === 'take') { const l = live(s, k); if (l.length < n) return { why: `there are not ${n} to take in ${eq(S)}` }; l.slice(-n).forEach((i, q) => { i.out = t + q * 0.05; i.how = 'take'; }); S[s][j] -= n; } else { add(s, k, n, t); S[s][j] += n; if (S[s][j] > (j ? 16 : 5)) return { why: 'too much for one pan' }; }
      }
      const now = w('l') - w('r'); ups.push([t + (a === 'put' ? 0.55 : 0.18), lean(now) - lean(was)]);
      says.push([t, `${a === 'share' ? `both sides are shared by ${o[0]}` : `${many(o[2], o[1] === 'x' ? 'box' : 'one', o[1] === 'x' ? 'boxes' : 'ones')} ${a === 'take' ? 'taken off' : 'put on'} the ${o[0] === 'l' ? 'left' : 'right'}`}; ${eq(S, Math.abs(now) < 1e-9 ? '=' : 'against')} stands on it; ${Math.abs(now) < 1e-9 ? (Math.abs(was) < 1e-9 ? 'it stays level' : 'it comes back level') : `it ${Math.sign(now) === Math.sign(was) ? 'still leans' : 'tips'} down on the ${now > 0 ? 'left' : 'right'}`}`]); was = now;
    }
    return { items, first, ups, shown, says };
  },
  /* > 0: the left side is down */
  at: (R, t) => ({ lean: R.first + R.ups.reduce((a, [u, d]) => a + d * swing(t - u), 0), shown: R.shown === null ? 0 : soft((t - R.shown) / 1.2) }),
};

/* ---------- chance: what falls is what she says, how it falls is by gravity ---------- */
const COL = ['red', 'blue', 'green', 'yellow', 'white', 'black'];
const chance = {
  secs: { toss: 1.75, roll: 1.7, draw: 1.5, back: 0.9 },
  data: d => whole(d.coins, 1, 6) || whole(d.dice, 1, 3) || (!!d.bag && typeof d.bag === 'object' && Object.entries(d.bag).length > 0 && Object.entries(d.bag).every(([c, n]) => COL.includes(c) && whole(n, 1, 9)) && Object.values(d.bag).reduce((a, b) => a + b, 0) <= 14),
  run(d, acts) {
    const falls = [], says = [], left = { ...(d.bag || {}) }, out = [];
    for (const [t, a, v] of acts) {
      if (a === 'toss' && d.coins && typeof v === 'string' && v.length === d.coins && /^[HT]+$/.test(v)) { falls.push({ t, v: [...v] }); says.push([t, `${many(d.coins, 'coin')} thrown`], [t + 1.3, `${[...v].map(c => (c === 'H' ? 'heads' : 'tails')).join(', ')}`]); }
      else if (a === 'roll' && d.dice && typeof v === 'string' && v.length === d.dice && /^[1-6]+$/.test(v)) { falls.push({ t, v: [...v].map(Number) }); says.push([t, `${many(d.dice, 'die', 'dice')} rolled`], [t + 1.4, `${[...v].join(' and ')}`]); }
      else if (a === 'draw' && d.bag && left[v] > 0) { left[v]--; out.push({ c: v, in: t, back: null }); says.push([t, `a ball is drawn: ${v}; ${Object.entries(left).filter(([, n]) => n).map(([c, n]) => `${n} ${c}`).join(', ') || 'none'} left in the bag`]); }
      else if (a === 'back' && out.some(o => o.back === null)) { const o = [...out].reverse().find(o => o.back === null); o.back = t; left[o.c]++; says.push([t, `the ${o.c} ball goes back in`]); }
      else return { why: `not possible here: ${a} ${v ?? ''}` };
    }
    return { falls, out, says };
  },
  at: (R, t) => { const n = R.falls.filter(f => f.t <= t).length - 1; return { n, p: n < 0 ? 0 : t - R.falls[n].t }; },
};

/* ---------- a solid that opens: no length on it changes while it does ---------- */
const PARTS = { cone: ['base', 'side'], cylinder: ['base', 'top', 'side'], cuboid: ['base', 'top', 'front', 'back', 'left', 'right'] };
const solid = {
  secs: { turn: 3.2, open: 2.8, close: 2.4, glow: 0.4, dull: 0.4, mark: 0.6 },
  data: d => !!PARTS[d.kind] && (d.kind === 'cuboid' ? [d.l, d.b, d.h] : [d.r, d.h]).every(v => num(v) && v > 0 && v <= 200) && (d.kind === 'cuboid' ? Math.max(d.l, d.b, d.h) / Math.min(d.l, d.b, d.h) <= 5 : d.h / d.r <= 5 && d.h / d.r >= 0.3),
  run(d, acts) {
    const moves = [], glow = [], says = []; let open = 0, mark = null;
    for (const [t, a, v] of acts) {
      if (a === 'open' || a === 'close') { if (open === (a === 'open' ? 1 : 0)) return { why: `it is ${a === 'open' ? 'open' : 'closed'} already` }; open = 1 - open; moves.push([t, a, solid.secs[a]]); says.push([t, open ? 'it begins to open' : 'it folds up again'], [t + solid.secs[a], open ? `it lies flat: ${{ cone: 'a sector and a circle', cylinder: 'a rectangle and two circles', cuboid: 'six rectangles' }[d.kind]}` : 'it is whole again']); }
      else if (a === 'turn') { moves.push([t, a, solid.secs.turn]); says.push([t, 'it turns once round']); }
      else if (a === 'glow') { if (v !== 'all' && !PARTS[d.kind].includes(v)) return { why: `a ${d.kind} has no "${v}": ${PARTS[d.kind].join(', ')}, all` }; glow.push([t, v]); says.push([t, `${v === 'all' ? 'every face' : v} lights up`]); }
      else if (a === 'dull') { glow.push([t, '']); says.push([t, 'the light goes off']); } else if (a === 'mark') { mark = t; says.push([t, 'its lengths are written on it']); } else return { why: `not an act of a solid: ${a}` };
    }
    return { moves, glow, mark, says };
  },
  at(R, t) {
    let open = 0, turn = 0; for (const [u, a, s] of R.moves) { const p = soft((t - u) / s); if (a === 'turn') turn += p; else if (t >= u) open = a === 'open' ? p : 1 - p; }
    const lit = {}; R.glow.forEach(([u, v], i) => { const p = clamp((t - u) / 0.4); if (p <= 0) return; if (i) for (const k in lit) lit[k] *= 1 - p; if (v) lit[v] = Math.max(lit[v] || 0, p); }); return { open, turn, lit, mark: R.mark === null ? 0 : clamp((t - R.mark) / 0.6) };
  },
};

/* ---------- a ship: north up, a bearing turns clockwise from it ---------- */
export const three = b => String(Math.round(b * 10) / 10).replace(/^\d+/, s => s.padStart(3, '0')) + '°';
const point = (p, b, d) => [p[0] + d * Math.sin(b * D), p[1] + d * Math.cos(b * D)];
export const way = (a, b) => ({ d: Math.hypot(b[0] - a[0], b[1] - a[1]), b: ((Math.atan2(b[0] - a[0], b[1] - a[1]) / D) % 360 + 360) % 360 });
const ship = {
  secs: { north: 0.8, turn: 1.8, sail: 2.6, back: 1.8, home: 4.5 },
  data: d => Array.isArray(d.legs) && whole(d.legs.length, 1, 4) && d.legs.every(l => Array.isArray(l) && l.length === 2 && num(l[0]) && l[0] >= 0 && l[0] < 360 && num(l[1]) && l[1] > 0) && Math.max(...d.legs.map(l => l[1])) / Math.min(...d.legs.map(l => l[1])) <= 8 && (d.names === undefined || (Array.isArray(d.names) && d.names.length === d.legs.length + 1 && d.names.every(n => /^[A-Z]$/.test(n)))) && (d.unit === undefined || (typeof d.unit === 'string' && d.unit.length <= 6)),
  run(d, acts) {
    const pts = [[0, 0]]; for (const [b, l] of d.legs) pts.push(point(pts.at(-1), b, l)); const norths = [], turns = [], sails = [], says = [], u = d.unit ?? 'km', N = d.names ?? [...'ABCDE']; let at = 0, turned = false, face = 0, home = null;
    const r = v => +v.toFixed(1);
    for (const [t, a] of acts) {
      const to = at < d.legs.length;
      if (a === 'north') { if (norths.some(n => n[1] === at)) return { why: `there is a north line at ${N[at]} already` }; norths.push([t, at]); says.push([t, `a north line at ${N[at]}`]); }
      else if (a === 'turn' && to && !turned) { if (!norths.some(n => n[1] === at)) return { why: `the turn at ${N[at]} needs its north line first` }; turned = true; turns.push([t, at, d.legs[at][0], face]); face = d.legs[at][0]; says.push([t, `the ship turns clockwise from north`], [t + ship.secs.turn, `it points along ${three(face)}`]); }
      else if (a === 'sail' && to && turned) { sails.push([t, at, at + 1]); says.push([t, `it sails ${d.legs[at][1]} ${u}`], [t + ship.secs.sail, `it is at ${N[at + 1]}`]); at++; turned = false; }
      else if (a === 'back' && at > 0 && !turned) { const w = way(pts[at], pts[at - 1]); if (!norths.some(n => n[1] === at)) return { why: `the bearing back needs a north line at ${N[at]} first` }; turns.push([t, at, w.b, face, 1]); face = w.b; says.push([t, `from ${N[at]} it turns to look back at ${N[at - 1]}: ${three(w.b)}`]); }
      else if (a === 'home' && at > 1 && home === null) { const w = way(pts[at], pts[0]); home = t; if (!norths.some(n => n[1] === at)) return { why: `the way home needs a north line at ${N[at]} first` }; turns.push([t, at, w.b, face, 1]); face = w.b; sails.push([t + 1.9, at, 0]); says.push([t, `it turns for home: ${three(w.b)}`], [t + 1.9, `it sails the ${r(w.d)} ${u} straight back to ${N[0]}`]); }
      else return { why: `not possible here: ${a}` };
    }
    return { pts, norths, turns, sails, says };
  },
  at(R, t) {
    let p = R.pts[0], face = 0, at = 0; for (const [u, , b, from] of R.turns) if (t >= u) { let g = b - from; if (g < 0) g += 360; face = from + g * soft((t - u) / ship.secs.turn); }
    const runs = R.sails.map(([u, a, b]) => { const q = soft((t - u) / ship.secs.sail); if (t >= u) { p = [0, 1].map(k => R.pts[a][k] + (R.pts[b][k] - R.pts[a][k]) * q); at = b; } return q; }); return { p, face, at, runs };
  },
};
/* how long after its beginning an act is, to the eye, what she names: the coin lies, the scale begins to tip, the ship arrives */
export const LANDS = { balance: { put: 0.6, take: 0.3, share: 0.8, show: 0.7 }, chance: { toss: 1.25, roll: 1.3, draw: 1.3, back: 0.9 }, solid: { turn: 3.2, open: 2.6, close: 2.2, glow: 0.2, dull: 0.2, mark: 0.4 }, ship: { north: 0.6, turn: 1.7, sail: 2.4, back: 1.7, home: 4.3 } };
export const SCENES = { balance, chance, solid, ship };

/* what is wrong with a scene, or null */
export function wrong(s) {
  const S = s && Object.hasOwn(SCENES, s.live) ? SCENES[s.live] : null; if (!S) return `there is no scene "${s?.live}": ${Object.keys(SCENES).join(', ')}`; if (!s.data || typeof s.data !== 'object' || !S.data(s.data)) return `the facts of the ${s.live} are not in order: ${JSON.stringify(s.data)}`;
  if (!Array.isArray(s.acts) || s.acts.length > 40) return 'its acts are not a list'; let last = -1; for (const a of s.acts) { if (!Array.isArray(a) || !num(a[0]) || a.length > 6 || a.slice(1).some(v => typeof v !== 'string' && !num(v))) return `not an act: ${JSON.stringify(a)}`; if (!Object.hasOwn(S.secs, a[1])) return `the ${s.live} has no "${a[1]}": ${Object.keys(S.secs).join(', ')}`; if (a[0] < last) return `${a[1]} comes before the act in front of it`; last = a[0]; }
  return S.run(s.data, s.acts).why ?? null;
}
/* without motion: everything that has begun is done */
export const calmTime = (s, t) => { let u = t; for (const a of s.acts) if (a[0] <= t) u = Math.max(u, a[0] + 6); const next = s.acts.find(a => a[0] > t); return next ? Math.min(u, next[0] - 1e-3) : u; };
export const tells = s => [...SCENES[s.live].run(s.data, s.acts).says].sort((a, b) => a[0] - b[0]);
export const actLasts = (live, a) => SCENES[live].secs[a];
