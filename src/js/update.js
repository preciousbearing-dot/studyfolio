'use strict';
/* In-app update: check 10 seconds after opening (again when the internet comes back), show what is new, download with progress, install.
   What has been downloaded is kept: after a break, a pause or a closed app it goes on from there (StudyFolioUpdatePlugin.java).
   The pop-up lives outside #app, so redrawing a screen never loses it. */
const CHECK_AFTER=10000;
const UP={info:null,st:{state:'idle',allowed:true},open:false,msg:'',checking:false,timer:null,autoInstall:false};
const mb=n=>(n/1048576).toFixed(1)+' MB';

/* the version before the last look, and when that was; a look that failed is made again as soon as the phone is online */
const OFTEN=3*3600e3;UP.at=0;UP.failed=false;UP.later=0;
async function checkUpdate(byHand){
  if(!Updater){if(byHand){UP.msg='Updates work in the installed Android app.';refresh()}return}
  if(UP.checking)return;UP.checking=true;if(byHand){UP.msg='Checking…';refresh()}
  try{
    const info=await Updater.check();UP.at=Date.now();UP.failed=false;
    if(info.available){
      UP.info=info;UP.msg='';UP.st=await Updater.status();
      /* it was coming when the app was closed: it goes on from where it was */
      if(UP.st.wanted&&UP.st.state==='idle'&&UP.st.allowed){UP.autoInstall=true;UP.st=await Updater.download()}
      if(['running','waiting'].includes(UP.st.state))poll();
      if(byHand||UP.later!==info.code)showUpdate();
    }else{UP.info=null;UP.msg=byHand?'You have the latest version.':'';Updater.cleanup({all:true})}
  }catch(e){UP.failed=true;UP.msg=byHand?'Could not check. Is your internet on? It looks again by itself when you are online.':''}
  UP.checking=false;
  refresh();
}
/* online again, or back in the app after a while: a look that failed or is old is made again, without a word */
const lookAgain=()=>{if(UP.failed||(UP.at&&Date.now()-UP.at>OFTEN))checkUpdate(false)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)lookAgain()});
function showUpdate(){
  UP.open=true;exitDisarm();drawUpdate();
  /* the phone may know something newer than the last thing drawn */
  if(Updater)Updater.status().then(st=>{UP.st=st;drawUpdate();if(['running','waiting'].includes(st.state))poll()});
}
function hideUpdate(){UP.open=false;UP.later=UP.info?UP.info.code:0;drawUpdate();refresh()}

