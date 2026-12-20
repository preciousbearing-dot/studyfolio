'use strict';
/* ---------- keyboard ---------- */
/* press and hold the fraction key: the three ways he writes a fraction (stacked, slanted, mixed number) */
/* the keys write through the new engine's page (js/nb2.js) */
const act=(code,arg)=>{if(B2())NB2.act(code,arg)},nextLine=()=>{if(B2())NB2.nextLine()};
const FRACS=[{tex:'\\tfrac{a}{b}',shape:'frac',name:'Stacked'},{tex:'{}^{a}\\!/\\!_{b}',shape:'fracs',name:'Slanted'},{tex:'n\\,{}^{a}\\!/\\!_{b}',shape:'fracm',name:'Mixed number'}].map(o=>({...o,run:()=>act('s',[o.shape,2])}));
const c=(label,l)=>({label,code:'ch',arg:l||label,run:()=>act('ch',l||label)}), s=(label,t,n)=>({label,f:1,code:'s',arg:[t,n],run:()=>act('s',[t,n])}), sym=(show,l)=>({tex:show,code:'ch',arg:l||show,run:()=>act('ch',l||show)}), fn=n=>({label:n,code:'ch',arg:'\\'+n+' ',run:()=>act('ch','\\'+n+' ')});
const K=t=>katex.renderToString(t,{throwOnError:false,strict:false});
const pw=(label,p)=>({label,code:'sq',arg:p,run:()=>act('sq',p)});
/* press and hold: the keys related to this one (marked in its corner), so most of algebra can be written from Basic */
const LETTERS=[...'xyzabcmnkpqrtuvw'].map(x=>c(x));
const GROUPS={
 x:LETTERS,
 y:[c('y'),sym('\\theta'),sym('\\pi'),sym('\\alpha'),sym('\\beta'),sym('\\lambda'),sym('\\mu'),sym('\\Delta'),fn('sin'),fn('cos'),fn('tan'),fn('log'),fn('ln')],
 '√':[s('√','sqrt',1),{label:'∛',code:'ch',arg:'cbrt',run:()=>act('ch','cbrt')},s('ⁿ√','nroot',2)],
 'x²':[pw('x²','2'),pw('x³','3'),s('xⁿ','sup',1),pw('x⁻¹','−1'),s('xₙ','sub',1)],
 'xⁿ':[s('xⁿ','sup',1),s('xₙ','sub',1),pw('x²','2'),pw('x³','3')],
 '÷':[c('÷','\\div '),c('/'),c(':'),sym('\\%')],
 '×':[c('×','\\times '),c('·'),sym('!','!')],
 '−':[c('−','-'),c('±','\\pm '),c('∓')],
 '+':[c('+'),c('±','\\pm ')],
 '=':[c('='),sym('\\ne'),sym('\\approx'),c('≡'),c('<'),c('>'),sym('\\le'),sym('\\ge'),sym('\\Rightarrow'),sym('\\therefore'),sym('\\propto')],
 '( )':[s('( )','paren',1),c('['),c(']'),c('|')],
 '.':[c('.'),c(','),sym('^\\circ','^{\\circ}'),sym('\\%'),sym('!','!'),sym('\\infty')],
 '±':[c('±','\\pm '),c('∓')],
 ';':[c(';'),c(':'),c(','),c('?'),c('!')]};
