'use strict';
/* The notebook page's frame: top bar, tools bar, writing style panel and the paper sheet.
   The page itself is drawn by js/nb2.js; every other screen by the new shell (shell/). */
/* InkHand draws pen strokes over the chosen font's layout (src/js/inkpen.js), so choosing it keeps the font */
const WRITING=['InkHand','Kalam','Patrick Hand','Caveat','Standard'];
const writingNow=()=>DATA.ink&&DATA.ink.on?'InkHand':({Inter:'Standard'}[(S.hand||'').replace(/'/g,'')]||(S.hand||"'Kalam'").replace(/'/g,''));
function setWriting(v){if(!WRITING.includes(v))return;if(window.NB2)NB2.inkhand.prefs();DATA.ink=Object.assign({},DATA.ink,{on:v==='InkHand'?1:0});if(v!=='InkHand')S.hand=v==='Standard'?'Inter':`'${v}'`}
/* the page's own light or dark, apart from the app (spec STYLE-07, D-31): one setting for every notebook (DATA.pagelook); the
   shell's theme (shell/src/theme.ts) draws the page by it and the rest of the app by the app's mode */
const PAGE_LOOKS={app:'Match app',light:'Light',dark:'Dark'};
const pageLookNow=()=>PAGE_LOOKS[DATA.pagelook]&&DATA.pagelook!=='app'?DATA.pagelook:'app';
const PAPER_NAMES={ruled:'Ruled',grid:'Squared',graph:'Graph',dotted:'Dotted',blank:'Plain'};
/* the Page row (spec STYLE-07, PAGE-14): the page's light or dark, a thin divider, then its paper, each with a small swatch; one
   row that slides sideways. Under it, for this page: its title (PAGE-13). While the cursor is on rough paper the paper chosen is the
   sheet's own (RGH-05) */
const pageRow=()=>{const r=roughNow(),at=r?{paper:r.paper,title:''}:sheetOf(book(),S.pg);
 return `<div class="chips pgrow">${Object.keys(PAGE_LOOKS).map(x=>`<button class="chip ${x===pageLookNow()?'on':''}" data-set="pagelook" data-v="${x}" aria-pressed="${x===pageLookNow()}">${PAGE_LOOKS[x]}</button>`).join('')}<i class="chsep" aria-hidden="true"></i>${PAPERS.map(x=>`<button class="chip pap ${x===at.paper?'on':''}" data-set="paper" data-v="${x}" aria-pressed="${x===at.paper}" aria-label="${PAPER_NAMES[x]} paper"><i class="psw ${x}" aria-hidden="true"></i>${PAPER_NAMES[x]}</button>`).join('')}</div>`
 +(r?`<p class="hint">Light or dark is for every notebook. Paper is for this rough sheet; the page keeps its own.</p>`:`<div class="chips pgrow2"><button class="chip" data-do="title">${at.title?'Change the title':'Add a title'}</button>${mixedPaper(book())||at.paper!==book().paper?`<button class="chip" data-do="paperAll">${PAPER_NAMES[at.paper]} on every page</button>`:''}</div>`
 +`<p class="hint">Light or dark is for every notebook. Paper and title are for this page.</p>`)};
/* what stands on the page besides the writing: the date, and its title. The title is apart from
   the writing (nothing here is ever a note) */
const pageHead=()=>{if(S.rg)return '';const at=sheetOf(book(),S.pg);return `<div class="pdate">Date: ${esc(S.dates[S.pg]||today())}</div>${headMarks(at)}`};
const headMarks=at=>(at.title?`<div class="ptitle" role="button" tabindex="0" aria-label="Page title: ${esc(at.title)}. Tap to change it" style="font-size:${titleSize(at.title)}px"><span>${esc(at.title)}</span></div>`:'');
/* a long title is written smaller, so it stays on its one line */
const titleSize=t=>Math.round(Math.max(15,Math.min(27,518/([...t].length*.54))));
/* the open page drawn again in a new frame: its head is brought in step (the notes stay as they are) */
function headSync(to,from){if(!to||!from||to===from)return;const Q=':scope > .pdate,:scope > .ptitle',a=[...to.querySelectorAll(Q)],b=[...from.querySelectorAll(Q)];
 if(a.map(e=>e.outerHTML).join('')===b.map(e=>e.outerHTML).join(''))return;a.forEach(e=>e.remove());to.prepend(...b)}
const sizer=()=>`<div class="szrow"><button data-do="smaller" aria-label="Smaller text">A−</button><b>${DATA.fs}</b><button data-do="larger" aria-label="Larger text">A+</button><button class="rs" data-do="sizeReset">Reset</button></div>`;
const chips=(list,val,key,names)=>`<div class="chips">${list.map(x=>`<button class="chip ${String(x)===String(val)?'on':''}" data-set="${key}" data-v="${x}" aria-pressed="${String(x)===String(val)}">${names?names[x]:x}</button>`).join('')}</div>`;
/* InkHand's writing speed (spec INK-05): Off writes each character at once, with no hand */
const SPEEDS={off:'Off',normal:'Normal',fast:'Fast'};
const speedNow=()=>{const v=DATA.ink&&DATA.ink.speed;return SPEEDS[v]?v:'normal'};
/* how InkHand is drawn on the screen (spec INK-08): the same writing, three ways, so he can compare them on his phone */
const INKWAYS={strokes:'1 · Original',picture:'2 · Picture',font:'3 · Font'};
const inkwayNow=()=>{const v=DATA.ink&&DATA.ink.way;return INKWAYS[v]?v:'picture'};
/* Aa Style (spec STYLE-01): every look setting in one panel over the keys; changes show live behind it. Paper is here too. */
/* 0.8.4 (his decision, 20 Dec, D-25): Aa docks where the keyboard sits, at the keyboard's own height (dockH, main.js), over the
   page's foot as frosted glass. The page stays in view above it, so every change shows on the writing while he makes it */
const toolsPanel=()=>`<div class="pgtools dock" role="dialog" aria-label="Page tools" style="height:${dockH()}px"><button class="grab" data-do="tools" aria-label="Close Aa"></button><h4>Writing style</h4>${chips(WRITING,writingNow(),'writing')}${writingNow()==='InkHand'?`<h4>InkHand speed</h4>${chips(Object.keys(SPEEDS),speedNow(),'speed',SPEEDS)}<h4>InkHand drawing</h4>${chips(Object.keys(INKWAYS),inkwayNow(),'inkway',INKWAYS)}<p class="hint">The same writing, drawn three ways. Keep the one that stays clean on your phone.</p>`:''}<h4>Text size</h4>${sizer()}<h4>Zoom</h4><div class="szrow"><button data-do="zout" aria-label="Zoom out">−</button><b>${Math.round(S.z*100)}%</b><button data-do="zin" aria-label="Zoom in">+</button><button class="rs" data-do="zfit">Fit</button></div><p class="hint">Or pinch the page with two fingers.</p><h4>Page</h4>${pageRow()}<h4>Page turn</h4>${chips(['curl','off'],DATA.flip==='off'?'off':'curl','flip',{curl:'Page curl',off:'Off'})}<p class="pgreset"><button data-do="lookReset" aria-label="Reset the look">Reset the look</button><span>Writing is never changed.</span></p></div>`;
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
/* the page pill (0.8.9, D-29, his 22 Dec report: the 0.8.8 pill sat on his first line, too big, taking the attention from the
   page). Small and soft, at the top right under the date: the page number and the save dot, nothing else. It shows for a
   moment when a notebook opens, a page turns, he scrolls the page or the keys close, then fades (PILL_MS); it never shows on
   a tap or a key, which would make it flicker while he writes. If the cursor or any writing is under it, it goes at once. A failed save keeps
   it in sight with its red dot until saving works. While it shows, a tap opens the top bar; hidden, taps go to the page.
   The menu button in the tool row opens the bar at any time */
const PILL_MS=2600;
let PILL_ON=false,PILL_T=0,PILL_W=0,PILL_DRAG=0,PILL_TOUCH=null,PILL_KB=false;
const pill=()=>`<button class="pgpill${PILL_ON?' on':''}" data-do="bars" aria-label="Page ${S.pg+1} of ${total(book())}. Show the top bar" aria-expanded="false" tabindex="${PILL_ON?0:-1}"><span class="pgp-n">${S.pg+1} / ${total(book())}</span><span class="sdot" data-st="${SAVE_ST}" aria-hidden="true"></span></button>`;
const pillEl=()=>$('.work > .pgpill');
const pillKeep=()=>typeof SAVE_ST!=='undefined'&&SAVE_ST==='failed';
/* under the date when the date would be under it (the page at its top), else just under the top of the screen */
function pillPlace(p){
  p.style.top='';const w=p.offsetParent;if(!w)return;
  /* below the date, then below the page's title if that would be under it too */
  for(const d of [$('#page .pdate'),$('#page .ptitle span')]){const r=p.getBoundingClientRect();if(!d||!r.height)continue;const dr=d.getBoundingClientRect();
    if(dr.bottom>r.top-2&&dr.top<r.bottom+2&&dr.left<r.right&&dr.right>r.left)p.style.top=dr.bottom+3-w.getBoundingClientRect().top+'px'}
}
/* is the cursor or any writing under it (with a little room round it)? */
function pillCovers(p){
  const r=p.getBoundingClientRect();if(!r.height)return false;
  const L=r.left-4,R=r.right+4,T=r.top-4,B=r.bottom+4,hit=e=>{const b=e.getBoundingClientRect();return b.width+b.height>0&&b.left<R&&b.right>L&&b.top<B&&b.bottom>T};
  /* the cursor shows while typing or resting (the page's class says so, with no style lookup); only notes whose top (in page
     units, from their style) is near the pill are measured, so a page of 500 costs little */
  const pg=$('#page');if(!pg)return false;
  const c=$('#caret');if(c&&(pg.classList.contains('typing')||pg.classList.contains('rest'))&&hit(c))return true;const pr=pg.getBoundingClientRect(),k=pr.width/600||1,y0=(T-pr.top)/k-400,y1=(B-pr.top)/k+2;
  for(const e of pg.querySelectorAll(':scope > .blk')){const y=parseFloat(e.style.top);if(y<y0||y>y1)continue;if(hit(e))return true}
  return false;
}
function pillShow(){
  if(!B2()||S.pnav)return;   /* with the bar open it shows once the bar closes, if its moment is not over */PILL_ON=true;clearTimeout(PILL_T);PILL_T=setTimeout(pillOff,PILL_MS);
  const p=pillEl();if(p){p.classList.remove('gone');pillPlace(p);p.classList.add('on');p.tabIndex=0}
  pillWatch();
}
function pillOff(){clearTimeout(PILL_T);if(pillKeep())return pillWatch();PILL_ON=false;const p=pillEl();if(p){p.classList.remove('on','gone');p.tabIndex=-1}pillWatch()}
/* while it shows (or a failed save keeps it), look every 120 ms whether the cursor or writing has come under it */
function pillWatch(){
  const want=PILL_ON||pillKeep();
  if(want&&!PILL_W)PILL_W=setInterval(pillTick,120);else if(!want&&PILL_W){clearInterval(PILL_W);PILL_W=0}
  if(want)pillTick();
}
function pillTick(){
  if(!B2()){clearInterval(PILL_W);PILL_W=0;return}
  const p=pillEl();if(!p)return;
  if(pillKeep()&&!PILL_ON){PILL_ON=true;pillPlace(p);p.classList.add('on');p.tabIndex=0}
  if(!PILL_ON)return;
  const under=pillCovers(p);p.classList.toggle('gone',under);p.tabIndex=under?-1:0;
  if(under&&!pillKeep()){PILL_ON=false;clearTimeout(PILL_T);p.classList.remove('on');pillWatch()}
}
/* after the frame is drawn again: the new pill takes the place and state of the old one */
function pillAfter(){
  const kb=!!S.kb,closed=PILL_KB&&!kb;PILL_KB=kb;
  if(closed&&!S.bars&&!S.pnav&&!S.panel)return pillShow();   /* the keys just closed: he may want the bar, so it shows */
  const p=pillEl();if(p&&PILL_ON)pillPlace(p);pillWatch()}
/* the notebook closes: nothing carries over to the next one */
function pillReset(){PILL_ON=false;PILL_KB=false;clearTimeout(PILL_T);pillWatch()}
/* the save dot changed: a failed save keeps the pill in sight; once saving works again it fades as usual */
function pillSave(st,was){if(st==='failed')pillWatch();else if(was==='failed'&&PILL_ON){clearTimeout(PILL_T);PILL_T=setTimeout(pillOff,PILL_MS)}}
/* his own scrolling of the page (a drag, its glide after, or a wheel) shows it; the camera following the cursor does not */
addEventListener('touchstart',e=>{const t=e.touches[0];PILL_TOUCH=e.touches.length===1&&e.target.closest&&e.target.closest('#stage')?{x:t.clientX,y:t.clientY}:null},{passive:true,capture:true});
addEventListener('touchmove',e=>{const t=e.touches[0];if(PILL_TOUCH&&t&&Math.abs(t.clientY-PILL_TOUCH.y)>10)PILL_DRAG=Date.now()+60000},{passive:true,capture:true});
for(const t of ['touchend','touchcancel'])addEventListener(t,()=>{if(PILL_DRAG>Date.now())PILL_DRAG=Date.now()+1500;PILL_TOUCH=null},{passive:true,capture:true});
addEventListener('wheel',e=>{if(e.target.closest&&e.target.closest('#stage'))PILL_DRAG=Date.now()+400},{passive:true,capture:true});
document.addEventListener('scroll',e=>{if(e.target&&e.target.id==='stage'&&PILL_DRAG>Date.now()&&!PILL_ON)pillShow();else if(e.target&&e.target.id==='stage'&&PILL_DRAG>Date.now()){clearTimeout(PILL_T);PILL_T=setTimeout(pillOff,PILL_MS)}},{passive:true,capture:true});
const V={
home:()=>'',
book2:()=>`<div class="screen work${window.EXER&&EXER.isList()?' exlist':''}${S.kb||S.panel||S.pnav?' side':''}${window.NB2&&NB2.rough.on?' rgon':''}${S.draw?' drawing':''}${S.kit?' kitting':''}">${window.STUDY?STUDY.bar():''}${window.QCARD?QCARD.html():''}${S.mark&&window.MARKER?MARKER.html():''}<div id="stage" class="stg pgst"><div id="fit" class="fit"><div id="page" class="${S.paper} eng paper ${S.kb?'typing':S.cur?'rest':''}" aria-label="Notebook page. Tap to write.">${pageHead()}</div></div></div>${window.DESK?DESK.html():''}
${S.bars?`<div class="top over"><button class="ib" data-do="closeBook" aria-label="Back to the shelf">${ICON_BACK}</button><h2>${esc(book().title)}</h2><span id="savedot" class="sdot" data-st="${SAVE_ST}" role="img" aria-label="${SAVE_SAYS[SAVE_ST]}"></span><button class="pgn" data-do="pages" aria-label="Page ${S.pg+1} of ${total(book())}. ${S.pnav?'Close Pages':'Show all pages'}" aria-expanded="${!!S.pnav}">${S.pg+1} / ${total(book())}</button><button class="ib" data-do="tools" aria-label="Page tools: writing style and size" aria-expanded="${S.panel}">Aa</button><button class="ib" data-do="prev" aria-label="Previous page">‹</button><button class="ib" data-do="next" aria-label="Next page">›</button></div>`:S.pnav?'':pill()}
${S.pnav?'<div class="pnwrap"><div id="pnav" class="pnav" role="dialog" aria-label="Pages"></div></div>':S.panel?`<div class="aawrap">${toolBar()}${toolsPanel()}</div>`:`${(S.bars||S.kb)&&!(window.EXER&&EXER.isList())?toolBar():''}${S.kb?'<div id="kb"></div>':''}`}</div>`,
};
const SHEET_NAMES={title:'Page title',tables:'Working tables',toolset:'Tool settings',shapes:'Shapes',starters:'Starter diagrams',formulas:'Formulas',tables4:'Four-figure tables',question:'Question'};
const SHEETS={
tables:()=>DESK.tables(),toolset:()=>DESK.toolset(),shapes:()=>DESK.shapes(),starters:()=>DESK.starters(),formulas:()=>REFS.html(),tables4:()=>REFS.tables(),question:()=>QCARD.sheet(),
title:()=>`<h3>Page title</h3><input id="ptin" type="text" maxlength="${TITLE_MAX}" value="${esc(S.draft||'')}" placeholder="For example: Quadratic equations" aria-label="Page title" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"><p class="hint">It sits at the top of the page, apart from your writing.</p><div class="shacts">${sheetOf(book(),S.pg).title?'<button class="chip quiet" data-do="titleOff">Remove</button>':''}<span></span><button class="chip" data-do="close">Cancel</button><button class="chip on" data-do="titleOk">Done</button></div>`,
};
