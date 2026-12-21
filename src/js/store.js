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
/* How saving stands (spec SAVE-09, SAVE-13): 'saved'; 'saving' (a change waits or is being written); 'failed' (the last write
   did not go through: the work stays in memory, a lasting bar says so and offers Save a copy, and nothing ever says saved
   until a write has really gone through); 'ro' (nothing is written at all, RO says why: 'newer', the library was written by
   a newer StudyFolio and is only shown, spec SAVE-05; 'closed', it could not be opened). The dot in the notebook's bar and
   the bar at the top of the screen show it. */
let SAVE_ST='saved',SAVE_ERR='full',RO=null,BAR_MIN=false,BAR_NOTE='',RETRY=0;
const RO_HINT='These notebooks are read only: they were saved by a newer StudyFolio. Update the app to write in them.';
/* the browser tests only: delay a write after what it writes has been taken, make the next writes fail as on a full phone,
   and count the page records written */
const STORE_TEST={delay:0,fail:0,puts:0};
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
      /* a library written by a newer StudyFolio (a higher data version) is shown, never written (spec SAVE-05) */
      if(+m.v>DATA.v)RO='newer';
      m.books.forEach(fill);(Array.isArray(m.trash)?m.trash:[]).forEach(t=>t&&t.book&&fill(t.book));
      const v=DATA.v;Object.assign(DATA,m);if(!RO)DATA.v=v;
      DATA.fs=Math.max(FSMIN,Math.min(FSMAX,+DATA.fs||18));if(!DATA.hand)DATA.hand="'Kalam'";
      if(!DATA.lib||typeof DATA.lib!=='object')DATA.lib={wall:'classic',wood:'classic',plate:'brass',space:'roomy'};
      if(!Array.isArray(DATA.shelves))DATA.shelves=[];
      oneIdEach();
    }
    if(RO){setSave('ro');return}         /* nothing is written: no old-data check, no clean-up, no daily copy */
    await checkOld(m===undefined);
    expireTrash();
    canSave=true;
    await backupToday();/* a copy of the library as it was when the app opened today */
    if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  }catch(e){canSave=false;RO='closed';setSave('ro')}
}
/* every notebook has its own id (spec SAVE-07): two with one id would share their page records and overwrite each other.
   The later one gets a new id and its own copy of its pages (written under the new id at the next save); nothing is merged.
   The id counter is kept above every id in use, so a new notebook or shelf can never take one. */
function oneIdEach(){
  const ids=new Set();let top=0;const all=allBooks();
  all.forEach(b=>{top=Math.max(top,+b.id||0)});DATA.shelves.forEach(s=>{top=Math.max(top,+(s&&s.id)||0)});
  DATA.uid=Math.max(+DATA.uid||1,top+1);
  for(const b of all){
    if(ids.has(b.id)||b.id===undefined||b.id===null){b.id=DATA.uid++;b.pages=b.pages.map(p=>JSON.parse(JSON.stringify(p)))}
    ids.add(b.id)}
  /* where he was on each page (spec STYLE-02): only plain numbers and cursors are kept */
  for(const b of all)if(b.spots!==undefined&&(!b.spots||typeof b.spots!=='object'||Array.isArray(b.spots)))delete b.spots;
}
/* One write at a time, in order (spec SAVE-03): a write takes the library as it is when it starts, and the next one waits for it
   to finish, so an older write can never land after a newer one. Asked for while one is waiting to start, it is that one
   (it will take the newest state anyway). A write puts the list and only the pages that changed, all in one transaction. */
let queued=null,chain=Promise.resolve();
function flush(){
  clearTimeout(saveTimer);saveTimer=null;if(!canSave)return Promise.resolve();
  if(queued)return queued;
  queued=chain.then(()=>{queued=null;return write()}).catch(()=>{SAVE_ERR='error';setSave('failed')});chain=queued;
  return queued}
