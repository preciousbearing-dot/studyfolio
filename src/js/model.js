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
const PAPERS=['ruled','grid','dotted','blank'];
/* the writing's text size (spec STYLE-01: up to 32; 14 and 16 are kept so nobody who chose them loses their size) */
const FSMIN=14,FSMAX=32;

/* saved */
/* v: the data version. 8 (0.8.7): notebooks keep Recently deleted pages (b.bin), which an older app would not keep */
const DATA={v:8,books:[],shelves:[],uid:1,theme:'forest',mode:'light',tour:0,hand:"'Kalam'",fs:18,name:'',trash:[],lastExport:0,remindAt:0,
  pen:'',lib:{wall:'classic',wood:'classic',plate:'brass',space:'roomy'},legacy:null};
/* on screen only: 'home' means the new shell is showing; 'book2' means a notebook page is open */
const S={screen:'home',bookId:null,pg:0,tab:'Basic',kb:false,tabX:0,sheet:null,bars:false,panel:false,pnav:false,zoom:false,z:1};
const book=()=>DATA.books.find(b=>b.id===S.bookId);
for(const [k,field] of [['pages','pages'],['dates','dates'],['paper','paper']])
  Object.defineProperty(S,k,{get:()=>book()[field],set:v=>{book()[field]=v}});
Object.defineProperty(S,'hand',{get:()=>DATA.hand,set:v=>{DATA.hand=v}});
