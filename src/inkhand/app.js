'use strict';
/* ---------- page, editing and animation. The model is the truth; animation only decides how much is visible ---------- */
const $=s=>document.querySelector(s);
const page=$('#page'),ink=$('#ink'),live=$('#live'),hand=$('#hand'),gi=ink.getContext('2d'),gl=live.getContext('2d');
const art=new Image();art.alt='';hand.append(art);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const SET={style:'ink',skin:'elegant',hand:reduced?0:1,size:.095,left:0,rate:1};
function dress(){const k=SKINS[SET.skin],z=SET.size*k.k;art.src=k.src;art.style.width=k.w*z+'px';art.style.left=-k.x*z+'px';art.style.top=-k.y*z+'px';art.toggleAttribute('data-line',SET.skin==='line')}

const SC=.34,RULE=58,X0=44,FIRST=100;
let W=0,HT=0,css={},L=null,scroll=0;
let root=[],cur={row:root,i:0},undo=[],redo=[],nextId=1;
const pending=new Set(),queue=[];let job=null,pen={x:60,y:80},alpha=0,tilt=0,idleAt=0,raf=0,lastKey=0,interval=600,lag=0,frames=[],lastFrame=0;

/* ----- layout of the whole page: lines sit on the ruled lines and tall maths gets more room ----- */
function rnd(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function wobble(it){if(it.mark)return it;const r=rnd((it.id*7919+Math.round(it.x))%2147483646+1),a=(r()-.5)*.045,k=.98+r()*.04,c=Math.cos(a)*k,s=Math.sin(a)*k,cx=it.x,cy=it.y-45*it.s,dy=(r()-.5)*2.2*it.s;
 return{...it,sk:it.sk.map(q=>({len:q.len*k,pts:q.pts.map(p=>[cx+(p[0]-cx)*c-(p[1]-cy)*s,cy+dy+(p[0]-cx)*s+(p[1]-cy)*c,p[2]*k])}))}}
function layoutPage(){const max=(W-X0-12)/SC,lines=[[]];let x=0,prev=null;
 root.forEach((n,i)=>{if(n.c==='\n'){lines[lines.length-1].push({n,i,x,b:{w:0,top:0,bot:100,items:[]}});lines.push([]);x=0;prev=null;return}
  const g=gap(root,i),b=node(n,prev,0);if(x+g+b.w>max&&x>0){const was=lines[lines.length-1];let j=was.length-1;while(j>=0&&was[j].n.c!==' ')j--;
   /* wrap whole words: carry the unfinished word down with the new character */
   if(j>=0&&n.c!==' '&&was.slice(j+1).every(e=>e.n.c!==undefined&&kindOf(e.n.c)==='ord')&&kindOf(n.c||'=')==='ord'){const tail=was.splice(j+1),off=tail.length?tail[0].x:x+g;tail.forEach(e=>e.x-=off);lines.push(tail);x=tail.length?x-off+g:0}
   else{lines.push([]);x=0}}else x+=g;
  lines[lines.length-1].push({n,i,x,b});x+=b.w;if(n.s!=='sup'&&n.s!=='sub')prev=b});
 const out={items:[],carets:[],holes:[],byId:{}};let base=FIRST,below=0,after={x:0,base:FIRST};
 lines.forEach((line,li)=>{const top=Math.min(0,...line.map(e=>e.b.top)),bot=Math.max(100,...line.map(e=>e.b.bot));
  if(li)base+=RULE*Math.max(1,Math.ceil((below+(100-top)*SC+3)/RULE));below=(bot-100)*SC;
  const px=v=>X0+v*SC,py=v=>base+(v-100)*SC;
  const conv=(c,x)=>({...c,x:px(x+c.x),y:py(c.y),h:c.h*SC});
  line.forEach(e=>{const p=put(e.b,1,e.x,100);
   for(const it of p.items){const q=wobble({...it,x:px(it.x),y:py(it.y),sk:it.sk.map(k=>({len:k.len*SC,pts:k.pts.map(t=>[px(t[0]),py(t[1]),t[2]*SC])}))});out.items.push(q);(out.byId[q.id]=out.byId[q.id]||[]).push(q)}
   for(const c of p.carets)out.carets.push(conv(c,0));
   for(const h of p.holes)out.holes.push({x:px(h.x),y:py(h.y),w:h.w*SC,h:h.h*SC});
   out.carets.push({row:root,i:e.i,x:px(e.x)-1,y:py(4),h:100*SC,base});
   after=e.n.c==='\n'?{x:0,base:null}:{x:e.x+e.b.w,base}});
  if(after.base===null&&li===lines.length-1)after={x:0,base};
 });
 out.carets.push({row:root,i:root.length,x:X0+after.x*SC+1,y:(after.base||base)+(4-100)*SC,h:100*SC});
 return out}
const caretNow=()=>{const m=L.carets.filter(c=>c.row===cur.row&&c.i===cur.i);return m[m.length-1]||L.carets[L.carets.length-1]};

/* ----- drawing ----- */
function theme(){const s=getComputedStyle(document.documentElement);for(const k of['rule','margin','ink','accent','muted'])css[k]=s.getPropertyValue('--'+k).trim()}
function size(){const r=page.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2.5);W=r.width;HT=r.height;for(const c of[ink,live]){c.width=W*d;c.height=HT*d;c.getContext('2d').setTransform(d,0,0,d,0,0)}draw()}
function line(g,pts,upTo,width,dy){g.beginPath();let last=pts[0];g.moveTo(last[0],last[1]-dy);
 for(let i=1;i<pts.length;i++){let p=pts[i];if(p[2]>upTo){const a=pts[i-1],t=(upTo-a[2])/((p[2]-a[2])||1);p=[a[0]+(p[0]-a[0])*t,a[1]+(p[1]-a[1])*t];g.lineTo(p[0],p[1]-dy);last=p;break}g.lineTo(p[0],p[1]-dy);last=p}
 g.strokeStyle=css.ink;g.lineWidth=width;g.lineCap=g.lineJoin='round';g.stroke();return[last[0],last[1]-dy]}
