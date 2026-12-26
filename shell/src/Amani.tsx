/* Amani on the screen: her icon at the edge, what she says in a bubble over it, and the chat the icon opens into. What she knows and does is
   src/js/amani.js; here is only what is seen and touched. Made after docs/design/new-look-2 (look.js, more.js).
   Only transform and opacity move. In the open notebook she stands half behind the edge, a still picture, until she is touched. */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { topicArt } from './art';
import { addFace, bubble, rest, setMood, wake, type Mood } from './face';
import { openBook } from './Fly';
import { Icon } from './icons';
import { Line, Words } from './Lesson';
import { amani, data, leaveBook, pageNow, save, snapBack, type Act, type AmaniApi, type Told, type Look, type ModelLine, type Msg, type Reply, type Say, type Where } from './legacy';
import { TOPICS } from './topics';
import { get, push, set, useShell, type Layer, type LayerKind, type View } from './state';
import { choose, isDark, choice } from './theme';

const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIZE = 50, HALF = 0.66;
const NAMES: Record<string, string> = { idle: 'Resting', reading: 'Reading', thinking: 'Thinking', answering: 'Answering', hint: 'A hint for you' };
/** Where she would only be in the way: over sheets, and where something is being made or shown. */
const AWAY: readonly LayerKind[] = ['plus', 'newbook', 'menu', 'rename', 'cover', 'move', 'delete', 'arrange', 'libstyle', 'board', 'quick', 'homebook', 'size', 'pdf', 'questions', 'addfile', 'file', 'filemenu', 'name', 'aikey', 'find', 'guess', 'letter'];

let marks = 0;
export function Face({ n = SIZE }: { n?: number }) {
  const c = useRef<HTMLCanvasElement>(null), [id] = useState(() => `amf${++marks}`);
  useEffect(() => (c.current ? addFace(c.current) : undefined), []);
  const s = `url(#${id})`;
  return (
    <span className="am-face" style={{ width: n, height: n }}>
      <canvas ref={c} width={n * 2} height={n * 2} />
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff" /><stop offset=".45" stopColor="#c9cfdb" /><stop offset=".6" stopColor="#7f8798" /><stop offset="1" stopColor="#f4f6fa" /></linearGradient></defs>
        <circle cx="50" cy="50" r="40" fill="none" stroke={s} strokeWidth="1.1" opacity=".55" />
        <g className="arc"><path d="M50 10a40 40 0 0 1 34.6 20" fill="none" stroke={s} strokeWidth="3" strokeLinecap="round" /></g>
        <path d="M50 27 33 73M50 27l17 46" stroke={s} strokeWidth="5" strokeLinecap="round" fill="none" />
        <path className="bar" d="M39 57q11 8 22 0" stroke={s} strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <circle cx="50" cy="25" r="4.6" fill={s} />
      </svg>
    </span>
  );
}

/* ---------- the door to her thinking, loaded a moment after the app is there ---------- */
let door: AmaniApi | null = null;
const heard = new Set<() => void>();
let turn = 0;
const told = () => { turn++; heard.forEach(f => f()); };
export function loadAmani(): Promise<AmaniApi> {
  return amani().then(a => { if (!door) { door = a; a.on(told); told(); } return a; });
}
export function useAmani(): AmaniApi | null {
  useSyncExternalStore(f => { heard.add(f); return () => heard.delete(f); }, () => turn);
  return door;
}

/* ---------- where she is on the screen ---------- */
const E: Record<string, HTMLElement | null> = {};
/** The same function for a name each time, or React would let go of the element at every drawing. */
const holds: Record<string, (e: HTMLElement | null) => void> = {};
const hold = (k: string) => (holds[k] ??= e => { E[k] = e; });
const at = { up: 0, fx: 1, fy: 0.8, tuck: false, out: false, gone: true, spoken: null as Say | null, waiting: null as Say | null, ty: new Map<string, number>(), keys: 0, grip: null as DOMRect | null, morph: 0 };
const H = () => E.box?.clientHeight || innerHeight, W = () => E.box?.clientWidth || innerWidth;
const inBook = () => get().book;
const homeTuck = () => inBook() && !at.out;
const minY = () => (inBook() ? 64 : 70), maxY = () => H() - (inBook() ? SIZE + 14 + at.keys : 142);
function y(): number {
  let v = Math.max(minY(), Math.min(maxY(), at.fy * H()));
  /* the handle of the tools has its own place at the edge of the page: she stands above it or below it */
  const g = inBook() ? at.grip : null;
  if (g && g.height && (g.left > W() / 2 ? 1 : 0) === at.fx && v + SIZE + 6 > g.top && v < g.bottom + 6) v = g.top - SIZE - 8 >= minY() ? g.top - SIZE - 8 : Math.min(maxY(), g.bottom + 8);
  return v;
}
const px = () => { const o = at.tuck ? -SIZE / 2 : 12; return at.fx ? W() - SIZE - o : o; };
function seat(go = true): void {
  const f = E.fab;
  if (!f) return;
  if (inBook()) at.grip = document.querySelector('#app .dkh')?.getBoundingClientRect() ?? null;   /* where the handle is now, not where it was */
  f.classList.toggle('go', go);
  f.style.transform = `translate(${px()}px,${y()}px)`;
  rest(at.tuck);
}
let inT = 0;
function stepIn(): void { clearTimeout(inT); if (at.up || !at.out) return; at.out = false; at.tuck = homeTuck(); seat(); }
function stepOut(): void { at.out = true; at.tuck = false; seat(); clearTimeout(inT); inT = window.setTimeout(stepIn, 6000); }

