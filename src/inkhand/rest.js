/* marks: rectangle in, pen strokes out */
const MARKS={
 rule:(x0,x1,y)=>[`M${x0} ${y}L${x1} ${y}`],
 radical:(x,w,top,bot)=>[`M${x+2} ${bot-42}L${x+11} ${bot-48}L${x+22} ${bot}L${x+36} ${top}L${x+w} ${top}`],
 paren:(x,top,bot,dir)=>{const h=bot-top,far=dir>0?x+18:x+2,near=dir>0?x+2:x+18;return[`M${far} ${top}C${near} ${top+h*.25} ${near} ${bot-h*.25} ${far} ${bot}`]},
 bar:(x,top,bot)=>[`M${x} ${top}L${x} ${bot}`],
 arrow:(x0,x1,y)=>[`M${x0} ${y}L${x1} ${y}`,`M${x1-12} ${y-9}L${x1} ${y}L${x1-12} ${y+9}`],
 hat:(x0,x1,y)=>[`M${x0} ${y}L${(x0+x1)/2} ${y-15}L${x1} ${y}`]};
const mark=(d,key)=>({mark:key,sk:d.map(sample)});

/* put a box at x with its baseline at y and scale s (box coordinates use baseline 100) */
function put(box,s,x,y){const f=v=>y+(v-100)*s;return{top:f(box.top),bot:f(box.bot),w:box.w*s,
 items:box.items.map(it=>({...it,x:x+it.x*s,y:f(it.y),s:it.s*s,sk:it.sk.map(k=>({len:k.len*s,pts:k.pts.map(p=>[x+p[0]*s,f(p[1]),p[2]*s])}))})),
 carets:(box.carets||[]).map(c=>({...c,x:x+c.x*s,y:f(c.y),h:c.h*s})),holes:(box.holes||[]).map(h=>({x:x+h.x*s,y:f(h.y),w:h.w*s,h:h.h*s}))}}
function join(parts,w){const o={w,top:0,bot:100,items:[],carets:[],holes:[]};for(const p of parts){o.top=Math.min(o.top,p.top);o.bot=Math.max(o.bot,p.bot);o.items.push(...p.items);o.carets.push(...(p.carets||[]));o.holes.push(...(p.holes||[]))}return o}
const own=(id,items,top,bot)=>({top,bot,items:items.map(i=>({...i,id}))});

/* space before node i, decided by both neighbours (as in printed maths) */
function gap(list,i){if(i===0)return 0;const a=list[i-1],b=list[i],k=n=>n.s?'ord':n.fn?'fn':kindOf(n.c);
 const A=k(a),B=k(b),lone=j=>{if(j===0)return true;const p=k(list[j-1]);return p==='bin'||p==='rel'||p==='open'};
 if(b.s==='sup'||b.s==='sub')return 2;
 if(B==='rel'||A==='rel')return 16;
 if(B==='bin')return lone(i)?2:12; if(A==='bin')return lone(i-1)?0:12;
 if(A==='punct')return 14; if(A==='fn')return B==='open'?0:12; if(B==='fn')return 8;
 if(a.c===' '||b.c===' ')return 0;return b.s?(b.s==='paren'?4:6):0}