const weight=it=>2.15*Math.max(.78,Math.sqrt(it.mark?1:it.s));
function paint(g,it,dy){if(SET.style==='std'&&it.ch){g.fillStyle=css.ink;g.font=`400 ${35*it.s}px system-ui,Roboto,sans-serif`;g.textAlign='center';g.textBaseline='alphabetic';g.fillText(it.ch,it.x,it.y-dy);return}
 for(const s of it.sk)line(g,s.pts,s.len,weight(it),dy)}
function draw(){L=layoutPage();const c=caretNow();
 /* keep the cursor high enough that the hand has room underneath */
 const low=c.y+c.h-scroll;if(low>HT-70)scroll+=low-(HT-70);if(c.y-scroll<30)scroll=Math.max(0,c.y-30);scroll=Math.ceil(scroll/RULE)*RULE;
 gi.clearRect(0,0,W,HT);gi.fillStyle=css.rule;for(let y=(FIRST+4-scroll%RULE)%RULE;y<HT;y+=RULE)gi.fillRect(0,y,W,1);gi.fillStyle=css.margin;gi.fillRect(X0-12,0,1,HT);
 gi.strokeStyle=css.muted;gi.lineWidth=1;gi.setLineDash([3,3]);for(const h of L.holes)gi.strokeRect(h.x,h.y-scroll,h.w,h.h);gi.setLineDash([]);
 for(const it of L.items)if(!pending.has(it.id))paint(gi,it,scroll);
 gi.fillStyle=css.accent;gi.fillRect(c.x-.5,c.y-scroll,2,c.h);wake()}

