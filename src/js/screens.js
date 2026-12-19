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
const toolsPanel=()=>`<div class="pgtools" role="dialog" aria-label="Page tools"><h4>Writing style</h4>${chips(WRITING,writingNow(),'writing')}<h4>Text size</h4>${sizer()}<h4>Zoom</h4><div class="szrow"><button data-do="zout" aria-label="Zoom out">−</button><b>${Math.round(S.z*100)}%</b><button data-do="zin" aria-label="Zoom in">+</button><button class="rs" data-do="zfit">Fit</button></div><p class="hint">Or pinch the page with two fingers.</p><h4>Page turn</h4>${chips(['curl','off'],DATA.flip==='off'?'off':'curl','flip',{curl:'Page curl',off:'Off'})}</div>`;
const total=b=>b.pages.length;   /* the pages he has, never the cover's leaf count (spec BOOK-03) */
const ICON_BACK='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
const INK_DOTS=['blue','black','red','green'].map(c=>`<button class="dot ink-${c}" data-ink="${c}" aria-pressed="false" aria-label="${c[0].toUpperCase()+c.slice(1)} ink"></button>`).join('');
const V={
home:()=>'',
book2:()=>`<div class="screen work"><div id="stage"><div id="fit"><div id="page" class="${S.paper} eng ${S.kb?'typing':''}" aria-label="Notebook page. Tap to write."><div class="pdate">Date: ${esc(S.dates[S.pg]||today())}</div></div></div></div>
${S.bars?`<div class="top over"><button class="ib" data-do="closeBook" aria-label="Back to the shelf">${ICON_BACK}</button><h2>${esc(book().title)}</h2><span class="pgn" role="status" aria-label="Page ${S.pg+1} of ${total(book())}">${S.pg+1} / ${total(book())}</span><button class="ib" data-do="tools" aria-label="Page tools: writing style and size" aria-expanded="${S.panel}">Aa</button><button class="ib" data-do="prev" aria-label="Previous page">‹</button><button class="ib" data-do="next" aria-label="Next page">›</button></div>${S.panel?toolsPanel():''}`:'<button class="pull" data-do="bars" aria-label="Show toolbar"></button>'}
${S.bars||S.kb?`<div class="tools"><button data-do="undo">↶ Undo</button><button data-do="redo" aria-label="Redo">↷</button><button data-do="lk" data-arg="box" aria-pressed="false">Box</button><button data-do="lk" data-arg="under" aria-pressed="false">Underline</button><button data-do="lk" data-arg="hl" aria-pressed="false" class="hlb">Highlight</button>${INK_DOTS}<button data-do="tools">Aa Style</button><button data-do="paper">Paper</button><button data-do="kb">${S.kb?'Hide keys':'Keys'}</button></div>`:''}${S.kb?'<div id="kb"></div>':''}</div>`,
};
const SHEETS={
paper:()=>`<h3>Paper style</h3>${chips(PAPERS,S.paper,'paper',PAPER_NAMES)}<p><button class="chip" data-do="close">Done</button></p>`,
};
