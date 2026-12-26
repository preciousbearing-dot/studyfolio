/* What Amani remembers: he reads it, changes a line, takes one away, or all of it; and he can switch it off (src/js/amani.js keeps it, engine/memory.js has the rules). */
import { useEffect, useState } from 'react';
import { useAmani } from './Amani';
import { Icon } from './icons';
import type { MemoryList } from './legacy';
import { Op, Panel, Seg } from './ui';

export function Memory() {
  const api = useAmani();
  const [m, setM] = useState<MemoryList | null>(null), [edit, setEdit] = useState(0), [text, setText] = useState(''), [say, setSay] = useState(''), [sure, setSure] = useState(false), [more, setMore] = useState('');
  const read = () => void api?.memory.list().then(setM);
  useEffect(() => { read(); return api?.on(read); }, [api]);
  if (!api || !m) return <Panel title="What Amani remembers" id="sh-mem-title"><p className="sh-note">One moment…</p></Panel>;
  const keep = async () => { setSay(await api.memory.edit(edit, text) ? '' : 'That is too short, too long, or too private to keep.'); setEdit(0); };
  const put = async () => { const t = more.trim(); if (!t) return; const n = await api.memory.add(t); setSay(n ? '' : 'That is known already, or too private to keep.'); if (n) setMore(''); };
  return (
    <Panel title="What Amani remembers" id="sh-mem-title">
      <Op t="Remember me" s="So that she can go on where you two stopped">
        <Seg label="Remember me" value={m.on ? 'on' : 'off'} items={[{ id: 'on', name: 'Yes' }, { id: 'off', name: 'No' }]} onPick={v => api.put('mem', v)} />
      </Op>
      <div className="sh-memadd">
        <input value={more} maxLength={160} placeholder="Tell her something, like: I mix up signs" aria-label="Tell her something to remember" enterKeyHint="done" onChange={e => setMore(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void put(); }} />
        <button className="sh-chip" disabled={!more.trim()} onClick={() => void put()}>Keep</button>
      </div>
      {say && <p className="sh-note" role="status">{say}</p>}
      {Object.entries(api.memory.kinds).map(([k, name]) => {
        const l = m.notes.filter(n => n.k === k);
        return l.length > 0 && (
          <section key={k} className="sh-mem">
            <h3>{name}</h3>
            {l.map(n => edit === n.id
              ? <div key={n.id}><textarea value={text} rows={2} maxLength={160} aria-label="Change it" autoFocus onChange={e => setText(e.target.value)} /><button className="sh-chip" onClick={() => void keep()}>Done</button></div>
              : <div key={n.id}><button aria-label={`Change: ${n.t}`} onClick={() => { setEdit(n.id); setText(n.t); }}>{n.t}<small>{n.by === 'you' ? 'You told her' : 'From a talk'}, {new Date(n.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</small></button><button aria-label={`Forget: ${n.t}`} onClick={() => void api.memory.forget(n.id)}><Icon name="trash" size={19} width={1.8} /></button></div>)}
          </section>
        );
      })}
      {!m.notes.length && <p className="sh-note">Nothing yet. She learns a little from your talks, and you can tell her in the chat: "Remember that I mix up signs".</p>}
      {m.facts.length > 0 && <section className="sh-mem facts"><h3>What the app shows her</h3>{m.facts.map(f => <p key={f}>{f}</p>)}</section>}
      <p className="sh-note">All of it stays on this phone. When you ask her something that needs an AI, the few lines that fit your question go along with it. Private things, such as passwords, health or phone numbers, are never kept.</p>
      {m.notes.length > 0 && <button className="sh-chip" onClick={() => { if (!sure) return setSure(true); setSure(false); void api.memory.forgetAll(); }}>{sure ? 'Yes, forget all of it' : 'Forget everything'}</button>}
    </Panel>
  );
}
