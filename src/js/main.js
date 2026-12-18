'use strict';
/* Starts the app and draws the notebook page's frame into #app.
   Home, Library, School, Classroom and Settings are drawn by the new shell (shell/, window.SHELL) in #shell.
   The shell opens a notebook with openBook(id) and is told when it closes (SHELL.closed). */
const app=$('#app');
let lastScreen='';
function render(){
  if(window.SHELL)SHELL.applyTheme();app.style.setProperty('--hand',S.hand+',cursive');app.style.setProperty('--hw',S.hand+",'KaTeX_Math','KaTeX_Main',cursive");app.style.setProperty('--fs',DATA.fs+'px');app.dataset.ws='std';if(!S.bars)S.panel=false;
  const open=S.screen==='book2'&&!!book();if(S.screen==='book2'&&!open)S.screen='home';
  app.hidden=!open;document.documentElement.toggleAttribute('data-book',open);
  const old=$('#stage'),same=lastScreen===S.screen,top=old&&same?old.scrollTop:0,left=old&&same?old.scrollLeft:0;lastScreen=S.screen;
  app.innerHTML=open?V.book2()+(S.sheet?`<div class="sheet">${SHEETS[S.sheet]()}</div>`:''):'';
  if(open){if(window.NB2)NB2.mount();$('#stage').scrollTop=top;$('#stage').scrollLeft=left;pinch($('#stage'))}
  if(window.SHELL)SHELL.refresh();
}
/* scales the 360 px page to the phone's width, times the zoom S.z (1 = the page fills the width) */
const ZMIN=.6,ZMAX=3;
function fit(){const st=$('#stage');if(!st)return;const w=st.clientWidth,k=w/360*S.z,f=$('#fit');
 $('#page').style.transform=`scale(${k})`;f.style.width=360*k+'px';f.style.height=H*k+'px';f.style.marginLeft=S.z<1?(w-360*k)/2+'px':'';
 S.zoom=Math.abs(S.z-1)>.001;st.classList.toggle('zoom',S.zoom);zoomPill()}
/* while zoomed: how far, and Fit to go back (also in the page tools) */
const st0=()=>$('#stage');
function zoomPill(){let p=$('#zpill');const work=$('.work');if(!S.zoom||!work){if(p)p.remove();return}
 if(!p){p=document.createElement('button');p.id='zpill';p.onclick=()=>setZoom(1);work.appendChild(p)}
 p.style.top=st0().offsetTop+st0().clientHeight-50+'px';p.innerHTML=`${Math.round(S.z*100)}% <b>Fit</b>`;p.setAttribute('aria-label',`Zoom ${Math.round(S.z*100)} percent. Fit the page to the screen`)}
/* zoom to z, keeping the point (cx, cy) of the screen where it is (default: the middle of the screen) */
function setZoom(z,cx,cy){const st=$('#stage');if(!st)return;z=Math.max(ZMIN,Math.min(ZMAX,z));if(Math.abs(z-1)<.05)z=1;
 const r=st.getBoundingClientRect(),k0=st.clientWidth/360*S.z;cx=cx??r.left+r.width/2;cy=cy??r.top+r.height/2;
 const px=(cx-r.left+st.scrollLeft-(parseFloat($('#fit').style.marginLeft)||0))/k0,py=(cy-r.top+st.scrollTop)/k0;
 S.z=z;fit();const k=st.clientWidth/360*S.z;st.scrollLeft=px*k-(cx-r.left);st.scrollTop=py*k-(cy-r.top)}
/* two fingers: pinch to zoom (the page cannot be scrolled or written on while they are down) */
function pinch(st){if(st._pinch)return;st._pinch=1;let g=null;
 const two=e=>{const[a,b]=e.touches;return{d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2}};
 st.addEventListener('touchstart',e=>{if(e.touches.length===2){const t=two(e);g={d:t.d,z:S.z};S.pinch=Date.now()+99999;if(window.NB2)NB2.cancelGesture()}},{passive:true});
 st.addEventListener('touchmove',e=>{if(!g||e.touches.length!==2)return;e.preventDefault();const t=two(e);setZoom(g.z*t.d/g.d,t.x,t.y)},{passive:false});
 const end=e=>{if(g&&e.touches.length<2){g=null;S.pinch=Date.now()+250}};
 st.addEventListener('touchend',end);st.addEventListener('touchcancel',end)}
function setSize(v){const n=Math.max(14,Math.min(28,v));if(n===DATA.fs)return;DATA.fs=n;render();save()}
const B2=()=>S.screen==='book2'&&window.NB2&&!!book();/* a notebook page is open */
/* opens a notebook (at page pg, or where it was left) */
function openBook(id,pg){
  const b=DATA.books.find(x=>x.id===id);if(!b||!window.NB2)return false;
  exitDisarm();S.bookId=id;S.pg=Math.max(0,Math.min(pg==null?b.last:pg,b.pages.length-1));b.used=Date.now();
  S.screen='book2';S.sel=null;S.kb=false;S.sheet=null;S.bars=false;S.panel=false;render();save();return true;
}
/* back to the shelf: the shell plays the closing motion into the book's place */
function closeBook(){
  if(S.screen!=='book2')return;const b=book(),id=S.bookId;if(b){b.last=S.pg;b.used=Date.now()}if(window.NB2)NB2.leave();
  S.screen='home';S.kb=false;S.sheet=null;S.bars=false;S.panel=false;render();save();if(window.SHELL)SHELL.closed(id);
}
const DO={
  undo:()=>NB2.undo(),redo:()=>NB2.redo(),prev:()=>NB2.turn(-1),next:()=>NB2.turn(1),closeBook,
  bars:()=>{S.bars=true;render()},tools:()=>{S.panel=!S.panel;S.bars=S.panel||S.bars;render()},smaller:()=>setSize(DATA.fs-2),larger:()=>setSize(DATA.fs+2),sizeReset:()=>setSize(18),close:()=>{S.sheet=null;render()},paper:()=>{S.sheet='paper';S.kb=false;render()},
  kb:()=>{S.kb=!S.kb;S.bars=false;render()},zin:()=>setZoom(S.z*1.25),zout:()=>setZoom(S.z/1.25),zfit:()=>setZoom(1),lk:a=>NB2.style(a)};
app.addEventListener('click',e=>{
  const t=e.target.closest('[data-do],[data-set],[data-ink]');if(!t||!B2())return;const d=t.dataset;
  if(d.ink)return NB2.ink(d.ink);
  if(d.do)return DO[d.do](d.arg);
  if(d.set==='writing')setWriting(d.v);else if(d.set==='paper'&&PAPERS.includes(d.v))S.paper=d.v;else if(d.set==='flip')DATA.flip=d.v==='off'?'off':'curl';
  render();save()});
addEventListener('resize',()=>fit());
load().then(()=>{
  /* finally: even if the first drawing fails, the splash must end so the app can be used */
  try{render()}finally{
    if(window.SHELL)SHELL.loaded();
    setTimeout(()=>{const c=$('#boot');if(c)c.remove()},8000);
    /* the update check waits until the splash and welcome tour are over, so its pop-up never covers them */
    (window.SHELL?SHELL.whenApp():Promise.resolve()).then(()=>setTimeout(()=>checkUpdate(false),CHECK_AFTER));
    if(document.fonts)document.fonts.ready.then(()=>{if(B2())NB2.relayout()});
  }});
