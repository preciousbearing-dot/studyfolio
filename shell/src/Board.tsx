/* The Classroom, direct mode (step 4 of docs/plan-school-classroom.md): Amani teaches a part of a lesson at the board. The board itself (her
   recorded voice, and the pen tied to its words) is src/js/board.js; here are the bar, the words of the step and the keys. What he watched is DATA.room. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { changed, useData } from './data';
import { Icon } from './icons';
import { boards, data, work, type BoardApi, type BoardPlayer, type BoardState, type Revision, type VoicesLeft } from './legacy';
import { inkText } from './ink';
import { kb, useLesson } from './Lesson';
import { get, pop, push, set, swap, top, useShell } from './state';
import { toPractice } from './Topic';
import { Ring } from './ui';

interface Room { board?: string; night?: boolean; rate?: number; mute?: boolean; at?: Record<string, [number, number]>; seen?: Record<string, number>; last?: string }
/** What is kept of the Classroom; anything that is not what it should be is left out. */
export function room(): Room {
  const d = data() as unknown as { room?: Room };
  if (!d.room || typeof d.room !== 'object' || Array.isArray(d.room)) d.room = {};
  return d.room;
}
/** The boards she can teach on. */
export const BOARDS = [{ id: 'black', name: 'Blackboard' }, { id: 'note', name: 'Notebook' }, { id: 'white', name: 'Whiteboard' }] as const;
/** The one he chose; before 0.31 it was only dark or light (`night`). */
export const boardNow = (): string => { const r = room(); return BOARDS.find(b => b.id === r.board)?.id ?? (r.night === false ? 'note' : 'black'); };
const RATES = [1, 1.2, 0.8];
/** School's section "The basics", as engine/lessons.js names it. */
export const BASICS = 'The basics';
const speedSay = (r: number) => (r > 1 ? 'Faster' : r < 1 ? 'Slower' : 'Normal');

