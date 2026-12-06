'use strict';
/* The MathLive engine, used by the "MathLive" and "Hybrid" keyboard settings.
   A note written with it keeps its LaTeX in b.latex and is always edited with this engine afterwards.
   Notes written with the classic editor keep their own tree until they are first changed here. */
const ENGINES={classic:'Classic',mathlive:'MathLive',hybrid:'Hybrid'};
const ENGINE_NOTES={classic:'Our keyboard and our own editor, as before.',mathlive:'MathLive’s own keyboard and editor.',hybrid:'Our keyboard and layout, with MathLive doing the editing.'};
const engine=()=>ENGINES[DATA.engine]?DATA.engine:'hybrid';
MathfieldElement.fontsDirectory=null; /* KaTeX's stylesheet already loads the same fonts */
MathfieldElement.soundsDirectory=null;
const MF={mf:null,id:null,pos:null,base:''};
const isEmpty=b=>!b.root.length&&!b.latex;
const toLatex=b=>b.latex!=null?b.latex:tex(b.root,false,false,true);
/* is the note being written right now handled by MathLive? */
function mlOn(){
  if(S.screen!=='page'||!S.kb||S.sheet||S.tab==='Phone')return false;
  const b=active();if(!b)return false;
  if(b.latex!=null||engine()==='mathlive')return true;
  /* in Hybrid, lines that are only words stay as ordinary text */
  return engine()==='hybrid'&&!(allText(b.root)&&(b.root.length||S.tab==='ABC'));
}
const mlReady=()=>!!MF.mf&&MF.mf.isConnected&&MF.id===S.sel;
const mlMarkup=latex=>MathLive.convertLatexToMarkup(latex);
/* remember the cursor before the page is redrawn */
function mlKeep(){if(MF.mf&&MF.mf.isConnected)MF.pos=MF.mf.position;MF.mf=null}
function mlMount(node,b){
  const m=new MathfieldElement();m.mathVirtualKeyboardPolicy='manual';node.textContent='';node.appendChild(m);
  m.menuItems=[];m.smartMode=false;m.classList.toggle('ws',INK.style!=='ink');
  if(m.shadowRoot){ruleTypeShadow(m.shadowRoot);ruleWatch(m)}
  m.setValue(mlShow(toLatex(b)),{silenceNotifications:true});
  m.position=MF.id===b.id&&MF.pos!=null?Math.min(MF.pos,m.lastOffset):m.lastOffset;
  MF.mf=m;MF.id=b.id;MF.base=m.getValue('latex-expanded');
  m.addEventListener('input',()=>{mlCommit();mlSlot()});
  m.addEventListener('selection-change',mlSlot);
  try{const st=document.createElement('style');st.textContent=SLOT_CSS;m.shadowRoot.appendChild(st)}catch(e){}
  m.addEventListener('move-out',e=>e.preventDefault());
  m.addEventListener('beforeinput',e=>{if(e.inputType==='insertLineBreak'){e.preventDefault();nextLine()}});
  m.focus();
}
/* copy what is in the field into the notebook */
function mlCommit(){
  const b=active();if(!b||!mlReady())return;
  const v=MF.mf.getValue('latex-expanded');if(v===MF.base)return;
  mark();S.menu=null;MF.base=v;b.latex=mlSave(v);b.root=[];cur={row:b.root,i:0};save();
  MF.typed=2;requestAnimationFrame(()=>{if($('#page')){layout();fit()}});
}
/* Fractions follow the "Compact" setting at display time only; what is saved always says \frac.
   A fraction inside another fraction (or a power) keeps the natural, smaller size. */