/* ----- animation controller ----- */
function begin(id){const items=L.byId[id];if(!items){pending.delete(id);return null}
 const sk=items.flatMap(i=>i.sk);if(!sk.length){commit(id);return null}
 const len=sk.reduce((a,s)=>a+s.len,0),natural=170+len/SC*1.4;
 let dur=Math.max(90,Math.min(natural,interval*.8))/(1+queue.length*.9)/SET.rate;
 /* moving and lifting the pen come out of the same time budget, so the pen cannot drift behind the typing */
 const travel=alpha<.05?0:Math.min(130,dur*.22),hop=Math.min(70,dur*.1),inkMs=Math.max(dur*.5,dur-travel-hop*(sk.length-1));
 const parts=[];sk.forEach((s,k)=>{const h=k?hop:travel;if(h)parts.push({up:1,k,ms:h});parts.push({k,ms:Math.max(22,inkMs*s.len/len)})});
 return{id,parts,n:sk.length,p:0,t0:0,from:[pen.x,pen.y+scroll]}}
function commit(id){if(pending.delete(id))draw()}
function flush(){job=null;queue.length=0;if(pending.size){pending.clear();draw()}gl.clearRect(0,0,W,HT)}
function hideHand(){alpha=0;hand.style.opacity=0}
function wake(){if(!raf)raf=requestAnimationFrame(frame)}
const ease=t=>.55*t+.45*t*t*(3-2*t);
function frame(now){raf=0;const dt=lastFrame?Math.min(50,now-lastFrame):16;lastFrame=now;
 while(!job&&queue.length){const q=queue.shift();job=begin(q.id);if(job){job.key=q.key}}
 gl.clearRect(0,0,W,HT);let lift=0,cx=pen.x,cy=pen.y;
 if(job){/* geometry is read from the current layout every frame, so ink follows when maths re-centres */
  const items=L.byId[job.id],strokes=items&&items.flatMap(i=>i.sk.map(s=>({s,i})));
  if(!strokes||strokes.length!==job.n){pending.delete(job.id);job=null;draw()}
  else{if(!job.t0){job.t0=now;if(job.key)lag=Math.round(now-job.key)}
   frames.push(dt);if(frames.length>90)frames.shift();
   let part=job.parts[job.p],t=(now-job.t0)/part.ms;
   while(part&&t>=1){const over=now-job.t0-part.ms;job.t0=now-over;part=job.parts[++job.p];t=part?over/part.ms:0}
   const upto=part?part.k:strokes.length;
   for(let k=0;k<upto;k++){const q=strokes[k];line(gl,q.s.pts,q.s.len,weight(q.i),scroll)}
   const owner=strokes[Math.min(upto,strokes.length-1)];if(!owner.i.mark){cx=owner.i.x;cy=owner.i.y-scroll-17*owner.i.s}
   if(part&&part.up){const e=t*t*(3-2*t),a=part.k?strokes[part.k-1].s.pts.at(-1):job.from,b=strokes[part.k].s.pts[0];lift=Math.sin(Math.PI*t);pen={x:a[0]+(b[0]-a[0])*e,y:a[1]+(b[1]-a[1])*e-scroll}}
   else if(part){const q=strokes[part.k],end=line(gl,q.s.pts,q.s.len*ease(t),weight(q.i),scroll);pen={x:end[0],y:end[1]}}
   else{const end=strokes.at(-1).s.pts.at(-1);pen={x:end[0],y:end[1]-scroll};const id=job.id;job=null;gl.clearRect(0,0,W,HT);commit(id);idleAt=now}
   alpha=Math.min(1,alpha+dt/90)}}
 else if(alpha>0&&now-idleAt>850)alpha=Math.max(0,alpha-dt/380);
 if(SET.hand&&SET.style==='ink'){const rest=job?0:Math.min(1,Math.max(0,(now-idleAt-850)/380));
  const aim=job?Math.max(-4,Math.min(4,(pen.x-cx)*.28-(pen.y-cy)*.07)):0;tilt+=(aim-tilt)*Math.min(1,dt/70);
  hand.style.opacity=alpha;hand.style.transform=`translate3d(${pen.x+lift*3+rest*10}px,${pen.y-lift*6+rest*8}px,0) scale(${SET.left?-1:1},1) rotate(${tilt}deg)`}else hand.style.opacity=0;
 if(job||queue.length||alpha>0)wake();else{lastFrame=0;meter()}
 if(job&&now-(frame.m||0)>250){frame.m=now;meter()}pump(now)}