export function Board({ topic, id }: { topic: string; id: string }) {
  useData();
  const got = useLesson(topic);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<BoardPlayer | null>(null);
  const [st, setSt] = useState<BoardState | null>(null);
  const [bad, setBad] = useState(false);
  /* a revision, or its topic, lies over the class: afterwards she says her last sentence again, so that the thread is not lost */
  const back = useRef<[number, number] | null>(null);
  const now = useRef<BoardState | null>(null);
  const over = (l: { kind: string; k?: string }[]) => l.length - 1 > l.findIndex(x => x.kind === 'board' && x.k === id);
  const mine = !over(useShell().layers);
  const explain = (k: string) => {
    const s = now.current;
    if (!s || over(get().layers)) return;
    back.current = [s.board, s.step];
    player.current?.pause();
    push({ kind: 'quick', what: topic, k });
  };
  useEffect(() => {
    if (!mine || !back.current) return;
    const [b, k] = back.current;
    back.current = null;
    player.current?.go(b, k);
    player.current?.play();
  }, [mine]);
  /* her voice is fetched the first time: null nothing to say, 'get' on its way, 'off' it did not come, 'mute' he goes on without it */
  const [voice, setVoice] = useState<null | 'get' | 'off' | 'mute'>(null);
  const [turn, setTurn] = useState(0);
  const weighs = useRef(0), without = useRef(false);
  useEffect(() => { without.current = false; setVoice(null); }, [id, topic]);
  useEffect(() => (voice === 'off' ? work()?.online(() => setTurn(n => n + 1)) : undefined), [voice]);
  const r = room();
  const open = got && got !== 'no' ? got : null;
  const key = open ? open.api.key(open.l.id, id) : '';
  useEffect(() => {
    if (!open || !host.current) return;
    let on = true;
    boards()
      .then(async (api: BoardApi) => {
        const all = await api.load(open.l.id, id);
        if (!all[id]) throw new Error('gone');
        const rec = await api.take(open.l.id, id);
        if (rec && !rec.src && !without.current) {
          if (!on) return;
          weighs.current = rec.bytes ?? 0;
          setVoice('get');
          rec.src = await api.voice(open.l.id, id).catch(() => null);
          if (!on) return;
          setVoice(rec.src ? null : 'off');
          if (!rec.src) return;
        }
        await document.fonts?.ready;
        if (!on || !host.current) return;
        const list = all[id];
        const p = api.create(host.current, list, {
          ...(rec ? { take: rec.take, ...(rec.src ? { src: rec.src } : {}), ...(rec.shows ? { shows: rec.shows } : {}) } : {}),
          named: k => api.revision(k)?.t ?? '',
          ask: k => explain(k),
          say: s => {
            now.current = s;
            setSt(s);
            const k = room();
            k.last = `${topic}|${id}`;
            k.at = { ...(k.at ?? {}), [key]: s.over ? [0, 0] : [s.board, s.step] };
            if (s.over) { k.seen = { ...(k.seen ?? {}), [key]: Date.now() }; changed(); }
          },
        });
        player.current = p;
        (window as unknown as { BOARD: BoardPlayer }).BOARD = p;   /* for the tests, as NB2 is */
        p.rate(room().rate ?? 1);
        p.mute(!!room().mute);
        const at = room().at?.[key];
        if (Array.isArray(at) && list[at[0]]?.s[at[1]] && (at[0] || at[1])) p.go(at[0], at[1]);
        /* a practice page was closed, and its topic still lies over the class */
        if (over(get().layers)) back.current = Array.isArray(at) ? at : [0, 0];
        else p.play();
      })
      .catch(() => on && setBad(true));
    /* a call, another app, the screen switched off: the lesson waits */
    const away = () => { if (document.hidden) player.current?.pause(); };
    document.addEventListener('visibilitychange', away);
    return () => {
      on = false;
      document.removeEventListener('visibilitychange', away);
      player.current?.end();
      player.current = null;
      changed();
    };
  }, [open, id, key, topic, turn]);
  const skin = boardNow();
  useEffect(() => { player.current?.redraw(); }, [skin]);
  const other = () => put({ board: BOARDS[(BOARDS.findIndex(b => b.id === skin) + 1) % BOARDS.length].id });
  const put = (p: Partial<Room>) => { Object.assign(room(), p); changed(); };
  const said = open ? open.l.parts.filter(p => open.api.board(open.l.id, p.id)) : [];
  const i = said.findIndex(p => p.id === id);
  const next = i < 0 ? undefined : said[i + 1];
  const rate = r.rate ?? 1;
  const goOn = () => set({ layers: [...get().layers.slice(0, -1), { kind: 'board', what: topic, k: next!.id }] });
  return (
    <div className={'sh-boardwrap ' + skin} role="dialog" aria-modal="true" aria-label={open && i >= 0 ? `Classroom: ${said[i].t}` : 'Classroom'}>
      <header className="sh-boardbar">
        <button className="sh-bdbtn" onClick={pop} aria-label="Back"><Icon name="back" size={22} /></button>
        <h2 id="sh-board-title">{open && i >= 0 ? said[i].t : topic}<small>{st ? `Board ${st.board + 1} of ${st.boards}` : 'Classroom'}</small></h2>
        <button className="sh-bdbtn" aria-label={`Change the board: ${BOARDS.find(b => b.id === skin)!.name}`} onClick={other}><Icon name="brush" size={20} /></button>
        <button className="sh-bdbtn" aria-pressed={!r.mute} aria-label="Voice" onClick={() => { put({ mute: !r.mute }); player.current?.mute(!!room().mute); }}><Icon name={r.mute ? 'mute' : 'voice'} size={21} /></button>
      </header>
      <div className="sh-bdprog" aria-hidden="true">
        {Array.from({ length: st?.boards ?? 1 }, (_, k) => <i key={k}><b style={{ width: !st ? 0 : k < st.board || st.over ? '100%' : k > st.board ? 0 : `${((st.step + 1) / st.steps) * 100}%` }} /></i>)}
      </div>
      <div className="sh-board" ref={host} onClick={() => (st?.playing ? player.current?.pause() : player.current?.play())} />
      <div className={'sh-bdsay' + (voice === 'off' ? ' off' : '')}>
        {st?.ask && <button className="sh-bdwhy" onClick={() => explain(st.ask)}>No, explain why</button>}
        <p aria-live="polite">{bad || got === 'no' ? 'This lesson could not be opened. Close the app and open it again.' : voice === 'get' ? `Getting my voice for this class${weighs.current ? `, ${kb(weighs.current)}` : ''}. Next time it is already here.` : voice === 'off' ? 'My voice did not come through. It needs the internet once, then it stays on your phone.' : st && open ? st.text : 'Opening the lesson…'}</p>
        {voice === 'off' && <span className="sh-bdoff"><button className="sh-bdwhy" onClick={() => setTurn(n => n + 1)}>Try again</button><button className="sh-bdwhy" onClick={() => { without.current = true; setVoice('mute'); setTurn(n => n + 1); }}>Watch without it</button></span>}
      </div>
      <div className="sh-bdkeys">
        <button className="sh-bdbtn txt" onClick={() => { const v = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; put({ rate: v }); player.current?.rate(v); }} aria-label={`Speed: ${speedSay(rate)}`}>{speedSay(rate)}</button>
        <button className="sh-bdbtn" onClick={() => player.current?.prev()} aria-label="Back one step"><Icon name="prev" size={24} /></button>
        <button className="sh-bdbtn play" onClick={() => (st?.playing ? player.current?.pause() : player.current?.play())} aria-label={st?.playing ? 'Pause' : 'Play'}><Icon name={st?.playing ? 'pause' : 'play'} size={26} width={2.4} /></button>
        <button className="sh-bdbtn" onClick={() => player.current?.next()} aria-label="On one step"><Icon name="next" size={24} /></button>
        <button className="sh-bdbtn txt" onClick={() => player.current?.go(st?.board ?? 0, 0)}>This board</button>
      </div>
      {st?.over && open && (
        <section className="sh-bdend" aria-label="The lesson has ended">
          <h3>Now you</h3>
          <button className="sh-cta" onClick={() => void toPractice(topic, id)}>Practise in my notebook</button>
          <div className="sh-bdrow">
            <button className="sh-chip" onClick={() => player.current?.play()}>Watch again</button>
            {next && <button className="sh-chip" onClick={goOn}>Next lesson</button>}
          </div>
        </section>
      )}
    </div>
  );
}

