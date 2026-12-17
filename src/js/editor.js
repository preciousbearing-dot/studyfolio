'use strict';
/* Structured maths editor: cursor, LaTeX output, edits. */
/* rows in reading order, for cursor movement */
function positions(row,out=[]){for(let i=0;i<=row.length;i++){out.push([row,i]);const a=row[i];if(a&&a.s)a.r.forEach(r=>positions(r,out))}return out}
function parentOf(root,row){for(const a of root){if(a.s){if(a.r.includes(row))return{atom:a};for(const r of a.r){const p=parentOf(r,row);if(p)return p}}}return null}
function holder(row,atom){const i=row.indexOf(atom);if(i>=0)return[row,i];for(const a of row)if(a.s)for(const r of a.r){const h=holder(r,atom);if(h)return h}return null}
/* ---------- latex ---------- */
/* anything the phone keyboard can type must show as itself */
const texChar=t=>({'\\':'\\textbackslash{}','^':'\\textasciicircum{}','~':'\\textasciitilde{}'})[t]||t.replace(/[{}$&#_%]/g,'\\$&');
/* two powers (or two subscripts) in a row need an empty base between them, or the whole line fails */
const script=a=>!!a&&(a.s==='sup'||a.s==='sub');
function repeated(row,i){for(let j=i-1;script(row[j]);j--)if(row[j].s===row[i].s)return true;return false}
let ids=[];
function tex(row,edit,inner,plain){let o='';row.forEach((a,i)=>{if(edit&&cur.row===row&&cur.i===i)o+='\\htmlClass{caret}{\\phantom{|}}';let s;
 if(a.s){const r=a.r.map(x=>tex(x,edit,true,plain));s={frac:`\\frac{${r[0]}}{${r[1]}}`,sqrt:`\\sqrt{${r[0]}}`,nroot:`\\sqrt[${r[0]}]{${r[1]}}`,sup:`{}^{${r[0]}}`,sub:`{}_{${r[0]}}`,paren:`\\left(${r[0]}\\right)`,abs:`\\left|${r[0]}\\right|`,vec:`\\overrightarrow{${r[0]}}`,bar:`\\overline{${r[0]}}`,col:`\\begin{pmatrix}${r[0]}\\\\${r[1]}\\end{pmatrix}`,mat:`\\begin{pmatrix}${r[0]}&${r[1]}\\\\${r[2]}&${r[3]}\\end{pmatrix}`,int:`\\int_{${r[0]}}^{${r[1]}}`,sum:`\\sum_{${r[0]}}^{${r[1]}}`,lim:`\\lim_{${r[0]}}`}[a.s];
   if(a.s==='sup')s=`^{${r[0]}}`; if(a.s==='sub')s=`_{${r[0]}}`}
 else s=a.l!=null?a.l:`\\text{${a.t===' '?(plain?' ':'~'):texChar(a.t)}}`;
 if(a.s==='sup'||a.s==='sub'){if(i===0||(edit&&cur.row===row&&cur.i===i)||repeated(row,i))o+='{}';o+=s}else if(plain)o+=s;else{ids.push(a);o+=`\\htmlData{a=${ids.length-1}}{${s}}`}});
 if(edit&&cur.row===row&&cur.i===row.length)o+='\\htmlClass{caret}{\\phantom{|}}';
 if(inner&&!row.length&&!(edit&&cur.row===row))o=plain?'\\placeholder{}':'\\square';return o}
const allText=r=>r.every(a=>!a.s&&a.l==null);
function html(b){const e=S.sel===b.id;
 if(b.latex!=null)return mlMarkup(mlShow(b.latex));
 if(allText(b.root)&&b.root.length){let o='';b.root.forEach((a,i)=>{if(e&&cur.row===b.root&&cur.i===i)o+='<span class="caret"></span>';ids.push(a);o+=`<span data-a="${ids.length-1}">${a.t.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span>`});if(e&&cur.i===b.root.length)o+='<span class="caret"></span>';return o}
 if(!b.root.length)return '<span class="caret"></span>';
 return katex.renderToString((DATA.cf?'':'\\displaystyle ')+tex(b.root,e),{throwOnError:false,trust:true,strict:false})}
/* ---------- editing ---------- */
function ensure(){if(!active()){mark();let y=32;blocks().forEach(b=>y=Math.max(y,b.y+64));const b=blk(44,Math.min(y,768),[]);blocks().push(b);S.sel=b.id;cur={row:b.root,i:0}}}
function put(a){cur.row.splice(cur.i,0,a);cur.i++}
function act(code,arg){if(B2())return NB2.act(code,arg);inkArm();ensure();S.menu=null;if(mlOn())return mlAct(code,arg);if(code==='left'||code==='right'){const p=positions(active().root);let n=p.findIndex(x=>x[0]===cur.row&&x[1]===cur.i)+(code==='left'?-1:1);if(p[n]){cur={row:p[n][0],i:p[n][1]};return refresh()}return hop(code)}
 if(code==='up'||code==='down')return hop(code);
 mark();
 if(code==='ch')put(ch(arg));
 else if(code==='tx'){put({l:null,t:arg});done();return wrap()}
 else if(code==='s'){const a=struct(arg[0],arg[1]);
   if(arg[0]==='frac'){let j=cur.i;while(j>0){const q=cur.row[j-1];if((q.l&&/^[0-9a-z.]$/i.test(q.l))||['sup','sub','paren','sqrt'].includes(q.s))j--;else break}
     if(j<cur.i){a.r[0]=cur.row.splice(j,cur.i-j);cur.i=j;put(a);cur={row:a.r[1],i:0};return done()}}
   put(a);cur={row:a.r[0],i:0}}
 else if(code==='sq'){const a=struct('sup',1);a.r[0].push(ch(arg));put(a)}
 else if(code==='del'){const b=active();
   if(cur.i>0){const q=cur.row[cur.i-1];if(q.s&&q.r.some(r=>r.length)){const r=q.r[q.r.length-1];cur={row:r,i:r.length}}else{cur.row.splice(--cur.i,1)}}
   else{const p=parentOf(b.root,cur.row);if(p){const[h,i]=holder(b.root,p.atom);if(!p.atom.r.some(r=>r.length)){h.splice(i,1)}cur={row:h,i}}else if(!b.root.length){blocks().splice(blocks().indexOf(b),1);S.sel=null;S.kb=false}}}
 done()}
function refresh(){if(S.screen==='page'&&S.kb&&$('#kb')&&!S.sheet){const st=$('#stage'),t=st.scrollTop,l=st.scrollLeft;drawPage();st.scrollTop=t;st.scrollLeft=l;fit();phoneSync();mlSync()}else render()}
function done(){refresh();save()}
function nextLine(){if(B2())return NB2.nextLine();const b=active();if(!b)return;mark();const el=$(`[data-b="${b.id}"]`);const rows=1+(el&&b.y>=TOP?+el.dataset.d||0:0);let y=b.y<TOP?TOP:b.y+rows*32;leave();const over=y>H-32;if(over){turn(1);y=TOP;S.kb=true}const n=blk(b.m?4:snapX(b.x,y),y,[],{ink:S.ink,m:b.m});blocks().push(n);S.sel=n.id;MF.pos=null;cur={row:n.root,i:0};if(over){render();save()}else done()}
/* long sentences wrap to the next line at the last space */
function wrap(){const b=active();if(!b||b.latex!=null||b.m||!allText(b.root)||cur.i!==b.root.length)return;const x=356-b.x>=110?b.x:ML+4;const el=$(`[data-b="${b.id}"]`);if(!el||el.offsetWidth<=356-x)return;let j=b.root.length-1;while(j>0&&b.root[j].t!==' ')j--;if(j<1)return;const rest=b.root.splice(j).slice(1);const n=blk(x,Math.min(H-32,b.y<TOP?TOP:b.y+32),rest,{ink:b.ink});blocks().push(n);S.sel=n.id;cur={row:n.root,i:rest.length};done()}
function leave(){const b=active();if(b&&isEmpty(b))blocks().splice(blocks().indexOf(b),1);S.sel=null}

/* Arrow keys move a free cursor over the whole page, step by step, through writing and empty space alike.
   Inside a note they move through its characters. At the edge of a note the cursor steps out into the free space
   (a new empty note, shown as just a blinking line), carries on across the row, and drops into the next note it reaches.
   Up and down move one row (or, in the topic area, a few pixels); a note on that row is entered, otherwise the cursor stays free. */
const CUR_STEP=6;
function hop(code){const b=active();if(!b)return;const p=$('#page'),el=p&&p.querySelector(`[data-b="${b.id}"]`);if(!el)return;
 const hor=code==='left'||code==='right',dir=(code==='right'||code==='down')?1:-1;
 if(b.m&&hor)return;
 const empty=isEmpty(b),minX=b.m?4:(b.y<TOP?8:34),maxX=b.m?4:330;let nx=b.x,ny=b.y;
 if(hor)nx=empty?b.x+dir*CUR_STEP:(dir>0?b.x+el.offsetWidth-2:b.x-CUR_STEP);
 else ny=dir<0?(b.y>TOP?b.y-32:b.y===TOP?60:Math.max(4,b.y-16)):(b.y<TOP?(b.y+16>60?TOP:b.y+16):Math.min(H-32,b.y+32));
 if(hor&&(nx<minX||nx>maxX))return;if(!hor&&ny===b.y)return;
 const rows=o=>o.y<TOP?o.y:o.y,near=o=>Math.abs(rows(o)-ny)<(ny<TOP?10:16);
 let t=null,at='start';
 for(const o of blocks()){if(o===b||!!o.m!==!!b.m||!near(o))continue;const oe=p.querySelector(`[data-b="${o.id}"]`);if(!oe)continue;const l=o.x,r=o.x+oe.offsetWidth;
  if(hor){if(dir>0?(nx>=l-CUR_STEP&&nx<=r):(nx<=r&&nx>=l-CUR_STEP)){if(isEmpty(o))continue;t=o;at=dir>0?'start':'end';break}}
  else if(nx>=l-CUR_STEP&&nx<=r){if(isEmpty(o))continue;t=o;at=(nx+4>l+(r-l)/2)?'end':'start';break}}
 if(t)return jump(t,at);
 if(empty){b.x=Math.max(minX,Math.min(maxX,nx));b.y=ny;return refresh()}
 MF.mf=null;leave();mark();MF.pos=null;const n=blk(Math.max(minX,Math.min(maxX,nx)),ny,[],{ink:S.ink,m:b.m});blocks().push(n);S.sel=n.id;cur={row:n.root,i:0};S.kb=true;refresh()}
function jump(t,at){const id=t.id;MF.mf=null;leave();
 S.sel=id;S.kb=true;if(t.latex!=null&&S.tab==='Phone')S.tab='Basic';MF.id=id;MF.pos=at==='start'?0:null;
 cur={row:t.root,i:at==='start'?0:t.root.length};refresh()}
