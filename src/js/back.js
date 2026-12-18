'use strict';
/* Android back button and gesture. It undoes one layer at a time:
   pop-up, the shell's sheets and panels (or tour slide), then on a notebook page: tools panel, held note, keyboard,
   toolbar, and finally the notebook closes back onto its shelf. On Home it asks for a second press before leaving. */
const EXIT_WINDOW=2500;
let exitUntil=0,exitTimer=null;
function exitDisarm(){exitUntil=0;clearTimeout(exitTimer);const t=$('#exit');if(t)t.remove()}
function exitArm(){
  exitDisarm();exitUntil=Date.now()+EXIT_WINDOW;
  const t=document.createElement('div');t.id='exit';t.setAttribute('role','status');
  t.innerHTML=`<span>Press back again to exit</span><i style="animation-duration:${EXIT_WINDOW}ms"></i>`;
  document.body.appendChild(t);exitTimer=setTimeout(exitDisarm,EXIT_WINDOW);
}
async function goBack(){
  if(UP.open)return hideUpdate();
  if(window.SHELL&&SHELL.back())return;/* sheets, panels, other tabs, welcome tour, splash */
  if(S.screen==='book2'){
    if(S.sheet){S.sheet=null;return render()}
    if(S.panel){S.panel=false;return render()}
    if(window.NB2&&NB2.back())return;
    if(S.kb){S.kb=false;render();return save()}
    if(S.bars){S.bars=false;return render()}
    return closeBook();
  }
  if(Date.now()<exitUntil){exitDisarm();await flush();return AppPlugin.exitApp()}
  exitArm();
}
if(AppPlugin)AppPlugin.addListener('backButton',goBack);