function meter(){if(!frames.length)return;const f=frames.reduce((a,b)=>a+b,0)/frames.length;$('#meter').textContent=`key to ink ${lag} ms · ${Math.round(1000/f)} fps`}
function pace(){$('#pace').textContent=interval>700?'Pace: deliberate':interval>300?'Pace: smooth':interval>140?'Pace: quick':'Pace: keeping up'}

/* ----- editing: always immediate, never waits for the pen ----- */
function positions(list,out=[]){for(let i=0;i<=list.length;i++){out.push([list,i]);const n=list[i];if(n&&n.s)n.r.forEach(r=>positions(r,out))}return out}
const where=()=>positions(root).findIndex(p=>p[0]===cur.row&&p[1]===cur.i);
const snap=()=>({d:JSON.stringify(root),c:where()});
function restore(v){root=JSON.parse(v.d);const p=positions(root)[v.c]||[root,root.length];cur={row:p[0],i:p[1]}}
function record(){undo.push(snap());if(undo.length>200)undo.shift();redo=[]}
function animate(id){if(reduced||SET.style!=='ink')return;pending.add(id);queue.push({id,key:performance.now()});
 /* never build a backlog: keep only the newest waiting, ink the rest at once */
 while(queue.length>2)pending.delete(queue.shift().id);
 if(job&&queue.length>1){pending.delete(job.id);job=null}}
function insert(what,quiet){const t=performance.now();if(!quiet){if(lastKey&&!demo.q){const g=t-lastKey;interval=g>1600?600:interval*.4+g*.6}lastKey=t;pace()}
 const n={id:nextId++};
 if(Array.isArray(what)){n.s=what[0];n.r=Array.from({length:SLOTS[n.s]},()=>[])}else if(what.fn)n.fn=what.fn;else n.c=what;
 record();cur.row.splice(cur.i,0,n);
 if(n.s)cur={row:n.r[0],i:0};else cur={row:cur.row,i:cur.i+1};
 if(!quiet&&n.c!==' '&&n.c!=='\n')animate(n.id);draw()}
function remove(){const q=cur.row[cur.i-1];
 if(q){if(q.s&&q.r.some(r=>r.length)){const r=q.r[q.r.length-1];cur={row:r,i:r.length};return draw()}record();cur.row.splice(--cur.i,1);pending.delete(q.id)}
 else{const up=positions(root).find(([r,i])=>r[i]&&r[i].s&&r[i].r.includes(cur.row));if(!up)return;const[r,i]=up;
  const k=r[i].r.indexOf(cur.row);
  /* backspace walks back box by box; an empty structure is removed */
  if(!r[i].r.some(x=>x.length)){record();pending.delete(r[i].id);r.splice(i,1);cur={row:r,i}}else if(k>0){const t=r[i].r[k-1];cur={row:t,i:t.length}}else cur={row:r,i}}
 draw()}
function history(from,to){if(!from.length)return;flush();hideHand();to.push(snap());restore(from.pop());draw()}
function act(a){if(a==='del'){if(job){const n=cur.row[cur.i-1];if(n&&n.id===job.id)job=null}remove();if(!job)hideHand()}
 else if(a==='undo')history(undo,redo);else if(a==='redo')history(redo,undo);
 else if(a==='left'||a==='right'){flush();hideHand();const p=positions(root),k=p[where()+(a==='left'?-1:1)];if(k)cur={row:k[0],i:k[1]};draw()}
 else if(a==='nl'){while(cur.row!==root){const k=positions(root)[where()+1];cur={row:k[0],i:k[1]}}insert('\n')}
 else if(a==='sp')insert(' ');
 else if(a==='clear'){flush();hideHand();record();root=[];cur={row:root,i:0};scroll=0;draw()}
 else insert(a)}
/* a key is a list of steps: a character, {fn}, a structure ['frac'], or '>' to step to the next box */
function step(s,quiet){if(s==='>'){const k=positions(root)[where()+1];if(k)cur={row:k[0],i:k[1]};draw()}else if(s==='\n')act('nl');else insert(s,quiet)}
function press(steps){stopDemo();steps.forEach((s,i)=>step(s,steps.length>1&&i>0&&s!==steps[0]&&!Array.isArray(s)&&steps.length>3))}

