/* New notebook: the cover grows at the top while you choose it, its name, subject, class and paper.
   "Place on the shelf" puts it on its subject's shelf and opens it. */
import { useState } from 'react';
import { COVERS, Cover, coverInfo } from './covers';
import { CLASSES, PAPERS, SUBJECTS, createBook } from './data';
import { openBook, placeOf } from './Fly';
import { Icon } from './icons';
import { pop, set } from './state';
import { Chips } from './ui';

export function NewBook() {
  const [cover, setCover] = useState('forest');
  const [sub, setSub] = useState<string>(SUBJECTS[0]);
  const [name, setName] = useState<string>(SUBJECTS[0]);
  const [touched, setTouched] = useState(false);
  const [cls, setCls] = useState<string>('SS1');
  const [paper, setPaper] = useState('ruled');
  const [leaves, setLeaves] = useState(40);
  const pickSub = (v: string) => {
    setSub(v);
    if (!touched) setName(v);
  };
  const make = () => {
    const from = placeOf(document.querySelector('#shell .sh-nb-big .bk'));
    const b = createBook({ title: name || sub, cover, sub, cls, paper, leaves });
    set({ layers: [] });
    openBook(b.id, from);
  };
  return (
    <div className="sh-newbook" role="dialog" aria-modal="true" aria-labelledby="sh-nb-title">
      <div className="sh-nb-hero">
        <div className="sh-nb-bar">
          <button className="sh-round glass" aria-label="Close" onClick={pop}>
            <Icon name="close" size={18} width={2.2} />
          </button>
          <h2 id="sh-nb-title">New notebook</h2>
          <span style={{ width: 40 }} />
        </div>
        <div className="sh-nb-big" key={cover}>
          <Cover kind={cover} title={name || sub} sub={[cls, sub !== name ? sub : ''].filter(Boolean).join(' · ')} />
        </div>
      </div>
      <div className="sh-nb-form">
        <h3 className="sh-h">Cover · {coverInfo(cover).name}</h3>
        <div className="sh-nb-covers" role="radiogroup" aria-label="Cover">
          {COVERS.map(c => (
            <button key={c.id} role="radio" aria-checked={c.id === cover} aria-label={c.name} className={'sh-covpick' + (c.id === cover ? ' on' : '')} onClick={() => setCover(c.id)}>
              <Cover kind={c.id} />
            </button>
          ))}
        </div>
        <h3 className="sh-h">Name</h3>
        <label className="sh-field">
          <input aria-label="Name of the notebook" value={name} maxLength={80} onChange={e => { setName(e.target.value); setTouched(true); }} />
        </label>
        <h3 className="sh-h">Subject</h3>
        <Chips label="Subject" items={SUBJECTS.map(x => ({ id: x, name: x }))} value={sub} onPick={pickSub} />
        <h3 className="sh-h">Class</h3>
        <Chips label="Class" items={CLASSES.map(x => ({ id: x, name: x }))} value={cls} onPick={setCls} />
        <h3 className="sh-h">Size</h3>
        <Chips label="Size" items={[40, 60, 80, 100].map(x => ({ id: String(x), name: `${x} leaves` }))} value={String(leaves)} onPick={v => setLeaves(+v)} />
        <p className="sh-note">{leaves * 2} pages. When it is full, more leaves can be added.</p>
        <h3 className="sh-h">Paper</h3>
        <div className="sh-papers" role="radiogroup" aria-label="Paper">
          {PAPERS.map(p => (
            <button key={p.id} role="radio" aria-checked={p.id === paper} className={'sh-paper' + (p.id === paper ? ' on' : '')} onClick={() => setPaper(p.id)}>
              <i className={'paper-' + p.id} />
              {p.name}
            </button>
          ))}
        </div>
        <div style={{ height: 110 }} />
      </div>
      <div className="sh-nb-go">
        <button className="sh-cta big" onClick={make}>
          Place on the {sub} shelf <Icon name="arrow" size={18} width={2.2} />
        </button>
      </div>
    </div>
  );
}