const grouped=k=>{const g=GROUPS[k.label||k.aria];if(g&&!k.pop)k.pop=g;return k};
const nums=a=>[...a].map(n=>c(n));
const LAY={
 Basic:[[...nums('789'),c('÷','\\div '),{tex:'\\tfrac{a}{b}',aria:'a⁄b',f:1,run:()=>act('s',['frac',2]),pop:FRACS},s('√','sqrt',1)],[...nums('456'),c('×','\\times '),{label:'x²',f:1,run:()=>act('sq','2')},s('xⁿ','sup',1)],[...nums('123'),c('−','-'),s('( )','paren',1),c('=')],[c('0'),c('.'),c('x'),c('+'),c('y'),c('±','\\pm '),c(';')]],
 Algebra:[[...nums('abcnkm')],[sym('x'),sym('y'),sym('z'),s('xₙ','sub',1),s('ⁿ√','nroot',2),s('|x|','abs',1)],[c('<'),c('>'),sym('\\le'),sym('\\ge'),sym('\\ne'),sym('\\approx')],[{label:'log',code:'ch',arg:'\\log ',run:()=>act('ch','\\log ')},fn('ln'),sym('\\propto'),sym('\\therefore'),sym('\\Rightarrow'),sym('\\infty')],[s('2×2 matrix','mat',4),s('column','col',2),sym('!','!'),sym('\\%'),c(','),sym('\\Delta')]],
 'Geometry & trig':[[fn('sin'),fn('cos'),fn('tan'),sym('\\theta'),sym('\\pi'),sym('^\\circ','^{\\circ}')],[sym('\\angle'),sym('\\triangle'),sym('\\parallel'),sym('\\perp'),sym('\\cong'),sym('\\sim')],[sym('\\alpha'),sym('\\beta'),sym('\\gamma'),sym('\\lambda'),sym('\\phi'),sym('\\odot')],[s('line AB','bar',1),s('vector','vec',1),sym('\\overgroup{AB}'),c('A'),c('B'),c('C')]],
 'Sets & stats':[[sym('\\cup'),sym('\\cap'),sym('\\in'),sym('\\notin'),sym('\\subset'),sym('\\subseteq')],[sym('\\emptyset'),sym('\\xi'),sym("A'"),c('{','\\{'),c('}','\\}'),c(':')],[sym('\\land'),sym('\\lor'),sym('\\neg'),sym('\\Leftrightarrow'),sym('\\forall'),sym('\\exists')],[s('x̄','bar',1),sym('\\Sigma'),sym('\\sigma'),sym('\\mu'),sym('^nC_r','{}^{n}C_{r}'),sym('^nP_r','{}^{n}P_{r}')]],
 Calculus:[[s('∫ ᵇₐ','int',2),sym('\\int'),s('Σ ᵇₐ','sum',2),s('lim','lim',1),sym('\\to'),sym('\\infty')],[sym('dx'),sym('dy'),sym('\\frac{dy}{dx}'),sym('\\frac{d}{dx}'),sym("f'(x)"),sym('f(x)')],[sym('\\partial'),sym('\\delta'),sym('e'),s('eⁿ','sup',1),sym('+c','+c'),sym('\\vec{i}')]]};
const del=()=>({label:'⌫',f:1,run:()=>act('del')});
/* the numbering pad (spec NUM-02): shown while the cursor is in the margin, and never remembered as a tab (KEY-14).
   Hold a, b or c for the capital (Q-02). A mark is finished by . ) • a quick key or → Write (R-05) */
const mk=(x,aria)=>({label:x,aria,run:()=>NB2.margin('ch',x)}),qk=(x,aria)=>({label:x,f:1,aria,run:()=>NB2.margin('mark',x)});
const cap=x=>({...mk(x),pop:[mk(x),mk(x.toUpperCase())]});
const NUMPAD=[[qk('1.','Quick 1.'),qk('1)','Quick 1)'),qk('(a)','Quick (a)'),qk('(i)','Quick (i)'),qk('•','Quick bullet')],
 [...'12345'].map(x=>mk(x)).concat(mk('.')),[...'67890'].map(x=>mk(x)).concat(mk(')')),
 [mk('('),cap('a'),cap('b'),cap('c'),mk('i'),mk('v'),mk('x')]];
