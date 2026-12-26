'use strict';
/* Starts the app and draws the notebook page's frame into #app.
   Home, Library, School, Classroom and Settings are drawn by the new shell (shell/, window.SHELL) in #shell.
   The shell opens a notebook with openBook(id) and is told when it closes (SHELL.closed). */
const app=$('#app');
let lastScreen='';
/* Landscape (spec EDGE-30): the phone on its side, a short and wide window. Not judged by "orientation": Gboard makes an upright
   page wider than it is tall. The page then stands on the left and the keys, Aa or Pages in a column beside it (app.css data-wide) */
function wide(){return innerWidth>=560&&innerHeight<=540}
/* is a column beside the page now? */
function beside(){return wide()&&!!(S.kb||S.panel||S.pnav)}
function render(){
  document.documentElement.toggleAttribute('data-wide',wide());
  if(window.SHELL)SHELL.applyTheme();app.style.setProperty('--hand',S.hand+",'StudyFolio Signs',cursive");app.style.setProperty('--hw',S.hand+",'KaTeX_Math','KaTeX_Main',cursive");app.style.setProperty('--fs',DATA.fs+'px');app.dataset.ws='std';
  const open=S.screen==='book2'&&!!book();if(S.screen==='book2'&&!open)S.screen='home';
  app.hidden=!open;document.documentElement.toggleAttribute('data-book',open);
  if(open&&window.EXER)EXER.before();if(open&&window.STUDY)STUDY.before();   /* a list of questions is laid out, and has no keys (exercise.js) */
  const old=$('#stage'),same=lastScreen===S.screen,top=old&&same?old.scrollTop:0,left=old&&same?old.scrollLeft:0;lastScreen=S.screen;
  const op=$('.pgtools'),pscroll=op?op.scrollTop:0,wasPanel=!!op,prow=op?[...op.querySelectorAll('.chips')].map(e=>e.scrollLeft):[];
  const sheet=S.sheet?`<button class="shscrim" data-do="close" aria-label="Close"></button><div class="sheet" role="dialog" aria-modal="true" aria-label="${SHEET_NAMES[S.sheet]}">${SHEETS[S.sheet]()}</div>`:'',kw=open&&window.NB2&&NB2.keeps()?$('#app > .work'):null;
  if(kw){
    /* the same page still open (keys, bar, Aa, a menu): only the frame around it is drawn again. The page, its scroll and its
       menu stay where they are, never taken out of the screen, so a page of 500 notes costs nothing here (spec PERF-03) */
    const t=document.createElement('div');t.innerHTML=V.book2();const nw=t.firstElementChild,ns=nw.querySelector('#stage'),st=$('#stage'),pg=$('#page'),np=ns.querySelector('#page'),bar=$('#nbbar');
    pg.className=np.className;headSync(pg,np);
    kw.className=nw.className;
    const su=$('#selui');   /* the selection's bar and handles (nb2.js) stay too */
    for(const c of [...kw.children])if(c!==st&&c!==bar&&c!==su&&c.id!=='rough'&&c.id!=='calc'&&c.id!=='figline'&&c.id!=='drawbar'&&c.id!=='drawfoot'&&!c.classList.contains('pgst')&&!c.classList.contains('rgout'))c.remove();
    ns.remove();kw.append(...nw.childNodes);if($('#mkcard'))kw.prepend($('#mkcard'));if($('#qcard'))kw.prepend($('#qcard'));if($('#exbar'))kw.prepend($('#exbar'));if(bar)kw.appendChild(bar);if(su)kw.appendChild(su);
    app.querySelectorAll(':scope > .sheet,:scope > .shscrim').forEach(e=>e.remove());if(sheet)app.insertAdjacentHTML('beforeend',sheet);
  }else{if(open&&window.NB2)NB2.roughClose(true);app.innerHTML=open?V.book2()+sheet:''}
  const np=$('.pgtools');if(np&&wasPanel){np.style.animation='none';np.scrollTop=pscroll;[...np.querySelectorAll('.chips')].forEach((e,i)=>{if(prow[i])e.scrollLeft=prow[i]})}   /* a change made in Aa keeps its place in the panel */
  if(open){const n=FITN;if($('#stage')!==old)$('#stage')._top=top;if(window.QCARD)QCARD.size();if(window.NB2)NB2.mount();fit();$('#stage')._top=undefined;if(FITN===n){$('#stage').scrollTop=top;$('#stage').scrollLeft=left}pinch($('#stage'));if(window.NB2)NB2.follow();pillAfter()}
  if(window.DESK)DESK.place();
  if(window.CALC)CALC.mount();
  if(window.SHAPER)SHAPER.mount();
  if(window.DRAWER)DRAWER.mount();
  if(window.SETKIT)SETKIT.mount();
  if(window.SHELL)SHELL.refresh();
  phoneSync();   /* keyboard.js: the phone keyboard is open only on the Phone tab with the keys open (PHONE-03) */
  noteKb();
}
/* scales the 600-unit page to the phone's width, times the zoom S.z (1 = the page fills the width: the normal view).
   The page is 1408 long or longer: it grows with its writing (spec PAGE-08), so its length comes from nb2.js.
   Zoom only enlarges (spec D-02, R-03): 100% to 500% */
