/* New notebook: the cover grows at the top while you choose it, its name, subject, class and paper.
   "Place on the shelf" puts it on its subject's shelf and opens it. */
import { useState } from 'react';
import { COVERS, Cover, coverInfo } from './covers';
import { CLASSES, PAPERS, SUBJECTS, createBook } from './data';
import { openBook, placeOf } from './Fly';
import { Icon } from './icons';
import { pop, set } from './state';
import { ART } from './art';
import { Chips, Op } from './ui';

/** The sculpture that stands for a subject. */
const SUBPIC: Record<string, string> = { Mathematics: 'maths', 'Further Maths': 'integ', Physics: 'physics', Chemistry: 'chemistry', Biology: 'globe', English: 'english' };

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
          <span style={{ width: 44 }} />
        </div>
        <div className="sh-nb-big" key={cover}>
          <Cover kind={cover} title={name || sub} sub={[cls, sub !== name ? sub : ''].filter(Boolean).join(', ')} />
        </div>
      </div>
      <div className="sh-nb-form">
        <input className="sh-nb-name" aria-label="Name of the notebook" placeholder="Name" value={name} maxLength={80} autoComplete="off" onChange={e => { setName(e.target.value); setTouched(true); }} />
        <div className="sh-op bare"><b>Subject</b>
          <div className="sh-tiles" role="radiogroup" aria-label="Subject">
            {SUBJECTS.map(x => (
              <button key={x} role="radio" aria-checked={x === sub} className={'sh-tile' + (x === sub ? ' on' : '')} onClick={() => pickSub(x)}><img src={ART(SUBPIC[x] ?? 'revise')} alt="" loading="lazy" />{x}</button>
            ))}
          </div>
        </div>
        <div className="sh-op"><b>Cover</b><small>{coverInfo(cover).name}</small>
        <div className="sh-nb-covers" role="radiogroup" aria-label="Cover">
          {COVERS.map(c => (
            <button key={c.id} role="radio" aria-checked={c.id === cover} aria-label={c.name} className={'sh-covpick' + (c.id === cover ? ' on' : '')} onClick={() => setCover(c.id)}>
              <Cover kind={c.id} />
            </button>
          ))}
        </div></div>
        <Op t="Paper">
          <div className="sh-papers" role="radiogroup" aria-label="Paper">
            {PAPERS.map(p => (
              <button key={p.id} role="radio" aria-checked={p.id === paper} className={'sh-paper' + (p.id === paper ? ' on' : '')} onClick={() => setPaper(p.id)}>
                <i className={'paper-' + p.id} />
                {p.name}
              </button>
            ))}
          </div>
        </Op>
        <Op t="Class">
        <Chips label="Class" items={CLASSES.map(x => ({ id: x, name: x }))} value={cls} onPick={setCls} /></Op>
        <Op t="Size" s={`${leaves * 2} pages. When it is full, more leaves can be added`}>
        <Chips label="Size" items={[40, 60, 80, 100].map(x => ({ id: String(x), name: `${x} leaves` }))} value={String(leaves)} onPick={v => setLeaves(+v)} /></Op>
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