/* ----- demos: each step waits for the pen unless a fixed rhythm is asked for ----- */
function demo(){}
const S2=['sup'],typed=t=>[...t];
const EXPR=[
 ...typed('x='),['frac'],...typed('−b±'),['sqrt'],'b',S2,'2','>',...typed('−4ac'),'>','>',...typed('2a'),'>','\n',
 {fn:'sin'},S2,'2','>','θ','+',{fn:'cos'},S2,'2','>','θ','=','1','\n',
 ['int'],'0','>','1','>','x',S2,'2','>',...typed('dx='),['frac'],'1','>','3','>','\n',
 ['sqrt'],['frac'],...typed('x+1'),'>',['frac'],'1','>','y','>','>','>','+',['paren'],...typed('a−b'),'>',S2,'3','>','\n',
 ['sum'],'i','=','1','>','n','>','i','=',['frac'],'n',['paren'],...typed('n+1'),'>','>','2','>'];
const DEMOS={digits:typed('0123456789'),
 letters:[...typed('The quick brown fox jumps over the lazy dog.'),'\n',...typed('SPHINX OF BLACK QUARTZ, JUDGE MY VOW')],
 symbols:[...typed('+−×÷±=≠≈≤≥<>∝∴∵'),'\n',...typed('∞°∠△∥⊥≅∼⊙→⇒⇔'),'\n',...typed('∪∩∈∉⊂⊆∅∀∃¬∧∨'),'\n',...typed('αβγδθλμπσφω∂∫∑Δ₦%')],
 expr:EXPR,fast:typed('3x+2y=14.∴y=7−1.5x')};
function stopDemo(){demo.q=null;clearTimeout(demo.t)}
function start(k){stopDemo();flush();hideHand();root=[];cur={row:root,i:0};undo=[];redo=[];scroll=0;draw();
 demo.q=DEMOS[k].slice();demo.at=0;demo.gap=k==='fast'?170:0;interval=k==='fast'?170:620;lastKey=0;if(demo.gap)tick();else wake()}
function tick(){if(!demo.q||!demo.q.length)return stopDemo();step(demo.q.shift());demo.t=setTimeout(tick,demo.gap)}
function pump(now){if(!demo.q||demo.gap)return;if(job||queue.length){demo.at=0;return wake()}
 if(!demo.at)demo.at=now+45;if(now>=demo.at){demo.at=0;if(!demo.q.length)return stopDemo();step(demo.q.shift())}wake()}

/* ----- interface ----- */
const K={'a⁄b':[['frac']],'√':[['sqrt']],'x²':[S2,'2','>'],'xⁿ':[S2],'()':[['paren']],'xₙ':[['sub']],'ⁿ√':[['nroot']],'|x|':[['abs']],
 log:[{fn:'log'}],ln:[{fn:'ln'}],sin:[{fn:'sin'}],cos:[{fn:'cos'}],tan:[{fn:'tan'}],matrix:[['mat']],column:[['col']],lineAB:[['bar']],vector:[['vec']],'AB^':[['hat']],'x̄':[['bar'],'x','>'],
 nCr:[S2,'n','>','C',['sub'],'r','>'],nPr:[S2,'n','>','P',['sub'],'r','>'],'∫ᵇₐ':[['int']],'Σᵇₐ':[['sum']],lim:[['lim']],dx:['d','x'],dy:['d','y'],
 'dy/dx':[['frac'],'d','y','>','d','x','>'],'d/dx':[['frac'],'d','>','d','x','>'],'f′(x)':['f','′','(','x',')'],'f(x)':['f','(','x',')'],'eⁿ':['e',S2],'+c':['+','c'],'i→':[['vec'],'i','>'],'A′':['A','′'],'Σ':['∑']};