/** A quick revision of something the class leans on: one board of the basics, over the class. When it ends, or is closed, the class goes on. */
export function Quick({ id }: { id: string }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<BoardPlayer | null>(null);
  const [st, setSt] = useState<BoardState | null>(null);
  const [what, setWhat] = useState<Revision | null>(null);
  const [bad, setBad] = useState(false);
  const [say, setSay] = useState('');
  useEffect(() => {
    let on = true, bye = 0;
    boards()
      .then(async api => {
        const q = await api.revise(id);
        if (q?.take && !q.src) { setSay('Getting my voice…'); q.src = await api.voice('basic', q.part).catch(() => null); if (on) setSay(''); }
        await document.fonts?.ready;
        if (!on || !host.current) return;
        if (!q) return setBad(true);
        setWhat(q);
        const p = api.create(host.current, q.list, {
          ...(q.take ? { take: q.take, ...(q.src ? { src: q.src } : {}) } : {}),
          say: s => {
            setSt(s);
            clearTimeout(bye);
            if (s.over) bye = window.setTimeout(() => { if (on && top()?.kind === 'quick') pop(); }, 900);
          },
        });
        player.current = p;
        (window as unknown as { QUICK: BoardPlayer }).QUICK = p;   /* for the tests */
        p.rate(room().rate ?? 1);
        p.mute(!!room().mute);
        p.play();
      })
      .catch(() => on && setBad(true));
    const away = () => { if (document.hidden) player.current?.pause(); };
    document.addEventListener('visibilitychange', away);
    return () => {
      on = false;
      clearTimeout(bye);
      document.removeEventListener('visibilitychange', away);
      player.current?.end();
      player.current = null;
    };
  }, [id]);
  return (
    <div className={'sh-boardwrap sh-quick ' + boardNow()} role="dialog" aria-modal="true" aria-label={`Quick revision: ${what?.t ?? ''}`}>
      <header className="sh-boardbar">
        <button className="sh-bdbtn" onClick={pop} aria-label="Back to the class"><Icon name="close" size={20} /></button>
        <h2>{what?.of ?? 'Quick revision'}<small>Quick revision</small></h2>
        {what && <button className="sh-bdwhy" onClick={() => swap({ kind: 'part', what: BASICS, k: what.part })}>Learn this topic</button>}
      </header>
      <div className="sh-bdprog" aria-hidden="true"><i><b style={{ width: st ? `${((st.step + 1) / st.steps) * 100}%` : 0 }} /></i></div>
      <div className="sh-board" ref={host} onClick={() => (st?.playing ? player.current?.pause() : player.current?.play())} />
      <div className="sh-bdsay"><p aria-live="polite">{bad ? 'This revision could not be opened.' : say ? say : st ? st.text : ' '}</p></div>
      <div className="sh-bdkeys">
        <button className="sh-bdbtn txt" onClick={() => player.current?.go(0, 0)}>Again</button>
        <button className="sh-bdbtn play" onClick={() => (st?.playing ? player.current?.pause() : player.current?.play())} aria-label={st?.playing ? 'Pause' : 'Play'}><Icon name={st?.playing ? 'pause' : 'play'} size={26} width={2.4} /></button>
        <button className="sh-bdbtn txt" onClick={pop}>I have it</button>
      </div>
    </div>
  );
}

