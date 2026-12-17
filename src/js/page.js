'use strict';
/* Drawing the page, and gestures: tap to write, hold to move, swipe, zoom. */
function drawPage(){const p=$('#page');if(!p||S.screen!=='page')return;mlKeep();ids=[];p.innerHTML=`<div class="pdate">Date: ${S.dates[S.pg]||today()}</div>`+(blocks().length?'':'<div class="empty">Tap the top space for your topic,<br>or any line to start writing.</div>');
 blocks().forEach(b=>{const d=document.createElement('div');const e=S.sel===b.id;d.className=`blk ${b.cls||''} ${e?'sel':''} ${b.root.length&&allText(b.root)?'txt':''} ${b.y<TOP?'hd':''}`;d.dataset.b=b.id;d.style.left=b.x+'px';d.style.top=b.y+'px';if(b.ink)d.style.color=b.ink;const live=e&&mlOn();if(!live)d.innerHTML=html(b);
  p.appendChild(d);if(live)mlMount(d,b)});
 layout();const a=active();
 fit();if(a&&S.menu===a.id){const ae=p.querySelector(`[data-b="${a.id}"]`);showGrip(ae)}}
function layout(){const p=$('#page');if(!p)return;
 /* 1. stand every note on its blue rule, fit wide ones, 2. keep notes from covering each other */
 ruleBusy=true;
 const all=blocks(),els=[...p.querySelectorAll('.blk')],byId=id=>all.find(b=>b.id==id);
 els.forEach(d=>{const b=byId(d.dataset.b);if(!b)return;d.classList.toggle('emp',isEmpty(b));ruleBlock(d,b);if(d._ref!=null)d.style.setProperty('--ul',(d.querySelector('.ML__mfrac,.mfrac,.ML__array,.mtable')?d.offsetHeight-2:d._ref+4)+'px');
  const w=d.offsetWidth,max=356-ML,o=d._ref!=null&&b.y>=TOP?`0 ${d._ref}px`:'';
  if(b.m){/* margin notes never cross the red line */if(w>31){d.style.transformOrigin=o;d.style.transform=`scale(${31/w})`;d.style.left='3px'}}
  else if(w>max){d.style.transformOrigin=o;d.style.transform=`scale(${max/w})`;d.style.left=ML+'px'}
  else if(d.offsetLeft+w>356)d.style.left=(356-w)+'px'});
 const a=active();if(a&&a.y>=TOP&&!isEmpty(a)){/* an empty note is only a cursor: it never pushes the writing around */const ae=p.querySelector(`[data-b="${a.id}"]`);
  if(ae){const put=(b,el)=>{el.style.top=(b.y+(el._off||0))+'px'};const l=ae.offsetLeft,r=l+ae.offsetWidth;
   const over=b=>{const el=p.querySelector(`[data-b="${b.id}"]`);return el&&el.offsetLeft<r&&el.offsetLeft+el.offsetWidth>l?el:null};
   /* a note that grew upwards (a tall fraction, a root) must not sit on the line above it */
   let need=0;all.filter(b=>b!==a&&b.y>=TOP&&b.y<a.y).forEach(b=>{const el=over(b);if(el)need=Math.max(need,ruleExt(b,el).bottom)});
   const ea=ruleExt(a,ae);if(need>ea.top){a.y=Math.min(H-32,a.y+Math.ceil((need-ea.top)/32)*32);put(a,ae)}
   let bottom=ruleExt(a,ae).bottom;
   all.filter(b=>b!==a&&b.y>=a.y&&b.y>=TOP).sort((m,n)=>m.y-n.y).forEach(b=>{const el=over(b);if(!el)return;const e=ruleExt(b,el);
    if(e.top<bottom){b.y=Math.min(H-32,bottom-32+(+el.dataset.u||1)*32);put(b,el);bottom=ruleExt(b,el).bottom}})}}
 ruleBusy=false;
 if(typeof inkSync==='function'&&INK.style==='ink')inkSync();
}
/* Delete, Duplicate and Done appear only after a press and hold, below the note or above it when there is no room */
function showGrip(node){const p=$('#page'),st=$('#stage'),g=document.createElement('div');g.className='grip';g.innerHTML='<button data-do="remove">Delete</button><button data-do="dup">Duplicate</button><button data-do="finish">Done</button>';p.appendChild(g);
 const under=node.offsetTop+node.offsetHeight+6,seen=(st.scrollTop+st.clientHeight)/scaleNow();g.style.top=(under+30>seen?Math.max(4,node.offsetTop-32):under)+'px';g.style.left=Math.max(4,Math.min(node.offsetLeft,356-g.offsetWidth))+'px'}