const TABS={
 Basic:['7 8 9 ÷ a⁄b √','4 5 6 × x² xⁿ','1 2 3 − () =','0 . x + y ±'],
 Algebra:['a b c n k m','x y z xₙ ⁿ√ |x|','< > ≤ ≥ ≠ ≈','log ln ∝ ∴ ⇒ ∞','matrix column ! % , Δ'],
 Geometry:['sin cos tan θ π °','∠ △ ∥ ⊥ ≅ ∼','α β γ λ φ ⊙','lineAB vector AB^ A B C'],
 Sets:['∪ ∩ ∈ ∉ ⊂ ⊆','∅ ξ A′ { } :','∧ ∨ ¬ ⇔ ∀ ∃','x̄ Σ σ μ nCr nPr'],
 Calculus:['∫ᵇₐ ∫ Σᵇₐ lim → ∞','dx dy dy/dx d/dx f′(x) f(x)','∂ δ e eⁿ +c i→'],
 ABC:['1 2 3 4 5 6 7 8 9 0','q w e r t y u i o p','a s d f g h j k l','⇧ z x c v b n m',". , : ? - ( ) ' !"],
 More:['; " _ [ ] / \\ | @','# $ & * ^ ~ ` ₦ £','€ ¢ ≡ ∓ ⇐ ← ↔ ↑ ↓','∵ ⊃ ⊇ ∇ ∘ · … √ ∑','ℕ ℤ ℚ ℝ ε ζ η ι κ','ν ρ τ υ χ ψ ω Γ Θ','Λ Ξ Π Φ Ψ Ω']};
let tab='Basic',shiftOn=false;
function button(label,aria,fn,cls){const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-label',aria);if(cls)b.className=cls;
 b.addEventListener('pointerdown',e=>{e.preventDefault();fn()});b.addEventListener('click',e=>{if(e.detail===0)fn()});return b}
function keys(){const pad=$('#pad'),bar=$('#tabs');pad.textContent='';bar.textContent='';
 for(const t in TABS){const b=button(t,t+' keys',()=>{tab=t;keys()});b.setAttribute('aria-pressed',t===tab);bar.append(b)}
 const rows=TABS[tab];for(let r=0;r<Math.max(4,rows.length);r++){const d=document.createElement('div');d.className='row';
  for(let k of (rows[r]||'').split(' ').filter(Boolean)){
   if(k==='⇧'){const b=button('⇧','Capital letters',()=>{shiftOn=!shiftOn;keys()});b.setAttribute('aria-pressed',shiftOn);d.append(b);continue}
   const v=shiftOn&&tab==='ABC'&&/^[a-z]$/.test(k)?k.toUpperCase():k,label={lineAB:'A̅B̅','()':'( )',vector:'a⃗','AB^':'ÂB',matrix:'[ ]₂',column:'( )↕'}[v]||v;
   d.append(button(label,v,()=>{press(K[v]||[v]);if(shiftOn){shiftOn=false;keys()}},label.length>3?'s':''))}
  pad.append(d)}
 const d=document.createElement('div');d.className='row';
 for(const[a,l,n]of[['undo','↶','Undo'],['redo','↷','Redo'],['left','◀','Move left'],['right','▶','Move right'],['sp','space','Space'],['nl','↵','New line'],['del','⌫','Delete']])d.append(button(l,n,()=>{stopDemo();act(a)},a==='sp'?'s wide':''));
 pad.append(d)}
addEventListener('keydown',e=>{if(!$('#sheet').hidden||e.metaKey||e.ctrlKey)return;const m={Backspace:'del',ArrowLeft:'left',ArrowRight:'right',Enter:'nl',' ':'sp'}[e.key]||(e.key.length===1?e.key:null);if(m&&!(e.target.tagName==='BUTTON'&&(e.key==='Enter'||e.key===' '))){e.preventDefault();stopDemo();act(m)}});
page.addEventListener('pointerdown',e=>{stopDemo();flush();hideHand();const r=page.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top+scroll;let best=null,d=1e9;
 for(const c of L.carets){const dy=y<c.y?c.y-y:y>c.y+c.h?y-c.y-c.h:0,q=dy*5+Math.abs(c.x-x)+c.h*.02;if(q<d){d=q;best=c}}if(best)cur={row:best.row,i:best.i};draw()});
