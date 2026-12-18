'use strict';
/* App state and the notebook document model.
   A notebook holds pages; a page is a list of blocks; a block is {id,x,y,m,cls,ink,root}.
   root is a tree of atoms: {l:latex} | {l:null,t:char} | {s:structure,r:[rows]}.
   A later ink layer can sit beside the blocks without changing them. */
const $=s=>document.querySelector(s);
const H=1408,TOP=96,ML=40;
const today=()=>new Date().toLocaleDateString('en-GB');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const snapY=y=>y<TOP?Math.max(4,Math.min(60,Math.round(y/4)*4)):Math.min(H-32,TOP+Math.floor((y-TOP)/32)*32);
const snapX=(x,y)=>Math.max(y<TOP?8:34,Math.min(330,Math.round(x)));/* 34: the text starts just right of the red line (36) */
const newNb=()=>({who:'',sub:'Mathematics',name:'',cls:'',leaves:40,c:5,paper:'ruled',eng:'Current'});
const NEW_ENGINE='New engine (test)';

/* saved */
const DATA={books:[],uid:1,engine:'hybrid',hy:1,theme:'forest',hand:"'Kalam'",fs:18,cf:0,trash:[],lastExport:0,remindAt:0};
/* on screen only */
const S={screen:'library',bookId:null,pg:0,ink:'',tab:'Basic',sel:null,menu:null,kb:false,tabX:0,sheet:null,shift:false,bars:false,panel:false,zoom:false,z:1,nb:newNb(),del:null};
const book=()=>DATA.books.find(b=>b.id===S.bookId);
for(const [k,field] of [['pages','pages'],['dates','dates'],['paper','paper']])
  Object.defineProperty(S,k,{get:()=>book()[field],set:v=>{book()[field]=v}});
for(const k of ['theme','hand']) Object.defineProperty(S,k,{get:()=>DATA[k],set:v=>{DATA[k]=v}});

const ch=(l,t)=>({l,t});
const struct=(t,n)=>({s:t,r:Array.from({length:n},()=>[])});
const blk=(x,y,root,o={})=>Object.assign({id:DATA.uid++,x,y,root},o);

function createBook(n){
  const b={id:DATA.uid++,title:n.name.trim()||n.sub,cover:n.c,paper:n.paper,leaves:+n.leaves,
    meta:{who:n.who,sub:n.sub,cls:n.cls,date:today()},pages:[[]],dates:[today()],last:0};
  /* a notebook on the new engine: each page is an engine document (see js/nb2.js) */
  if(n.eng===NEW_ENGINE){b.engine=2;b.pages=[{nextId:1,blocks:{},order:[]}]}
  DATA.books.unshift(b);return b;
}

/* undo and redo, per open notebook */
let cur={row:null,i:0},hist=[],fut=[];
const blocks=()=>S.pages[S.pg];
const active=()=>S.screen==='page'?blocks().find(b=>b.id===S.sel):undefined;
const snap=()=>JSON.stringify({p:S.pages,d:S.dates,sel:S.sel,pg:S.pg});
function mark(){hist.push(snap());if(hist.length>80)hist.shift();fut=[]}
function restore(from,to){
  if(!from.length)return;to.push(snap());const v=JSON.parse(from.pop());
  S.pages=v.p;S.dates=v.d;S.sel=v.sel;S.pg=v.pg;S.menu=null;
  const b=active();if(b)cur={row:b.root,i:b.root.length};else{S.sel=null;S.kb=false}
  render();save();
}
