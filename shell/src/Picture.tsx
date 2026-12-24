/* A picture in a lesson: engine/pictures.js works it out from the facts, this only sets its lines and words on the page. */
import type { ReactNode } from 'react';

export type PicItem = [string, ...(string | number)[]];
export interface Pic { box: number[]; items: PicItem[]; key: [string, string, boolean?, string?][]; note: string }

const cls = (look: unknown, more = '') => `${more} ${String(look).split(' ').map(q => 'p-' + q).join(' ')}`.trim();
/** One letter alone is a letter of maths, and leans. */
const lean = (t: string) => (/^[a-zα-ω]$/.test(t) ? ' p-it' : '');
export function Picture({ pic, say, words }: { pic: Pic; say: string; words: ReactNode }) {
  return (
    <figure className="sh-picture">
      <svg viewBox={pic.box.join(' ')} role="img" aria-label={say}>
        {pic.items.map((q, i) => {
          if (q[0] === 'path') return <path key={i} className={cls(q[2])} d={String(q[1])} />;
          if (q[0] === 'dot') return <circle key={i} className={cls(q[3])} cx={q[1]} cy={q[2]} r={/big/.test(String(q[3])) ? 5 : /open/.test(String(q[3])) ? 3.6 : 3} />;
          if (q[0] === 'pad') return <rect key={i} className="p-pad" x={q[1]} y={q[2]} width={q[3]} height={q[4]} />;
          return <text key={i} className={cls(q[5], lean(String(q[3])))} x={q[1]} y={q[2]} textAnchor={q[4] as 'start' | 'middle' | 'end'} fontSize={q[6]}>{q[3]}</text>;
        })}
      </svg>
      {pic.key.length > 0 && <ul className="p-key">{pic.key.map(([t, c, dash, box]) => <li key={t}><i className={`p-${c}${dash ? ' p-dashed' : ''}${box ? ' p-box' : ''}`} />{t}</li>)}</ul>}
      <figcaption>{words}{pic.note && <small> {pic.note}.</small>}</figcaption>
    </figure>
  );
}