const PW=600,ZMIN=1,ZMAX=5;
let STMIN=Infinity;
/* keyboard.js, before it draws other keys: the room past the page's foot grows first by the height of the keys going away, so the
   page cannot be pulled down while the new keys are laid out; fit() then sets it exactly */
function fitKeep(){const st=$('#stage'),f=$('#fit'),kb=$('#kb');if(!st||!f||!S.kb||!kb||wide())return;STMIN=Math.min(STMIN,st.clientHeight);
 f.style.marginBottom=(parseFloat(f.style.marginBottom)||0)+kb.offsetHeight+'px'}
/* the page's width on the screen changed (the phone was turned, or its column opened or closed beside it): the writing is drawn
   larger or smaller, and he must not lose his place (spec EDGE-30). The cursor's line keeps its height on the screen when it was
   in sight; else the line at the top stays the line at the top. FITW: the width and scale last drawn. NB2.tap leaves S.at, the
   point just tapped, which then stays under the finger */
let FITW=null,FITN=0;
/* the page's own width on the screen: a sheet of rough paper over it is drawn to the same scale, however wide it is pulled (RGH-01, RGH-02) */
function stageW(){const p=$('.pgst')||$('#stage');return p?p.clientWidth:innerWidth}
/* the cursor went to the other paper (nb2.js swap): what was measured belongs to the one before */
function fitReset(){FITW=null;STMIN=Infinity}
function fitPlace(st,k){const was=FITW;FITW={w:stageW(),k,h:st.clientHeight,p:S.bookId+':'+S.pg+':'+(S.rg||'')};
 if(!was||was.w===FITW.w||was.p!==FITW.p||!was.w)return null;
 const t=st._top??st.scrollTop,l=st.scrollLeft,c=$('#caret'),pg=$('#page');let u=t/was.k,off=0;st._top=undefined;FITN++;
 if(S.at){u=S.at.u;off=S.at.y}
 else if(c&&pg&&(pg.classList.contains('typing')||pg.classList.contains('rest'))){const r=c.getBoundingClientRect(),p=pg.getBoundingClientRect(),s=p.width/PW||k,cu=(r.top+r.height/2-p.top)/s,y=cu*was.k-t;if(r.height&&y>=0&&y<=was.h){u=cu;off=Math.min(y,FITW.h/2)}}
 return{top:Math.max(0,u*k-Math.min(off,FITW.h-24)),left:l*k/was.k}}
function fit(){const st=$('#stage');if(!st)return;if(window.ROUGH)ROUGH.place();const w=stageW(),k=w/PW*S.z,f=$('#fit'),to=fitPlace(st,k);
 $('#page').style.transform=`scale(${k})`;f.style.width=PW*k+'px';f.style.height=(window.NB2?NB2.pageH():H)*k+'px';f.style.marginLeft='';
 /* while typing, two lines of room past the paper's foot, so the last line can sit above the keys (spec VIEW-09); otherwise
    12 units, so the ink of the last line (a descender, the padding under it) can still be scrolled into view */
 const cov=beside()?null:$('.aawrap'),sh=st.clientHeight;if(to)STMIN=Infinity;
 /* while the keys are open the page's room past its foot never shrinks (spec PHONE-06): when a smaller keyboard takes the place
    of a bigger one the browser would otherwise pull the page down to its new end, and pull it again when the next one opens */
 if(!S.kb||!B2())STMIN=Infinity;else STMIN=Math.min(STMIN,sh);const keep=S.kb&&isFinite(STMIN)?Math.max(0,sh-STMIN):0;
 f.style.marginBottom=(S.kb?64:12)*k+(cov?cov.offsetHeight:0)+keep+(window.CALC?CALC.cover():0)+'px';
 if(to){st.scrollTop=to.top;st.scrollLeft=to.left}
 if(window.NB2)NB2.inkhand.sharpen();      /* InkHand's pictures are drawn again at the new size (INK-08) */
 S.zoom=Math.abs(S.z-1)>.001;st.classList.toggle('zoom',S.zoom);zoomPill();if(window.NB2)NB2.otherFit();if(window.DESK)DESK.place();if(window.CALC)CALC.place()}
