'use strict';
/* The MathLive engine, used by the "MathLive" and "Hybrid" keyboard settings.
   A note written with it keeps its LaTeX in b.latex and is always edited with this engine afterwards.
   Notes written with the classic editor keep their own tree until they are first changed here. */
const ENGINES={classic:'Classic',mathlive:'MathLive',hybrid:'Hybrid'};
const ENGINE_NOTES={classic:'Our keyboard and our own editor, as before.',mathlive:'MathLive’s own keyboard and editor.',hybrid:'Our keyboard and layout, with MathLive doing the editing.'};
const engine=()=>ENGINES[DATA.engine]?DATA.engine:'classic';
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
  m.menuItems=[];m.smartMode=false;
  m.setValue(toLatex(b),{silenceNotifications:true});
  m.position=MF.id===b.id&&MF.pos!=null?Math.min(MF.pos,m.lastOffset):m.lastOffset;
  MF.mf=m;MF.id=b.id;MF.base=m.getValue('latex-expanded');
  m.addEventListener('input',mlCommit);
  m.addEventListener('beforeinput',e=>{if(e.inputType==='insertLineBreak'){e.preventDefault();nextLine()}});
  m.focus();
}
/* copy what is in the field into the notebook */
function mlCommit(){
  const b=active();if(!b||!mlReady())return;
  const v=MF.mf.getValue('latex-expanded');if(v===MF.base)return;
  mark();S.menu=null;MF.base=v;b.latex=v;b.root=[];cur={row:b.root,i:0};save();
  requestAnimationFrame(()=>{if($('#page')){layout();fit()}});
}
const ML_SHAPES={frac:'\\frac{#@}{#?}',sqrt:'\\sqrt{#?}',nroot:'\\sqrt[#?]{#?}',sup:'#@^{#?}',sub:'#@_{#?}',paren:'\\left(#?\\right)',abs:'\\left|#?\\right|',vec:'\\overrightarrow{#?}',bar:'\\overline{#?}',col:'\\begin{pmatrix}#?\\\\#?\\end{pmatrix}',mat:'\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}',int:'\\int_{#?}^{#?}',sum:'\\sum_{#?}^{#?}',lim:'\\lim_{#?}'};
/* our own keys, driving MathLive (Hybrid) */
function mlAct(code,arg){
  if(!mlReady()){refresh();if(!mlReady())return}
  const m=MF.mf,math=l=>m.insert(l,{mode:'math',format:'latex',selectionMode:'placeholder'});
  if(code==='ch')math(arg==='\\ '?'\;':arg);
  else if(code==='tx')m.insert(arg,{mode:'text'});
  else if(code==='s')math(ML_SHAPES[arg[0]]);
  else if(code==='sq')math('#@^{'+arg+'}');
  else if(code==='left')return m.executeCommand('moveToPreviousChar');
  else if(code==='right')return m.executeCommand('moveToNextChar');
  else if(code==='del'){
    if(!m.getValue()){const b=active();mark();blocks().splice(blocks().indexOf(b),1);S.sel=null;S.kb=false;return done()}
    m.executeCommand('deleteBackward');
  }
  mlCommit();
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