/* a node is {id,c} a character, {id,fn} a function name, or {id,s,r:[rows]} a structure */
const SLOTS={frac:2,sqrt:1,nroot:2,sup:1,sub:1,paren:1,abs:1,bar:1,vec:1,hat:1,int:2,sum:2,lim:1,col:2,mat:4};
const shrink=lv=>lv===0?.72:lv===1?.82:1;   /* nested parts get smaller, but never unreadably small */
function node(n,prev,lv){
 if(n.c===' ')return{w:30,top:0,bot:100,items:[]};
 if(n.c!==undefined){const g=glyph(n.c),k=n.c==='∫'?1.15:n.c==='∑'?1.1:1,p=put(g,k,0,k===1?100:106);return{w:p.w,top:p.top,bot:p.bot,items:p.items.map(i=>({...i,id:n.id}))}}
 if(n.fn){let x=0;const ps=[];for(const c of n.fn){const g=glyph(c);ps.push(put(g,1,x,100));x+=g.w}const j=join(ps,x);j.items=j.items.map(i=>({...i,id:n.id}));return j}
 const r=i=>row(n.r[i],lv+1),flat=i=>row(n.r[i],lv),id=n.id,s=n.s;
 if(s==='frac'){const k=shrink(lv),a=r(0),b=r(1),w=Math.max(a.w,b.w)*k+24;
  const A=put(a,k,(w-a.w*k)/2,METRICS.axis-9-(a.bot-100)*k),B=put(b,k,(w-b.w*k)/2,METRICS.axis+9-(b.top-100)*k);
  return join([A,own(id,[mark(MARKS.rule(5,w-5,METRICS.axis),'rule')],METRICS.axis,METRICS.axis),B],w)}
 if(s==='sqrt'||s==='nroot'){const body=flat(s==='sqrt'?0:1),index=s==='nroot'?r(0):null,lead=index?Math.max(0,index.w*.5-8):0;
  const top=body.top-12,bot=body.bot+5,w=lead+42+body.w+10,ps=[];
  if(index)ps.push(put(index,.5,2,bot-62-(index.bot-100)*.5));
  ps.push(own(id,[mark(MARKS.radical(lead,w-lead-2,top,bot),'root')],top-2,bot),put(body,1,lead+40,100));return join(ps,w)}
 if(s==='sup'||s==='sub'){const k=.62,a=r(0),y=s==='sup'?(prev?prev.top:0)+40-(a.bot-100)*k:(prev?prev.bot:100)+20;
  const p=put(a,k,1,y);return join([p],p.w+3)}
 if(s==='paren'||s==='abs'){const a=flat(0),top=Math.min(a.top-8,-6),bot=Math.max(a.bot+4,118),side=s==='abs'?18:24,w=a.w+side*2;
  const L=s==='abs'?MARKS.bar(9,top,bot):MARKS.paren(2,top,bot,1),R=s==='abs'?MARKS.bar(w-9,top,bot):MARKS.paren(w-22,top,bot,-1);
  return join([own(id,[mark(L,'left')],top,bot),put(a,1,side,100),own(id,[mark(R,'right')],top,bot)],w)}
 if(s==='bar'||s==='vec'||s==='hat'){const a=flat(0),y=a.top-13,d=s==='bar'?MARKS.rule(4,a.w-2,y):s==='vec'?MARKS.arrow(4,a.w-2,y):MARKS.hat(5,a.w-3,y);
  return join([put(a,1,0,100),own(id,[mark(d,s)],y-16,y)],a.w)}
 if(s==='int'||s==='sum'){const c=s==='int'?'∫':'∑',g=put(glyph(c),s==='int'?1.15:1.05,0,106),k=.52,lo=r(0),hi=r(1),w=Math.max(g.w,lo.w*k,hi.w*k)+10;
  const S=put(glyph(c),s==='int'?1.15:1.05,(w-g.w)/2,106);S.items=S.items.map(i=>({...i,id}));
  return join([S,put(lo,k,(w-lo.w*k)/2,S.bot+7-(lo.top-100)*k),put(hi,k,(w-hi.w*k)/2,S.top-7-(hi.bot-100)*k)],w)}
 if(s==='lim'){const t=node({id,fn:'lim'},null,lv),a=r(0),k=.55,w=Math.max(t.w,a.w*k)+8;
  return join([put(t,1,(w-t.w)/2,100),put(a,k,(w-a.w*k)/2,t.bot+9-(a.top-100)*k)],w)}
 /* matrix and column vector */
 const cols=s==='mat'?2:1,k=.66,c=n.r.map((_,i)=>r(i)),cw=Math.max(...c.map(b=>b.w))*k+14,w=cw*cols+44;
 const up=Math.max(...c.slice(0,cols).map(b=>b.bot)),down=Math.min(...c.slice(cols).map(b=>b.top));
 const ps=c.map((b,i)=>put(b,k,22+(i%cols)*cw+(cw-b.w*k)/2,i<cols?METRICS.axis-8-(up-100)*k:METRICS.axis+8-(down-100)*k));
 const body=join(ps,w),top=body.top===0?-12:Math.min(...ps.map(p=>p.top))-6,bot=Math.max(...ps.map(p=>p.bot))+6;
 return join([own(id,[mark(MARKS.paren(2,top,bot,1),'left')],top,bot),...ps,own(id,[mark(MARKS.paren(w-22,top,bot,-1),'right')],top,bot)],w)}

/* a row of nodes inside a structure; records where the cursor can sit */
function row(list,lv){if(!list.length)return{w:34,top:10,bot:100,items:[],holes:[{x:5,y:30,w:24,h:62}],carets:[{row:list,i:0,x:17,y:30,h:66}]};
 let x=0,prev=null;const ps=[],carets=[];
 list.forEach((n,i)=>{x+=gap(list,i);carets.push({row:list,i,x:x-1,y:4,h:100});const b=node(n,prev,lv);ps.push(put(b,1,x,100));x+=b.w;if(n.s!=='sup'&&n.s!=='sub')prev=b});
 carets.push({row:list,i:list.length,x:x+1,y:4,h:100});const j=join(ps,x);j.carets.push(...carets);return j}