const NUMEND=()=>[{label:'▾',f:1,aria:'Close the keys',run:()=>{S.kb=false;render()}},{label:'⌫',f:1,run:()=>NB2.margin('del')},{label:'→ Write',f:1,aria:'Write',run:()=>NB2.margin('write')}];
function keys(){const kb=$('#kb');if(!kb)return;const t=['Basic','Algebra','Geometry & trig','Sets & stats','Calculus','ABC','Phone'];
 let rows;if(S.tab==='ABC'){rows=['qwertyuiop','asdfghjkl','zxcvbnm'].map(r=>[...r].map(x=>{const v=S.shift?x.toUpperCase():x;return{label:v,run:()=>{S.shift=false;act('tx',v)}}}));rows[2].unshift({label:'⇧',f:1,run:()=>{S.shift=!S.shift;keys()}});rows[2].push(del());
  const typed=x=>({label:x,run:()=>act('tx',x)});rows.unshift([...'1234567890'].map(typed));rows.push([...'.,;:?-()'].map(typed))}else if(S.tab==='Phone')rows=[];else if(S.tab==='Num')rows=NUMPAD.map(r=>r.slice());else rows=LAY[S.tab].map(r=>S.tab==='Basic'?r.map(grouped):r);
 if(S.tab==='Num')rows.push(NUMEND());else if(S.tab==='Phone')rows.push([{label:'◀',f:1,run:()=>act('left')},{label:'▶',f:1,run:()=>act('right')},{label:'↵ next line',f:1,run:nextLine},del()]);else
 rows.push([{label:'◀',f:1,run:()=>act('left')},{label:'▲',f:1,run:()=>act('up')},{label:'▼',f:1,run:()=>act('down')},{label:'▶',f:1,run:()=>act('right')},{label:'space',run:()=>act(S.tab==='ABC'?'tx':'ch',S.tab==='ABC'?' ':'\\ ')},{label:'↵ next line',f:1,run:nextLine},...(S.tab==='ABC'?[]:[del()])]);
 const tb=(x,l=x)=>`<button class="${x===S.tab?'on':''}" data-tab="${x}">${l}</button>`;
 kb.innerHTML=`<div id="tabs"><div class="tscroll">${S.tab==='Num'?tb('Num','1. Numbering'):''}${t.map(x=>tb(x)).join('')}</div></div>`;kb.classList.toggle('numpad',S.tab==='Num');
 rows.forEach(r=>{const d=document.createElement('div');d.className='row';r.forEach(k=>{const b=document.createElement('button');b.className='k'+(k.f?' f':'')+(k.pop?' more':'');if(k.tex)b.innerHTML=K(k.tex);else b.textContent=k.label;b.setAttribute('aria-label',k.aria||k.label||k.tex);if(k.label==='space'||k.label==='↵ next line'||k.label==='→ Write')b.style.flex=2.4;if(k.code&&!NB2.can(k.code,k.arg)){b.disabled=true;b.classList.add('off');b.title='Not in the new engine yet'}hold(b,k);d.appendChild(b)});kb.appendChild(d)});
 if(S.tab==='Phone')phoneOpen(kb);
 const sc=kb.querySelector('.tscroll');sc.scrollLeft=S.tabX||0;sc.onscroll=()=>{S.tabX=sc.scrollLeft};
 kb.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>pickTab(b.dataset.tab));swipeTabs(kb,t)}
/* swipe the keys left or right to change tab (the space bar keeps its own slide, which moves the cursor) */
let SWIPED=0,swp=null;
function swipeTabs(kb,t){
 kb.onpointerdown=e=>{swp=e.target.closest('.row')&&!e.target.closest('[aria-label="space"]')?{x:e.clientX,y:e.clientY}:null};
 kb.onpointercancel=()=>{swp=null};
 kb.onpointerup=e=>{const s=swp;swp=null;if(!s||S.tab==='Num')return;const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(Math.abs(dx)<56||Math.abs(dx)<1.8*Math.abs(dy))return;
  const n=t.indexOf(S.tab)+(dx<0?1:-1);if(n<0||n>=t.length)return;
  SWIPED=Date.now();pickTab(t[n]);
  const sc=$('#kb .tscroll'),on=sc&&sc.querySelector('.on');if(on){sc.scrollLeft=on.offsetLeft-(sc.clientWidth-on.offsetWidth)/2;S.tabX=sc.scrollLeft}}}
function pickTab(t){if(t==='Num')return;if(S.tab==='Num'&&window.NB2)NB2.margin('leave');S.tab=t;keys()}
let POPOFF=null;
function closePop(){const p=document.getElementById('fpop');if(p)p.remove();if(POPOFF){document.removeEventListener('pointerdown',POPOFF,true);POPOFF=null}}
/* after a choice the finger is still coming up: swallow that touch's click so it never reaches the key (or tab) underneath */
function swallow(){const T=['click','pointerup','mouseup','touchend'],f=e=>{e.preventDefault();e.stopPropagation()};
 /* ...but only that touch: the next finger down (a quick next key) goes through at once */
 const off=()=>{T.forEach(t=>document.removeEventListener(t,f,true));document.removeEventListener('pointerdown',off,true)};
 T.forEach(t=>document.addEventListener(t,f,true));document.addEventListener('pointerdown',off,true);setTimeout(off,400)}
function pick(o){closePop();swallow();o.run()}
function showPop(b,opts){closePop();const p=document.createElement('div');p.id='fpop';
 opts=opts.filter(o=>!o.code||NB2.can(o.code,o.arg));if(opts.length>6)p.classList.add('grid');
 opts.forEach(o=>{const x=document.createElement('button');x.className='k f';x.innerHTML=(o.tex?K(o.tex):'<span></span>')+(o.name?`<small>${o.name}</small>`:'');if(!o.tex)x.firstChild.textContent=o.label;x.setAttribute('aria-label',o.name||o.label||(o.code==='ch'&&NB2.chars(o.arg))||o.tex);x._o=o;
  x.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
  x.onpointerup=e=>{e.preventDefault();e.stopPropagation();pick(o)};p.appendChild(x)});
 document.body.appendChild(p);const r=b.getBoundingClientRect(),w=p.offsetWidth;p.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2))+'px';p.style.top=(r.top-p.offsetHeight-8)+'px';
 /* a touch outside only closes the pop-up; it is not passed on to whatever is underneath */
 setTimeout(()=>{if(!document.getElementById('fpop'))return;POPOFF=e=>{if(e.target.closest&&e.target.closest('#fpop'))return;e.preventDefault();e.stopPropagation();closePop();swallow()};document.addEventListener('pointerdown',POPOFF,true)},0)}
