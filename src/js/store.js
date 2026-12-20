'use strict';
/* On-device storage (IndexedDB 'studyfolio2', from 0.7.0).
   - meta  'state'        settings, shelves and the list of notebooks, without their pages
           'backup:<day>' a daily copy of the whole library (see safe.js)
   - pages '<book id>:<page id>'  one record per page (0.7.4: keyed by the page's id, b.pids[i], never by its place,
           so pages can later be moved or deleted without renaming records. Pages stored before 0.7.4 keep their
           old key: their ids are '0', '1', ... and new pages get 'p<n>', so no record is rewritten)
   A save writes the list and only the pages that changed since the last save, all in ONE transaction:
   either everything is written or nothing is, so a save cut short never leaves half a notebook.
   The app before 0.7.0 kept everything in one record of IndexedDB 'studyfolio'. That database is never written to.
   Settings offers its notebooks (save a copy, or bring them into this app) for 30 days, then it is deleted. */
const DB_NAME='studyfolio2',OLD_DB='studyfolio',OLD_KEEP_DAYS=30;
let db=null,saveTimer=null,canSave=false;
const written=new Map();/* page key -> the JSON last written for it */
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const store=(name,mode)=>db.transaction(name,mode).objectStore(name);
const pageKey=(b,i)=>b.id+':'+b.pids[i];
/* every notebook has one page id per page, in page order (b.pids). Pages are only ever added or removed at the end
   today, so ids are kept in step here; moving and deleting pages (later) will change b.pids together with b.pages */
function newPid(b){let n=b.pids.length;while(b.pids.includes('p'+n))n++;return 'p'+n}
const pidsOk=a=>Array.isArray(a)&&a.length>0&&a.every(x=>typeof x==='string'&&/^p?\d{1,6}$/.test(x))&&new Set(a).size===a.length;
function syncPids(b){
  if(!pidsOk(b.pids))b.pids=b.pages.map((_,i)=>String(i));
  b.pids.length=Math.min(b.pids.length,b.pages.length);
  while(b.pids.length<b.pages.length)b.pids.push(newPid(b));
  return b.pids}