/* What is new: one point for each thing, and below it the versions he passed over. A note "Name: what it does" has its name in bold. */
const point=n=>{const m=/^([^:.]{3,46}): (.+)$/s.exec(n);return `<li>${m?`<b>${esc(m[1])}</b> ${esc(m[2][0].toUpperCase()+m[2].slice(1))}`:esc(n)}</li>`};
const list=l=>(Array.isArray(l)?l:l?[l]:[]).filter(n=>typeof n==='string'&&n.trim());
const higher=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0);return false};
function newsOf(i){
  const now=typeof APP_VERSION==='string'?APP_VERSION:'0',old=(Array.isArray(i.older)?i.older:[]).filter(o=>o&&o.version&&higher(o.version,now)),l=list(i.notes);
  return `${l.length?`<h4>What is new</h4><ul>${l.map(point).join('')}</ul>`:''}${old.map(o=>`<h4>Also new for you, from ${esc(o.version)}</h4><ul>${list(o.notes).map(point).join('')}</ul>`).join('')}`;
}
function drawUpdate(){
  let m=$('#update');
  if(!UP.open||!UP.info){if(m)m.remove();return}
  if(!m){m=document.createElement('div');m.id='update';m.className='modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-label','Update');document.body.appendChild(m);
    m.innerHTML='<div class="dialog"><div class="uphead"></div><div class="upbar"></div><div class="upnews"></div><div class="actions"></div></div>';
    m.addEventListener('click',e=>{const b=e.target.closest('[data-up]');if(b)UPDO[b.dataset.up]()})}
  const i=UP.info,s=UP.st,busy=s.state==='running'||s.state==='waiting',total=s.total||i.bytes||0,have=busy?s.done||0:s.kept||0,pct=total?Math.min(100,Math.floor(have*100/total)):0;
  const btn=(act,label,main)=>`<button class="${main?'cta':'chip'}" data-up="${act}">${label}</button>`;
  const bar=`<div class="progress" role="progressbar" aria-label="Downloaded" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><p class="pline"><strong>${pct}%</strong><span>${mb(have)}${total?' of '+mb(total):''}</span></p>`;
  let top='',buttons;
  if(busy){
    const left=s.speed>0&&total?Math.ceil((total-s.done)/s.speed):0;
    top=bar+`<p class="note">${s.state==='waiting'?'Waiting for internet. It goes on by itself, from where it stopped.':s.speed>0?`${mb(s.speed)} a second, about ${left<60?left+' seconds':Math.ceil(left/60)+' min'} left. You can go on using the app, or leave it.`:'Starting…'}</p>`;
    buttons=btn('cancel','Pause')+btn('later','Hide',true);
  }else if(s.state==='ready'){
    top='<p class="upready">Downloaded and ready to install. Your notebooks stay as they are.</p>';
    buttons=btn('later','Later')+btn('install','Install',true);
  }else{
    if(s.kept>0)top=bar+`<p class="note">What has come is kept. Only the rest is downloaded.</p>`;
    if(s.state==='error')top+=`<p class="warn">${esc(s.error)}</p>`;
    buttons=btn('later','Later')+btn('start',s.kept>0||s.state==='error'?'Go on':'Update now',true);
  }
  if(!s.allowed){
    top+='<p class="warn">Android needs your permission once before StudyFolio can install updates. Tap “Allow”, switch it on, then come back.</p>';
    if(!busy)buttons=btn('later','Later')+btn('allow','Allow',true);
  }
  if(UP.msg)top+=`<p class="warn">${esc(UP.msg)}</p>`;
  /* only what changed is drawn again, so the list he is reading does not jump while the numbers run */
  const put=(q,h)=>{const e=m.querySelector(q);if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h}};
  put('.uphead',`<small>Update available</small><h3>StudyFolio ${esc(i.version)}</h3><p class="note">Build ${esc(i.code)}${i.bytes?', '+mb(i.bytes):''}</p>`);put('.upbar',top);put('.upnews',newsOf(i));put('.actions',buttons);
}

function poll(){
  clearInterval(UP.timer);
  UP.timer=setInterval(async()=>{
    UP.st=await Updater.status();
    if(!['running','waiting'].includes(UP.st.state)){
      clearInterval(UP.timer);
      if(UP.st.state==='ready'){showUpdate();if(UP.autoInstall&&UP.st.allowed&&!document.hidden)UPDO.install();UP.autoInstall=false;return}
      if(UP.st.state==='error')showUpdate();
    }
    drawUpdate();
  },400);
}
const UPDO={
  async start(){
    UP.msg='';UP.st=await Updater.status();
    if(!UP.st.allowed)return drawUpdate();
    if(UP.st.state==='ready')return UPDO.install();
    UP.autoInstall=true;UP.st=await Updater.download();drawUpdate();poll();
  },
  async allow(){try{await Updater.openSettings()}catch(e){UP.msg='Open Android Settings, find StudyFolio and allow “Install unknown apps”.';drawUpdate()}},
  /* what has come stays on the phone */
  async cancel(){clearInterval(UP.timer);UP.autoInstall=false;UP.st=await Updater.cancel();drawUpdate()},
  later:hideUpdate,
  async install(){
    UP.msg='';UP.st=await Updater.status();
    if(!UP.st.allowed)return drawUpdate();
    await flush();
    try{await Updater.install()}catch(e){UP.msg=(e&&e.message)||'Android could not open the installer.';UP.st=await Updater.status()}
    drawUpdate();
  }};
/* coming back from the Android permission screen */
document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&Updater&&UP.open){const a=UP.st.allowed;UP.st=await Updater.status();drawUpdate();if(!a&&UP.st.allowed&&UP.st.state!=='running')UPDO.start()}});