function fracWalk(s){
  const found=[],st=[],exp=[];
  const take=d=>{if(exp[d]>0)exp[d]--};
  for(let i=0;i<s.length;i++){
    const c=s[i],d=st.length;
    if(c==='\\'){const m=/^\\([A-Za-z]+|.)/.exec(s.slice(i)),cmd=m[1];
      if(cmd==='frac'||cmd==='tfrac'||cmd==='dfrac'){found.push({i,len:m[0].length,nested:st.some(k=>k==='f'||k==='s')});take(d);exp[d]=2}
      else take(d);
      i+=m[0].length-1;continue}
    if(c==='{'){let k='g';if(exp[d]>0){k='f';exp[d]--}else{let j=i-1;while(j>=0&&s[j]===' ')j--;if(s[j]==='^'||s[j]==='_')k='s'}st.push(k);exp[st.length]=0;continue}
    if(c==='}'){st.pop();continue}
    if(c!==' ')take(d);
  }
  return found;
}
/* what the field and the static markup show */
function mlShow(latex){
  const f=fracWalk(latex);let o=latex;
  for(let n=f.length-1;n>=0;n--){const x=f[n];o=o.slice(0,x.i)+(DATA.cf&&!x.nested?'\\tfrac':'\\frac')+o.slice(x.i+x.len)}
  return o;
}
/* what is saved */
const mlSave=latex=>{const f=fracWalk(latex);let o=latex;for(let n=f.length-1;n>=0;n--){const x=f[n];o=o.slice(0,x.i)+'\\frac'+o.slice(x.i+x.len)}return o};
/* is the cursor inside a fraction part or a power? Then a new fraction there stays at its natural size */
function mlNested(m){try{const pre=m.getValue(0,m.position,'latex-expanded');const st=[],exp=[];
  for(let i=0;i<pre.length;i++){const c=pre[i],d=st.length;
    if(c==='\\'){const mm=/^\\([A-Za-z]+|.)/.exec(pre.slice(i));if(['frac','tfrac','dfrac'].includes(mm[1]))exp[d]=2;i+=mm[0].length-1;continue}
    if(c==='{'){let k='g';if(exp[d]>0){k='f';exp[d]--}else{let j=i-1;while(j>=0&&pre[j]===' ')j--;if(pre[j]==='^'||pre[j]==='_')k='s'}st.push(k);exp[st.length]=0}
    else if(c==='}')st.pop()}
  return st.some(k=>k==='f'||k==='s')}catch(e){return true}}
const ML_SHAPES={frac:'\\frac{#@}{#?}',fracs:'{}^{#@}\\!/\\!_{#?}',fracm:'\\mathord{#@}{}^{#?}\\!/\\!_{#?}',sqrt:'\\sqrt{#?}',nroot:'\\sqrt[#?]{#?}',sup:'#@^{#?}',sub:'#@_{#?}',paren:'\\left(#?\\right)',abs:'\\left|#?\\right|',vec:'\\overrightarrow{#?}',bar:'\\overline{#?}',col:'\\begin{pmatrix}#?\\\\#?\\end{pmatrix}',mat:'\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}',int:'\\int_{#?}^{#?}',sum:'\\sum_{#?}^{#?}',lim:'\\lim_{#?}'};
/* The slanted and mixed fractions hold invisible spacers (\\! and an empty group). The cursor must never stop on them:
   it goes from slot to slot. */
function mlGap(m,p){
  try{const mo=m._mathfield.model,a=mo.at(p),n=mo.at(p+1);if(!a||p<=0)return false;
    return a.type==='spacing'||a.type==='group'||(n&&n.type==='spacing')||a.command==='\\mathord'||(a.value==='/'&&mo.at(p-1)&&mo.at(p-1).type==='spacing')}
  catch(e){return false}}
/* highlight the slot the cursor is in (the box where the next figure will go) */
function mlSlot(){requestAnimationFrame(mlSlotNow)}
function mlSlotNow(){
  const m=MF.mf;if(!m||!m.isConnected||!m.shadowRoot)return;const sr=m.shadowRoot;
  sr.querySelectorAll('.slot-on').forEach(e=>e.classList.remove('slot-on'));
  try{
    const at=m._mathfield.model.at(m.position);if(!at)return;
    const el=sr.querySelector('[data-atom-id="'+at.id+'"]');let br=el&&el.parentElement;
    if(!br||br.classList.contains('ML__base')||br.classList.contains('ML__latex'))return;
    br.classList.add('slot-on');
  }catch(e){}
}
const SLOT_CSS='.slot-on{background:rgba(201,162,75,.30);outline:1.5px solid #b8862b;outline-offset:1px;border-radius:3px}';
/* our own keys, driving MathLive (Hybrid) */
function mlAct(code,arg){
  if(!mlReady()){refresh();if(!mlReady())return}
  const m=MF.mf,math=l=>m.insert(l,{mode:'math',format:'latex',selectionMode:'placeholder'});
  if(code==='ch')math(arg);
  else if(code==='tx')m.insert(arg,{mode:'text'});
  else if(code==='s')math(arg[0]==='frac'&&DATA.cf&&!mlNested(m)?'\\tfrac{#@}{#?}':ML_SHAPES[arg[0]]);
  else if(code==='sq')math('#@^{'+arg+'}');
  else if(code==='left'||code==='right'||code==='up'||code==='down'){
    const before=m.position,cmd={left:'moveToPreviousChar',right:'moveToNextChar',up:'moveUp',down:'moveDown'}[code];
    let last=before;
    for(let i=0;i<9;i++){m.executeCommand(cmd);if(m.position===last||!mlGap(m,m.position))break;last=m.position}/* skip the invisible spacers inside slanted and mixed fractions */
    if(m.position===before)hop(code);/* at the edge: carry on into the next block */
    else mlSlot();
    return}
  else if(code==='del'){
    if(!m.getValue()){const b=active();mark();blocks().splice(blocks().indexOf(b),1);S.sel=null;S.kb=false;return done()}
    m.executeCommand('deleteBackward');
  }
  mlCommit();mlSlot();
}
/* Show MathLive's own keyboard only in the "MathLive" setting. It makes room for itself by padding the body,
   so all we do is keep the line being written in view. */