/* a key acts only when the finger came down on it (spec CUR-02): the tap that opens the keyboard must never type the key
   that appears under it (B-19). A click with no pointer (detail 0: a hardware key or the screen reader) still acts.
   A finger that lands within 80 ms of the keys appearing belongs to the opening tap (a bounce), not to a key. */
let KBOPEN=0;
function hold(b,k){let t,iv,pt,popped=false,sx=null,slid=false,rpt=false,down=false;const repeat=['◀','▶','▲','▼','⌫'].includes(k.label),space=k.label==='space';
 const stop=()=>{clearTimeout(t);clearInterval(iv)};
 b.onpointerdown=e=>{down=Date.now()-KBOPEN>250;slid=rpt=false;popped=false;sx=e.clientX;if(k.pop)pt=setTimeout(()=>{popped=true;showPop(b,k.pop)},420);if(space)b.setPointerCapture(e.pointerId);if(repeat)t=setTimeout(()=>{rpt=true;iv=setInterval(()=>{if(!b.isConnected||!B2())return stop();k.run()},85)},380)};
 b.onpointermove=e=>{if(!space||sx===null)return;const d=e.clientX-sx;if(Math.abs(d)>14){slid=true;sx=e.clientX;act(d<0?'left':'right')}};
 b.onpointerup=e=>{stop();clearTimeout(pt);sx=null;if(popped){const o=document.elementFromPoint(e.clientX,e.clientY),x=o&&o.closest&&o.closest('#fpop .k');if(x&&x._o){e.preventDefault();pick(x._o)}}};
 b.onpointercancel=b.onpointerleave=()=>{stop();clearTimeout(pt);sx=null};
 b.oncontextmenu=e=>e.preventDefault();
 b.onclick=e=>{if((down||e.detail===0)&&!slid&&!rpt&&!popped&&Date.now()-SWIPED>450){TIMING.mark(e);k.run()}slid=rpt=popped=down=false}}

/* ---------- the Phone tab: his own Android keyboard (with its autocorrect and word suggestions) writes into the note ----------
   A hidden text box holds what the phone keyboard writes. Each change is compared with the last one: letters removed become
   backspaces, letters added are typed into the note as text, a new line is the next line. It starts with one space, so a
   backspace on an empty box still reaches us. Moving the cursor on the page starts it afresh. */
const PH={ta:null,prev:' '};
function phoneOpen(kb){const ta=document.createElement('textarea');ta.id='phonein';
 Object.assign(ta,{value:' ',spellcheck:true});ta.setAttribute('autocapitalize','sentences');ta.setAttribute('autocorrect','on');ta.setAttribute('autocomplete','off');ta.setAttribute('aria-label','Type with the phone keyboard');
 kb.insertBefore(ta,kb.children[1]||null);
 const hint=document.createElement('p');hint.className='phint';hint.innerHTML='Writing with your phone keyboard. <button type="button">Show it</button>';kb.insertBefore(hint,ta.nextSibling);
 hint.querySelector('button').onclick=()=>ta.focus();
 PH.ta=ta;PH.prev=' ';ta.addEventListener('input',phoneInput);
 ta.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();nextLine();phoneReset()}});
 setTimeout(()=>{if(ta.isConnected){ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length)}},0)}
function phoneInput(){const ta=PH.ta;if(!ta)return;const cur=ta.value,prev=PH.prev;
 let p=0;while(p<cur.length&&p<prev.length&&cur[p]===prev[p])p++;
 const gone=prev.length-p,added=cur.slice(p);
 for(let i=0;i<gone;i++)act('del');
 let line=false;for(const ch of added){if(ch==='\n'){nextLine();line=true;continue}act('tx',ch)}
 if(line||!cur.length)return phoneReset();       /* a new line, or the space at the front was taken: start afresh */
 PH.prev=cur}
/* the cursor moved on the page: what the box holds no longer matches what is around the cursor */
function phoneReset(){if(PH.ta&&PH.ta.isConnected){PH.ta.value=' ';PH.prev=' ';PH.ta.setSelectionRange(1,1)}}
function kbOpened(){KBOPEN=Date.now()}   /* nb2.js: the keyboard is about to appear under the finger */
