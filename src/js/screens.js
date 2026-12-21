'use strict';
/* The notebook page's frame: top bar, tools bar, writing style panel and the paper sheet.
   The page itself is drawn by js/nb2.js; every other screen by the new shell (shell/). */
/* InkHand draws pen strokes over the chosen font's layout (src/js/inkpen.js), so choosing it keeps the font */
const WRITING=['InkHand','Kalam','Patrick Hand','Caveat','Standard'];
const writingNow=()=>DATA.ink&&DATA.ink.on?'InkHand':({Inter:'Standard'}[(S.hand||'').replace(/'/g,'')]||(S.hand||"'Kalam'").replace(/'/g,''));
function setWriting(v){if(!WRITING.includes(v))return;if(window.NB2)NB2.inkhand.prefs();DATA.ink=Object.assign({},DATA.ink,{on:v==='InkHand'?1:0});if(v!=='InkHand')S.hand=v==='Standard'?'Inter':`'${v}'`}
const PAPER_NAMES={ruled:'Ruled',grid:'Squared',dotted:'Dotted',blank:'Plain'};
const sizer=()=>`<div class="szrow"><button data-do="smaller" aria-label="Smaller text">A−</button><b>${DATA.fs}</b><button data-do="larger" aria-label="Larger text">A+</button><button class="rs" data-do="sizeReset">Reset</button></div>`;
const chips=(list,val,key,names)=>`<div class="chips">${list.map(x=>`<button class="chip ${String(x)===String(val)?'on':''}" data-set="${key}" data-v="${x}">${names?names[x]:x}</button>`).join('')}</div>`;
/* InkHand's writing speed (spec INK-05): Off writes each character at once, with no hand */
const SPEEDS={off:'Off',normal:'Normal',fast:'Fast'};
const speedNow=()=>{const v=DATA.ink&&DATA.ink.speed;return SPEEDS[v]?v:'normal'};
/* Aa Style (spec STYLE-01): every look setting in one panel over the keys; changes show live behind it. Paper is here too. */
/* 0.8.4 (his decision, 20 Dec, D-25): Aa docks where the keyboard sits, at the keyboard's own height (dockH, main.js), over the
   page's foot as frosted glass. The page stays in view above it, so every change shows on the writing while he makes it */
const toolsPanel=()=>`<div class="pgtools dock" role="dialog" aria-label="Page tools" style="height:${dockH()}px"><button class="grab" data-do="tools" aria-label="Close Aa"></button><h4>Writing style</h4>${chips(WRITING,writingNow(),'writing')}${writingNow()==='InkHand'?`<h4>InkHand speed</h4>${chips(Object.keys(SPEEDS),speedNow(),'speed',SPEEDS)}`:''}<h4>Text size</h4>${sizer()}<h4>Zoom</h4><div class="szrow"><button data-do="zout" aria-label="Zoom out">−</button><b>${Math.round(S.z*100)}%</b><button data-do="zin" aria-label="Zoom in">+</button><button class="rs" data-do="zfit">Fit</button></div><p class="hint">Or pinch the page with two fingers.</p><h4>Page turn</h4>${chips(['curl','off'],DATA.flip==='off'?'off':'curl','flip',{curl:'Page curl',off:'Off'})}<h4>Paper</h4>${chips(PAPERS,S.paper,'paper',PAPER_NAMES)}<p class="pgreset"><button data-do="lookReset" aria-label="Reset the look">Reset the look</button><span>Writing is never changed.</span></p></div>`;
const total=b=>b.pages.length;   /* the pages he has, never the cover's leaf count (spec BOOK-03) */
const ICON_BACK='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
const INK_DOTS=['blue','black','red','green'].map(c=>`<button class="dot ink-${c}" data-ink="${c}" aria-pressed="false" aria-label="${c[0].toUpperCase()+c.slice(1)} ink"></button>`).join('');
/* the keyboard bar (spec KEY-03): one row that fits 360 px: ▾ Undo Redo Box Underline Highlight, the inks, Aa */
const svg=(d,extra='')=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>${extra}`;
const IC={
 down:svg('<path d="M6 9l6 6 6-6"/>'),up:svg('<path d="M6 15l6-6 6 6"/>'),
 undo:svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),redo:svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
 box:svg('<rect x="4.5" y="6" width="15" height="12" rx="1.5"/><path d="M8.5 13.5l2-5 2 5M9.3 11.8h2.4" stroke-width="1.6"/>'),
 under:svg('<path d="M7 4v6a5 5 0 0 0 10 0V4"/><path d="M5 20h14"/>'),
 hl:svg('<path d="M14.5 4.5l5 5L11 18H6v-5z"/><path d="M4 21h16" stroke="#e2b930" stroke-width="3.2"/>'),
 menu:svg('<path d="M4 7h16M4 12h16M4 17h16"/>')};
const toolBar=()=>`<div class="tools" role="toolbar" aria-label="Writing tools">${S.kb?`<button class="tb kbx" data-do="kb" aria-label="Close the keys">${IC.down}</button>`:`<button class="tb kbx" data-do="kb" aria-label="Show the keys">${IC.up}</button>`}<button class="tb" data-do="undo" aria-label="Undo">${IC.undo}</button><button class="tb" data-do="redo" aria-label="Redo">${IC.redo}</button><button class="tb" data-do="lk" data-arg="box" aria-pressed="false" aria-label="Box">${IC.box}</button><button class="tb" data-do="lk" data-arg="under" aria-pressed="false" aria-label="Underline">${IC.under}</button><button class="tb hlb" data-do="lk" data-arg="hl" aria-pressed="false" aria-label="Highlight">${IC.hl}</button><span class="dots">${INK_DOTS}</span><button class="tb aa" data-do="tools" aria-label="Aa Style: writing, size, zoom, paper" aria-expanded="${S.panel}">Aa</button><button class="tb mn" data-do="bars" aria-label="${S.bars?'Hide the top bar':'Show the top bar: back to the shelf, pages, page turn'}" aria-expanded="${!!S.bars}">${IC.menu}</button></div>`;
/* the page pill (0.8.8, his 21 Dec report: the top bar was hard to reach and new users could not know it was there): always
   in sight just under the top of the screen, with the page number and the save dot. A tap opens the top bar; with the bar
   open it hangs under the bar as a handle that closes it. The page number inside the bar opens Pages (BOOK-07) */
const PILL_DOWN=svg('<path d="M7 10l5 5 5-5"/>'),PILL_UP=svg('<path d="M7 14l5-5 5 5"/>');
const pill=()=>S.bars?`<button class="pgpill up" data-do="bars" aria-label="Hide the top bar" aria-expanded="true">${PILL_UP}</button>`
 :`<button class="pgpill" data-do="bars" aria-label="Page ${S.pg+1} of ${total(book())}. Show the top bar" aria-expanded="false"><span class="pgp-n">${S.pg+1} / ${total(book())}</span><span class="sdot" data-st="${SAVE_ST}" aria-hidden="true"></span>${PILL_DOWN}</button>`;
const V={
home:()=>'',
book2:()=>`<div class="screen work"><div id="stage"><div id="fit"><div id="page" class="${S.paper} eng ${S.kb?'typing':S.cur?'rest':''}" aria-label="Notebook page. Tap to write."><div class="pdate">Date: ${esc(S.dates[S.pg]||today())}</div></div></div></div>
${S.bars?`<div class="top over"><button class="ib" data-do="closeBook" aria-label="Back to the shelf">${ICON_BACK}</button><h2>${esc(book().title)}</h2><span id="savedot" class="sdot" data-st="${SAVE_ST}" role="img" aria-label="${SAVE_SAYS[SAVE_ST]}"></span><button class="pgn" data-do="pages" aria-label="Page ${S.pg+1} of ${total(book())}. ${S.pnav?'Close Pages':'Show all pages'}" aria-expanded="${!!S.pnav}">${S.pg+1} / ${total(book())}</button><button class="ib" data-do="tools" aria-label="Page tools: writing style and size" aria-expanded="${S.panel}">Aa</button><button class="ib" data-do="prev" aria-label="Previous page">‹</button><button class="ib" data-do="next" aria-label="Next page">›</button>${S.pnav?'':pill()}</div>`:pill()}
${S.pnav?'<div class="pnwrap"><div id="pnav" class="pnav" role="dialog" aria-label="Pages"></div></div>':S.panel?`<div class="aawrap">${toolBar()}${toolsPanel()}</div>`:`${S.bars||S.kb?toolBar():''}${S.kb?'<div id="kb"></div>':''}`}</div>`,
};
const SHEETS={
paper:()=>`<h3>Paper style</h3>${chips(PAPERS,S.paper,'paper',PAPER_NAMES)}<p><button class="chip" data-do="close">Done</button></p>`,
};
