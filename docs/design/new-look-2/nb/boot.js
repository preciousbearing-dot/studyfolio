'use strict';
/* The notebook's own start inside the design. The app's code is untouched: here it only gets its notebooks from book.js and not from a
   database, and is told by the page around it (postMessage) what to open and how to look. */
const NBKEY='sf3-nb1';let nbT=0;
const tell=m=>{try{parent.postMessage({nb:1,...m},'*')}catch(e){}};
load=async()=>{let d=null;try{d=JSON.parse(localStorage.getItem(NBKEY))}catch(e){}
  Object.assign(DATA,{books:structuredClone((d||NBSEED).books),uid:99,name:'Precious',tour:1,tab:'Basic',hand:"'Kalam'",ink:{on:1,way:'picture',speed:'normal'},desk:{side:'r',y:.42},rgw:.75},d&&d.set||{});canSave=false};
save=()=>{clearTimeout(nbT);nbT=setTimeout(()=>{try{localStorage.setItem(NBKEY,JSON.stringify({books:DATA.books,set:{hand:DATA.hand,ink:DATA.ink,fs:DATA.fs,calc:DATA.calc,desk:DATA.desk,rgw:DATA.rgw,rgpaper:DATA.rgpaper,pagelook:DATA.pagelook,flip:DATA.flip,shapes:DATA.shapes,tab:DATA.tab}}))}catch(e){}say0()},500)};
checkUpdate=()=>{};
const setNow=()=>({writing:writingNow(),fs:DATA.fs,calc:{skin:DATA.calc&&DATA.calc.skin==='dial'?'dial':'slip',deg:DATA.calc&&DATA.calc.deg===0?0:1,dp:DATA.calc&&DATA.calc.dp||3},ink:DATA.ink||{},shapes:DATA.shapes||{},rgpaper:DATA.rgpaper||'grid',rgw:DATA.rgw||.75,pagelook:DATA.pagelook||'app',flip:DATA.flip==='off'?'off':'curl'});
let told='';const say0=()=>{if(S.screen!=='book2')return;const b=book(),m={t:'state',title:b?b.title:'',pg:S.pg,n:b?b.pages.length:0,lines:b?new Set(Object.values((NB2.calc&&NB2.calc.doc()||{blocks:{}}).blocks||{}).map(x=>x.y)).size:0,kb:S.kb?Math.round(($('#kb')?.offsetHeight||0)+($('.tools')?.offsetHeight||0)):0,calc:S.calc==='open',rough:!!S.rg,over:!!(S.panel||S.pnav||S.sheet||S.desk),wide:wide(),pages:DATA.books.map(b=>[b.title,b.pages.length]),set:setNow()},s=JSON.stringify(m);if(s!==told){told=s;tell(m)}};
let sayT=0;const soon=()=>{clearTimeout(sayT);sayT=setTimeout(say0,90)};
const nbReady=()=>new Promise(r=>{const w=()=>window.NB2&&window.DESK?r():setTimeout(w,30);w()});
const GET={
  look(m){const r=document.documentElement;for(const k in m.vars)r.style.setProperty(k,m.vars[k]);r.dataset.skin=m.skin;r.dataset.keys=m.keys;r.dataset.theme=m.skin==='new'?'brand':'forest';r.toggleAttribute('data-dark',!!m.dark);r.toggleAttribute('data-pdark',DATA.pagelook==='dark'||DATA.pagelook!=='light'&&!!m.dark);r.style.colorScheme=m.dark?'dark':'light';GET.last=m;if(window.CALC&&S.calc)setTimeout(()=>CALC.changed(),30);
    if(m.font&&![...document.querySelectorAll('link')].some(l=>l.href===m.font))document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:m.font}));paperLook();if(window.B2&&B2())render()},
  open(m){const b=DATA.books.find(x=>x.title===m.title)||DATA.books[0];if(S.screen==='book2'){if(S.bookId===b.id&&m.pg==null){if(S.kb)DO.kb();soon();return}GET.shutNow()}openBook(b.id,m.pg);told='';soon()},
  make(m){const id='n'+(DATA.uid++);DATA.books.unshift({id,title:m.title,paper:m.paper||'ruled',cover:'pure',pages:[emptyDoc()],dates:[today()],last:0,pids:['0'],looks:{}});save()},
  set(m){if(m.k==='writing')setWriting(m.v);else if(m.k==='fs')DATA.fs=Math.max(FSMIN,Math.min(FSMAX,m.v));else if(typeof m.v==='object')DATA[m.k]={...(DATA[m.k]||{}),...m.v};else DATA[m.k]=m.v;if(m.k==='pagelook')paperLook();if(window.CALC&&DATA.calc)CALC.changed();if(B2())render();save()},
  /* a question put on a page of its own: the question card, as in the app */
  ask(m){const b=book();if(!b)return;b.pages.push(emptyDoc());b.dates.push(today());syncPids(b);const i=b.pages.length-1;setSheet(b,i,{q:m.q});NB2.turn(i-S.pg);save()},
  check(){if(B2()&&!S.mark)DESK.act('check')},keys(m){if(B2()&&!!S.kb!==!!m.on)DO.kb()},back(){goBack()},turn(m){if(B2())NB2.turn(m.d)},
  fresh(){try{localStorage.removeItem(NBKEY)}catch(e){}canSave=false;location.reload()},
};
/* the page's own light or dark, chosen in Aa, stays apart from the rest (STYLE-07) */
function paperLook(){const m=GET.last;if(!m)return;const d=DATA.pagelook==='dark'||DATA.pagelook!=='light'&&m.dark,r=document.documentElement;r.toggleAttribute('data-pdark',!!d);for(const k in m.page[d?1:0])r.style.setProperty(k,m.page[d?1:0][k])}
addEventListener('message',async e=>{const m=e.data;if(e.source!==parent||!m||!m.nbdo||!GET[m.nbdo])return;await nbReady();GET[m.nbdo](m)});
/* every drawing of the notebook tells the page around it what is open; Back leaves it standing, so that it can fly into its place on the shelf */
function hookUp(){const r0=render;render=()=>{r0();soon()};const c0=closeBook;let real=0;closeBook=()=>{if(real)return c0();S.bars=false;S.calc=null;render();tell({t:'closed'})};DO.closeBook=closeBook;GET.shutNow=()=>{real=1;c0();real=0}}
window.SHELL={back:()=>false,applyTheme:paperLook,refresh:()=>say0(),loaded(){},whenApp:()=>new Promise(()=>{}),closed(){},phase:()=>'app',openBook(){}};
nbReady().then(()=>{hookUp();tell({t:'ready'})});
/* the torn edge thrown to the right puts the rough paper away, as a drawer would */
{let s=null;addEventListener('pointerdown',e=>{s=e.target.closest?.('.rg-edge')?{x:e.clientX,t:e.timeStamp}:null},true);addEventListener('pointerup',e=>{if(!s)return;const d=e.clientX-s.x,v=d/(e.timeStamp-s.t);s=null;if(d>50&&v>.75){const w=DATA.rgw;setTimeout(()=>{DATA.rgw=Math.max(w,.5);NB2.roughClose()},0)}},true)}
/* a touch on the notebook sends Amani back behind the edge */
addEventListener('pointerdown',()=>tell({t:'touch'}),{capture:true,passive:true});
