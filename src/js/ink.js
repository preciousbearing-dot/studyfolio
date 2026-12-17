'use strict';
/* InkHand in the notebook.
   The page keeps its own layout: MathLive and KaTeX place every character exactly as before.
   InkHand reads where each character landed, hides the printed glyph, and draws the same character
   as pen strokes in a see-through layer on top of the note. Nothing it does can move anything.
   New characters are written live, with a virtual hand, only right after real typing.
   Needs inkdata.js (stroke library) and inkskins.js (hand images). */
const INK={style:'std',skin:'elegant',hand:1,size:.095,left:0,rate:1};
const inkCalm=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* shared with the practice page under Settings, which writes the same record */
/* One writing style for the whole app: InkHand, or one of the handwriting fonts (and Standard). Fonts are the default again. */
function inkSave(p){Object.assign(INK,p);try{localStorage.setItem('inkhand',JSON.stringify({style:INK.style,skin:INK.skin,size:INK.size,hand:INK.hand,left:INK.left,rate:INK.rate}))}catch(e){}}
const WRITING=['InkHand','Kalam','Patrick Hand','Caveat','Standard'];
const writingNow=()=>INK.style==='ink'?'InkHand':({Inter:'Standard'}[(S.hand||'').replace(/'/g,'')]||(S.hand||"'Kalam'").replace(/'/g,''));
function setWriting(v){if(v==='InkHand')inkSave({style:'ink'});else{inkSave({style:'std'});S.hand=v==='Standard'?'Inter':`'${v}'`}}
function inkLoad(){try{let v=JSON.parse(localStorage.getItem('inkhand'));
 /* 0.3.1: the handwriting fonts are the default again; InkHand is a choice. Once, a 0.3.0 default is put back to the fonts. */
 if(localStorage.getItem('wsv')!=='2'){localStorage.setItem('wsv','2');if(v&&v.style!=='std'){v.style='std';localStorage.setItem('inkhand',JSON.stringify(v))}}
 if(v&&SKINS[v.skin]){INK.skin=v.skin;INK.size=+v.size||.095;INK.style=v.style==='ink'?'ink':'std';INK.hand=v.hand==null?1:+v.hand;INK.left=+v.left||0;INK.rate=+v.rate||1}}catch(e){}if(inkCalm)INK.hand=0}
inkLoad();
const inkActive=()=>INK.style==='ink'&&S.screen==='page';

/* characters the keyboard and the maths renderer spell differently from the stroke library */
const INKMAP={'⋅':'·','∣':'|','ϕ':'φ','ϵ':'ε','':'/','∗':'*','‐':'-','–':'−','⁄':'/','′':"'",'∶':':',' ':' '};
const INKSKIP=/[\s​‌‍﻿]/;
const inkKey=c=>{c=INKMAP[c]||c;return STROKES[c]?c:null};

/* a character's pen strokes as SVG paths, in the library's own units (baseline 100) */
const INKG={};
function inkGlyph(c){if(INKG[c])return INKG[c];const g=glyph(c),sk=g.items[0].sk;
 return INKG[c]={w:g.w,d:sk.map(k=>k.pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''))}}
const inkRnd=n=>{n=Math.sin(n*127.1+311.7)*43758.5453;return n-Math.floor(n)};

