'use strict';
/* ---------- keyboard ---------- */
/* press and hold the fraction key: the three ways he writes a fraction (stacked, slanted, mixed number) */
const FRACS=[{tex:'\\tfrac{a}{b}',shape:'frac',name:'Stacked'},{tex:'{}^{a}\\!/\\!_{b}',shape:'fracs',name:'Slanted'},{tex:'n\\,{}^{a}\\!/\\!_{b}',shape:'fracm',name:'Mixed number'}];
const c=(label,l)=>({label,code:'ch',arg:l||label,run:()=>act('ch',l||label)}), s=(label,t,n)=>({label,f:1,code:'s',arg:[t,n],run:()=>act('s',[t,n])}), sym=(show,l)=>({tex:show,code:'ch',arg:l||show,run:()=>act('ch',l||show)}), fn=n=>({label:n,code:'ch',arg:'\\'+n+' ',run:()=>act('ch','\\'+n+' ')});
const K=t=>katex.renderToString(t,{throwOnError:false,strict:false});
const nums=a=>[...a].map(n=>c(n));
const LAY={
 Basic:[[...nums('789'),c('÷','\\div '),{tex:'\\tfrac{a}{b}',aria:'a⁄b',f:1,run:()=>act('s',['frac',2]),pop:FRACS},s('√','sqrt',1)],[...nums('456'),c('×','\\times '),{label:'x²',f:1,run:()=>act('sq','2')},s('xⁿ','sup',1)],[...nums('123'),c('−','-'),s('( )','paren',1),c('=')],[c('0'),c('.'),c('x'),c('+'),c('y'),c('±','\\pm '),c(';')]],
 Algebra:[[...nums('abcnkm')],[sym('x'),sym('y'),sym('z'),s('xₙ','sub',1),s('ⁿ√','nroot',2),s('|x|','abs',1)],[c('<'),c('>'),sym('\\le'),sym('\\ge'),sym('\\ne'),sym('\\approx')],[{label:'log',code:'ch',arg:'\\log ',run:()=>act('ch','\\log ')},fn('ln'),sym('\\propto'),sym('\\therefore'),sym('\\Rightarrow'),sym('\\infty')],[s('2×2 matrix','mat',4),s('column','col',2),sym('!','!'),sym('\\%'),c(','),sym('\\Delta')]],
 'Geometry & trig':[[fn('sin'),fn('cos'),fn('tan'),sym('\\theta'),sym('\\pi'),sym('^\\circ','^{\\circ}')],[sym('\\angle'),sym('\\triangle'),sym('\\parallel'),sym('\\perp'),sym('\\cong'),sym('\\sim')],[sym('\\alpha'),sym('\\beta'),sym('\\gamma'),sym('\\lambda'),sym('\\phi'),sym('\\odot')],[s('line AB','bar',1),s('vector','vec',1),sym('\\overgroup{AB}'),c('A'),c('B'),c('C')]],
 'Sets & stats':[[sym('\\cup'),sym('\\cap'),sym('\\in'),sym('\\notin'),sym('\\subset'),sym('\\subseteq')],[sym('\\emptyset'),sym('\\xi'),sym("A'"),c('{','\\{'),c('}','\\}'),c(':')],[sym('\\land'),sym('\\lor'),sym('\\neg'),sym('\\Leftrightarrow'),sym('\\forall'),sym('\\exists')],[s('x̄','bar',1),sym('\\Sigma'),sym('\\sigma'),sym('\\mu'),sym('^nC_r','{}^{n}C_{r}'),sym('^nP_r','{}^{n}P_{r}')]],
 Calculus:[[s('∫ ᵇₐ','int',2),sym('\\int'),s('Σ ᵇₐ','sum',2),s('lim','lim',1),sym('\\to'),sym('\\infty')],[sym('dx'),sym('dy'),sym('\\frac{dy}{dx}'),sym('\\frac{d}{dx}'),sym("f'(x)"),sym('f(x)')],[sym('\\partial'),sym('\\delta'),sym('e'),s('eⁿ','sup',1),sym('+c','+c'),sym('\\vec{i}')]]};
