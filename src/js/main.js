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
  const old=$('#stage'),same=lastScreen===S.screen,top=old&&same?old.scrollTop:0;lastScreen=S.screen;
  app.innerHTML=open?V.book2()+(S.sheet?`<div class="sheet">${SHEETS[S.sheet]()}</div>`:''):'';
  if(open){if(window.NB2)NB2.mount();$('#stage').scrollTop=top}
  if(window.SHELL)SHELL.refresh();
}
/* scales the 360 px page to the phone's width */
function fit(){const st=$('#stage');if(!st)return;const k=st.clientWidth/360;$('#page').style.transform=`scale(${k})`;$('#fit').style.width=360*k+'px';$('#fit').style.height=H*k+'px'}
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
  kb:()=>{S.kb=!S.kb;S.bars=false;render()},lk:a=>NB2.style(a)};
app.addEventListener('click',e=>{
  const t=e.target.closest('[data-do],[data-set],[data-ink]');if(!t||!B2())return;const d=t.dataset;
  if(d.ink)return NB2.ink(d.ink);
  if(d.do)return DO[d.do](d.arg);
  if(d.set==='writing')setWriting(d.v);else if(d.set==='paper'&&PAPERS.includes(d.v))S.paper=d.v;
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
