'use strict';
const app=$('#app');
let lastScreen='';
function render(){
  document.documentElement.dataset.themeApp=S.theme;app.style.setProperty('--hand',S.hand+',cursive');
  const old=$('#stage')||$('.scroll'),same=lastScreen===S.screen,top=old&&same?old.scrollTop:0,left=old&&same?old.scrollLeft:0;lastScreen=S.screen;
  app.innerHTML=V[S.screen]()+(S.sheet?`<div class="sheet">${SHEETS[S.sheet]()}</div>`:'');
  if(S.screen==='page'){keys();drawPage();$('#stage').scrollTop=top;$('#stage').scrollLeft=left;fit();bindPage()}
  else{if($('.scroll'))$('.scroll').scrollTop=top;bindShelf()}
}
function go(x){if(S.screen==='page')leave();S.screen=x;S.sel=null;S.kb=false;S.sheet=null;S.zoom=false;S.z=1;S.bars=false;render();save()}
function openBook(id){S.bookId=id;S.pg=book().last;hist=[];fut=[];go('page')}
/* hold a cover to delete it */
let held=false;
function bindShelf(){
  app.querySelectorAll('[data-open]').forEach(el=>{let t;const stop=()=>clearTimeout(t);
    el.onpointerdown=()=>{held=false;t=setTimeout(()=>{held=true;S.del=+el.dataset.open;S.sheet='del';render()},600)};
    el.onpointerup=el.onpointercancel=el.onpointerleave=stop;el.oncontextmenu=e=>e.preventDefault()});
}
function style(c){const b=active();if(!b)return;mark();b.cls=b.cls===c?'':c;done()}
const DO={
  undo:()=>restore(hist,fut),redo:()=>restore(fut,hist),prev:()=>turn(-1),next:()=>turn(1),
  bars:()=>{S.bars=true;render()},close:()=>{S.sheet=null;render()},paper:()=>{S.sheet='paper';S.kb=false;render()},
  kb:()=>{S.kb=!S.kb;if(!S.kb)leave();else ensure();S.bars=false;render()},
  custom:()=>{S.nb=newNb();go('create')},
  make:()=>{const b=createBook(S.nb);openBook(b.id)},
  remove:()=>{mark();blocks().splice(blocks().indexOf(active()),1);S.sel=null;S.kb=false;done()},
  dup:()=>{const b=active();mark();const n=blk(b.x,Math.min(H-32,b.y+64),JSON.parse(JSON.stringify(b.root)),{ink:b.ink,cls:b.cls,m:b.m});blocks().push(n);S.sel=n.id;cur={row:n.root,i:n.root.length};done()},
  finish:()=>{leave();S.kb=false;done()},
  boxed:()=>style('boxed'),und:()=>style('und'),hl:()=>style('hl'),
  confirmDel:()=>{DATA.books=DATA.books.filter(b=>b.id!==S.del);S.sheet=null;render();save()},
  update:()=>{location.href=UPDATE_APK}};
app.addEventListener('click',e=>{
  const t=e.target.closest('[data-go],[data-do],[data-set],[data-ink],[data-open]');if(!t)return;const d=t.dataset;
  if(d.open){if(!held)openBook(+d.open);held=false;return}
  if(d.go)return go(d.go);if(d.do)return DO[d.do]();
  if(d.ink){S.ink=d.ink;const b=active();if(b){mark();b.ink=d.ink;done()}return}
  const k=d.set,v=d.v;
  if(k==='c')S.nb.c=COVERS.indexOf(v);else if(k==='sub'||k==='leaves')S.nb[k]=v;else if(k==='npaper')S.nb.paper=v;
  else if(k==='hand')S.hand=v==='Inter'?'Inter':`'${v}'`;else S[k]=v;
  render();save()});
app.addEventListener('input',e=>{const m=e.target.id.match(/^nb-(who|sub|cls)$/);if(m)S.nb[m[1]]=e.target.value;if(e.target.id==='nbn')S.nb.name=e.target.value});
addEventListener('resize',()=>fit());
/* Android back button */
const AppPlugin=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
if(AppPlugin)AppPlugin.addListener('backButton',()=>{
  if(S.sheet){S.sheet=null;return render()}
  if(S.screen==='page'&&S.kb){leave();S.kb=false;return render()}
  if(S.screen==='page'&&S.zoom){S.zoom=false;S.z=1;return render()}
  if(['page','create','settings'].includes(S.screen))return go('library');
  flush();AppPlugin.exitApp()});
/* update check: silent when offline */
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false};
function checkUpdate(){
  fetch(UPDATE_INFO,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(v&&newer(v.version,APP_VERSION)){S.update=v.version;if(S.screen==='library')render()}}).catch(()=>{});
}
load().then(()=>{render();checkUpdate();if(document.fonts)document.fonts.ready.then(()=>{if(S.screen==='page')refresh()})});
