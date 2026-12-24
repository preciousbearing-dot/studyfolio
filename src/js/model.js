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
   { paper (only when it differs from the notebook's own, b.paper), title }. By the page's id, so it
   follows the page wherever it moves; a page with nothing of its own has no entry */
const TITLE_MAX=60;
const cleanTitle=t=>typeof t==='string'?[...t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g,' ').replace(/\s+/g,' ').trim()].slice(0,TITLE_MAX).join('').trim():'';
/* a page's question (0.17.0, REF-03): text with its lines, kept above the page; qf: folded to one line */
const Q_MAX=1200;
const cleanQuestion=t=>typeof t==='string'?[...t.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g,' ').replace(/ +/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{3,}/g,'\n\n').trim()].slice(0,Q_MAX).join('').trim():'';
function cleanLook1(l){if(!l||typeof l!=='object')return null;const o={},t=cleanTitle(l.title);if(PAPERS.includes(l.paper))o.paper=l.paper;if(t)o.title=t;const q=cleanQuestion(l.q);if(q){o.q=q;if(l.qf===true)o.qf=true}const e=l.ex,n=window.STUDY?STUDY.cleanOn(l.on):l.on;if(n)o.on=n;if(e&&typeof e==='object'&&/^s\d{1,5}$/.test(e.s)&&(e.q===undefined||/^q\d{1,5}$/.test(e.q)))o.ex=e.q?{s:e.s,q:e.q}:{s:e.s};return Object.keys(o).length?o:null}
/* what the pages in `pids` have of their own, made safe; anything else is dropped */
function cleanLooks(looks,pids){const out={};if(looks&&typeof looks==='object'&&!Array.isArray(looks))for(const k of pids){const l=Object.prototype.hasOwnProperty.call(looks,k)&&cleanLook1(looks[k]);if(l)out[k]=l}return out}
/* page i of notebook b: { paper, title }, always whole */
/* ex: the page belongs to a set of questions, b.sets (0.21.0, engine/exercise.js) */
function sheetOf(b,i){const l=(b.looks&&b.looks[syncPids(b)[i]])||{};return{paper:PAPERS.includes(l.paper)?l.paper:PAPERS.includes(b.paper)?b.paper:'ruled',title:l.title||'',q:l.q||'',qf:!!l.qf}}
function setSheet(b,i,ch){const pid=syncPids(b)[i],l=cleanLook1(Object.assign({},b.looks&&b.looks[pid],ch));if(l&&l.paper===b.paper)delete l.paper;
  b.looks=Object.assign({},b.looks);if(l&&Object.keys(l).length)b.looks[pid]=l;else delete b.looks[pid]}
/* one paper for the whole notebook: its pages and the ones to come */
function paperAll(b,paper){b.paper=paper;b.pages.forEach((_,i)=>setSheet(b,i,{paper}))}
/* rough paper (spec tools.md RGH-01..08): each page's own sheets, b.sheets[page id] = [{ sid, paper, page (the document), spot }].
   A sheet is a page record of its own ('<book id>:r<n>', store.js). By the page's id, so they go wherever the page goes, into
   Recently deleted too. (b.rough is something else: it marks the Rough work notebook that Quick page writes in) */
const SHEETS_MAX=10,SID=/^r\d{1,6}$/;
const sheetsOf=(b,pid)=>(b&&b.sheets&&Object.prototype.hasOwnProperty.call(b.sheets,pid)&&Array.isArray(b.sheets[pid])?b.sheets[pid]:[]);
const allSheets=b=>b&&b.sheets&&typeof b.sheets==='object'?Object.keys(b.sheets).flatMap(pid=>sheetsOf(b,pid)):[];
function newSid(b){let n=0;for(const s of allSheets(b))n=Math.max(n,+String(s.sid).slice(1)||0);return 'r'+(n+1)}
function addSheet(b,pid,paper){const l=sheetsOf(b,pid);if(l.length>=SHEETS_MAX)return null;const s={sid:newSid(b),paper:PAPERS.includes(paper)?paper:'grid',page:emptyDoc()};b.sheets=Object.assign({},b.sheets,{[pid]:l.concat(s)});return s}
function setSheets(b,pid,list){b.sheets=Object.assign({},b.sheets);if(list.length)b.sheets[pid]=list;else delete b.sheets[pid];if(!Object.keys(b.sheets).length)delete b.sheets}
/* the lists of sheets for the pages in `pids`, made safe: known names only, each sheet once. get(sheet) gives its document */
function cleanSheets(sheets,pids,get){const out={},seen=new Set();if(sheets&&typeof sheets==='object'&&!Array.isArray(sheets))for(const pid of pids){const l=[];
  for(const s of sheetsOf({sheets},pid)){if(l.length>=SHEETS_MAX||!s||typeof s.sid!=='string'||!SID.test(s.sid)||seen.has(s.sid))continue;seen.add(s.sid);
    l.push({sid:s.sid,paper:PAPERS.includes(s.paper)?s.paper:'grid',page:get(s),...(s.spot&&typeof s.spot==='object'&&!Array.isArray(s.spot)?{spot:s.spot}:{})})}
  if(l.length)out[pid]=l}return out}
/* the rough sheet the cursor is on (S.rg: its id), or null when it is on the page */
const roughNow=()=>S.rg?allSheets(book()).find(s=>s.sid===S.rg)||null:null;
const mixedPaper=b=>PAPERS.includes(b.paper)&&Object.values(b.looks||{}).some(l=>l.paper&&l.paper!==b.paper);
/* the writing's text size (spec STYLE-01: up to 32; 14 and 16 are kept so nobody who chose them loses their size) */
const FSMIN=14,FSMAX=32;

/* saved */
/* v: the data version. 8 (0.8.7): notebooks keep Recently deleted pages (b.bin); 9 (0.9.5): rough paper (b.sheets) and tables;
   10 (0.10.0): figures; 11 (0.10.1): his own strokes, free sketches and shapes at a slant; 12 (0.10.2): sums as values, answers that know their sides; 13 (0.11.0): bearings, and an eye above the ground; 15 (0.21.0): exercises; 16 (0.22.0): pages of a topic, School's own notebook, sizes; 17 (0.24.0): what he has read of the lessons (DATA.les). An older app
   would not keep them, so it only shows such a library (spec SAVE-05) */
const DATA={v:17,les:{},packs:{},room:{},books:[],shelves:[],uid:1,theme:'forest',mode:'light',tour:0,hand:"'Kalam'",fs:18,name:'',trash:[],lastExport:0,remindAt:0,
  pen:'',lib:{wall:'classic',wood:'classic',plate:'brass',space:'roomy'},legacy:null};
/* on screen only: 'home' means the new shell is showing; 'book2' means a notebook page is open */
const S={screen:'home',bookId:null,pg:0,tab:'Basic',kb:false,tabX:0,sheet:null,bars:false,panel:false,pnav:false,zoom:false,z:1};
const book=()=>DATA.books.find(b=>b.id===S.bookId);
for(const [k,field] of [['pages','pages'],['dates','dates']])
  Object.defineProperty(S,k,{get:()=>book()[field],set:v=>{book()[field]=v}});
/* the paper he is writing on: the rough sheet's own, or the open page's */
Object.defineProperty(S,'paper',{get:()=>{const r=roughNow();return r?r.paper:sheetOf(book(),S.pg).paper},set:v=>{const r=roughNow();if(r)r.paper=v;else setSheet(book(),S.pg,{paper:v})}});
Object.defineProperty(S,'hand',{get:()=>DATA.hand,set:v=>{DATA.hand=v}});
