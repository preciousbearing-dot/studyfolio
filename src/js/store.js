'use strict';
/* On-device storage (IndexedDB). 'state' is the live copy; 'previous' is how it looked at last launch. */
let db=null,saveTimer=null,canSave=false;
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const kv=mode=>db.transaction('kv',mode).objectStore('kv');
const valid=v=>v&&Array.isArray(v.books);
function warn(msg){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t)}t.textContent=msg}
async function load(){
  try{
    const o=indexedDB.open('studyfolio',1);o.onupgradeneeded=()=>o.result.createObjectStore('kv');db=await req(o);
    let v=await req(kv('readonly').get('state'));
    if(v!==undefined&&!valid(v))v=await req(kv('readonly').get('previous'));
    if(v!==undefined&&!valid(v))throw new Error('unreadable');
    if(v){const old=!v.hy;Object.assign(DATA,v);DATA.fs=Math.max(14,Math.min(28,+DATA.fs||18));DATA.cf=+DATA.cf?1:0;if(!DATA.hand)DATA.hand="'Kalam'";if(old){DATA.hy=1;DATA.engine='hybrid'}/* 0.3.0: Hybrid is the keyboard, once; later choices stay */await req(kv('readwrite').put(v,'previous'))}
    expireTrash();
    canSave=true;
    await backupToday();/* a copy of the library as it was when the app opened today */
    if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  }catch(e){warn('Your notebooks could not be opened, so nothing will be saved or overwritten. Close the app and try again.')}
}
function flush(){
  clearTimeout(saveTimer);saveTimer=null;if(!canSave)return Promise.resolve();backupToday();
  const failed=()=>warn('Could not save. Check that your phone has free space.');
  return new Promise(done=>{try{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(DATA,'state');tx.oncomplete=done;tx.onerror=tx.onabort=()=>{failed();done()}}catch(e){failed();done()}});
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(flush,200)}
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