document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>start(b.dataset.demo));
$('#clear').onclick=()=>{stopDemo();act('clear')};
function style(s){flush();hideHand();SET.style=s;$('#mInk').setAttribute('aria-pressed',s==='ink');$('#mStd').setAttribute('aria-pressed',s==='std');draw()}
$('#mInk').onclick=()=>style('ink');$('#mStd').onclick=()=>style('std');
for(const[id,k]of Object.entries(SKINS)){const b=document.createElement('button'),im=new Image();b.dataset.skin=id;im.src=k.src;im.alt='';if(id==='line')im.dataset.line='';
 b.append(im,k.label);b.onclick=()=>{SET.skin=id;keep();dress();marks();hideHand()};$('#skins').append(b)}
/* the practice page never changes how the notebook is written: the style kept is the one the app already has */
function appStyle(){try{const r=JSON.parse(localStorage.getItem('inkhand'));return r&&r.style==='ink'?'ink':'std'}catch(e){return'std'}}
function keep(){try{localStorage.setItem('inkhand',JSON.stringify({style:appStyle(),skin:SET.skin,size:SET.size,hand:SET.hand,left:SET.left,rate:SET.rate}))}catch(e){}}
try{const v=JSON.parse(localStorage.getItem('inkhand'));if(v&&SKINS[v.skin]){SET.skin=v.skin;SET.size=+v.size||SET.size;if(v.hand!=null&&!reduced)SET.hand=+v.hand;SET.left=+v.left||0;SET.rate=+v.rate||1;}}catch(e){}
$('#mInk').setAttribute('aria-pressed',SET.style==='ink');$('#mStd').setAttribute('aria-pressed',SET.style==='std');
function marks(){document.querySelectorAll('#skins button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.skin===SET.skin));document.querySelectorAll('[data-set]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.v===SET[b.dataset.set]))}
document.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{SET[b.dataset.set]=+b.dataset.v;keep();dress();marks();hideHand()});
/* the library: every character with where each stroke starts; tap one to watch it written */
function library(){const g=$('#library');if(g.childElementCount)return;const groups={Digits:'0123456789','Small letters':'abcdefghijklmnopqrstuvwxyz',Capitals:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'};
 const used=new Set(Object.values(groups).join(''));const rest=Object.keys(STROKES).filter(c=>!used.has(c));
 groups['Greek']=rest.filter(c=>/[α-ωΓ-Ω]/.test(c)).join('');groups['Maths and punctuation']=rest.filter(c=>!/[α-ωΓ-Ω]/.test(c)).join('');
 for(const[name,set]of Object.entries(groups)){const h=document.createElement('label');h.textContent=name;const grid=document.createElement('div');grid.className='grid';g.append(h,grid);
  for(const c of set){const b=document.createElement('button'),v=document.createElement('canvas'),q=glyph(c),k=.52;b.setAttribute('aria-label','Write '+c);v.width=120;v.height=150;b.append(v);grid.append(b);
   const x=v.getContext('2d');x.setTransform(k,0,0,k,60-q.w*k/2*1,24);
   for(const[j,s]of q.items[0].sk.entries()){line(x,s.pts,s.len,4,0);const[a,d]=s.pts[0];x.fillStyle=css.accent;x.beginPath();x.arc(a,d,5,0,7);x.fill();if(q.items[0].sk.length>1){x.font='600 17px system-ui';x.fillText(j+1,a+7,d-5)}}
   b.onclick=()=>{$('#sheet').hidden=true;draw();setTimeout(()=>press([c]),120)}}}}
$('#opt').onclick=()=>{stopDemo();flush();hideHand();$('#sheet').hidden=false;marks();library()};
$('#close').onclick=()=>{$('#sheet').hidden=true;draw()};
/* the app's Back button asks this page first: true means it closed the options sheet */
window.ihBack=()=>{if($('#sheet').hidden)return false;$('#close').click();return true};
function retheme(){theme();$('#library').textContent='';draw()}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',retheme);
new MutationObserver(retheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
keys();dress();theme();new ResizeObserver(()=>{flush();size()}).observe(page);size();
/* show it working straight away */
setTimeout(()=>{if(!root.length)start('expr')},600);