/* while zoomed: how far, and Fit to go back (also in the page tools) */
const st0=()=>$('#stage');
/* top-left under the bar (spec VIEW-11): over the margin, never over the keys or tools. Bright while zooming and for 1.5 s
   after, then a small badge that still answers a tap */
function zoomPill(){let p=$('#zpill');const work=$('.work');if(!S.zoom||!work){if(p)p.remove();return}
 if(!p){p=document.createElement('button');p.id='zpill';p.onclick=e=>{e.stopPropagation();fitPage()};work.appendChild(p)}
 {const r=st0().getBoundingClientRect(),o=work.getBoundingClientRect();p.style.top=r.top-o.top+8+'px';p.style.left=r.left-o.left+12+'px'}p.innerHTML=`${Math.round(S.z*100)}% <b>Fit</b>`;p.setAttribute('aria-label',`Zoom ${Math.round(S.z*100)} percent. Fit the page to the screen`);
 p.classList.remove('dim');clearTimeout(p._t);p._t=setTimeout(()=>p.classList.add('dim'),1500)}
/* zoom to z, keeping the point (cx, cy) of the screen where it is (default: the middle of the screen) */
function setZoom(z,cx,cy,band){const st=$('#stage');if(!st)return;z=Math.max(band?.9:ZMIN,Math.min(ZMAX,z));if(!band&&Math.abs(z-1)<.05)z=1;
 const r=st.getBoundingClientRect(),k0=stageW()/PW*S.z;cx=cx??r.left+r.width/2;cy=cy??r.top+r.height/2;
 const px=(cx-r.left+st.scrollLeft-(parseFloat($('#fit').style.marginLeft)||0))/k0,py=(cy-r.top+st.scrollTop)/k0;
 S.z=z;fit();const k=stageW()/PW*S.z;st.scrollLeft=px*k-(cx-r.left);st.scrollTop=py*k-(cy-r.top)}
/* two fingers: pinch to zoom (the page cannot be scrolled or written on while they are down) */
function pinch(st){if(st._pinch)return;st._pinch=1;let g=null;
 const two=e=>{const[a,b]=e.touches;return{d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2}};
 /* one finger while zoomed: a sideways swipe that ends pressed against the side of the paper says how to turn (VIEW-14) */
 let sw=null;
 st.addEventListener('touchstart',e=>{if(e.touches.length===1&&S.zoom&&!S.draw){const t=e.touches[0];sw={x:t.clientX,y:t.clientY,l:st.scrollLeft}}else sw=null},{passive:true});
 st.addEventListener('touchend',e=>{if(!sw||g||e.touches.length)return;const t=e.changedTouches[0],dx=t.clientX-sw.x,dy=t.clientY-sw.y;
  const max=st.scrollWidth-st.clientWidth,edge=dx<0?st.scrollLeft>=max-2:st.scrollLeft<=2;
  if(S.zoom&&Math.abs(dx)>70&&Math.abs(dx)>1.6*Math.abs(dy)&&edge)turnHint();sw=null},{passive:true});
 st.addEventListener('touchstart',e=>{if(e.touches.length===2){sw=null;if(window.NB2)NB2.wake(st);const t=two(e);g={d:t.d,z:S.z,x:t.x,y:t.y};S.pinch=Date.now()+99999;if(window.NB2)NB2.cancelGesture()}},{passive:true});
 st.addEventListener('touchmove',e=>{if(!g||e.touches.length!==2)return;e.preventDefault();const t=two(e);
  /* while he draws, two fingers also carry the page, and a small change of their spread is not a zoom (DRAW-02) */
  if(S.draw){st.scrollTop-=t.y-g.y;st.scrollLeft-=t.x-g.x;if(!g.on){if(Math.abs(t.d/g.d-1)<.08){g.x=t.x;g.y=t.y;return}g.on=1;g.d=t.d}}
  g.x=t.x;g.y=t.y;setZoom(g.z*t.d/g.d,t.x,t.y,true)},{passive:false});
 /* let go below 100%: the page settles back to the normal view (the rubber band, spec VIEW-02); then the camera follows the cursor */
 const end=e=>{if(g&&e.touches.length<2){const at=g;g=null;S.pinch=Date.now()+250;if(S.z<1)zoomTo(1,180,at.x,at.y);else if(window.NB2)NB2.follow()}};
 st.addEventListener('touchend',end);st.addEventListener('touchcancel',end)}