const del=()=>({label:'⌫',f:1,run:()=>act('del')});
function keys(){const kb=$('#kb');if(!kb)return;const t=['Basic','Algebra','Geometry & trig','Sets & stats','Calculus','ABC'];
 let rows;if(S.tab==='ABC'){rows=['qwertyuiop','asdfghjkl','zxcvbnm'].map(r=>[...r].map(x=>{const v=S.shift?x.toUpperCase():x;return{label:v,run:()=>{S.shift=false;act('tx',v)}}}));rows[2].unshift({label:'⇧',f:1,run:()=>{S.shift=!S.shift;keys()}});rows[2].push(del());
  const typed=x=>({label:x,run:()=>act('tx',x)});rows.unshift([...'1234567890'].map(typed));rows.push([...'.,;:?-()'].map(typed))}else rows=S.tab==='Phone'?[]:LAY[S.tab].slice();
 if(engine()==='mathlive'&&!B2())return mlBar(kb);
 if(S.tab!=='Phone')rows.push([{label:'◀',f:1,run:()=>act('left')},{label:'▲',f:1,run:()=>act('up')},{label:'▼',f:1,run:()=>act('down')},{label:'▶',f:1,run:()=>act('right')},{label:'space',run:()=>act(S.tab==='ABC'?'tx':'ch',S.tab==='ABC'?' ':'\\ ')},{label:'↵ next line',f:1,run:nextLine},...(S.tab==='ABC'?[]:[del()])]);
 const tb=(x,l=x)=>`<button class="${x===S.tab?'on':''}" data-tab="${x}">${l}</button>`;
 kb.innerHTML=`<div id="tabs"><div class="tscroll">${t.map(x=>tb(x)).join('')}</div>${B2()?'':tb('Phone','⌨ Phone')}</div>`;
 rows.forEach(r=>{const d=document.createElement('div');d.className='row';r.forEach(k=>{const b=document.createElement('button');b.className='k'+(k.f?' f':'');if(k.tex)b.innerHTML=K(k.tex);else b.textContent=k.label;b.setAttribute('aria-label',k.aria||k.label||k.tex);if(k.label==='space'||k.label==='↵ next line')b.style.flex=2.4;if(B2()&&k.code&&!NB2.can(k.code,k.arg)){b.disabled=true;b.classList.add('off');b.title='Not in the new engine yet'}hold(b,k);d.appendChild(b)});kb.appendChild(d)});
 const sc=kb.querySelector('.tscroll');sc.scrollLeft=S.tabX||0;sc.onscroll=()=>{S.tabX=sc.scrollLeft};
 kb.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>pickTab(b.dataset.tab));swipeTabs(kb,t)}
/* swipe the keys left or right to change tab (the space bar keeps its own slide, which moves the cursor) */
let SWIPED=0,swp=null;
function swipeTabs(kb,t){
 kb.onpointerdown=e=>{swp=e.target.closest('.row')&&!e.target.closest('[aria-label="space"]')?{x:e.clientX,y:e.clientY}:null};
 kb.onpointercancel=()=>{swp=null};
 kb.onpointerup=e=>{const s=swp;swp=null;if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(Math.abs(dx)<56||Math.abs(dx)<1.8*Math.abs(dy))return;
  const n=t.indexOf(S.tab)+(dx<0?1:-1);if(n<0||n>=t.length)return;
  SWIPED=Date.now();pickTab(t[n]);
  const sc=$('#kb .tscroll'),on=sc&&sc.querySelector('.on');if(on){sc.scrollLeft=on.offsetLeft-(sc.clientWidth-on.offsetWidth)/2;S.tabX=sc.scrollLeft}}}
