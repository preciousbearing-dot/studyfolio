'use strict';
/* App state and the notebook model (0.7.0: one app, the new maths engine only).
   A notebook holds pages; each page is an engine document {nextId, order, blocks} drawn by js/nb2.js.
   The screens around the notebook (Home, Library, School, Classroom, Settings) are drawn by the new shell (shell/). */
const $=s=>document.querySelector(s);
const H=1408,TOP=96;
const today=()=>new Date().toLocaleDateString('en-GB');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const emptyDoc=()=>({nextId:1,blocks:{},order:[]});
/* the covers a notebook can have (drawn by the new shell; the order is the order of the cover picker) */
const COVER_IDS=['forest','midnight','cocoa','ivory','oxblood','marble','adire','exercise','pure','linen','calf','pebble','marbled','adirecloth','suede'];
const PAPERS=['ruled','grid','graph','dotted','blank'];
/* how each page looks (0.9.1, spec PAGE-13..15), kept with the notebook apart from the writing: b.looks[page id] =
   { paper (only when it differs from the notebook's own, b.paper), rough: 1 (the rough-work line), title }. By the page's id, so it
   follows the page wherever it moves; a page with nothing of its own has no entry */
const TITLE_MAX=60;
const cleanTitle=t=>typeof t==='string'?[...t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g,' ').replace(/\s+/g,' ').trim()].slice(0,TITLE_MAX).join('').trim():'';
function cleanLook1(l){if(!l||typeof l!=='object')return null;const o={},t=cleanTitle(l.title);if(PAPERS.includes(l.paper))o.paper=l.paper;if(l.rough)o.rough=1;if(t)o.title=t;return Object.keys(o).length?o:null}
/* what the pages in `pids` have of their own, made safe; anything else is dropped */
function cleanLooks(looks,pids){const out={};if(looks&&typeof looks==='object'&&!Array.isArray(looks))for(const k of pids){const l=Object.prototype.hasOwnProperty.call(looks,k)&&cleanLook1(looks[k]);if(l)out[k]=l}return out}
/* page i of notebook b: { paper, rough, title }, always whole */
function sheetOf(b,i){const l=(b.looks&&b.looks[syncPids(b)[i]])||{};return{paper:PAPERS.includes(l.paper)?l.paper:PAPERS.includes(b.paper)?b.paper:'ruled',rough:!!l.rough,title:l.title||''}}
function setSheet(b,i,ch){const pid=syncPids(b)[i],l=cleanLook1(Object.assign({},b.looks&&b.looks[pid],ch));if(l&&l.paper===b.paper)delete l.paper;
  b.looks=Object.assign({},b.looks);if(l&&Object.keys(l).length)b.looks[pid]=l;else delete b.looks[pid]}
/* one paper for the whole notebook: its pages and the ones to come */
function paperAll(b,paper){b.paper=paper;b.pages.forEach((_,i)=>setSheet(b,i,{paper}))}
const mixedPaper=b=>PAPERS.includes(b.paper)&&Object.values(b.looks||{}).some(l=>l.paper&&l.paper!==b.paper);
/* the writing's text size (spec STYLE-01: up to 32; 14 and 16 are kept so nobody who chose them loses their size) */
const FSMIN=14,FSMAX=32;

/* saved */
/* v: the data version. 8 (0.8.7): notebooks keep Recently deleted pages (b.bin), which an older app would not keep */
const DATA={v:8,books:[],shelves:[],uid:1,theme:'forest',mode:'light',tour:0,hand:"'Kalam'",fs:18,name:'',trash:[],lastExport:0,remindAt:0,
  pen:'',lib:{wall:'classic',wood:'classic',plate:'brass',space:'roomy'},legacy:null};
/* on screen only: 'home' means the new shell is showing; 'book2' means a notebook page is open */
const S={screen:'home',bookId:null,pg:0,tab:'Basic',kb:false,tabX:0,sheet:null,bars:false,panel:false,pnav:false,zoom:false,z:1};
const book=()=>DATA.books.find(b=>b.id===S.bookId);
for(const [k,field] of [['pages','pages'],['dates','dates']])
  Object.defineProperty(S,k,{get:()=>book()[field],set:v=>{book()[field]=v}});
/* the open page's own paper */
Object.defineProperty(S,'paper',{get:()=>sheetOf(book(),S.pg).paper,set:v=>setSheet(book(),S.pg,{paper:v})});
Object.defineProperty(S,'hand',{get:()=>DATA.hand,set:v=>{DATA.hand=v}});