/* ---------- what she says from her icon ---------- */
let foldT = 0, callT = 0;
function hush(): void {
  clearTimeout(callT); clearTimeout(foldT);
  at.spoken = at.waiting = null;
  E.fab?.classList.remove('has');
  const c = E.call;
  if (c?.classList.contains('on')) { c.classList.remove('on', 'mini'); if (!at.up) setMood('idle'); }
}
function draw(w: number, h: number, body: HTMLElement | null): void {
  const c = E.call!, top = y(), under = top - h < 70, kind = c.classList.contains('speech') ? 'speech' : 'think';
  c.classList.toggle('under', under);
  c.innerHTML = bubble(kind, w, h, !at.fx, under);   /* only our own drawing; her words are set as text below */
  if (body) { if (under) body.style.top = '12px'; c.append(body); }
  c.style.bottom = under ? '' : `${H() - top + 2}px`;
  c.style.top = under ? `${top + SIZE + 2}px` : '';
}
function show(): void {
  const c = E.call, s = at.spoken;
  if (!c || !s) return;
  const kind = door?.set().bub ?? 'think', b = document.createElement('div'), p = document.createElement('p'), d = document.createElement('div');
  b.className = `am-bx ${kind}`;
  s.say.split(' ').forEach((t, i) => { const w = document.createElement('span'); w.textContent = t + ' '; w.style.setProperty('--i', String(i)); p.append(w); });
  s.acts.forEach(([t, a], i) => { const k = document.createElement('button'); k.textContent = t; k.className = i ? '' : 'y'; k.onclick = e => { e.stopPropagation(); hush(); if (inBook()) { door?.slipDone(); stepIn(); } if (a) run(a, t); }; d.append(k); });
  b.append(p, d);
  c.className = `am-call ${kind} ${at.fx ? 'r' : 'l'}`;
  c.innerHTML = '';
  c.append(b);
  const w = b.offsetWidth, h = b.offsetHeight;
  b.classList.add('in');
  draw(w, h, b);
  void c.offsetHeight;
  c.classList.add('on');
}
/** She speaks. Over the notebook never by herself: her edge lights up, and she says it when she is touched (asked). */
function speak(s: Say, asked = false): void {
  if (at.up || at.gone) return;
  if (inBook()) {
    if (!asked) { at.waiting = s; E.fab?.classList.add('has'); return; }
    hush();
    if (!at.out) stepOut();
    clearTimeout(inT);
  } else door?.told(s.id);
  at.tuck = false;
  seat();
  at.spoken = s;
  show();
  setMood('hint');
  clearTimeout(foldT);
  foldT = window.setTimeout(() => {
    if (!at.spoken) return;
    if (inBook()) { hush(); door?.slipDone(); stepIn(); return; }
    E.call?.classList.add('mini');
    draw(44, 28, null);
  }, 11000);
}
/** The button in Settings: hear her in the bubble he has chosen. */
export function trySay(): void { hush(); speak({ id: 'try', say: 'This is how I will call you.', acts: [['Good', null], ['All right', null]] }); }

function touched(): void {
  if (!inBook()) return openChat();
  if (!at.out) { const w = at.waiting; stepOut(); if (w) speak(w, true); return; }
  clearTimeout(inT);
  openChat();
}

