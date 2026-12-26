import { readFileSync, writeFileSync } from 'node:fs';
const R='/tmp/claude-0/s/905283288481/scratchpad/try/';
const { mathify } = await import(R+'engine/mathify.js'); const { createEditor } = await import(R+'engine/editor.js'); const { freeCursor } = await import(R+'engine/doc.js'); const F = await import(R+'engine/figure.js');
(0,eval)(readFileSync('/home/user/studyfolio/docs/design/new-look-2/nb/book.js','utf8').replace('const NBSEED','globalThis.X'));
const ch=(s,m='math')=>[...s].map(v=>v===' '?{type:'space'}:{type:'char',v,mode:m});
/* ~words~ plain; [[...]] limits; everything else through mathify */
const lim=(op,u,o)=>({type:'bigop',op,under:mathify(u)||ch(u),...(o?{over:mathify(o)||ch(o)}:{})});
const nodes=t=>t.split(/(~[^~]*~|@lim\{[^}]*\}|@sum\{[^}]*\}|\$\[.*?\$\])/).flatMap(p=>{if(!p)return[];if(p[0]==='~')return ch(p.slice(1,-1),'text');if(p.startsWith('@lim'))return[lim('lim',p.slice(5,-1))];if(p.startsWith('@sum')){const[a,b]=p.slice(5,-1).split('|');return[lim('sum',a,b)]}
 if(p.startsWith('$[')){const[a,sb,sp]=p.slice(2,-2).split('|');return[{type:'paren',open:'[',close:']',body:mathify(a)||ch(a),sub:ch(sb),sup:ch(sp)}]}return mathify(p)||ch(p)});
let bad=0;export const page=(...L)=>{const e=createEditor({now:()=>0});for(const[x,l,t,look]of L){e.setCursor(freeCursor(x,96+32*(l-1)));e.paste(typeof t==='object'?[{id:'n0',type:'figure',fig:t}]:structuredClone(nodes(t)));const c=e.ed.cursor;if(look&&c.block)e.styleBlock(c.block,look)}if(e.ed.doc.order.length!==L.length){bad++;console.log('blocks',e.ed.doc.order.length,'of',L.length,L[0][2])}return e.ed.doc};
const U={under:true},BX={box:true},K={ink:'black'},Rd={ink:'red'},H={hl:'yellow'};
const calc=[[68,1,'~Quotient rule~',U],[68,3,'y = (x^2 + 1)/(x − 3)'],[68,6,'(dy)/(dx) = ((x − 3)(2x) − (x^2 + 1)(1))/((x − 3)^2)'],[68,9,'(dy)/(dx) = (x^2 − 6x − 1)/((x − 3)^2)',BX],[68,12,'~Area under the curve~',U],[68,14,'A = ∫_0^3 (x^2 + 2x) dx'],[68,17,'A = $[(x^3)/3 + x^2|0|3$]'],[68,19,'A = 9 + 9 = 18',BX]];
const more=[[68,1,'~Further maths~',U],[68,3,'@lim{x→0} (sin(x))/x = 1'],[68,6,'@sum{r = 1|n} r^2 = (n(n + 1)(2n + 1))/6'],[68,9,'(2 1; 3 4)(1 2; 0 5) = (2 9; 3 26)'],[68,12,'log_2(32) = 5'],[68,14,'x = (−b ± sqrt(b^2 − 4ac))/(2a)',H]];
let g=F.clean({...F.newApart('graph',{size:'m'}),ax:[[-3,5,1],[-5,6,1]],xn:'x',xs:['−2','−1','0','1','2','3','4'],rows:[{n:'y',v:['5','0','−3','−4','−3','0','5'],p:[[-2,5],[-1,0],[0,-3],[1,-4],[2,-3],[3,0],[4,5]],j:'curve',eq:''}]});
const graph=[[68,1,'y = x^2 − 2x − 3'],[68,3,g]];
const simple=[[68,1,'~Fractions~',U],[68,3,'3/4 + 1/2 = 3/4 + 2/4'],[68,5,'= 5/4 = 1 1/4',BX],[68,8,'~Simple equation~',U],[68,10,'5x − 7 = 18'],[68,11,'5x = 25'],[68,12,'x = 5',BX],[68,15,'~A right triangle~',U],[68,17,'c^2 = 3^2 + 4^2'],[68,18,'c = sqrt(25) = 5 cm',BX]];
const pages=[page(...calc),page(...more),page(...graph),page(...simple)],B=(id,title,cover,sub,cls,pg,paper='ruled')=>({id,title,cover,paper,leaves:40,engine:2,last:0,meta:{who:'',sub,cls,date:'25/12/2026'},pages:pg,dates:pg.map(()=>'24/12/2026'),pids:pg.map((_,i)=>String(i)),looks:{}});
const old=globalThis.X.books;const copy=(b,n,d)=>{const p=b.pages,o=[];for(let i=0;i<n;i++)o.push(structuredClone(p[i%p.length]));b.pages=o;b.pids=o.map((_,i)=>String(i));b.dates=o.map((_,i)=>d[i%d.length]);return b};
const wk=['21/12/2026','22/12/2026','22/12/2026','23/12/2026','23/12/2026','23/12/2026','24/12/2026','24/12/2026','25/12/2026','26/12/2026','26/12/2026'];
const books=[B('c1','Calculus','midnight','Mathematics','SS3',pages),...old.filter(b=>b.title!=='Quadratic equations'),B('c2','Further maths','oxblood','Mathematics','SS3',[page(...more)]),B('c3','Trigonometry','forest','Mathematics','SS2',[page([68,1,'sin^2(θ) + cos^2(θ) = 1'])]),B('c4','Vectors','marble','Mathematics','SS2',[page([68,1,'~Vectors~'])]),B('c5','Mechanics','linen','Physics','SS2',[page([68,1,'v = u + at'])]),B('c6','Electricity','adire','Physics','SS3',[page([68,1,'V = IR'])]),B('c7','Waves','pebble','Physics','SS2',[page([68,1,'v = fλ'])])];
for(const b of books)if(['Algebra','Geometry','Statistics'].includes(b.title)&&b.title!=='Algebra')copy(b,b.title==='Geometry'?9:7,wk);
writeFileSync('/tmp/claude-0/s/905283288481/scratchpad/seed.json',JSON.stringify({books,calc:calc.map(([x,l,t,k])=>k||null)}));console.log('bad',bad,'rows',JSON.stringify(g.rows).slice(0,200),pages.map(p=>p.order.length));
