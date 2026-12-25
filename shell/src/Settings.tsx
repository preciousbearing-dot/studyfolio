/* Settings: your name, look and writing, keeping your notebooks safe, the notebooks of the old app, and updates. */
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { checkForUpdate, data, safe, safeApi, update, version } from './legacy';
import { changed, useData } from './data';
import { push } from './state';
import { faceById } from './brand';
import { MODES, choice, lookNow } from './theme';
import { Chips, Panel, Row } from './ui';

const HANDS = [
  { id: "'Kalam'", name: 'Kalam' },
  { id: "'Patrick Hand'", name: 'Patrick Hand' },
  { id: "'Caveat'", name: 'Caveat' },
  { id: 'Inter', name: 'Standard' },
  { id: 'ink', name: 'InkHand' },
];
/* the virtual hand that writes with InkHand (images in src/img/hands, named in src/js/inkskins.js) */
const SKINS = [
  { id: 'elegant', name: 'Elegant' },
  { id: 'three', name: '3D' },
  { id: 'holo', name: 'Holographic' },
  { id: 'robot', name: 'Robotic' },
  { id: 'line', name: 'Outline' },
] as const;
const ONOFF = [{ id: '1', name: 'On' }, { id: '0', name: 'Off' }] as const;
const HSIZE = [{ id: '0.075', name: 'Small' }, { id: '0.095', name: 'Medium' }, { id: '0.115', name: 'Big' }] as const;
const SIDE = [{ id: '0', name: 'Right' }, { id: '1', name: 'Left' }] as const;
/* how InkHand is drawn (spec INK-08), the same names as in Aa (screens.js INKWAYS) */
const WAYS = [{ id: 'strokes', name: '1 · Original' }, { id: 'picture', name: '2 · Picture' }, { id: 'font', name: '3 · Font' }] as const;
/* the calculator's two designs: one calculator, two looks (spec tools.md TD-11) */
const CALCS = [{ id: 'slip', name: 'The Slip' }, { id: 'dial', name: 'The Night Dial' }] as const;
const PACE = [{ id: '1', name: 'Keeps up with you' }, { id: '0.5', name: 'Slow, to watch' }] as const;

function Message() {
  const m = safe().msg;
  return m ? <p className="sh-msg" role="status" aria-live="polite">{m}</p> : null;
}