/* with MathLive's own keyboard we only need the switch between it and the phone keyboard */
function mlBar(kb){const on=S.tab==='Phone';kb.innerHTML=`<div id="tabs"><div class="tscroll"><button class="${on?'':'on'}" data-tab="Basic">MathLive keyboard</button></div><button class="${on?'on':''}" data-tab="Phone">⌨ Phone</button></div>`;
 kb.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>pickTab(b.dataset.tab))}
function pickTab(t){const again=S.tab===t;S.tab=t;PH.up=false;if(t==='Phone'){ensure();
 /* the phone keyboard writes ordinary text, so after a MathLive note it starts a new line */
 const b=active();if(b.latex===''){delete b.latex}else if(b.latex!=null){S.kb=true;nextLine()}}
 /* a second tap on Phone brings the keyboard back if Android hid it */
 if(again&&t==='Phone')PH.ta.blur();
 keys();drawPage();fit();phoneSync();mlSync()}
let POPOFF=null;
function closePop(){const p=document.getElementById('fpop');if(p)p.remove();if(POPOFF){document.removeEventListener('pointerdown',POPOFF,true);POPOFF=null}}
/* after a choice the finger is still coming up: swallow that touch's click so it never reaches the key (or tab) underneath */
function swallow(){SWIPED=Date.now()-300;const f=e=>{e.preventDefault();e.stopPropagation()};
 ['click','pointerup','mouseup','touchend'].forEach(t=>document.addEventListener(t,f,true));
 setTimeout(()=>['click','pointerup','mouseup','touchend'].forEach(t=>document.removeEventListener(t,f,true)),150)}
function pick(o){closePop();swallow();act('s',[o.shape,2])}
function showPop(b,opts){closePop();const p=document.createElement('div');p.id='fpop';
 opts.forEach(o=>{const x=document.createElement('button');x.className='k f';x.innerHTML=K(o.tex)+`<small>${o.name}</small>`;x.setAttribute('aria-label',o.name);x._o=o;
  x.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
  x.onpointerup=e=>{e.preventDefault();e.stopPropagation();pick(o)};p.appendChild(x)});
 document.body.appendChild(p);const r=b.getBoundingClientRect(),w=p.offsetWidth;p.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2))+'px';p.style.top=(r.top-p.offsetHeight-8)+'px';
 /* a touch outside only closes the pop-up; it is not passed on to whatever is underneath */
 setTimeout(()=>{if(!document.getElementById('fpop'))return;POPOFF=e=>{if(e.target.closest&&e.target.closest('#fpop'))return;e.preventDefault();e.stopPropagation();closePop();swallow()};document.addEventListener('pointerdown',POPOFF,true)},0)}
function hold(b,k){let t,iv,pt,popped=false,sx=null,slid=false,rpt=false;const repeat=['◀','▶','▲','▼','⌫'].includes(k.label),space=k.label==='space';
 const stop=()=>{clearTimeout(t);clearInterval(iv)};
 b.onpointerdown=e=>{slid=rpt=false;popped=false;sx=e.clientX;if(k.pop&&(mlOn()||B2()))pt=setTimeout(()=>{popped=true;showPop(b,k.pop)},420);if(space)b.setPointerCapture(e.pointerId);if(repeat)t=setTimeout(()=>{rpt=true;iv=setInterval(()=>{if(!b.isConnected||!(B2()||active()))return stop();k.run()},85)},380)};
 b.onpointermove=e=>{if(!space||sx===null)return;const d=e.clientX-sx;if(Math.abs(d)>14){slid=true;sx=e.clientX;act(d<0?'left':'right')}};
 b.onpointerup=e=>{stop();clearTimeout(pt);sx=null;if(popped){const o=document.elementFromPoint(e.clientX,e.clientY),x=o&&o.closest&&o.closest('#fpop .k');if(x&&x._o){e.preventDefault();pick(x._o)}}};
 b.onpointercancel=b.onpointerleave=()=>{stop();clearTimeout(pt);sx=null};
 b.oncontextmenu=e=>e.preventDefault();
 b.onclick=()=>{if(!slid&&!rpt&&!popped&&Date.now()-SWIPED>450)k.run();slid=rpt=popped=false}}
