'use strict';
/* The phone's own keyboard, with its suggestions and auto-correct.
   A hidden text box holds the run of words around the cursor; whatever the phone keyboard does to it is copied
   onto the page, so corrections that rewrite a whole word work too. */
const PH={ta:document.createElement('textarea'),seg:null,full:0,width:0,up:false,last:0};
const isText=a=>!!a&&!a.s&&a.l==null;
const phoneOn=()=>S.screen==='page'&&S.kb&&S.tab==='Phone'&&!S.sheet&&!!active();
const joined=row=>row.map(a=>a.t).join('');
function phoneSync(){
  const ta=PH.ta;
  if(!phoneOn()){PH.seg=null;PH.up=false;if(document.activeElement===ta)ta.blur();return}
  const row=cur.row;let s=cur.i,e=cur.i;while(s>0&&isText(row[s-1]))s--;while(isText(row[e]))e++;
  const text=joined(row.slice(s,e)),at=joined(row.slice(s,cur.i)).length;
  PH.seg={row,s,n:e-s};
  const changed=ta.value!==text;if(changed)ta.value=text;
  if(document.activeElement!==ta)ta.focus({preventScroll:true});
  if(changed||ta.selectionStart!==at||ta.selectionEnd!==at)ta.setSelectionRange(at,at);
}
function phoneApply(v,caret){
  const{row,s,n}=PH.seg,now=Date.now(),atoms=Array.from(v,t=>({l:null,t}));
  /* one undo step per word, not per letter */
  if(now-PH.last>1200||/\s$/.test(v.slice(0,caret)))mark();PH.last=now;
  row.splice(s,n,...atoms);PH.seg.n=atoms.length;cur={row,i:s+Array.from(v.slice(0,caret)).length};
}
PH.ta.id='phone';PH.ta.setAttribute('aria-label','Phone keyboard input');
for(const[k,v]of[['autocapitalize','sentences'],['autocorrect','on'],['autocomplete','on'],['spellcheck','true'],['enterkeyhint','enter'],['tabindex','-1']])PH.ta.setAttribute(k,v);
document.body.appendChild(PH.ta);
PH.ta.addEventListener('input',()=>{
  if(!phoneOn()||!PH.seg)return;S.menu=null;
  const v=PH.ta.value,nl=v.indexOf('\n');
  if(nl>=0){phoneApply(v.replace(/\n/g,''),nl);return nextLine()}
  inkArm();phoneApply(v,PH.ta.selectionStart);done();wrap();
});
/* backspace with nothing before it in the box still deletes on the page */
const atStart=()=>phoneOn()&&PH.ta.selectionStart===0&&PH.ta.selectionEnd===0;
PH.ta.addEventListener('keydown',e=>{if(e.key==='Backspace'&&atStart()){e.preventDefault();act('del')}});
PH.ta.addEventListener('beforeinput',e=>{if(e.inputType==='deleteContentBackward'&&atStart()){e.preventDefault();act('del')}});
/* cursor moved from the keyboard (for example by sliding on its space bar) */
document.addEventListener('selectionchange',()=>{
  const g=PH.seg,ta=PH.ta;if(document.activeElement!==ta||!g||!phoneOn()||cur.row!==g.row||ta.selectionStart!==ta.selectionEnd)return;
  if(joined(g.row.slice(g.s,g.s+g.n))!==ta.value)return;
  const i=g.s+Array.from(ta.value.slice(0,ta.selectionStart)).length;if(i!==cur.i){cur.i=i;drawPage()}
});
/* tapping the page or toolbar must not take focus away, or the keyboard would flicker shut */
document.addEventListener('mousedown',e=>{if(phoneOn()&&e.target.closest&&e.target.closest('#app')&&!e.target.closest('input,textarea'))e.preventDefault()});
/* Android's back button closes the phone keyboard itself; notice that and close ours with it */
function phoneViewport(){
  const v=window.visualViewport,h=v?v.height:innerHeight;
  if(innerWidth!==PH.width){PH.width=innerWidth;PH.full=0}
  PH.full=Math.max(PH.full,h);
  if(!phoneOn()){PH.up=false;return}
  if(h<PH.full-120)PH.up=true;
  else if(PH.up&&h>PH.full-60){PH.up=false;leave();S.kb=false;render();save()}
}
(window.visualViewport||window).addEventListener('resize',phoneViewport);
phoneViewport();
