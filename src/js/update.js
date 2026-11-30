'use strict';
/* In-app update: check 10 seconds after opening, show what is new, download with progress, install.
   The pop-up lives outside #app, so redrawing a screen never loses it. */
const CHECK_AFTER=10000;
const UP={info:null,st:{state:'idle',allowed:true},open:false,msg:'',checking:false,timer:null,autoInstall:false};
const mb=n=>(n/1048576).toFixed(1)+' MB';

async function checkUpdate(byHand){
  if(!Updater){if(byHand){UP.msg='Updates work in the installed Android app.';render()}return}
  if(UP.checking)return;UP.checking=true;if(byHand){UP.msg='Checking…';render()}
  try{
    const info=await Updater.check();
    if(info.available){UP.info=info;UP.msg='';UP.st=await Updater.status();showUpdate();if(['running','waiting'].includes(UP.st.state))poll()}
    else{UP.info=null;UP.msg=byHand?'You have the latest version.':'';Updater.cleanup()}
  }catch(e){UP.msg=byHand?'Could not check. Is your internet on?':''}
  UP.checking=false;
  if(S.screen==='library'||S.screen==='settings')render();
}
function showUpdate(){
  UP.open=true;exitDisarm();drawUpdate();
  /* the phone may know something newer than the last thing drawn */
  if(Updater)Updater.status().then(st=>{UP.st=st;drawUpdate();if(['running','waiting'].includes(st.state))poll()});
}
function hideUpdate(){UP.open=false;UP.autoInstall=false;drawUpdate();if(S.screen==='library')render()}

function drawUpdate(){
  let m=$('#update');
  if(!UP.open||!UP.info){if(m)m.remove();return}
  if(!m){m=document.createElement('div');m.id='update';m.className='modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');document.body.appendChild(m);
    m.addEventListener('click',e=>{const b=e.target.closest('[data-up]');if(b)UPDO[b.dataset.up]()})}
  const i=UP.info,s=UP.st,busy=s.state==='running'||s.state==='waiting';
  const btn=(act,label,main)=>`<button class="${main?'cta':'chip'}" data-up="${act}">${label}</button>`;
  let body,buttons;
  if(busy){
    const total=s.total||i.bytes||0,pct=total?Math.min(100,Math.floor((s.done||0)*100/total)):0,left=s.speed>0&&total?Math.ceil((total-s.done)/s.speed):0;
    body=`<div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
<p class="pline"><strong>${pct}%</strong><span>${mb(s.done||0)}${total?' of '+mb(total):''}</span></p>
<p class="note">${s.state==='waiting'?'Waiting for internet…':s.error?esc(s.error)+' Trying again…':s.speed>0?`${mb(s.speed)}/s · about ${left<60?left+' s':Math.ceil(left/60)+' min'} left`:'Starting…'}</p>`;
    buttons=btn('cancel','Cancel')+btn('later','Hide',true);
  }else if(s.state==='ready'){
    body=`<p>Downloaded and ready to install. Your notebooks stay as they are.</p>`;
    buttons=btn('later','Later')+btn('install','Install',true);
  }else{
    body=`<ul>${(i.notes||[]).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>${i.bytes?`<p class="note">Download size ${mb(i.bytes)}</p>`:''}${s.state==='error'?`<p class="warn">${esc(s.error)}</p>`:''}`;
    buttons=btn('later','Later')+btn('start',s.state==='error'?'Try again':'Update now',true);
  }
  if(!s.allowed){
    body+=`<p class="warn">Android needs your permission once before StudyFolio can install updates. Tap “Allow”, switch it on, then come back.</p>`;
    if(!busy)buttons=btn('later','Later')+btn('allow','Allow',true);
  }
  if(UP.msg)body+=`<p class="warn">${esc(UP.msg)}</p>`;
  const html=`<div class="dialog"><small>Update available</small><h3>StudyFolio ${esc(i.version)} <em>build ${esc(i.code)}</em></h3>${body}<div class="actions">${buttons}</div></div>`;
  if(m.dataset.html!==html){m.dataset.html=html;m.innerHTML=html}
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
