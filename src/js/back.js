'use strict';
/* Android back button and gesture. It undoes one layer at a time (spec GEST-02):
   on a notebook page: a move or page curl under way ends whole (EDGE-21); then 1. a pop-up (a key's hold strip, a sheet),
   2. Pages (its question, then Recently deleted, then Pages), a menu or the selection, 3. the Aa panel, 4. the top bar (0.8.8), the calculator's card (0.9.6; folded, after the keyboard),
   5. the keyboard (ours, the numbering pad or the phone's: the cursor stays), 6. the cursor, 7. the notebook closes back onto its shelf.
   Elsewhere: the update pop-up, the shell's sheets and panels (or tour slide). On Home it asks for a second press before leaving. */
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
  if(window.GUIDE&&GUIDE.back())return;   /* the guided tour goes back a step */
  if(window.SHELL&&SHELL.back())return;/* sheets, panels, other tabs, welcome tour, splash */
  if(S.screen==='book2'){
    const gs=window.NB2&&NB2.state.gesture;
    if(gs&&(gs.held||gs.drag||gs.curl)&&!S.draw){NB2.cancelGesture();return}
    if(window.SNAP&&SNAP.back())return;   /* the photo being framed or read (EX-04) */
    if(document.getElementById('fpop')){stopHolds();return}
    if(S.desk&&window.DESK){DESK.close();return}   /* the toolbar (DESK-05) */
    if(S.sheet){S.sheet=null;return render()}
    if(S.kit&&window.SETKIT){SETKIT.close();return}   /* the ruler, the protractor, the compass (SET-01) */
    if(S.draw&&window.DRAWER){DRAWER.close();return}   /* drawing with a finger (DRAW-02) */
    if(S.pnav&&window.NB2&&NB2.pages.back())return;   /* Pages: its question, Recently deleted, then Pages itself */
    if(window.NB2&&NB2.back())return;
    if(window.SHAPER&&SHAPER.back())return;          /* a shape's marks, or describing it */
    if(S.mark&&window.MARKER){MARKER.close();return}   /* Check my working */
    if(S.panel){S.panel=false;return render()}
    if(S.bars){S.bars=false;return render()}
    if(window.CALC&&CALC.back(false))return;         /* the calculator: its list or menu, then the card (DESK-05) */
    if(window.NB2&&NB2.backMargin())return;
    if(S.kb){stopHolds();S.kb=false;S.cur=true;render();return save()}
    if(window.CALC&&CALC.back(true))return;          /* folded away, it goes after the keyboard */
    if(window.ROUGH&&ROUGH.back())return;   /* rough paper, after the keyboard (DESK-05) */
    if(S.cur){S.cur=false;return render()}
    if(window.EXER&&EXER.back())return;   /* from a question to the list of questions (0.21.0) */
    return closeBook();
  }
  if(Date.now()<exitUntil){exitDisarm();await flush();return AppPlugin.exitApp()}
  exitArm();
}
if(AppPlugin)AppPlugin.addListener('backButton',goBack);