function mlRoom(){if($('#stage'))fit()}
function mlSync(){
  const vk=window.mathVirtualKeyboard,show=engine()==='mathlive'&&mlOn();
  if(show&&!vk.visible)vk.show();else if(!show&&vk.visible)vk.hide();
  mlRoom();
}
window.mathVirtualKeyboard.addEventListener('geometrychange',mlRoom);
/* tapping our keys or toolbar must not take focus away from the field */
document.addEventListener('mousedown',e=>{if(mlOn()&&e.target.closest&&e.target.closest('#kb,.tools'))e.preventDefault()});

/* ---------- a long line of words and maths wraps at a safe place instead of shrinking ----------
   Safe places: a space inside words, a gap between words, or just after an equals sign, never inside a fraction,
   root, bracket, matrix or power. Only while typing at the end of the line. The tail moves to the next row and the cursor follows. */
function mlBreaks(s){
  const out=[];let nest=0;
  for(let i=0;i<s.length;i++){const c=s[i];
    if(c==='\\'){const m=/^\\([A-Za-z]+|.)/.exec(s.slice(i)),cmd=m[1],end=i+m[0].length;
      if(cmd==='left'||cmd==='begin')nest++;else if(cmd==='right'||cmd==='end')nest--;
      if(cmd==='text'&&nest===0&&s[end]==='{'){
        let d=0,j=end;for(;j<s.length;j++){if(s[j]==='{')d++;else if(s[j]==='}'){d--;if(!d)break}}
        if(j>=s.length)return out;                                   /* unfinished group: no break here */
        const body=s.slice(end+1,j);
        if(/^[~ ]+$/.test(body)){if(s.slice(0,i).trim()&&s.slice(j+1).trim())out.push({head:s.slice(0,i),tail:s.slice(j+1)})}
        else for(let q=0;q<body.length;q++)if(body[q]===' '&&body.slice(0,q).trim()&&body.slice(q+1).trim())out.push({head:s.slice(0,end+1+q)+'}',tail:'\\text{'+s.slice(end+2+q)});
        i=j;continue}
      if((cmd===' '||cmd==='space')&&nest===0&&s.slice(0,i).trim()&&s.slice(end).trim())out.push({head:s.slice(0,i),tail:s.slice(end)});
      i=end-1;continue}
    if(c==='{')nest++;else if(c==='}')nest--;
    else if(c==='='&&nest===0&&s.slice(i+1).trim())out.push({head:s.slice(0,i+1),tail:s.slice(i+1)});
  }
  return out;
}
function mlWrap(){
  const b=active();if(!b||b.latex==null||b.m||b.y<TOP||!mlReady())return false;
  if(MF.mf.position<MF.mf.lastOffset)return false;                    /* only while writing at the end */
  const el=$(`[data-b="${b.id}"]`);if(!el)return false;
  const x=356-b.x>=110?b.x:ML+4,avail=356-x,w=el.offsetWidth;if(w<=avail+1)return false;
  const c=mlBreaks(b.latex);if(!c.length)return false;               /* nothing safe: the note shrinks to fit */
  const L=b.latex.length;let pick=c[0];for(const k of c)if(k.head.length<=L*avail/w)pick=k;
  const rows=1+(+el.dataset.d||0);let y=b.y+rows*32;
  mark();b.latex=pick.head.replace(/(\\text\{[^}]*?)[~ ]+\}$/,'$1}');
  const over=y>H-32;if(over){turn(1);y=TOP}
  const n=blk(x,y,[],{latex:pick.tail.replace(/^\s+/,''),ink:b.ink});blocks().push(n);S.sel=n.id;MF.id=n.id;MF.pos=null;MF.typed=0;cur={row:n.root,i:0};
  render();save();return true;
}