export function Settings() {
  const d = useData();
  const api = safeApi();
  const [name, setName] = useState(d.name);
  const t = choice();
  const l = lookNow();
  const oldUntil = api?.oldUntil() ?? 0;
  const up = update();
  useEffect(() => () => api?.clear(), [api]);
  const saveName = () => {
    data().name = name.trim().slice(0, 40);
    changed();
  };
  const ink = d.ink ?? {};
  const inkOn = ink.on === 1;
  const setInk = (p: Partial<NonNullable<typeof d.ink>>) => { data().ink = { ...(data().ink ?? {}), ...p }; changed(); };
  const size = (n: number) => {
    data().fs = Math.max(14, Math.min(32, n));   /* the same range as the page's Aa (main.js FSMIN, FSMAX) */
    changed();
  };
  return (
    <Panel title="Settings" id="sh-settings-title">
      <div className="sh-profile">
        <span className="sh-avatar">{name.trim() ? name.trim()[0].toUpperCase() : <Icon name="pen" size={22} width={1.9} />}</span>
        <label className="sh-profile-name">
          <small>Your first name (for the greetings)</small>
          <input aria-label="Your first name" placeholder="Type your name" value={name} maxLength={40} onChange={e => setName(e.target.value)} onBlur={saveName} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        </label>
      </div>

      <h3 className="sh-h">Look and writing</h3>
      <div className="sh-group">
        <Row icon="palette" tone="green" title="Appearance" sub={`${faceById(l.face).name} · ${MODES.find(m => m.id === t.mode)?.name} · ${l.nb === 'new' ? 'Notebook in the new look' : 'Notebook as it was'}`} onClick={() => push({ kind: 'appearance' })} />
      </div>
      <p className="sh-sub">Handwriting</p>
      <Chips wrap label="Handwriting" items={HANDS} value={inkOn ? 'ink' : d.hand ?? "'Kalam'"} onPick={hand => { if (hand === 'ink') setInk({ on: 1 }); else { data().hand = hand; setInk({ on: 0 }); } }} />
      {inkOn && (
        <div className="sh-inkhand">
          <p className="sh-note">InkHand writes every character with a pen, and a hand writes each new one as you type.</p>
          <p className="sh-sub">The hand</p>
          <Chips wrap label="The hand" items={SKINS} value={ink.skin ?? 'elegant'} onPick={skin => setInk({ skin })} />
          <p className="sh-sub">Show the hand</p>
          <Chips label="Show the hand" items={ONOFF} value={ink.hand === 0 ? '0' : '1'} onPick={v => setInk({ hand: +v })} />
          <p className="sh-sub">Hand size</p>
          <Chips label="Hand size" items={HSIZE} value={String(ink.size ?? 0.095)} onPick={v => setInk({ size: +v })} />
          <p className="sh-sub">Writing hand</p>
          <Chips label="Writing hand" items={SIDE} value={ink.left ? '1' : '0'} onPick={v => setInk({ left: +v })} />
          <p className="sh-sub">Pace</p>
          <Chips wrap label="Pace" items={PACE} value={ink.rate === 0.5 ? '0.5' : '1'} onPick={v => setInk({ rate: +v })} />
          <p className="sh-sub">InkHand drawing</p>
          <Chips wrap label="InkHand drawing" items={WAYS} value={WAYS.find(x => x.id === ink.way)?.id ?? 'picture'} onPick={way => setInk({ way })} />
          <p className="sh-note">The same writing, drawn three ways. Keep the one that stays clean on your phone.</p>
        </div>
      )}
      <p className="sh-sub">Writing size</p>
      <div className="sh-sizer">
        <button onClick={() => size(d.fs - 2)} aria-label="Smaller writing">A−</button>
        <b style={{ fontFamily: `${d.hand ?? 'Kalam'}, cursive` }}>{d.fs}</b>
        <button onClick={() => size(d.fs + 2)} aria-label="Larger writing">A+</button>
        <button className="sh-link" onClick={() => size(18)}>Reset</button>
      </div>

      <p className="sh-sub">Calculator design</p>
      <Chips wrap label="Calculator design" items={CALCS} value={d.calc?.skin === 'dial' ? 'dial' : 'slip'} onPick={skin => { data().calc = { ...(data().calc ?? {}), skin }; changed(); }} />
      <p className="sh-note">Both work exactly the same. The Slip is a piece of your own paper; The Night Dial is dark with round keys.</p>

      <h3 className="sh-h">Your notebooks</h3>
      <p className="sh-note">They are saved on this phone, one page at a time. A copy is kept each day for the last 7 days. If the phone is lost or the app is removed, only a copy saved somewhere else (Google Drive, WhatsApp, email) can bring them back.</p>
      <div className="sh-group">
        <Row icon="save" tone="gold" title="Save a copy of all" sub={`Last copy saved elsewhere: ${d.lastExport ? api?.niceDate(d.lastExport) : 'never'}`} onClick={() => api?.exportAll()} />
        <Row icon="send" title="Send a copy" sub="WhatsApp, Gmail, Drive…" onClick={() => api?.sendAll()} />
        <Row icon="folder" title="Open a saved copy" sub="Its notebooks come back as new ones" onClick={() => api?.importCopy()} />
        <Row icon="clock" title="Daily copies on this phone" sub="The last 7 days" onClick={() => { push({ kind: 'backups' }); api?.showBackups(); }} />
        <Row icon="trash" title="Recently deleted" sub={`${d.trash.length} notebook${d.trash.length === 1 ? '' : 's'} · kept 30 days`} onClick={() => push({ kind: 'trash' })} />
      </div>
      <Message />

      {oldUntil > 0 && (
        <>
          <h3 className="sh-h">Notebooks from the old app</h3>
          <div className="sh-group">
            <Row icon="book" tone="gold" title="Notebooks from before 0.7" sub={`Kept until ${api?.niceDate(oldUntil)}`} onClick={() => push({ kind: 'old' })} />
          </div>
        </>
      )}

      {api?.channel() === 'test' && <ForTesting />}

      <h3 className="sh-h">School</h3>
      <div className="sh-group">
        <Row icon="school" title="Lessons on this phone" sub="They open without internet" onClick={() => push({ kind: 'packs' })} />
      </div>

      <h3 className="sh-h">Amani, your tutor (being built)</h3>
      <div className="sh-group">
        <Row icon="key" tone="gold" title="AI keys" sub="Your free keys, kept on this phone only" onClick={() => push({ kind: 'ai' })} />
      </div>

      <h3 className="sh-h">App</h3>
      <div className="sh-group">
        <Row icon="refresh" title="Updates" sub={up.checking ? 'Checking…' : up.msg || `StudyFolio ${version() || 'test'}${up.info ? ` · ${up.info.version} is ready` : ''}`} onClick={checkForUpdate} />
      </div>
      <p className="sh-note center">StudyFolio {version()} · made in Nigeria for SS1 to SS3 maths</p>
    </Panel>
  );
}