/* where a font puts its baseline inside a line box, measured once per font */
const inkCtx=document.createElement('canvas').getContext('2d'),inkAsc={};
function inkAscent(cs,fs){const f=`${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;if(inkAsc[f]!=null)return inkAsc[f];
 inkCtx.font=f;const m=inkCtx.measureText('x');
 const a=m.fontBoundingBoxAscent!=null?m.fontBoundingBoxAscent:fs*.8,d=m.fontBoundingBoxDescent!=null?m.fontBoundingBoxDescent:fs*.2,r=a/((a+d)||1);
 /* a font that is still loading gives the wrong numbers: use them now, but measure again later */
 try{if(document.fonts&&!document.fonts.check(f))return r}catch(e){}
 return inkAsc[f]=r}

/* the hiding rule, once for the page and once inside each MathLive field */
const inkSheet=(()=>{try{const s=new CSSStyleSheet();s.replaceSync('[data-ih]{-webkit-text-fill-color:transparent}');return s}catch(e){return null}})();
const inkSeen=new WeakSet(),inkWatch=[];
function inkShadow(sr){if(inkSeen.has(sr))return;inkSeen.add(sr);if(inkSheet)sr.adoptedStyleSheets=[...sr.adoptedStyleSheets,inkSheet];
 const o=new MutationObserver(inkMutated);o.observe(sr,{childList:true,subtree:true,characterData:true});inkWatch.push(o)}

/* the text of one note that is on show, as character boxes in the note's own coordinates */
function inkRead(blk){
 const out=[],br=blk.getBoundingClientRect(),k=br.width/(blk.offsetWidth||1)||1,ox=br.left+blk.clientLeft*k,oy=br.top+blk.clientTop*k;
 const walk=(root,inside)=>{const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while((n=tw.nextNode())){const p=n.parentElement;if(!p||!n.data.trim()||p.closest('.ih,.katex-mathml,.ML__sr-only,svg'))continue;
   if(inside?!p.closest('.ML__latex'):(p.closest('math-field')||!p.closest('.ML__latex,.katex-html,[data-a]')))continue;
   const cs=getComputedStyle(p),fs=parseFloat(cs.fontSize)||17,ar=inkAscent(cs,fs),chars=[];let ok=p.children.length===0;
   for(let i=0;i<n.data.length;i++){const c=n.data[i];if(INKSKIP.test(c)||c==='\u221a')continue; /* the root sign stays printed: it is as tall as what it covers and must join its bar */const key=inkKey(c);if(!key){ok=false;continue}
    const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+1);const q=r.getBoundingClientRect();if(q.width<.5||q.height<.5){ok=false;continue}
    chars.push({ch:c,key,x:(q.left-ox)/k,w:q.width/k,base:(q.top-oy)/k+q.height/k*ar,fs})}
   out.push({el:p,ok,chars})}};
 walk(blk,false);blk.querySelectorAll('math-field').forEach(m=>{if(m.shadowRoot){inkShadow(m.shadowRoot);walk(m.shadowRoot,true)}});
 return out}

/* one note: hide what can be drawn, draw it, and report what is new */
const inkPrev=new Map();
function inkNote(blk,armed){
 let svg=[...blk.children].find(c=>c.classList&&c.classList.contains('ih'));
 const texts=inkRead(blk),items=[];
 for(const t of texts){if(t.ok&&t.chars.length){t.el.setAttribute('data-ih','');items.push(...t.chars)}else t.el.removeAttribute('data-ih')}
 if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','ih');svg.setAttribute('aria-hidden','true');blk.appendChild(svg)}
 const id=+blk.dataset.b||0,g=[];
 items.forEach((c,i)=>{const gl=inkGlyph(c.key),s=c.fs*.0066,sx=Math.max(.85,Math.min(1.2,c.w*.96/(gl.w*s))),
  r=inkRnd(id*131+i*7+c.key.charCodeAt(0)),r2=inkRnd(id*17+i*3+c.key.charCodeAt(0)),
  cx=c.x+c.w/2+(r-.5)*c.fs*.03,by=c.base+(r2-.5)*c.fs*.04,rot=(r2-.5)*3,pw=Math.max(1,c.fs*.078)/s;
  g.push(`<g data-i="${i}" transform="translate(${(cx-gl.w*sx*s/2).toFixed(2)} ${(by-100*s).toFixed(2)}) rotate(${rot.toFixed(1)} ${(gl.w*sx*s/2).toFixed(2)} ${(100*s).toFixed(2)}) scale(${(sx*s).toFixed(4)} ${s.toFixed(4)})" fill="none" stroke="currentColor" stroke-width="${pw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">${gl.d.map(d=>`<path d="${d}"/>`).join('')}</g>`)});
 svg.innerHTML=g.join('');
 /* what changed since last time: the characters between the common start and the common end */
 const now=items.map(c=>c.key),was=inkPrev.get(id);inkPrev.set(id,now);let fresh=null;
 if(was&&armed){let a=0;while(a<was.length&&a<now.length&&was[a]===now[a])a++;let b=0;while(b<was.length-a&&b<now.length-a&&was[was.length-1-b]===now[now.length-1-b])b++;
  const n=now.length-b-a;if(n>0&&n<=2&&was.length<now.length)fresh=a+n-1}
 return{svg,fresh}}

/* every note, or just the ones whose content moved */
let inkArmed=0,inkBusy=false,inkTypedAt=0;
const inkArm=()=>{inkArmed=performance.now()+500};
function inkSync(only){
 if(inkBusy)return;inkBusy=true;
 try{const p=document.querySelector('#page');if(!p)return;
  if(!inkActive()){inkClear();return}
  const armed=performance.now()<inkArmed;let started=false;
  (only?[...only]:[...p.querySelectorAll('.blk')]).forEach(blk=>{if(!blk.isConnected)return;const r=inkNote(blk,armed);
   if(r.fresh!=null&&!started&&INK.hand&&!inkCalm){inkStart(blk,r.svg,r.fresh);started=true}else if(inkJob&&inkJob.blk===blk)inkRebind(r.svg)});
  if(only===undefined&&!started&&inkJob&&!inkJob.blk.isConnected)inkEnd()}
 finally{inkWatch.forEach(o=>o.takeRecords());if(inkPage)inkPage.takeRecords();inkBusy=false}}
function inkMutated(recs){if(inkBusy)return;const set=new Set();let all=false;
 for(const r of recs){const t=r.target,e=t.nodeType===1?t:t.parentNode;if(e&&e.closest&&e.closest('.ih'))continue;
  if(e&&e.id==='page'){all=true;continue}const host=e&&e.getRootNode&&e.getRootNode().host;const blk=(host||e)&&(host||e).closest&&(host||e).closest('.blk');if(blk)set.add(blk)}
 if(all)inkSync();else if(set.size)inkSync(set)}
let inkPage=null;
/* called after every full redraw of the page */
function inkBind(){inkLoad();if(inkPage){inkPage.disconnect();inkPage=null}
 const p=document.querySelector('#page');inkHandPlace();if(!p||S.screen!=='page')return inkEnd();
 inkPage=new MutationObserver(inkMutated);inkPage.observe(p,{childList:true,subtree:true,characterData:true});
 inkSync();setTimeout(()=>inkSync(),80);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>inkSync())}
function inkClear(){document.querySelectorAll('#page .ih').forEach(e=>e.remove());document.querySelectorAll('#page [data-ih]').forEach(e=>e.removeAttribute('data-ih'));
 document.querySelectorAll('#page math-field').forEach(m=>m.shadowRoot&&m.shadowRoot.querySelectorAll('[data-ih]').forEach(e=>e.removeAttribute('data-ih')));inkPrev.clear();inkEnd()}

/* ---------- the pen and the hand: a new character is drawn stroke by stroke ---------- */
let inkJob=null,inkRaf=0,inkRest=0,inkHandEl=null,inkPen=null;
function inkHandEnsure(){if(inkHandEl)return inkHandEl;const h=document.createElement('div');h.id='inkhand';h.setAttribute('aria-hidden','true');h.innerHTML='<img alt="">';document.body.appendChild(h);return inkHandEl=h}
function inkHandPlace(){const h=inkHandEnsure(),k=SKINS[INK.skin],z=INK.size*k.k,im=h.firstChild;
 if(im.dataset.skin!==INK.skin){im.src=k.src;im.dataset.skin=INK.skin}im.toggleAttribute('data-line',!!k.line);
 im.style.width=k.w*z+'px';im.style.left=-k.x*z+'px';im.style.top=-k.y*z+'px';if(!INK.hand||!inkActive())h.style.opacity=0}
function inkPaths(svg,i){const g=svg.querySelector(`g[data-i="${i}"]`);return g?[...g.querySelectorAll('path')]:[]}
function inkStart(blk,svg,idx){inkEnd(true);const paths=inkPaths(svg,idx);if(!paths.length)return;
 const lens=paths.map(p=>p.getTotalLength()),total=lens.reduce((a,b)=>a+b,0)||1,now=performance.now(),gap=now-inkTypedAt;inkTypedAt=now;
 /* adaptive: never slower than the typing, so the page never falls behind the keys */
 let dur=Math.max(110,Math.min(280,total*13))/INK.rate;if(gap<dur*1.2)dur=Math.max(70,gap*.85);
 inkJob={blk,idx,paths,lens,total,t0:now,dur};inkApply(0);clearTimeout(inkRest);
 const h=inkHandEnsure();h.style.transition='opacity .12s';h.style.opacity=1;inkPen=null;if(!inkRaf)inkRaf=requestAnimationFrame(inkFrame)}
function inkRebind(svg){const j=inkJob;if(!j)return;const paths=inkPaths(svg,j.idx);if(!paths.length)return inkEnd();j.paths=paths;inkApply(Math.min(1,(performance.now()-j.t0)/j.dur))}
function inkApply(t){const j=inkJob;if(!j)return;let left=t*j.total;
 j.paths.forEach((p,i)=>{const L=j.lens[i],d=Math.max(0,Math.min(L,left));left-=L;p.style.strokeDasharray=L+' '+(L+2);p.style.strokeDashoffset=L-d;if(d>0&&d<L)j.cur=[p,d];else if(d>=L)j.cur=[p,L]})}
function inkFrame(now){inkRaf=0;const j=inkJob;if(!j)return;const t=Math.min(1,(now-j.t0)/j.dur);inkApply(t);
 const[p,d]=j.cur||[j.paths[0],0];try{const pt=p.getPointAtLength(d),m=p.getScreenCTM();
  if(m){const x=m.a*pt.x+m.c*pt.y+m.e,y=m.b*pt.x+m.d*pt.y+m.f;inkPen=inkPen?[inkPen[0]+(x-inkPen[0])*.55,inkPen[1]+(y-inkPen[1])*.55]:[x,y];
   inkHandEl.style.transform=`translate3d(${inkPen[0]}px,${inkPen[1]}px,0) scale(${INK.left?-1:1},1)`}}catch(e){}
 if(t>=1){const done=j;inkEnd(true,true);inkHold();return}
 inkRaf=requestAnimationFrame(inkFrame)}
/* the hand stays a moment after the last stroke, then fades */
function inkHold(){clearTimeout(inkRest);inkRest=setTimeout(()=>{if(inkHandEl){inkHandEl.style.transition='opacity .38s';inkHandEl.style.opacity=0}},850)}
function inkEnd(keepHand,finished){const j=inkJob;inkJob=null;cancelAnimationFrame(inkRaf);inkRaf=0;
 if(j)j.paths.forEach(p=>{p.style.strokeDasharray='';p.style.strokeDashoffset=''});
 if(!keepHand&&inkHandEl){inkHandEl.style.transition='opacity .12s';inkHandEl.style.opacity=0}}
