'use strict';
/* Ruled paper: where a note stands on the blue lines.
   The page has a blue rule at the foot of every 32 px row. After a note is drawn, it is measured and moved up or down
   so that its reference line lands exactly on a rule:
   - the baseline (the line letters and numbers stand on) for ordinary notes, powers, roots, logs, words;
   - the maths axis for notes whose main shape is centred on it: fractions (the bar), matrices, big sums and integrals.
   Then the rows the note uses above and below the rule are counted, so that notes never overlap.
   Works the same for words, KaTeX (Classic) and MathLive (Hybrid), and InkHand follows because it draws at the baseline. */
const RULE_AT=31.4;       /* the baseline, measured from the top of its row */
const AXIS=0;            /* notes stand on the baseline like normal writing: the blue line is never drawn through the ink (it was 0.25em: bar on the line) */
const ruleCtx=document.createElement('canvas').getContext('2d');

/* the nodes inside one note that carry TeX struts: [root element, kind] */
function ruleLatex(el){
  const f=el.querySelector('math-field');
  if(f){const r=f.shadowRoot&&f.shadowRoot.querySelector('.ML__latex');return r?{root:r,ml:true}:null}
  const m=el.querySelector('.ML__latex');if(m)return{root:m,ml:true};
  const k=el.querySelector('.katex-html');if(k)return{root:k,ml:false};
  return false;
}
/* is the main shape of this note centred on the maths axis? */
function ruleAxis(root,ml){
  const sel=ml?['.ML__mfrac','.ML__arraycolsep','.ML__large-op']:['.mfrac','.mtable','.op-limits','.large-op'];
  const script=ml?'.ML__msubsup,.ML__mfrac,.ML__sqrt-index':'.msupsub,.mfrac';
  const skip=DATA.cf?(ml?'.ML__mfrac':'.mfrac'):null;
  for(const s of sel){if(s===skip)continue;
    for(const e of root.querySelectorAll(s)){const up=e.parentElement&&e.parentElement.closest(script);if(!up||!root.contains(up))return true}}
  return false;
}
/* a comma, full stop or semicolon straight after a fraction stands on the foot of the fraction (beside the bottom number),
   as in handwriting, not up beside the bar */
function rulePunct(root){
  root.querySelectorAll('.ML__mfrac').forEach(f=>{let n=f.nextElementSibling;
    while(n&&!n.children.length&&!n.textContent.trim())n=n.nextElementSibling;
    if(n&&!n.children.length&&/^[,.;]$/.test(n.textContent))n.classList.add('pfr')})}
