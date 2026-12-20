/* The three welcome pictures, with the writing that sits on their pages.
   Everything here is laid out on a 390 x 520 canvas (the picture's size in the design) and scaled as one piece,
   so the writing stays on the blue lines on every phone. */
import type { ReactNode } from 'react';
import { DESK, HAND, SHELF } from './art';

export const SCENE_W = 390;
export const SCENE_H = 520;

const Sup = ({ children }: { children: ReactNode }) => <sup>{children}</sup>;

function Frac({ a, b }: { a: string; b: string }) {
  return (
    <span className="sh-frac">
      <span>{a}</span>
      <i />
      <span>{b}</span>
    </span>
  );
}

/* Rows of the open exercise book on the desk are 12.64 px apart (measured on the picture). */
function DeskScene() {
  return (
    <>
      <img src={DESK} alt="" draggable={false} />
      <div className="sh-scene-shade" />
      <div className="sh-hand sh-desk-left">
        <div><u>Laws of indices</u></div>
        <div>a<Sup>m</Sup> × a<Sup>n</Sup> = a<Sup>m+n</Sup></div>
        <div>a<Sup>m</Sup> ÷ a<Sup>n</Sup> = a<Sup>m−n</Sup></div>
        <div>(a<Sup>m</Sup>)<Sup>n</Sup> = a<Sup>mn</Sup></div>
        <div>a<Sup>0</Sup> = 1</div>
        <div>a<Sup>−n</Sup> = 1 ÷ a<Sup>n</Sup></div>
        <div />
        <div>e.g. 2<Sup>3</Sup> × 2<Sup>2</Sup> = 2<Sup>5</Sup> = 32</div>
        <div className="sh-indent">9<Sup>2</Sup> ÷ 9 = 9<Sup>1</Sup> = 9</div>
      </div>
      <div className="sh-hand sh-desk-right">
        <div>Solve for x</div>
        <div className="sh-two"><Frac a="3x" b="4" /><span>&nbsp;+ 2 = 11</span></div>
        <div className="sh-two"><Frac a="3x" b="4" /><span>&nbsp;= 9</span></div>
        <div>3x = 36</div>
        <div>x = 12 <span className="sh-tick">✓</span></div>
      </div>
    </>
  );
}

/* Pencil working on the page under the student's hand, drawn in the page's perspective. */
function HandScene() {
  return (
    <>
      <img src={HAND} alt="" draggable={false} />
      <div className="sh-pencil">
        <div>Solve: 2(x + 3) = 14</div>
        <div>2x + 6 = 14</div>
        <div>2x = 14 − 6</div>
        <div>2x = 8</div>
        <div>∴&nbsp; x = 8 ÷ 2 = 4</div>
      </div>
      <div className="sh-scene-shade night" />
      <div className="sh-check">
        <div className="sh-check-icon">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1E6B3A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L20 7" />
          </svg>
        </div>
        <div>
          <b>Line 4 checked</b>
          <span>Your working is correct</span>
        </div>
      </div>
    </>
  );
}

/* Names on the gold plates of the books on the shelf. */
function ShelfScene() {
  return (
    <>
      <img src={SHELF} alt="" draggable={false} />
      <div className="sh-scene-shade" />
      <div className="sh-plate sh-plate-maths">
        <span>Mathematics</span>
        <small>SS2 · BOOK 3</small>
      </div>
      <div className="sh-plate sh-plate-physics">Physics</div>
      <div className="sh-plate sh-plate-english">English</div>
    </>
  );
}

export const SCENES = [DeskScene, HandScene, ShelfScene] as const;