/** The way from a part of a lesson to the board. */
export function Watch({ topic, id, title, sub }: { topic: string; id: string; title: string; sub?: string }) {
  return (
    <button className="sh-watch" onClick={() => push({ kind: 'board', what: topic, k: id })}>
      <i className="sh-play"><Icon name="play" size={24} fill="currentColor" /></i>
      <span><b>{title}</b>{sub && <small>{sub}</small>}</span>
    </button>
  );
}

/** Her voice for all the classes of a lesson that comes with the app, fetched at once; each class also fetches its own when it is first watched. */
function KeepVoice({ id }: { id: string }) {
  const [s, setS] = useState<VoicesLeft | null>(null);
  useEffect(() => {
    let on = true;
    const f = () => void boards().then(b => b.voices.left(id)).then(x => on && setS(x)).catch(() => {});
    f();
    addEventListener('sf-voices', f);
    return () => { on = false; removeEventListener('sf-voices', f); };
  }, [id]);
  if (!s?.n) return null;
  const done = s.of - s.n, go = () => void boards().then(b => b.voices.all(id));
  return (
    <button className="sh-row sh-getall" disabled={s.busy && !s.off} onClick={go}>
      <span className="sh-row-text">
        <b>{s.busy ? `Getting my voice: ${done} of ${s.of}` : 'Keep these classes on your phone'}</b>
        <small>{s.busy ? (s.off ? 'Waiting for internet. It goes on by itself.' : 'You can go on using the app, or leave it') : `${kb(s.bytes)}. They then play without internet.`}</small>
      </span>
      {s.busy ? <Ring share={(done + s.share) / s.of}><em>{Math.round(((done + s.share) / s.of) * 100)}</em></Ring> : <span className="sh-round"><Icon name="down" size={20} width={1.9} /></span>}
    </button>
  );
}

/** Of the Classroom's own page: the classes of a topic. With `first`, the class to go on with stands above them on a board of its own. */
export function Lessons({ topic, first, children }: { topic: string; first?: boolean; children?: ReactNode }) {
  useData();
  const [lt, lp] = (typeof room().last === 'string' ? room().last! : '').split('|');
  const got = useLesson(topic), other = useLesson(first && lt && lt !== topic ? lt : topic);
  const [mins, setMins] = useState<Record<string, number>>({});
  const l = got && got !== 'no' ? got.l : null;
  useEffect(() => { if (l) void boards().then(b => b.minutes(l.id)).then(setMins).catch(() => {}); }, [l]);
  if (!got || got === 'no') return null;
  const r = room(), key = (p: string) => got.api.key(got.l.id, p);
  const half = (at: unknown) => Array.isArray(at) && !!(at[0] || at[1]);
  const list = got.l.parts.filter(p => got.api.board(got.l.id, p.id));
  /* the class he stopped in, of any topic; or the next one he has not seen */
  const o = other && other !== 'no' ? other : got, stopped = o.l.parts.find(p => p.id === lp && half(r.at?.[o.api.key(o.l.id, p.id)]) && o.api.board(o.l.id, p.id));
  const next = stopped ?? list.find(p => !r.seen?.[key(p.id)]) ?? list[0];
  return (
    <>
      {first && next && (
        <button className={'sh-watch board ' + boardNow()} onClick={() => push({ kind: 'board', what: stopped ? lt || topic : topic, k: next.id })}>
          <span className="sh-chalk" aria-hidden="true"><i>{inkText('x² + 5x + 6 = 0')}</i><i>{inkText('2 × 3 = 6')}</i><i>{inkText('2 + 3 = 5')}</i></span>
          <span className="sh-playrow"><i className="sh-play"><Icon name="play" size={24} fill="currentColor" /></i><span><b>{next.t}</b><small>{stopped ? 'Carry on where you stopped' : r.seen && Object.keys(r.seen).length ? 'Your next class' : 'Your first class'}</small></span></span>
        </button>
      )}
      {children}
      <section>
        <div className="sh-hd"><h2 className="sh-roomhead">{topic}</h2><span>{list.length} classes</span></div>
        <KeepVoice id={got.l.id} />
        <ol className="sh-group sh-parts">
          {list.map(p => {
            const seen = !!r.seen?.[key(p.id)], part = half(r.at?.[key(p.id)]);
            return (
              <li key={p.id}>
                <button className={'sh-part' + (seen ? ' done' : '')} onClick={() => push({ kind: 'board', what: topic, k: p.id })}>
                  <span><b>{p.t}</b>{(seen || part) && <small>{part ? 'You stopped in the middle' : 'Watched'}</small>}</span>
                  <em>{mins[p.id] ? <>{mins[p.id]} min</> : ''}</em>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