/* baseline, height above it and depth below it of one note, in its own pixels (the page may be scaled) */
function ruleMeasure(el){
  const br=el.getBoundingClientRect(),k=br.width/(el.offsetWidth||1)||1,lat=ruleLatex(el);
  if(lat===null)return null;                                  /* a MathLive field that has not drawn yet */
  if(lat){
    const root=lat.root,fs=parseFloat(getComputedStyle(root).fontSize)||18;if(lat.ml)rulePunct(root);let base=null,asc=0,dep=0;
    const struts=lat.ml?root.querySelectorAll(':scope > .ML__strut,:scope > .ML__strut--bottom'):root.querySelectorAll('.strut');
    for(const s of struts){const cs=getComputedStyle(s),h=parseFloat(cs.height)||0,r=s.getBoundingClientRect();
      if(lat.ml){if(s.classList.contains('ML__strut')){base=(r.bottom-br.top)/k;asc=Math.max(asc,h)}else{const va=parseFloat(cs.verticalAlign)||0;dep=Math.max(dep,-va)}}
      else{const va=parseFloat(cs.verticalAlign)||0;if(base===null)base=(r.bottom-br.top)/k+va;asc=Math.max(asc,h+va);dep=Math.max(dep,-va)}}
    if(base===null)return null;
    return{base,asc,dep,fs,axis:ruleAxis(root,lat.ml)};
  }
  /* plain words, or an empty note: the font's own ascent places the first line */
  const cs=getComputedStyle(el),fs=parseFloat(cs.fontSize)||17;
  ruleCtx.font=`${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;const m=ruleCtx.measureText('Hxg');
  const a=m.fontBoundingBoxAscent!=null?m.fontBoundingBoxAscent:fs*.85,d=m.fontBoundingBoxDescent!=null?m.fontBoundingBoxDescent:fs*.25;
  const pt=parseFloat(cs.paddingTop)||0,bt=parseFloat(cs.borderTopWidth)||0,lh=parseFloat(cs.lineHeight);
  const half=isFinite(lh)?(lh-(a+d))/2:0;                    /* text notes use 32 px lines, so every wrapped line stands on a rule */
  const rows=isFinite(lh)&&lh>0?Math.max(1,Math.round((el.clientHeight-pt-(parseFloat(cs.paddingBottom)||0))/lh)):1;
  return{base:pt+bt+half+a,asc:(m.actualBoundingBoxAscent||fs*.72),dep:Math.max(d*.9,fs*.22)+(rows-1)*32,fs,axis:false,text:true};
}
/* put one note on the rules; returns false if it could not be measured yet */
function ruleBlock(el,b){
  el.style.transform='';el.style.transformOrigin='';
  if(!b||b.y<TOP){el.style.top=(b?b.y:0)+'px';el._off=0;el.dataset.u=1;el.dataset.d=0;return true}
  const g=ruleMeasure(el);if(!g)return false;
  const shift=g.axis?AXIS*g.fs:0,ref=g.base-shift;
  const up=g.asc-shift,down=g.dep+shift;
  el._off=RULE_AT-ref;el.style.top=(b.y+el._off)+'px';el._ref=ref;
  el.dataset.u=Math.max(1,Math.ceil((up-1)/32));
  el.dataset.d=down>12?Math.ceil((down-12)/32):0;
  return true;
}
/* the page rows a note takes: the row above its rule is always taken, plus whole rows for tall shapes */
const ruleExt=(b,el)=>{const U=+el.dataset.u||1,D=+el.dataset.d||0;return{top:b.y+32-U*32,bottom:b.y+32+D*32}};

/* MathLive draws its fields a moment after they are mounted, and again after every key: measure again then */
let ruleTimer=0;
function ruleSoon(){if(ruleTimer)return;ruleTimer=requestAnimationFrame(()=>{ruleTimer=0;if(S.screen==='page'&&$('#page')){layout();fit();if(typeof MF!=='undefined'&&MF.typed){MF.typed--;if(typeof mlWrap==='function')mlWrap()}}})}
const ruleSeen=new WeakSet();
function ruleWatch(field){
  const sr=field.shadowRoot;if(!sr||ruleSeen.has(sr))return;ruleSeen.add(sr);
  new MutationObserver(()=>{if(!ruleBusy)ruleSoon()}).observe(sr,{childList:true,subtree:true,characterData:true});
}
let ruleBusy=false;

/* ---------- writing style: the same font choice reaches the maths symbols too ---------- */
const typeSheet=(()=>{try{const s=new CSSStyleSheet();
  s.replaceSync(':host(.ws) .ML__cmr,:host(.ws) .ML__mathit,:host(.ws) .ML__latex{font-family:var(--hw)!important;font-style:normal!important}.ML__text+.ML__mfrac,.ML__mfrac+.ML__text{margin-left:.16em}.pfr{position:relative;top:.66em}');return s}catch(e){return null}})();
function ruleTypeShadow(sr){if(!typeSheet||!sr||sr.__ws)return;sr.__ws=1;sr.adoptedStyleSheets=[...sr.adoptedStyleSheets,typeSheet]}

/* fonts arrive after the first measurement (Kalam, the maths fonts): measure the page again when they have loaded */
try{if(document.fonts){document.fonts.addEventListener('loadingdone',()=>ruleSoon());document.fonts.ready.then(()=>ruleSoon())}}catch(e){}