async function write(){
  backupToday();
  if(SAVE_ST!=='failed')setSave('saving');   /* not saved stays on show until a write has really gone through */
  const meta=JSON.parse(JSON.stringify(metaOf())),live=new Set(),changed=[];
  for(const b of allBooks()){syncPids(b);b.pages.forEach((p,i)=>{const k=pageKey(b,i),s=JSON.stringify(p);live.add(k);if(written.get(k)!==s)changed.push([k,p,s])})}
  const gone=[...written.keys()].filter(k=>!live.has(k));
  if(STORE_TEST.delay)await new Promise(r=>setTimeout(r,STORE_TEST.delay));
  const err=await new Promise(done=>{try{
    const tx=db.transaction(['meta','pages'],'readwrite'),ms=tx.objectStore('meta'),ps=tx.objectStore('pages');
    let fake=null;
    ms.put(meta,'state');
    changed.forEach(([k,p])=>{ps.put(p,k);STORE_TEST.puts++});
    gone.forEach(k=>ps.delete(k));
    tx.oncomplete=()=>{changed.forEach(([k,,s])=>written.set(k,s));gone.forEach(k=>written.delete(k));done(null)};
    tx.onabort=()=>done(fake||tx.error||{name:'AbortError'});
    if(STORE_TEST.fail>0){STORE_TEST.fail--;fake={name:'QuotaExceededError'};tx.abort()}
  }catch(e){done(e||{name:'Error'})}});
  if(err){
    SAVE_ERR=err&&err.name==='QuotaExceededError'?'full':'error';setSave('failed');
    clearTimeout(RETRY);RETRY=setTimeout(()=>{if(SAVE_ST==='failed')flush()},30000);   /* and again at the next change */
  }else setSave(saveTimer||queued?'saving':'saved');
}
function save(){if(!canSave)return;clearTimeout(saveTimer);saveTimer=setTimeout(flush,200);if(SAVE_ST==='saved')setSave('saving')}
/* ---------- how saving stands, on screen ---------- */
const SAVE_SAYS={saved:'All changes saved',saving:'Saving',failed:'Not saved',ro:'Read only: changes are not kept'};
function setSave(st){
  const was=SAVE_ST;SAVE_ST=st;
  const d=document.getElementById('savedot');if(d){d.dataset.st=st;d.setAttribute('aria-label',SAVE_SAYS[st])}
  if(st!==was||st==='failed'||st==='ro')saveBar();
}
const BAR_TEXT={
  full:['Not saved: your phone is full','Your latest writing is safe while the app stays open. Free some space on the phone (old photos, videos or apps), or save a copy of your notebooks now.'],
  error:['Not saved','The phone did not let the app save your latest writing. It is safe while the app stays open. Save a copy of your notebooks now, then close the app and open it again.'],
  newer:['Read only','These notebooks were saved by a newer StudyFolio. You can read them here, but nothing you change is kept. Update the app to write in them.'],
  closed:['Your notebooks could not be opened','Nothing will be saved or overwritten, so they stay as they were. Close the app and open it again.']};
/* the lasting bar at the top of every screen: what happened and what to do (spec A11Y-05). Hide folds it into a small pill. */
function saveBar(){
  let el=document.getElementById('savebar');
  const what=SAVE_ST==='failed'?SAVE_ERR:SAVE_ST==='ro'?RO:null;
  if(!what||!BAR_TEXT[what]){if(el)el.remove();BAR_MIN=false;BAR_NOTE='';return}
  if(!el){el=document.createElement('div');el.id='savebar';el.setAttribute('role','alert');el.addEventListener('click',barClick);document.body.appendChild(el)}
  const [h,p]=BAR_TEXT[what],btn=(a,t)=>`<button type="button" data-sv="${a}">${t}</button>`;
  const btns=SAVE_ST==='failed'?btn('copy','Save a copy')+btn('retry','Try again'):what==='newer'?btn('update','Check for an update'):'';
  el.className=(BAR_MIN?'min ':'')+(SAVE_ST==='ro'?'ro':'');
  el.innerHTML=BAR_MIN?`<button type="button" data-sv="open" aria-label="${esc(h)}. Show what to do">⚠ ${esc(h.split(':')[0])}</button>`
    :`<b>${esc(h)}</b><p>${esc(p)}</p>${BAR_NOTE?`<p class="note">${esc(BAR_NOTE)}</p>`:''}<div>${btns}${btn('hide','Hide')}</div>`;
}
function barClick(e){
  const a=e.target.closest&&e.target.closest('[data-sv]');if(!a)return;const v=a.dataset.sv;
  if(v==='hide'){BAR_MIN=true;return saveBar()}
  if(v==='open'){BAR_MIN=false;return saveBar()}
  if(v==='retry'){BAR_NOTE='';flush();return}
  if(v==='copy'&&typeof SAFE_API==='object'){BAR_NOTE='Preparing the file…';saveBar();Promise.resolve(SAFE_API.exportAll()).then(()=>{BAR_NOTE=SAFE.msg;saveBar()});return}
  if(v==='update'&&typeof checkUpdate==='function'){BAR_NOTE='Checking…';saveBar();Promise.resolve(checkUpdate(true)).then(()=>{BAR_NOTE=UP.msg||'';saveBar()})}
}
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
