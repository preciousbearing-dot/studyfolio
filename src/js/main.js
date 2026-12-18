'use strict';
const app=$('#app');
let lastScreen='';
function render(){
  if(window.SHELL)SHELL.applyTheme();app.style.setProperty('--hand',S.hand+',cursive');app.style.setProperty('--hw',S.hand+",'KaTeX_Math','KaTeX_Main',cursive");app.style.setProperty('--fs',DATA.fs+'px');app.dataset.ws=INK.style==='ink'?'ink':'std';if(!S.bars)S.panel=false;
  const old=$('#stage')||$('.scroll'),same=lastScreen===S.screen,top=old&&same?old.scrollTop:0,left=old&&same?old.scrollLeft:0;lastScreen=S.screen;
  app.innerHTML=V[S.screen]()+(S.sheet?`<div class="sheet">${SHEETS[S.sheet]()}</div>`:'');
  if(S.screen==='page'){keys();drawPage();$('#stage').scrollTop=top;$('#stage').scrollLeft=left;fit();bindPage()}
  else if(S.screen==='book2'){if(window.NB2)NB2.mount();$('#stage').scrollTop=top}
  else{if($('.scroll'))$('.scroll').scrollTop=top;bindShelf()}
  phoneSync();mlSync();inkBind();
}
function setSize(v){const n=Math.max(14,Math.min(28,v));if(n===DATA.fs)return;DATA.fs=n;render();save()}
function go(x){exitDisarm();if(S.screen==='page'){const bk=book();if(bk)bk.last=S.pg;leave()}if(S.screen==='book2'){const bk=book();if(bk)bk.last=S.pg;if(window.NB2)NB2.leave()}S.screen=x;S.menu=null;S.sel=null;S.kb=false;S.sheet=null;S.zoom=false;S.z=1;S.bars=false;render();save()}
function openBook(id){UP.msg='';S.bookId=id;S.pg=Math.min(book().last,book().pages.length-1);hist=[];fut=[];go(book().engine===2?'book2':'page')}
const B2=()=>S.screen==='book2'&&window.NB2;/* a notebook on the new engine is open */
/* hold a cover to delete it */
let held=false;
function bindShelf(){
  app.querySelectorAll('[data-open]').forEach(el=>{let t;const stop=()=>clearTimeout(t);
    el.onpointerdown=()=>{held=false;t=setTimeout(()=>{held=true;S.del=+el.dataset.open;S.sheet='del';render()},600)};
    el.onpointerup=el.onpointercancel=el.onpointerleave=stop;el.oncontextmenu=e=>e.preventDefault()});
}
function style(c){const b=active();if(!b)return;mark();b.cls=b.cls===c?'':c;done()}
const DO={
  undo:()=>B2()?NB2.undo():restore(hist,fut),redo:()=>B2()?NB2.redo():restore(fut,hist),prev:()=>B2()?NB2.turn(-1):turn(-1),next:()=>B2()?NB2.turn(1):turn(1),
  bars:()=>{S.bars=true;render()},tools:()=>{S.panel=!S.panel;S.bars=S.panel||S.bars;render()},smaller:()=>setSize(DATA.fs-2),larger:()=>setSize(DATA.fs+2),sizeReset:()=>setSize(18),close:()=>{S.sheet=null;render()},paper:()=>{S.sheet='paper';S.kb=false;render()},
  kb:()=>{S.kb=!S.kb;if(!B2()){if(!S.kb)leave();else ensure()}S.bars=false;render()},
  custom:()=>{S.nb=newNb();go('create')},
  make:()=>{const b=createBook(S.nb);openBook(b.id)},
  remove:()=>{S.menu=null;mark();blocks().splice(blocks().indexOf(active()),1);S.sel=null;S.kb=false;done()},
  dup:()=>{const b=active();S.menu=null;mark();const n=blk(b.x,Math.min(H-32,b.y+64),JSON.parse(JSON.stringify(b.root)),{ink:b.ink,cls:b.cls,m:b.m});if(b.latex!=null)n.latex=b.latex;MF.pos=null;blocks().push(n);S.sel=n.id;cur={row:n.root,i:n.root.length};done()},
  finish:()=>{S.menu=null;leave();S.kb=false;done()},
  boxed:()=>style('boxed'),und:()=>style('und'),hl:()=>style('hl'),
  appearance:()=>{if(window.SHELL)SHELL.open('appearance')},
  confirmDel:()=>{trashBook(S.del);S.sheet=null;SAFE.msg='';render();save()},...SAFE_DO,
  update:()=>showUpdate(),check:()=>checkUpdate(true)};
app.addEventListener('click',e=>{
  const t=e.target.closest('[data-go],[data-do],[data-set],[data-ink],[data-open]');if(!t)return;const d=t.dataset;
  if(d.open){if(!held)openBook(+d.open);held=false;return}
  if(d.go)return go(d.go);if(d.do)return DO[d.do](d.arg);
  if(d.ink){S.ink=d.ink;const b=active();if(b){mark();b.ink=d.ink;done()}return}
  const k=d.set,v=d.v;
  if(k==='c')S.nb.c=COVERS.indexOf(v);else if(k==='sub'||k==='leaves')S.nb[k]=v;else if(k==='npaper')S.nb.paper=v;
  else if(k==='engine')DATA.engine=Object.keys(ENGINES).find(e=>ENGINES[e]===v);
  else if(k==='eng')S.nb.eng=v;
  else if(k==='writing')setWriting(v);else if(k==='frac')DATA.cf=v==='Compact'?1:0;
  else if(k==='hand')S.hand=v==='Inter'?'Inter':`'${v}'`;else S[k]=v;
  render();save()});
app.addEventListener('input',e=>{const m=e.target.id.match(/^nb-(who|sub|cls)$/);if(m)S.nb[m[1]]=e.target.value;if(e.target.id==='nbn')S.nb.name=e.target.value});
addEventListener('resize',()=>fit());
load().then(()=>{
  /* finally: even if the first drawing fails, the splash must end so the app can be used (and Settings reached) */
  try{render()}finally{
    if(window.SHELL)SHELL.loaded();else{const c=$('#boot');if(c)c.remove()}/* the new shell draws the splash and tour */
    setTimeout(()=>{const c=$('#boot');if(c)c.remove()},8000);
    /* the update check waits until the splash and welcome tour are over, so its pop-up never covers them */
    (window.SHELL?SHELL.whenApp():Promise.resolve()).then(()=>setTimeout(()=>checkUpdate(false),CHECK_AFTER));
    if(document.fonts)document.fonts.ready.then(()=>{if(S.screen==='page')refresh();if(B2())NB2.relayout()});
  }});
