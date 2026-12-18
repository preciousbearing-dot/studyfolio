'use strict';
/* Android back button and gesture. It undoes one layer at a time:
   pop-up, new-shell panel or tour slide, sheet, keyboard, page toolbar, zoom, screen. On the library it asks for a second press. */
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
  if(window.SHELL&&SHELL.back())return;/* the new shell: Appearance, welcome tour, splash */
  if(S.sheet){S.sheet=null;return render()}
  if(S.screen==='book2'){
    if(S.panel){S.panel=false;return render()}
    if(window.NB2&&NB2.back())return;
    if(S.kb){S.kb=false;render();return save()}
    if(S.bars){S.bars=false;return render()}
    return go('library');
  }
  if(S.screen==='page'){
    if(S.panel){S.panel=false;return render()}
    if(S.menu!=null){S.menu=null;if(!S.kb)S.sel=null;render();return save()}
    if(S.kb||S.sel!==null){leave();S.kb=false;render();return save()}
    if(S.bars){S.bars=false;return render()}
    if(S.zoom){S.zoom=false;S.z=1;return render()}
    return go('library');
  }
  if(S.screen==='inkhand'){const f=$('#inkframe');try{if(f&&f.contentWindow.ihBack&&f.contentWindow.ihBack())return}catch(e){}return go('settings')}
  if(S.screen==='lab')return go('settings');
  if(S.screen==='create'||S.screen==='settings')return go('library');
  if(Date.now()<exitUntil){exitDisarm();await flush();return AppPlugin.exitApp()}
  exitArm();
}
if(AppPlugin)AppPlugin.addListener('backButton',goBack);