const scaleNow=()=>$('#stage').clientWidth/360*(S.zoom?S.z:1);
function fit(){const st=$('#stage');if(!st)return;const k=scaleNow();$('#page').style.transform=`scale(${k})`;$('#fit').style.width=360*k+'px';$('#fit').style.height=H*k+'px';const c=$('#page .blk.sel');if(c&&S.kb){const y=c.offsetTop*k;if(y>st.scrollTop+st.clientHeight-90||y<st.scrollTop)st.scrollTop=Math.max(0,y-st.clientHeight/2);if(S.zoom){const x=(c.offsetLeft+c.offsetWidth)*k;if(x>st.scrollLeft+st.clientWidth-20||c.offsetLeft*k<st.scrollLeft)st.scrollLeft=Math.max(0,x-st.clientWidth+60)}}}
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
function turn(d,from=0){leave();S.kb=false;S.menu=null;if(d>0){if(S.pg===S.pages.length-1){if(!blocks().length)return render();S.pages.push([]);S.dates.push(today())}}
 else if(S.pg===0)return render();
 book().last=S.pg+d;
 const grab=()=>{const st=$('#stage');if(!st)return null;const l=document.createElement('div');l.className='leaf';const c=st.cloneNode(true);c.removeAttribute('id');const f=c.firstElementChild;f.style.transform='';l.appendChild(c);l.dataset.top=st.scrollTop;return l};
 if(S.screen!=='page'||calm||!app.animate){S.pg+=d;render();return save()}
 drawPage();const old=grab();S.pg+=d;render();save();const neu=d<0?grab():null;const leaf=d>0?old:neu;
 if(d<0){const under=old;under.style.zIndex=4;app.appendChild(under);under.firstChild.scrollTop=under.dataset.top;setTimeout(()=>under.remove(),600)}
 app.appendChild(leaf);leaf.firstChild.scrollTop=leaf.dataset.top||0;
 const flat={transform:'perspective(1400px) rotateY(0deg)',filter:'brightness(1)'},up={transform:'perspective(1400px) rotateY(-105deg)',filter:'brightness(.6)'};
 const an=leaf.animate(d>0?[{transform:`perspective(1400px) rotateY(${-from}deg)`,filter:'brightness(1)'},up]:[up,flat],{duration:560,easing:'cubic-bezier(.35,.05,.25,1)',fill:'forwards'});an.onfinish=()=>leaf.remove()}
function bindPage(){const st=$('#stage'),p=$('#page');let down=null,drag=null,t0=null,angle=0,timer=null,pinch=null,eat=false;
 const pt=(x,y)=>{const r=p.getBoundingClientRect(),k=r.width/360;return[(x-r.left)/k,(y-r.top)/k]};
 const el=b=>p.querySelector(`[data-b="${b.id}"]`);
 const grab=(node,x,y)=>{const b=blocks().find(b=>b.id==node.dataset.b);if(!b)return;if(S.sel!==b.id)leave();S.menu=null;const[px,py]=pt(x,y);drag={b,dx:px-b.x,dy:py-b.y,x,y,moved:false};t0=null;down=null;eat=true;node.classList.add('grabbed');p.querySelector('.grip')?.remove();showGrip(node);navigator.vibrate&&navigator.vibrate(25)};
 const move=(x,y)=>{if(!drag.moved){if(Math.hypot(x-drag.x,y-drag.y)<8)return;drag.moved=true;mark();p.querySelector('.grip')?.remove()}const[px,py]=pt(x,y),b=drag.b,n=el(b);b.y=snapY(py-drag.dy);b.m=b.y>=TOP&&px-drag.dx<30;b.x=b.m?4:snapX(px-drag.dx,b.y);n.style.transform='';n.classList.toggle('hd',b.y<TOP);n.style.left=(b.m?b.x:Math.min(b.x,Math.max(b.y<TOP?8:ML,356-n.offsetWidth)))+'px';n.style.top=(b.y+(b.y>=TOP?n._off||0:0))+'px';const r=st.getBoundingClientRect();if(y>r.bottom-50)st.scrollTop+=14;else if(y<r.top+50)st.scrollTop-=14};
 const drop=()=>{const{b,moved}=drag;drag=null;el(b)?.classList.remove('grabbed');
  if(moved){S.sel=null;S.kb=false}else{/* held and let go: offer the buttons */S.sel=S.menu=b.id;cur={row:b.root,i:b.root.length}}render();save()};
 const cancel=()=>{clearTimeout(timer);timer=null};
 const two=e=>{const[a,b]=e.touches;return{d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2}};
 st.addEventListener('touchstart',e=>{cancel();if(e.touches.length===2){const m=two(e);pinch={d:m.d,z:S.zoom?S.z:1,a:pt(m.x,m.y)};t0=down=null;eat=true;return}
  eat=false;const t=e.touches[0];t0={x:t.clientX,y:t.clientY,top:st.scrollTop,dir:null};angle=0;const node=e.target.closest('.blk');if(node&&!e.target.closest('.grip'))timer=setTimeout(()=>grab(node,t.clientX,t.clientY),380)},{passive:true});
 st.addEventListener('touchmove',e=>{if(pinch&&e.touches.length===2){e.preventDefault();const m=two(e);return setZoom(pinch.z*m.d/pinch.d,m.x,m.y,pinch.a)}
  const t=e.touches[0];if(drag){e.preventDefault();return move(t.clientX,t.clientY)}if(!t0)return;const dx=t.clientX-t0.x,dy=t.clientY-t0.y;if(Math.hypot(dx,dy)>10){cancel();if(!t0.dir)t0.dir=Math.abs(dx)>Math.abs(dy)*1.3?'x':'y'}
  if(!S.zoom&&t0.dir==='x'){e.preventDefault();angle=Math.max(0,Math.min(55,-dx/4));const f=$('#fit');f.style.transformOrigin='0 50%';f.style.transform=`perspective(1400px) rotateY(${-angle}deg)`;f.style.filter=`brightness(${1-angle/220})`}},{passive:false});
 const end=e=>{cancel();if(pinch){if(e.touches.length<2){pinch=null;if(!S.zoom){S.z=1;render()}}return}if(drag)return drop();if(!t0||S.zoom){t0=null;return}const t=e.changedTouches[0],dx=t.clientX-t0.x,dy=t.clientY-t0.y,s=t0;t0=null;const f=$('#fit');f.style.transform='';f.style.filter='';if(e.type==='touchcancel')return;
  if(s.dir==='x'){if(dx<-70)turn(1,angle);else if(dx>70)turn(-1)}else if(s.dir==='y'){if(dy>60&&s.top<=2&&!S.bars){S.bars=true;render()}else if(dy<-40&&S.bars){S.bars=false;render()}}};
 st.addEventListener('touchend',end);st.addEventListener('touchcancel',end);
 st.oncontextmenu=e=>e.preventDefault();
 /* mouse: hold and drag, for testing on a computer */
 p.onpointerdown=e=>{down={x:e.clientX,y:e.clientY};if(e.pointerType==='mouse'){eat=false;const node=e.target.closest('.blk');if(node)timer=setTimeout(()=>{grab(node,e.clientX,e.clientY);p.setPointerCapture(e.pointerId)},380)}};
 p.onpointermove=e=>{if(e.pointerType!=='mouse')return;if(drag)move(e.clientX,e.clientY);else if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>10)cancel()};
 p.onpointercancel=()=>{down=null};
 p.onpointerup=e=>{if(e.pointerType==='mouse'){cancel();if(drag)return drop()}if(eat||!down||e.target.closest('.grip'))return;const moved=Math.hypot(e.clientX-down.x,e.clientY-down.y);down=null;if(moved>10)return;
  const x=e.clientX,y=e.clientY,target=e.target,now=Date.now();
  if(lastTap&&now-lastTap.t<280&&Math.hypot(x-lastTap.x,y-lastTap.y)<30){clearTimeout(lastTap.timer);lastTap=null;return zoom(x,y)}
  lastTap={t:now,x,y,timer:setTimeout(()=>{lastTap=null;if(target.isConnected)tap(target,x,y,pt(x,y))},230)}}}