/* zoom to z over ms milliseconds, keeping the screen point (cx, cy) where it is; then done() */
function zoomTo(z,ms,cx,cy,done){const z0=S.z,t0=performance.now();if(Math.abs(z-z0)<.001){S.z=z;fit();if(done)done();return}
 const step=t=>{const p=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-p,3);setZoom(z0+(z-z0)*e,cx,cy,true);if(p<1)requestAnimationFrame(step);else{S.z=z;fit();if(window.NB2)NB2.follow();if(done)done()}};
 requestAnimationFrame(step)}
/* Fit: back to the normal view in under 300 ms, the cursor's line kept on the screen (spec VIEW-06) */
function fitPage(done){const c=$('#caret'),st=$('#stage');let cx,cy;
 if(c&&st&&c.offsetParent){const r=c.getBoundingClientRect(),s=st.getBoundingClientRect();if(r.top>=s.top&&r.bottom<=s.bottom){cx=Math.max(s.left,Math.min(s.right,r.left));cy=r.top+r.height/2}}
 zoomTo(1,220,cx,cy,done)}
/* while zoomed a swipe only pans (spec D-17, VIEW-14): a hard swipe against the side of the paper says how to turn the page */
function turnHint(){if(S.hinted)return;S.hinted=true;if(window.NB2)NB2.hint('Pinch out or tap Fit to turn the page')}
function setSize(v){const n=Math.max(FSMIN,Math.min(FSMAX,v));if(n===DATA.fs)return;DATA.fs=n;render();save()}
const B2=()=>S.screen==='book2'&&window.NB2&&!!book();/* a notebook page is open */
/* opens a notebook (at page pg, or where it was left) */
function openBook(id,pg){
  const b=DATA.books.find(x=>x.id===id);if(!b||!window.NB2)return false;
  exitDisarm();S.bookId=id;S.pg=Math.max(0,Math.min(pg==null?b.last:pg,b.pages.length-1));b.used=Date.now();S.z=1;S.hinted=false;/* zoom is never remembered (spec D-17) */
  if(TABS.includes(DATA.tab)&&DATA.tab!=='Phone')S.tab=DATA.tab;else if(S.tab==='Phone'||S.tab==='Num')S.tab='Basic';   /* the last tab, app-wide (KEY-14) */
  turnable(true);S.screen='book2';S.rg=null;S.desk=false;S.draw=false;S.kit=null;S.calc=null;S.mark=false;S.pnav=false;S.sel=null;S.kb=false;S.cur=false;const ss=window.STUDY?STUDY.opened(b):null;S.sheet=window.EXER&&EXER.wanted()?'exadd':ss;S.bars=false;S.panel=false;pillReset();render();pillShow();save();if(DATA.guide===1)guideMe();return true;   /* the pill shows for a moment (D-29) */
}
/* the guided tour of a notebook (D-28): once for a new student, and again from Settings */
function guideMe(){return import('./guide.js').then(m=>m.default.begin()).catch(()=>false)}
/* back to the shelf: the shell plays the closing motion into the book's place */
function closeBook(){
  if(S.screen!=='book2')return;if(S.draw&&window.DRAWER)DRAWER.close();S.draw=false;if(S.kit&&window.SETKIT)SETKIT.close();S.kit=null;S.mark=false;turnable(false);FITW=null;S.pnav=false;const b=book(),id=S.bookId;if(window.EXER&&b)EXER.leave();if(window.STUDY&&b){if(window.NB2)NB2.sheet.settle();STUDY.closed(b)}if(b){b.last=S.pg;b.used=Date.now()}if(window.NB2)NB2.leave();S.z=1;S.zoom=false;
  if(window.CALC)CALC.close(true);stopHolds();pillReset();S.screen='home';S.kb=false;S.cur=false;S.sheet=null;S.bars=false;S.panel=false;render();save();if(window.SHELL)SHELL.closed(id);
}
/* the phone may be turned while a notebook is open (Android's own auto-rotate decides); the shelves are upright only */
function turnable(on){if(NativeScreen)try{const p=NativeScreen.turnable({on});if(p&&p.catch)p.catch(()=>{})}catch(e){}}
const DO={
  desk:a=>DESK.act(a),rough:a=>ROUGH.act(a),
  undo:()=>NB2.undo(),redo:()=>NB2.redo(),pages:()=>NB2.pages.toggle(),prev:()=>NB2.turn(-1),next:()=>NB2.turn(1),closeBook,
  bars:()=>{S.bars=!S.bars;if(S.bars&&window.NB2)NB2.menusOff();render()},tools:()=>{noteKb();S.pnav=false;S.panel=!S.panel;if(S.panel&&window.NB2)NB2.menusOff();if(S.panel&&window.NB2&&NB2.inkhand)NB2.inkhand.stop();render()},smaller:()=>setSize(DATA.fs-2),larger:()=>setSize(DATA.fs+2),sizeReset:()=>setSize(18),close:()=>{S.sheet=null;render()},
  /* this page's title (PAGE-13) and its paper for the whole notebook (PAGE-14) */
  mark:a=>window.MARKER&&MARKER.act(a),question:a=>window.QCARD&&QCARD.act(a),ex:a=>window.EXER&&EXER.act(a),study:a=>window.STUDY&&STUDY.act(a),title:()=>openTitle(),titleOk:()=>saveTitle($('#ptin').value),titleOff:()=>saveTitle(''),
  paperAll:()=>{if(ro())return;const p=S.paper;paperAll(book(),p);render();save();NB2.hint(`${PAPER_NAMES[p]} paper on every page of this notebook, and on new ones.`)},
  /* ▾ closes whichever keyboard is open (spec KEY-04, D-06): the cursor stays, shown and still; the page does not move.
     With the keys closed the same place shows ▴, which opens them again (so does a tap on the page) */
  kb:()=>{if(window.EXER&&EXER.isList())return;stopHolds();if(S.kb){S.kb=false;S.cur=true}else{S.kb=true;kbOpened()}S.bars=false;render();save()},
  lookReset,zin:()=>setZoom(S.z*1.25),zout:()=>setZoom(S.z/1.25),zfit:()=>fitPage(),lk:a=>NB2.style(a)};
