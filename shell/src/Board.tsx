/* The Classroom, direct mode (step 4 of docs/plan-school-classroom.md): Amani teaches a part of a lesson at the board. The board itself (her
   recorded voice, and the pen tied to its words) is src/js/board.js; here are the bar, the words of the step and the keys. What he watched is DATA.room. */
import { useEffect, useRef, useState } from 'react';
import { changed, useData } from './data';
import { Icon } from './icons';
import { boards, data, type BoardApi, type BoardPlayer, type BoardState } from './legacy';
import { useLesson } from './Lesson';
import { get, pop, push, set } from './state';
import { toPractice } from './Topic';

interface Room { night?: boolean; rate?: number; mute?: boolean; at?: Record<string, [number, number]>; seen?: Record<string, number>; last?: string }
/** What is kept of the Classroom; anything that is not what it should be is left out. */
export function room(): Room {
  const d = data() as unknown as { room?: Room };
  if (!d.room || typeof d.room !== 'object' || Array.isArray(d.room)) d.room = {};
  return d.room;
}
const RATES = [1, 1.2, 0.8];
const speedSay = (r: number) => (r > 1 ? 'Faster' : r < 1 ? 'Slower' : 'Normal');

export function Board({ topic, id }: { topic: string; id: string }) {
  useData();
  const got = useLesson(topic);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<BoardPlayer | null>(null);
  const [st, setSt] = useState<BoardState | null>(null);
  const [bad, setBad] = useState(false);
  const r = room();
  const open = got && got !== 'no' ? got : null;
  const key = open ? open.api.key(open.l.id, id) : '';
  useEffect(() => {
    if (!open || !host.current) return;
    let on = true;
    boards()
      .then(async (api: BoardApi) => {
        const all = await api.load(open.l.id);
        const rec = await api.take(open.l.id, id);
        await document.fonts?.ready;
        if (!on || !host.current) return;
        const list = all[id];
        const p = api.create(host.current, list, {
          ...(rec ?? {}),
          say: s => {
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
        p.play();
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
  }, [open, id, key, topic]);
  const night = r.night ?? document.documentElement.dataset.mode === 'dark';
  useEffect(() => { player.current?.redraw(); }, [night]);
  const put = (p: Partial<Room>) => { Object.assign(room(), p); changed(); };
  const i = open ? open.l.parts.findIndex(p => p.id === id) : -1;
  const next = open?.l.parts[i + 1];
  const rate = r.rate ?? 1;
  const goOn = () => set({ layers: [...get().layers.slice(0, -1), { kind: 'board', what: topic, k: next!.id }] });
  return (
    <div className={'sh-boardwrap' + (night ? ' night' : '')} role="dialog" aria-modal="true" aria-label={open && i >= 0 ? `Classroom: ${open.l.parts[i].t}` : 'Classroom'}>
      <header className="sh-boardbar">
        <button className="sh-bdbtn" onClick={pop} aria-label="Back"><Icon name="back" size={22} /></button>
        <h2 id="sh-board-title">{open && i >= 0 ? open.l.parts[i].t : topic}<small>{st ? `Board ${st.board + 1} of ${st.boards}` : 'Classroom'}</small></h2>
        <button className="sh-bdbtn" aria-pressed={night} aria-label="Dark board" onClick={() => put({ night: !night })}><Icon name="moon" size={20} /></button>
        <button className="sh-bdbtn" aria-pressed={!r.mute} aria-label="Voice" onClick={() => { put({ mute: !r.mute }); player.current?.mute(!!room().mute); }}><Icon name={r.mute ? 'mute' : 'voice'} size={21} /></button>
      </header>
      <div className="sh-bdprog" aria-hidden="true">
        {Array.from({ length: st?.boards ?? 1 }, (_, k) => <i key={k}><b style={{ width: !st ? 0 : k < st.board || st.over ? '100%' : k > st.board ? 0 : `${((st.step + 1) / st.steps) * 100}%` }} /></i>)}
      </div>
      <div className="sh-board" ref={host} onClick={() => (st?.playing ? player.current?.pause() : player.current?.play())} />
      <p className="sh-bdsay" aria-live="polite">{bad || got === 'no' ? 'This lesson could not be opened. Close the app and open it again.' : st && open ? st.text : 'Opening the lesson…'}</p>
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

/** The way from a part of a lesson to the board. */
export function Watch({ topic, id, title, sub }: { topic: string; id: string; title: string; sub?: string }) {
  return (
    <button className="sh-watch" onClick={() => push({ kind: 'board', what: topic, k: id })}>
      <Icon name="play" size={20} width={2.2} />
      <span>{title}{sub && <small>{sub}</small>}</span>
      <Icon name="chevron" size={16} />
    </button>
  );
}

/** Of the Classroom's own page: the lessons there are, and the one he was in the middle of. */
export function Lessons({ topic }: { topic: string }) {
  useData();
  const got = useLesson(topic);
  const [mins, setMins] = useState<Record<string, number>>({});
  const l = got && got !== 'no' ? got.l : null;
  useEffect(() => { if (l) void boards().then(b => b.minutes(l.id)).then(setMins).catch(() => {}); }, [l]);
  if (!got || got === 'no') return null;
  const r = room();
  const key = (p: string) => got.api.key(got.l.id, p);
  const [lt, lp] = (typeof r.last === 'string' ? r.last : '').split('|');
  const at = r.at?.[lp ? key(lp) : ''];
  const half = lt === topic && Array.isArray(at) && (at[0] || at[1]) ? got.l.parts.find(p => p.id === lp) : undefined;
  return (
    <>
      {half && <Watch topic={topic} id={half.id} title={half.t} sub="Carry on where you stopped" />}
      <h2 className="sh-roomhead">{topic}</h2>
      <p className="sh-roomnote">She says it and writes it with you, word by word. Her voice is made by AI, and plays without internet.</p>
      <ol className="sh-group sh-parts">
        {got.l.parts.map((p, i) => (
          <li key={p.id}>
            <button className={'sh-part' + (r.seen?.[key(p.id)] ? ' done' : '')} onClick={() => push({ kind: 'board', what: topic, k: p.id })}>
              <i aria-hidden="true">{r.seen?.[key(p.id)] ? <Icon name="check" size={15} width={2.6} /> : i + 1}</i>
              <span><b>{p.t}</b><small>{mins[p.id] ? `about ${mins[p.id]} min` : ' '}{r.seen?.[key(p.id)] ? <span className="sh-vh">, watched</span> : null}</small></span>
              <Icon name="play" size={18} />
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