let lastTap=null;
function zoom(x,y){const st=$('#stage'),r=st.getBoundingClientRect(),k=scaleNow(),px=(st.scrollLeft+x-r.left)/k,py=(st.scrollTop+y-r.top)/k;S.zoom=!S.zoom;S.z=S.zoom?1.8:1;S.bars=false;render();const s=$('#stage'),n=scaleNow();s.scrollLeft=S.zoom?px*n-s.clientWidth/2:0;s.scrollTop=py*n-(y-r.top)}
function setZoom(z,cx,cy,anchor){const st=$('#stage'),r=st.getBoundingClientRect();S.z=Math.max(1,Math.min(3,z));S.zoom=S.z>1.06;st.classList.toggle('zoom',S.zoom);fit();const k=scaleNow();st.scrollLeft=anchor[0]*k-(cx-r.left);st.scrollTop=anchor[1]*k-(cy-r.top)}
function tap(target,cx,cy,[x,y]){const el=target.closest('.blk');S.bars=false;
 /* a tap inside the MathLive field being edited moves its cursor there, without rebuilding it */
 if(el&&S.menu==null&&mlOn()&&mlReady()&&+el.dataset.b===S.sel){const i=MF.mf.getOffsetFromPoint(cx,cy);if(i>=0)MF.mf.position=i;MF.mf.focus();return mlSync()}
 /* a tap away from an open menu only closes it */
 if(S.menu!=null){S.menu=null;if(!el){if(!S.kb)S.sel=null;render();return save()}}
 if(el){const b=blocks().find(b=>b.id==el.dataset.b);if(S.sel!==b.id){leave();MF.pos=null}S.sel=b.id;if(b.latex!=null&&S.tab==='Phone')S.tab='Basic';{S.kb=true;cur={row:b.root,i:b.root.length};const a=target.closest('[data-a]');if(a){const h=holder(b.root,ids[+a.dataset.a]);if(h){const r=a.getBoundingClientRect();cur={row:h[0],i:h[1]+(cx>r.left+r.width/2?1:0)}}}}}
 else if(y<30&&x>230){return render()}
 else{leave();mark();MF.pos=null;const by=snapY(y<TOP?y-14:y),m=y>=TOP&&x<36;const b=blk(m?4:snapX(x-6,by),by,[],{ink:S.ink,m});blocks().push(b);S.sel=b.id;cur={row:b.root,i:0};S.kb=true}
 render();save()}