app.addEventListener('click',e=>{
  const t=e.target.closest('[data-do],[data-set],[data-ink]');if(!t||!B2())return;const d=t.dataset;
  if(d.ink)return NB2.ink(d.ink);
  if(d.do)return DO[d.do](d.arg);
  if(d.set==='writing')setWriting(d.v);else if(d.set==='paper'&&PAPERS.includes(d.v)){if(ro())return;S.paper=d.v}else if(d.set==='flip')DATA.flip=d.v==='off'?'off':'curl';
  else if(d.set==='pagelook'&&PAGE_LOOKS[d.v])DATA.pagelook=d.v;
  else if(d.set==='speed'&&SPEEDS[d.v]){if(window.NB2)NB2.inkhand.prefs();DATA.ink=Object.assign({},DATA.ink,{speed:d.v})}
  else if(d.set==='inkway'&&INKWAYS[d.v]){if(window.NB2)NB2.inkhand.prefs();DATA.ink=Object.assign({},DATA.ink,{way:d.v})}
  render();save()});
const ro=()=>RO?(NB2.hint(RO_HINT),true):false;
/* the page's title: typed with the phone's keyboard in a small sheet, kept apart from the writing. Back or Cancel leaves it as it was */
function openTitle(){if(ro())return;const at=sheetOf(book(),S.pg);
  if(!at.title&&NB2.headWriting()){NB2.hint('There is writing at the top of this page, where the title goes. Move it down to the lines first.');return}
  stopHolds();S.draft=at.title;S.panel=false;S.bars=false;S.cur=S.cur||S.kb;S.kb=false;S.sheet='title';render();const i=$('#ptin');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}}