/* ---------- the chat opens out of the icon and folds back into it ---------- */
let setUp: (k: number) => void = () => {}, later: (() => void) | null = null;
function place(k: number, still = false): void {
  const s = E.sheet, v = E.veil;
  if (!s || !v) return;
  s.classList.toggle('go', !still);
  s.style.visibility = 'visible';
  s.style.transform = `translateY(${(1 - k) * H()}px)`;
  s.style.height = `${k * 100}%`;
  s.classList.toggle('full', k > 0.97);
  v.style.transition = 'opacity .45s';
  v.style.opacity = String(k * 0.55);
  v.style.pointerEvents = 'auto';
}
function fold(out: boolean, k: number, done?: () => void): void {
  const me = ++at.morph, s = E.sheet!, fab = E.fab!, fly = E.fly!, bloom = E.bloom!, T = out ? 620 : 480, ease = out ? 'cubic-bezier(.22,1,.36,1)' : 'cubic-bezier(.4,0,.12,1)';
  s.classList.remove('go');
  if (out) place(k, true); else { at.out = false; at.tuck = homeTuck(); }
  const head = s.querySelector<HTMLElement>('.am-head .am-face')!, b = E.box!.getBoundingClientRect(), r = head.getBoundingClientRect(), hx = r.left - b.left, hy = r.top - b.top;
  const fx = px(), fy = y(), top = (1 - k) * H(), cx = fx + SIZE / 2, cy = Math.max(0, fy + SIZE / 2 - top), far = 2 * Math.hypot(Math.max(cx, W() - cx), Math.max(cy, H() - top - cy)) + 20;
  if (!out) seat(false);
  bloom.style.cssText = `visibility:visible;top:${top}px;border-radius:${k > 0.97 ? 0 : 30}px ${k > 0.97 ? 0 : 30}px 0 0`;
  const drops = [...bloom.children] as HTMLElement[];
  for (const d of drops) d.style.cssText = `left:${cx - 60}px;top:${cy - 60}px`;
  fab.style.visibility = 'hidden';
  head.style.visibility = 'hidden';
  fly.style.visibility = 'visible';
  const small = { transform: `scale(${SIZE / 120})` }, big = { transform: `scale(${far / 120})` }, opt = { duration: T, easing: ease, fill: 'both' as const };
  for (const d of drops) d.animate(out ? [small, big] : [big, small], opt);
  drops[1].animate(out ? [{ opacity: 0 }, { opacity: 0, offset: 0.12 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], { duration: T, fill: 'both' });
  const A = { transform: `translate(${fx}px,${fy}px)` }, B = { transform: `translate(${hx}px,${hy}px) scale(${44 / SIZE})` };
  fly.animate(out ? [A, B] : [B, A], opt);
  s.animate(out ? [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.2 }, { opacity: 0 }], { duration: T, fill: 'both' });
  if (out) s.querySelectorAll('.am-ctx,.am-talk>*,.am-ask').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 170 + Math.min(i, 8) * 45, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
  setTimeout(() => {
    if (me !== at.morph) return;
    fab.style.visibility = head.style.visibility = '';
    fly.style.visibility = bloom.style.visibility = 'hidden';
    for (const e of [fly, s, ...drops]) e.getAnimations().forEach(a => a.cancel());
    done?.();
    if (!out) fab.firstElementChild?.animate([{ transform: 'scale(1.14)' }, { transform: 'scale(.95)', offset: 0.5 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }, T - 20);
}
export function openChat(): void {
  if (at.up || !E.sheet) return;
  hush();
  clearTimeout(inT);
  void loadAmani().then(a => { a.hold(); if (!a.talk() || !a.look()) a.lookAt(a.places(here())[0]); });
  at.up = HALF;
  setUp(HALF);
  if (calm || at.gone) { E.sheet.style.height = `${HALF * 100}%`; void E.sheet.offsetHeight; place(HALF); } else fold(true, HALF);
}
export function closeChat(then?: () => void): void {
  if (!at.up) return then?.();
  const k = at.up;
  at.up = 0;
  later = then ?? null;
  (document.activeElement as HTMLElement | null)?.blur?.();
  door?.stop();
  setUp(0);
  const s = E.sheet!, v = E.veil!, end = () => { if (at.up) return; s.style.visibility = 'hidden'; s.style.transform = 'translateY(105%)'; };
  v.style.transition = 'opacity .4s';
  v.style.opacity = '0';
  v.style.pointerEvents = 'none';
  if (calm || at.gone) { s.classList.add('go'); s.style.transform = 'translateY(105%)'; setTimeout(end, 600); } else fold(false, k, end);
  setTimeout(() => { const f = later; later = null; f?.(); }, calm ? 0 : 300);
}
/** A question from somewhere else in the app (Find anything): the chat opens with it already asked. */
const send0 = (a: AmaniApi, t: string, pic?: string) => a.send(t, { ...(pic ? { pic } : {}), topics: Object.values(TOPICS).flatMap(c => c.flatMap(x => x[1])) }).then(b => { if (b) setTimeout(() => run(b, t), calm ? 0 : 650); });
export function ask(t: string): void { openChat(); void loadAmani().then(a => send0(a, t)); }
/** "Let Amani explain it" on a marked question of an exercise. */
export function explain(o: unknown): void { openChat(); void loadAmani().then(a => a.explain(o)); }
let backIn: () => boolean = () => false;
/** Android's back: what lies over her chat, then the chat. A bubble only goes quiet. */
export function amaniBack(): boolean {
  if (at.up) { if (snapBack()) return true; if (!backIn()) closeChat(); return true; }
  if (at.spoken) hush();
  return false;
}

/* ---------- a touch takes him to the thing ---------- */
const subject: Layer = { kind: 'subject' };
export function leave(view: View, layers: Layer[]): void {
  if (get().book) { set({ view, after: layers }); leaveBook(); } else set({ view, layers });
}
function run(a: Act, words: string): void {
  if (a.do === 'point') return closeChat(() => door?.point());
  if (a.do === 'models') { openPick('model'); return; }
  const rest0 = door ? door.act(a, words) : a;
  if (!rest0) { if (!at.up) openChat(); return; }
  const g = rest0, to = (f: () => void) => closeChat(f), topic = String(g.topic ?? '');
  switch (g.do) {
    case 'shut': return closeChat();
    case 'dark': case 'light': choose({ mode: g.do }); return;
    case 'evening': choose({ mode: 'day' }); return;
    case 'board': return to(() => leave('school', [subject, { kind: 'topic', what: topic }, { kind: 'board', what: topic, k: String(g.id) }]));
    case 'part': return to(() => leave('school', [subject, { kind: 'topic', what: topic }, { kind: 'lesson', what: topic }, { kind: 'part', what: topic, k: String(g.id) }]));
    case 'topic': return to(() => leave('school', [subject, { kind: 'topic', what: topic }]));
    case 'page': case 'book': return to(() => { if (get().book) { set({ view: 'library', after: [] }); leaveBook(); } openBook(Number(g.id), null, g.pg); });
    case 'go': return to(() => {
      if (g.to === 'settings' || g.to === 'ai' || g.to === 'memory') { const l: Layer = { kind: g.to }; if (get().book) leave(get().view, [l]); else push(l); }
      else if (g.to === 'subject') leave('school', [subject]);
      else leave((g.to as View) ?? 'home', []);
    });
  }
}
/** Where he is, as she is told it. */
function here(): Where {
  const s = get(), l = s.layers[s.layers.length - 1], light = !isDark(choice().mode);
  if (s.book) return { kind: 'page' };
  if (!l) return { kind: s.view, light };
  if (l.kind === 'subject') return { kind: 'school', light };
  if (l.kind === 'set' || l.kind === 'appearance') return { kind: 'settings', light };
  return { kind: l.kind, what: l.what, k: l.k, light };
}

/* ---------- the pieces of the chat ---------- */
/** Her sentences word by word; maths between dollar signs stays whole. */
function Say_({ api, t, fresh }: { api: AmaniApi; t: string; fresh: boolean }) {
  const l = t.match(/\$[^$]+\$|\*\*[^*]+\*\*|[^\s$]+|\s+|\$/g) ?? [];
  let i = 0;
  return <>{l.map((w, k): ReactNode => (/^\s+$/.test(w) ? ' ' : <span key={k} className={fresh ? 'am-w' : undefined} style={fresh ? { animationDelay: `${Math.min(i++, 60) * 26}ms` } : undefined}><Words api={api} t={w} /></span>))}</>;
}
function Part({ api, b, fresh }: { api: AmaniApi; b: Told; fresh: boolean }) {
  if (b.k === 'p') return <p><Say_ api={api} t={b.t} fresh={fresh} /></p>;
  if (b.k === 'list') return <ul>{b.l.map((t, i) => <li key={i}><Say_ api={api} t={t} fresh={fresh} /></li>)}</ul>;
  return (
    <div className="am-work">
      {b.l.map(([m, why], i) => {
        const k = b.marks?.[i];
        return (
          <div key={i} className="am-ck">
            <Line api={api} t={m} size={22} />
            {(k === 'ok' || k === 'no') && <em className={k} role="img" aria-label={k === 'ok' ? 'It follows' : 'It does not follow'}><Icon name={k === 'ok' ? 'check' : 'close'} size={20} width={2.6} /></em>}
            {why && <small><Words api={api} t={why} /></small>}
          </div>
        );
      })}
    </div>
  );
}
const Chips = ({ l, go }: { l: Reply[]; go: (r: Reply, e: HTMLElement) => void }) => <div className="am-acts">{l.map(r => <button key={r[0]} className="am-chip" onClick={e => go(r, e.currentTarget)}>{r[0]}</button>)}</div>;
function Answer({ api, m, last, go }: { api: AmaniApi; m: Extract<Msg, { r: 'a' }>; last: boolean; go: (r: Reply, e: HTMLElement) => void }) {
  const fresh = !!m.fresh && !calm, talking = m.parts.length > 0;
  return (
    <div className="am-a">
      {m.trace.length > 0 && (m.busy || !talking || !m.by || m.by === 'phone') && <div className="am-tr">{m.trace.map((t, i) => <div key={i} className={m.busy && !talking && i === m.trace.length - 1 ? 'now' : ''}>{t}</div>)}</div>}
      {m.parts.map((b, i) => <Part key={i} api={api} b={b} fresh={fresh} />)}
      {m.cards.map(c => (
        <button key={c.t + c.do} className="am-to" onClick={() => run(c, c.t)}>
          <span><img src={topicArt(c.pic)} alt="" />{c.do === 'board' && <i><Icon name="play" size={20} fill="currentColor" /></i>}</span>
          <span><b>{c.t}</b><small>{c.s}</small></span>
        </button>
      ))}
      {!m.busy && talking && <p className="am-by">{m.by === 'phone' || !m.by ? <><Icon name="phone" size={16} width={1.7} />Worked out on this phone, no call used</> : <><i style={{ background: api.service(m.by)[1] }} />{api.modelName(m.by)}</>}</p>}
      {!m.busy && m.kept?.map(k => <p key={k.id} className="am-kept"><span>I will remember: {k.t}</span><button onClick={() => { m.kept = m.kept!.filter(x => x !== k); void api.memory.forget(k.id); }}>Forget it</button></p>)}
      {last && !m.busy && m.next.length > 0 && <Chips l={m.next} go={go} />}
    </div>
  );
}

type Pick = '' | 'model' | 'look' | 'photo';
let openPick: (p: Pick) => void = () => {};
/** A page of one of his files, for her to look at: it lies in the box, and he asks what he wants. */
let waits = '', takeWaiting: () => void = () => {};
export function askAbout(url: string): void { waits = url; openChat(); takeWaiting(); }
export function ModelList({ api, done }: { api: AmaniApi; done: () => void }) {
  const [got, setGot] = useState<{ can: boolean; list: ModelLine[] } | null>(null), now = api.set().model;
  useEffect(() => { let on = true; api.models().then(g => on && setGot(g), () => on && setGot({ can: false, list: [] })); return () => { on = false; }; }, [api]);
  const row = (id: string, name: string, say: string, colour: string) => (
    <button key={id} role="option" aria-selected={now === id} data-m={id} onClick={() => { api.put('model', id); done(); }}><i style={{ background: colour }} /><span><b>{name}</b><small>{say}</small></span>{now === id && <Icon name="check" size={20} />}</button>
  );
  return (
    <>
      {row('auto', 'Automatic', 'The best one that is free at this moment', 'var(--forest)')}
      {row('phone', 'This phone only', 'No internet, no calls', 'var(--fg)')}
      {got?.list.map(m => row(m.id, api.modelName(m.id), [api.service(m.id)[0], m.resting ? 'resting now' : m.sees ? 'reads photos' : ''].filter(Boolean).join(', '), api.service(m.id)[1]))}
      {got && <button onClick={() => { done(); run({ do: 'go', to: 'ai' }, ''); }}><Icon name="key" size={18} /><span><b>{got.list.length ? 'Your keys' : 'Add a free key'}</b><small>{got.can ? 'Kept on this phone only' : 'Only in the Android app'}</small></span></button>}
    </>
  );
}

/* ---------- earlier talks, and how she teaches ---------- */
function Talks({ api, done }: { api: AmaniApi; done: () => void }) {
  const [l, setL] = useState<Awaited<ReturnType<AmaniApi['talks']>> | null>(null), [sure, setSure] = useState(0), [look, setLook] = useState('');
  const has = (s: string) => s.toLowerCase().includes(look.trim().toLowerCase());
  const read = () => void api.talks().then(setL);
  useEffect(read, [api]);
  const groups = new Map<string, NonNullable<typeof l>>();
  l?.filter(t => !look || has(`${t.title} ${t.about} ${t.sum}`)).forEach(t => { const k = t.about || 'Just talk'; groups.set(k, [...(groups.get(k) ?? []), t]); });
  return (
    <>
      <h2>Earlier talks</h2>
      <button className="am-btn" onClick={() => { api.fresh(); api.lookAt(api.places(here())[0]); done(); }}>Begin a new one</button>
      {l && !l.length && <p className="am-note">Nothing yet. What you two talk about stays here, on this phone.</p>}
      {l && l.length > 6 && <input className="am-find" type="search" value={look} placeholder="Find a talk" aria-label="Find a talk" onChange={e => setLook(e.target.value)} />}
      {[...groups].map(([k, g]) => (
        <Fragment key={k}>
          <h3>{k}</h3>
          <div className="am-list">
            {g.map(t => (
              <div key={t.id}>
                <button onClick={() => void api.openTalk(t.id).then(done)}><b>{t.title || 'A talk'}</b><small>{new Date(t.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</small></button>
                <button className={sure === t.id ? 'sure' : ''} aria-label={sure === t.id ? 'Yes, delete it' : `Delete ${t.title}`} onClick={() => { if (sure !== t.id) return setSure(t.id); void api.dropTalk(t.id).then(() => setTimeout(read, 60)); }}>{sure === t.id ? 'Delete' : <Icon name="trash" size={19} width={1.8} />}</button>
              </div>
            ))}
          </div>
        </Fragment>
      ))}
    </>
  );
}
export function Teaching({ api }: { api: AmaniApi }) {
  const s = api.set(), row = (t: string, k: 'chr' | 'lang' | 'len' | 'way') => (
    <Fragment key={k}><h3>{t}</h3><div className="am-chips" role="radiogroup" aria-label={t}>{api.names[k].map(([id, name]) => <button key={id} className="am-chip" role="radio" aria-checked={s[k] === id} onClick={() => api.put(k, id)}>{name}</button>)}</div></Fragment>
  );
  return <div className="am-teach">{row('Character', 'chr')}{row('Language', 'lang')}{row('Length', 'len')}{row('Way of teaching', 'way')}<p className="am-note">These change how she speaks. They never change what is true.</p></div>;
}

/* ---------- the chat ---------- */
const HI: Record<Look['k'], (l: Look) => string> = {
  page: l => (l.question ? 'I have read the question. How far are you?' : 'Your page is here with me. What shall we do?'),
  topic: l => `${l.topic}. Where shall we begin?`,
  none: () => 'What are we solving today?',
};
function Chat({ up }: { up: number }) {
  const api = useAmani(), [pan, setPan] = useState<'' | 'talks' | 'tune'>(''), [pick, setPick] = useState<Pick>(''), [text, setText] = useState(''), [photo, setPhoto] = useState('');
  const box = useRef<HTMLTextAreaElement>(null), talkBox = useRef<HTMLDivElement>(null), said = useRef<{ r: DOMRect; n: number } | null>(null);
  const talk = api?.talk() ?? null, msgs = talk?.msgs ?? [], state = api?.state() ?? 'idle', look = api?.look() ?? null, set0 = api?.set(), n = msgs.filter(m => m.r === 'u').length;
  useEffect(() => { setMood((up ? state : 'idle') as Mood); }, [state, up]);
  useEffect(() => { if (!up) { setPan(''); setPick(''); } }, [up]);
  useEffect(() => { takeWaiting = () => { if (waits) { setPhoto(waits); waits = ''; setTimeout(() => box.current?.focus(), 400); } }; takeWaiting(); }, []);
  useEffect(() => { openPick = setPick; backIn = () => { if (pick) { setPick(''); return true; } if (pan) { setPan(''); return true; } return false; }; }, [pick, pan]);
  /* his words leave the box and settle where they belong; the rest of the room is hers */
  useLayoutEffect(() => {
    const t = talkBox.current, f = said.current;
    if (!t || !f || n <= f.n) return;
    said.current = null;
    const us = t.querySelectorAll<HTMLElement>('.am-u'), u = us[us.length - 1], a = u?.nextElementSibling as HTMLElement | null;
    if (!u) return;
    if (a) a.style.minHeight = `${Math.max(0, t.clientHeight - u.offsetHeight - 50)}px`;
    t.scrollTop = u.offsetTop - 14;
    if (calm) return;
    const b = u.getBoundingClientRect(), o = E.box!.getBoundingClientRect(), c = u.cloneNode(true) as HTMLElement;
    c.classList.add('am-fly');
    c.style.cssText = `left:${b.left - o.left}px;top:${b.top - o.top}px;width:${b.width}px`;
    E.wrap!.append(c);
    u.style.opacity = '0';
    const dx = f.r.left - b.left, dy = f.r.top - b.top;
    c.animate([{ transform: `translate(${dx}px,${dy}px)`, opacity: 0.55 }, { transform: `translate(${dx * 0.25}px,${dy * 0.38}px) scale(1.03)`, opacity: 1, offset: 0.5 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.22,1,.36,1)' }).finished.finally(() => { c.remove(); u.style.opacity = ''; });
  });
  const first = useRef(0);
  useLayoutEffect(() => { const t = talkBox.current; if (t && talk && talk.id !== first.current) { first.current = talk.id; if (!said.current && msgs.length) t.scrollTop = t.scrollHeight; } });
  useLayoutEffect(() => { const b = box.current; if (b) { b.style.height = 'auto'; b.style.height = `${Math.min(132, Math.max(44, b.scrollHeight))}px`; } }, [text]);

  const go = (r: Reply, e: HTMLElement) => {
    if (!api) return;
    said.current = { r: e.getBoundingClientRect(), n };
    if (r[1]) run(r[1], r[0]); else void api.send(r[0]);
  };
  const send = () => {
    if (!api) return;
    if (state !== 'idle') return api.stop();
    const t = text.trim();
    if (!t && !photo) return box.current?.focus();
    said.current = { r: box.current!.getBoundingClientRect(), n };
    const pic = photo;
    setText(''); setPhoto(''); setPan(''); setPick('');
    void send0(api, t, pic);
  };
  const camera = (c: boolean) => {
    setPick('');
    void api?.photo(c, setPhoto).then(s => { if (s) { said.current = null; run({ do: 'go', to: 'ai' }, ''); } });
  };
  const grow = () => { if (at.up && at.up < 0.9) { at.up = 1; setUp(1); place(1); } };
  const model = set0?.model ?? 'auto', modelName = model === 'auto' ? 'Auto' : model === 'phone' ? 'This phone' : api?.modelName(model) ?? '', colour = model === 'auto' ? 'var(--forest)' : model === 'phone' ? 'var(--fg)' : api?.service(model)[1];
  const answering = msgs[msgs.length - 1], by = answering?.r === 'a' && answering.by && answering.by !== 'phone' ? api?.modelName(answering.by) : '';
  const modes = api?.names.mode ?? [], mode = modes.findIndex(m => m[0] === set0?.mode);
  return (
    <>
      <div className="am-grab" ref={hold('grab')}>
        <div className="am-head">
          <Face n={44} />
          <div><b>Amani</b><small><i /><span role="status">{NAMES[state]}{state === 'idle' || !by ? '' : `, ${by}`}</span></small></div>
          <button aria-label="Earlier talks" aria-pressed={pan === 'talks'} onClick={() => setPan(pan === 'talks' ? '' : 'talks')}><Icon name="talks" size={22} width={1.7} /></button>
          <button aria-label="How she teaches" aria-pressed={pan === 'tune'} onClick={() => setPan(pan === 'tune' ? '' : 'tune')}><Icon name="tune" size={22} width={1.7} /></button>
          <button aria-label="Full screen" aria-pressed={up > 0.9} onClick={() => { at.up = up > 0.9 ? HALF : 1; setUp(at.up); place(at.up); }}><Icon name="full" size={22} width={1.7} /></button>
          <button aria-label="Close" onClick={() => closeChat()}><Icon name="close" size={22} width={1.7} /></button>
        </div>
      </div>
      {!api ? <div className="am-talk" /> : pan ? (
        <div className="am-side">{pan === 'talks' ? <Talks api={api} done={() => setPan('')} /> : <><h2>How she teaches</h2><Teaching api={api} /><button className="am-btn" onClick={() => setPan('')}>Done</button></>}</div>
      ) : (
        <>
          <div className="am-ctx"><Icon name="read" size={18} width={1.7} /><span>{look && look.k !== 'none' ? <>Looking at <b>{look.title}{look.sub ? `, ${look.sub}` : ''}</b></> : 'Just talking'}</span><button aria-haspopup="listbox" onClick={() => setPick(pick === 'look' ? '' : 'look')}>Change</button></div>
          <div className="am-talk" ref={talkBox}>
            {!msgs.length && look && <div className="am-a"><p className="am-hi">{HI[look.k](look)}</p><Chips l={api.start()} go={go} /></div>}
            {msgs.map((m, i) => (m.r === 'u' ? <div key={`${talk!.id}:${i}`} className="am-u">{m.pic && <img src={m.pic} alt="Your photo" />}{m.t}</div> : <Answer key={`${talk!.id}:${i}`} api={api} m={m} last={i === msgs.length - 1} go={go} />))}
          </div>
          <form className="am-ask" onSubmit={e => { e.preventDefault(); send(); }}>
            {photo && <div className="am-pic"><img src={photo} alt="The photo you are sending" /><button type="button" aria-label="Take the photo out" onClick={() => setPhoto('')}><Icon name="close" size={16} /></button></div>}
            <textarea ref={box} rows={1} value={text} enterKeyHint="send" autoComplete="off" placeholder="Ask, or show me your working" aria-label="Message Amani" onFocus={grow} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <div>
              <button type="button" className="am-ib" aria-label="Add a photo" onClick={() => setPick(pick === 'photo' ? '' : 'photo')}><Icon name="photo" size={22} width={1.7} /></button>
              <button type="button" className="am-mode" aria-label={`How much she gives: ${modes[mode]?.[1] ?? ''}. Tap to change`} onClick={() => api.put('mode', modes[(mode + 1) % modes.length][0])}>{modes[mode]?.[1]}</button>
              <span />
              <button type="button" className="am-mdl" aria-haspopup="listbox" aria-label={`Who answers: ${modelName}`} onClick={() => setPick(pick === 'model' ? '' : 'model')}><i style={{ background: colour }} /><span>{modelName}</span></button>
              <button className="am-snd" aria-label={state === 'idle' ? 'Send' : 'Stop'}><Icon name={state === 'idle' ? 'up' : 'stop'} size={22} fill={state === 'idle' ? 'none' : 'currentColor'} /></button>
            </div>
          </form>
        </>
      )}
      {pick && api && (
        <>
          <button className="am-scrim" aria-label="Close" onClick={() => setPick('')} />
          <div className={`am-pick ${pick}`} role={pick === 'photo' ? 'menu' : 'listbox'} aria-label={{ model: 'Who answers', look: 'What she looks at', photo: 'Add a photo' }[pick]}>
            {pick === 'model' && <ModelList api={api} done={() => setPick('')} />}
            {pick === 'look' && api.places(here()).map((l, i) => { const on = look?.k === l.k && look.title === l.title; return <button key={i} role="option" aria-selected={on} onClick={() => { api.lookAt(l); setPick(''); }}><Icon name={l.k === 'page' ? 'page' : l.k === 'topic' ? 'school' : 'chat'} size={20} width={1.8} /><span><b>{l.title}</b><small>{l.sub || (l.k === 'page' ? 'Your page' : '')}</small></span>{on && <Icon name="check" size={20} />}</button>; })}
            {pick === 'photo' && <><button onClick={() => camera(true)}><Icon name="photo" size={20} width={1.8} /><span><b>Take a photo</b></span></button><button onClick={() => camera(false)}><Icon name="cover" size={20} width={1.8} /><span><b>Choose a picture</b></span></button></>}
          </div>
        </>
      )}
    </>
  );
}

/* ---------- all of her ---------- */
export function Amani() {
  const s = useShell(), api = useAmani(), [up, setUp0] = useState(0), last = s.layers[s.layers.length - 1];
  setUp = setUp0;
  const page = s.book ? pageNow() : null;
  const gone = !!s.fly || s.leaving || s.layers.some(l => AWAY.includes(l.kind)) || !!page?.away;
  const where = s.book ? 'page' : last ? `${last.kind}|${last.what ?? ''}|${last.k ?? ''}` : s.view, slip = s.book ? api?.slip() ?? null : null;
  useEffect(() => {
    /* when the app has come to rest: the first seconds belong to him */
    const go = () => void loadAmani().catch(() => {}), t = setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 3000 }) : go()), 1500);
    return () => clearTimeout(t);
  }, []);
  /* her place: hers on the screens; over the notebook just above the keys, out of the way of the calculator */
  const keys = page?.keys ?? 0, spot = !s.book ? 'app' : page!.calc ? 'calc' : keys ? 'keys' : 'page';
  useLayoutEffect(() => {
    at.gone = gone;
    at.keys = keys;
    const a = data().amani, h = H();
    at.fx = a?.x === 0 ? 0 : 1;
    at.fy = at.ty.get(spot) ?? (spot === 'calc' ? 0.13 : spot === 'keys' ? Math.max(0.12, (h - keys - 62) / h) : typeof a?.y === 'number' && spot === 'app' ? a.y : 0.8);
    E.fab?.classList.toggle('away', gone || !!at.up);
    if (gone) hush();
  });
  useLayoutEffect(() => { at.out = false; clearTimeout(inT); hush(); at.tuck = homeTuck(); seat(!!E.fab?.classList.contains('go')); wake(); const n = requestAnimationFrame(() => at.up || seat()); return () => cancelAnimationFrame(n); }, [spot, keys, s.book, data().desk]);
  useLayoutEffect(() => { if (!up) E.fab?.classList.toggle('away', gone); wake(); }, [gone, up]);
  useEffect(() => { if (slip && !up) speak(slip); else if (!slip && at.waiting) hush(); }, [slip, up]);
  /* she speaks up a moment after a screen has come to rest */
  useEffect(() => {
    hush();
    if (!api || gone || up || s.book) return;
    callT = window.setTimeout(() => void api.speak(here()).then(x => { if (x && !at.up && !at.gone && !inBook()) speak(x); }, () => {}), 1800);
    return () => clearTimeout(callT);
  }, [!!api, where, gone, !!up, s.book]);
  /* while a screen moves, half of her hides; a touch on the page sends her back to its edge */
  useEffect(() => {
    let t = 0, y0 = 0;
    const scroll = (e: Event) => {
      if (at.up || inBook() || !(e.target instanceof Element) || !e.target.closest('.sh-app') || e.target.scrollHeight <= e.target.clientHeight + 4) return;
      if (at.spoken) { if (Math.abs(e.target.scrollTop - y0) > 60) hush(); else return; } else y0 = e.target.scrollTop;
      if (!at.tuck) { at.tuck = true; seat(); }
      clearTimeout(t);
      t = window.setTimeout(() => { at.tuck = homeTuck(); seat(); }, 900);
    };
    const down = (e: Event) => { if (inBook() && at.out && !at.up && e.target instanceof Element && e.target.closest('#app')) { if (at.spoken) { hush(); door?.slipDone(); } stepIn(); } };
    const size = () => { if (at.up) place(at.up, true); seat(false); };
    document.addEventListener('scroll', scroll, { capture: true, passive: true });
    document.addEventListener('pointerdown', down, { capture: true, passive: true });
    addEventListener('resize', size);
    return () => { document.removeEventListener('scroll', scroll, true); document.removeEventListener('pointerdown', down, true); removeEventListener('resize', size); };
  }, []);
  /* she can be carried, and settles at a side */
  useEffect(() => {
    const f = E.fab!;
    let g: { x: number; y: number; X: number; Y: number; m: boolean } | null = null, dragged = false;
    f.onpointerdown = e => { const r = f.getBoundingClientRect(), b = E.box!.getBoundingClientRect(); g = { x: e.clientX - r.left + b.left, y: e.clientY - r.top + b.top, X: e.clientX, Y: e.clientY, m: false }; dragged = false; f.setPointerCapture(e.pointerId); };
    f.onpointermove = e => { if (!g) return; if (!g.m && Math.hypot(e.clientX - g.X, e.clientY - g.Y) > 8) { g.m = true; hush(); } if (g.m) { f.classList.remove('go'); f.style.transform = `translate(${e.clientX - g.x}px,${e.clientY - g.y}px) scale(1.08)`; } };
    f.onpointerup = e => {
      if (g?.m) {
        const b = E.box!.getBoundingClientRect();
        at.fx = e.clientX - b.left > b.width / 2 ? 1 : 0;
        at.fy = Math.max(0, Math.min(1, (e.clientY - b.top - SIZE / 2) / b.height));
        data().amani = { ...(data().amani ?? {}), x: at.fx, ...(inBook() ? {} : { y: Math.round(at.fy * 1000) / 1000 }) };
        if (inBook()) at.ty.set(f.dataset.spot!, at.fy);
        save();
        at.tuck = homeTuck();
        seat();
        dragged = true;
      }
      g = null;
    };
    f.onpointercancel = () => { g = null; seat(); };
    f.onclick = () => { if (!dragged) touched(); dragged = false; };
  }, []);
  /* the chat is pulled by its top: up to the whole screen, down and away */
  useEffect(() => {
    const e0 = E.grab!, s0 = E.sheet!;
    let g: { y: number; k: number; t: number; n: number } | null = null;
    e0.onpointerdown = e => { if ((e.target as Element).closest('button')) return; g = { y: e.clientY, k: at.up, t: performance.now(), n: at.up }; e0.setPointerCapture(e.pointerId); s0.classList.remove('go'); };
    e0.onpointermove = e => { if (!g) return; g.n = Math.max(0.1, Math.min(1, g.k - (e.clientY - g.y) / H())); if (g.n > g.k) s0.style.height = `${g.n * 100}%`; s0.style.transform = `translateY(${(1 - g.n) * H()}px)`; E.veil!.style.transition = 'none'; E.veil!.style.opacity = String(g.n * 0.55); };
    e0.onpointerup = e => { if (!g) return; const v = (e.clientY - g.y) / Math.max(1, performance.now() - g.t), k = g.n; g = null; if ((v > 0.7 && at.up < 0.9) || k < 0.4) return closeChat(); at.up = v < -0.6 || k > 0.83 ? 1 : HALF; setUp(at.up); place(at.up); };
    e0.onpointercancel = () => { g = null; place(at.up); };
  }, []);
  const mood = up ? api?.state() ?? 'idle' : 'idle';
  return (
    <div className="am-root" data-mood={mood} ref={hold('wrap')}>
      <div className="am-box" ref={hold('box')} />
      <button ref={hold('fab')} className="am-fab" data-spot={spot} aria-label={slip ? 'Amani has something to say' : 'Amani, open the chat'} aria-hidden={gone || !!up} tabIndex={gone || up ? -1 : 0}><Face /></button>
      <div ref={hold('call')} className="am-call think" role="status" onClick={() => { if (E.call?.classList.contains('mini')) show(); }} />
      <div ref={hold('veil')} className="am-veil" onClick={() => closeChat()} />
      <div ref={hold('bloom')} className="am-bloom" aria-hidden="true"><i /><i /></div>
      <section ref={hold('sheet')} className="am-sheet" role="dialog" aria-label="Amani" aria-modal="true" aria-hidden={!up}><Chat up={up} /></section>
      <div ref={hold('fly')} className="am-flyf" aria-hidden="true"><Face /></div>
    </div>
  );
}