/* the test app only: the test notebook of the spec, and how fast keys reach the screen (PERF-01) */
function ForTesting() {
  useData();
  const api = safeApi();
  const k = api?.keySpeed() ?? { n: 0, median: 0, p95: 0 };
  return (
    <>
      <h3 className="sh-h">For testing</h3>
      <div className="sh-group">
        <Row icon="book" title="Load test notebook" sub="Eight pages that try every kind of writing" onClick={() => api?.loadTestBook()} />
        <Row icon="book" title="Load stress notebook" sub="100 pages, the first with 500 notes: for speed checks" onClick={() => api?.loadStressBook()} />
        <Row icon="clock" title="Key speed" sub={k.n ? `Typical ${k.median} ms · slowest 5%: ${k.p95} ms · last ${k.n} keys` : 'Type in a notebook first'} onClick={() => changed()} />
      </div>
    </>
  );
}

export function Backups() {
  useData();
  const api = safeApi();
  const list = safe().backups;
  return (
    <Panel title="Daily copies" id="sh-backups-title">
      <p className="sh-note">One copy of all your notebooks for each of the last 7 days you used the app. Bringing a notebook back adds it as a new notebook; nothing is replaced.</p>
      <Message />
      {list === null ? (
        <p className="sh-note">Reading…</p>
      ) : list.length ? (
        list.map(day => (
          <div key={day.key} className="sh-group pad">
            <b className="sh-day">{api?.niceDate(day.at)}</b>
            {day.books.map(b => (
              <div key={b.id} className="sh-saferow">
                <span>
                  {b.title} <small>{b.pages} page{b.pages === 1 ? '' : 's'}</small>
                </span>
                <button className="sh-pill soft" onClick={() => api?.restoreBackup(day.key, b.id)}>Bring back</button>
              </div>
            ))}
          </div>
        ))
      ) : (
        <p className="sh-note">No daily copies yet. One is made the first time you write on a new day.</p>
      )}
    </Panel>
  );
}

export function Trash() {
  const d = useData();
  const api = safeApi();
  return (
    <Panel title="Recently deleted" id="sh-trash-title">
      <p className="sh-note">Deleted notebooks stay here for 30 days, then they are gone.</p>
      <Message />
      {d.trash.length ? (
        <div className="sh-group pad">
          {d.trash.map(t => (
            <div key={t.book.id} className="sh-saferow">
              <span>
                {t.book.title} <small>deleted {api?.niceDate(t.at)}</small>
              </span>
              <span className="sh-saferow-acts">
                <button className="sh-pill soft" onClick={() => api?.untrash(t.book.id)}>Bring back</button>
                <button className="sh-link danger" onClick={() => api?.purge(t.book.id)}>Delete now</button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="sh-note">Nothing here.</p>
      )}
    </Panel>
  );
}

export function OldBooks() {
  useData();
  const api = safeApi();
  const until = api?.oldUntil() ?? 0;
  return (
    <Panel title="Notebooks from the old app" id="sh-old-title">
      <div className="sh-tip">
        <Icon name="book" size={20} width={1.9} />
        <span>StudyFolio 0.7 starts with a clean shelf. The notebooks you wrote before are still on this phone, untouched, until {api?.niceDate(until)}. Then they are deleted.</span>
      </div>
      <div className="sh-group">
        <Row icon="save" tone="gold" title="Save a copy of them" sub="A file you keep on Google Drive or WhatsApp" onClick={() => api?.exportOld()} />
        <Row icon="book" tone="green" title="Bring them into this app" sub="As new notebooks; the old ones stay as they are" onClick={() => api?.bringOld()} />
      </div>
      <Message />
      <p className="sh-note">Bringing them over turns every note into the new kind of page. Fractions, powers and roots come across; anything the new pages cannot draw yet is kept as plain text, never dropped. Boxes, underlines and ink colours come back in a later update.</p>
    </Panel>
  );
}