const valid=v=>!!v&&typeof v==='object'&&Array.isArray(v.books);
function openDb(name,upgrade){return new Promise((ok,no)=>{const o=indexedDB.open(name,1);o.onupgradeneeded=()=>upgrade(o.result);o.onsuccess=()=>ok(o.result);o.onerror=()=>no(o.error);o.onblocked=()=>no(new Error('blocked'))})}
function warn(msg){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','alert');document.body.appendChild(t)}t.textContent=msg}
const allBooks=()=>DATA.books.concat((DATA.trash||[]).map(t=>t.book));
/* the saved list: every notebook with its page count instead of its pages */
function metaOf(){const slim=b=>Object.assign({},b,{pages:b.pages.length,pids:syncPids(b).slice()});
  return Object.assign({},DATA,{books:DATA.books.map(slim),trash:(DATA.trash||[]).map(t=>({at:t.at,book:slim(t.book)}))})}

async function load(){
  try{
    db=await openDb(DB_NAME,d=>{d.createObjectStore('meta');d.createObjectStore('pages')});
    const m=await req(store('meta','readonly').get('state'));
    if(m!==undefined){
      if(!valid(m))throw new Error('unreadable');
      const st=db.transaction('pages','readonly').objectStore('pages');
      const [keys,vals]=await Promise.all([req(st.getAllKeys()),req(st.getAll())]);
      const got=new Map();keys.forEach((k,i)=>{got.set(k,vals[i]);written.set(k,JSON.stringify(vals[i]))});
      const fill=b=>{let n=Math.max(1,+b.pages||0);
        /* the list of ids was lost or damaged: rebuild it from the records this notebook has, in their order */
        if(!pidsOk(b.pids)){const own=[...got.keys()].map(String).filter(k=>k.startsWith(b.id+':')).map(k=>k.slice(String(b.id).length+1)).filter(x=>/^p?\d{1,6}$/.test(x));
          own.sort((a,c)=>(a[0]==='p')-(c[0]==='p')||parseInt(a.replace('p',''))-parseInt(c.replace('p','')));
          if(own.length){b.pids=own;n=own.length}}
        b.pages=Array.from({length:n},()=>null);syncPids(b);
        b.pages=b.pids.map(pid=>got.get(b.id+':'+pid)||emptyDoc());
        if(!Array.isArray(b.dates))b.dates=[];while(b.dates.length<n)b.dates.push(today())};
      m.books.forEach(fill);(Array.isArray(m.trash)?m.trash:[]).forEach(t=>t&&t.book&&fill(t.book));
      Object.assign(DATA,m);
      DATA.fs=Math.max(FSMIN,Math.min(FSMAX,+DATA.fs||18));if(!DATA.hand)DATA.hand="'Kalam'";
      if(!DATA.lib||typeof DATA.lib!=='object')DATA.lib={wall:'classic',wood:'classic',plate:'brass',space:'roomy'};
      if(!Array.isArray(DATA.shelves))DATA.shelves=[];
    }
    await checkOld(m===undefined);
    expireTrash();
    canSave=true;
    await backupToday();/* a copy of the library as it was when the app opened today */
    if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  }catch(e){warn('Your notebooks could not be opened, so nothing will be saved or overwritten. Close the app and try again.')}
}
function flush(){
  clearTimeout(saveTimer);saveTimer=null;if(!canSave)return Promise.resolve();backupToday();
  const failed=()=>warn('Could not save. Check that your phone has free space.');
  return new Promise(done=>{try{
    const tx=db.transaction(['meta','pages'],'readwrite'),ms=tx.objectStore('meta'),ps=tx.objectStore('pages');
    ms.put(metaOf(),'state');
    const live=new Set(),changed=[];
    for(const b of allBooks()){syncPids(b);b.pages.forEach((p,i)=>{const k=pageKey(b,i),s=JSON.stringify(p);live.add(k);if(written.get(k)!==s){ps.put(p,k);changed.push([k,s])}})}
    const gone=[...written.keys()].filter(k=>!live.has(k));gone.forEach(k=>ps.delete(k));
    tx.oncomplete=()=>{changed.forEach(([k,s])=>written.set(k,s));gone.forEach(k=>written.delete(k));done()};
    tx.onerror=tx.onabort=()=>{failed();done()};
  }catch(e){failed();done()}});
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(flush,200)}
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});

/* ---------- the notebooks of the app before 0.7.0 ---------- */
async function oldExists(){
  if(indexedDB.databases){try{return(await indexedDB.databases()).some(d=>d.name===OLD_DB)}catch(e){}}
  return true;
}
/* the old library as it was saved, or null */
async function loadOld(){
  if(!(await oldExists()))return null;
  const o=await openDb(OLD_DB,d=>{if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv')});
  try{if(!o.objectStoreNames.contains('kv'))return null;
    const v=await req(o.transaction('kv','readonly').objectStore('kv').get('state'));return valid(v)?v:null}
  finally{o.close()}
}
/* first run of 0.7.0: keep the look he chose (theme, writing, size, tour) and note when the old notebooks were first hidden */
async function checkOld(fresh){
  const L=DATA.legacy;if(L&&L.gone)return;
  try{
    const v=await loadOld();
    if(!v){if(L)L.gone=1;return}
    if(!L){DATA.legacy={seen:Date.now(),books:v.books.length};
      if(fresh){for(const k of['theme','mode','hand','fs','tour','lastExport'])if(v[k]!==undefined)DATA[k]=v[k];
        if(v.theme!==undefined&&v.mode===undefined)delete DATA.mode/* a theme from before 0.6.0: the shell picks the nearest new one */}}
    else L.books=v.books.length;
    if(Date.now()-DATA.legacy.seen>OLD_KEEP_DAYS*86400000){indexedDB.deleteDatabase(OLD_DB);DATA.legacy.gone=1}
  }catch(e){}
}