function saveTitle(t){if(S.sheet!=='title')return;t=cleanTitle(t);S.sheet=null;if(t!==sheetOf(book(),S.pg).title){setSheet(book(),S.pg,{title:t});save()}render()}
app.addEventListener('input',e=>{if(e.target.id==='ptin')S.draft=e.target.value});
app.addEventListener('keydown',e=>{if(e.target.id==='ptin'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();saveTitle(e.target.value)}});
/* Reset the look (spec STYLE-03): writing style, InkHand speed, text size, page turn, the page's light or dark and zoom back to how they came; the
   writing itself is never touched */
function lookReset(){S.hand="'Kalam'";DATA.ink=Object.assign({},DATA.ink,{on:0,speed:'normal'});DATA.fs=18;DATA.flip='curl';DATA.pagelook='app';S.z=1;render();save()}
/* leaving the app (Home, a call, the screen going off; spec GEST-04): any key held, strip, hold, move or page curl ends
   whole, so nothing is stuck when he comes back, and the work is saved at once */
function interrupt(){phoneAway();stopHolds();if(window.NB2&&B2())NB2.cancelGesture();if(window.CALC)CALC.keep();if(typeof flush==='function')flush()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();else phoneBack()});
if(typeof AppPlugin!=='undefined'&&AppPlugin)AppPlugin.addListener('resume',phoneBack);
if(typeof AppPlugin!=='undefined'&&AppPlugin)AppPlugin.addListener('pause',interrupt);
/* the Aa panel (spec STYLE-06, D-25): a tap anywhere outside it closes it and does nothing else; a swipe down on it closes it too
   (unless the panel is scrolled down in its own content), and so does its handle; Back is in back.js */
let PANEL_SHUT=0,PANEL_SW=null;
const panelOut=t=>{const p=S.panel&&B2()&&$('.pgtools');return p&&!p.contains(t)&&!t.closest('[data-do="tools"]')};
const panelShut=()=>{PANEL_SHUT=Date.now();S.panel=false;render()};
addEventListener('pointerdown',e=>{if(panelOut(e.target)){e.stopPropagation();e.preventDefault();panelShut()}},true);
addEventListener('touchstart',e=>{
  if(panelOut(e.target)){e.stopPropagation();return}
  const p=S.panel&&$('.pgtools'),t=e.touches[0];PANEL_SW=p&&p.contains(e.target)&&e.touches.length===1?{x:t.clientX,y:t.clientY,top:p.scrollTop<=1}:null},true);
addEventListener('touchend',e=>{
  const s=PANEL_SW,t=e.changedTouches[0];PANEL_SW=null;if(!s||!S.panel||!t)return;
  const dx=t.clientX-s.x,dy=t.clientY-s.y;if(s.top&&dy>40&&dy>1.5*Math.abs(dx)){e.preventDefault();panelShut()}},true);
/* the click that follows the closing tap is swallowed, so no key, button or cursor acts on it */
addEventListener('click',e=>{if(Date.now()-PANEL_SHUT<700){PANEL_SHUT=0;e.stopPropagation();e.preventDefault()}},true);
/* Aa docks at the keyboard's height (D-25). The keyboard area is measured whenever a keyboard is up: from the top of our
   key area to the foot of the screen, so with the Phone tab it holds Gboard too. FULLH: the tallest the window has been at
   this width (no keyboard). Before any keyboard was seen, 40% of the screen. */
const FULLH={};let KBAREA=0;
function noteKb(){const w=innerWidth;FULLH[w]=Math.max(FULLH[w]||0,innerHeight);if(wide())return;   /* beside the page the column's height is the screen's (EDGE-30) */
 if(!B2()||!S.kb||S.panel)return;const kb=$('#kb');if(!kb)return;const h=Math.round(FULLH[w]-kb.getBoundingClientRect().top);
 if(S.tab==='Phone'&&h<180)return;   /* Gboard not up yet: keep the last height */
 if(h>120)KBAREA=h}
function dockH(){const full=FULLH[innerWidth]||innerHeight;return Math.round(Math.min(full*.55,Math.max(230,KBAREA||full*.4)))}
let NOTEKB=0;
/* the phone keyboard opening or closing resizes the app: the page is fitted again, and the camera follows the cursor
   once the keyboard has its real height (spec VIEW-09) */
addEventListener('resize',()=>{
  if(B2()&&document.documentElement.hasAttribute('data-wide')!==wide())turned();
  fit();camSettle();if(B2())NB2.follow();clearTimeout(NOTEKB);NOTEKB=setTimeout(noteKb,350);shortCheck()});
/* the phone was turned: anything held or half-drawn ends whole; the page, its cursor, the keys and what is open stay (EDGE-30) */
function turned(){stopHolds();NB2.cancelGesture();S.short=false;render();if(S.kb)keys()}
/* Swapping our keys and the phone keyboard (spec PHONE-06, PHONE-07): one closes and the other opens, and for a moment both or
   neither take room. The camera waits until the swap has settled (no change of size for 160 ms, at most 900 ms after the tap)
   and then moves the page once, only if the cursor's line would be covered, and only as far as it must */
let CAM={until:0,end:0,t:0};
function camSwap(){const now=Date.now();CAM.end=now+900;CAM.until=now+450;clearTimeout(CAM.t);CAM.t=setTimeout(camDone,450)}
function camSettle(){if(!camHeld())return;const now=Date.now();CAM.until=Math.min(CAM.end,now+160);clearTimeout(CAM.t);CAM.t=setTimeout(camDone,CAM.until-now)}
function camDone(){CAM.until=0;if(B2())NB2.follow();shortCheck()}
function camHeld(){return Date.now()<CAM.until}
/* Gboard over the page (spec VIEW-09, B-21): when the window does not shrink for the phone keyboard, the app is lifted by the
   part it covers, so the Phone bar and the cursor's line sit above it as they do above our keys. Two reports: the Android side
   (sfKeyboard, in css px, measured after the keyboard has settled) and the browser's visual viewport. */
let IME_NATIVE=0;
function liftForKeyboard(){
  const v=window.visualViewport,vv=v?Math.max(0,innerHeight-(v.height+v.offsetTop)):0,lift=Math.round(Math.max(IME_NATIVE,vv));
  if(lift===(S.ime||0))return;S.ime=lift;document.documentElement.style.setProperty('--ime',lift+'px');fit();camSettle();if(B2())NB2.follow();clearTimeout(NOTEKB);NOTEKB=setTimeout(noteKb,350);shortCheck()}
/* A very short screen (spec EDGE-33): when the keys (ours or the phone's) and the bar leave the page less than 30% of the screen,
   the bar and the tab strip become one row, which scrolls sideways. Judged on the room the usual two rows would leave, so the
   choice does not flip back and forth when the row it saves is given to the page */
let TABH=0;
function shortCheck(){if(wide()){if(S.short){S.short=false;keys()}return}   /* the keys are beside the page, not under it */
 if(!B2()||!S.kb||S.panel){if(S.short&&!S.kb){S.short=false}return}
 const st=$('.pgst'),tb=$('#kb #tabs');if(!st)return;if(tb&&!S.short&&tb.offsetHeight)TABH=tb.offsetHeight;
 const full=FULLH[innerWidth]||innerHeight,room=st.getBoundingClientRect().height-(S.short?(TABH||36):0);
 const want=room<full*.3;if(want===!!S.short)return;S.short=want;keys();fit();if(B2()&&!camHeld())NB2.follow()}
function sfKeyboard(css){IME_NATIVE=Math.max(0,+css||0);liftForKeyboard()}
if(window.visualViewport)visualViewport.addEventListener('resize',liftForKeyboard);
load().then(()=>{
  /* finally: even if the first drawing fails, the splash must end so the app can be used */
  try{render()}finally{
    if(window.SHELL)SHELL.loaded();
    setTimeout(()=>{const c=$('#boot');if(c)c.remove()},8000);
    /* the update check waits until the splash and welcome tour are over, so its pop-up never covers them */
    (window.SHELL?SHELL.whenApp():Promise.resolve()).then(()=>{setTimeout(()=>checkUpdate(false),CHECK_AFTER);WORK.start()});
    if(document.fonts)document.fonts.load("18px 'StudyFolio Signs'",'≈').catch(()=>{});   /* there before the first ≈ is measured */
    if(document.fonts)document.fonts.ready.then(()=>{if(B2())NB2.relayout()});
  }});
