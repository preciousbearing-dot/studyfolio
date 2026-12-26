'use strict';
/* Long work, messages, and the return of the internet (0.37.0; Android's side is StudyFolioWorkPlugin.java).
   WORK.on('class',{title,text,share}) says that something is going on: Android then keeps the app alive while he is elsewhere, with one quiet line that shows
   how far it is; WORK.off('class') ends it. WORK.tell({id,title,text,go}) says that something is ready: in the app as a small card, in a notebook or outside the
   app as a message of the phone. WORK.online(f) is called whenever the phone is online again. WORK.remind() hands Android what Amani could say on the coming
   days: at most one message a day, never about days he missed, marks or exams.
   DATA.tell = { ready: 0 off, day: 0 off, hour, asked: the phone has asked him once }     DATA.auto = { topics: 1, classes: 1 }  what is done without asking */
const NativeWork=nativePlugin('StudyFolioWork');
const WORK=(()=>{
  const online=new Set(),shown=new Map(),late=new Map();let may={may:false,ask:false},back=0,going='';
  const T=()=>{if(!DATA.tell||typeof DATA.tell!=='object'||Array.isArray(DATA.tell))DATA.tell={};return DATA.tell};
  const auto=()=>{if(!DATA.auto||typeof DATA.auto!=='object'||Array.isArray(DATA.auto))DATA.auto={};return DATA.auto};
  const isBack=()=>{clearTimeout(back);back=setTimeout(()=>online.forEach(f=>{try{f()}catch(e){console.warn('online',e)}}),900)};
  addEventListener('online',isBack);online.add(()=>lookAgain());
  const say=(id,o)=>{shown.set(id,Date.now());NativeWork.work({id,on:true,title:String(o.title||''),text:String(o.text||''),share:Number.isFinite(o.share)?Math.round(o.share*100):-1}).catch(()=>{})};
  const api={
    set:T,auto,
    online:f=>{online.add(f);return()=>online.delete(f)},
    on(id,o){if(!NativeWork)return;clearTimeout(late.get(id));const w=1000-(Date.now()-(shown.get(id)||0));if(w<=0)say(id,o);else late.set(id,setTimeout(()=>say(id,o),w))},
    off(id){if(!NativeWork)return;clearTimeout(late.get(id));late.delete(id);shown.delete(id);NativeWork.work({id,on:false}).catch(()=>{})},
    /* does the phone keep the app alive for us? Then the screen may go dark meanwhile */
    keeps:()=>!!NativeWork,
    tell(o){
      if(T().ready===0)return;
      if(!document.hidden&&S.screen==='home'){dispatchEvent(new CustomEvent('sf-note',{detail:{title:o.title,text:o.text,go:o.go||''}}));return}
      if(NativeWork)NativeWork.tell({id:o.id||'',title:o.title,text:o.text||'',go:o.go||'home'}).catch(()=>{});
    },
    may:()=>may,
    /* the phone's own question, once, at a moment when he can see what it is for; byHand: he asked for it in Settings */
    async ask(byHand){
      if(!NativeWork)return may;may=await NativeWork.may().catch(()=>may);
      if(!may.may&&(byHand||!T().asked)){const first=!T().asked;T().asked=1;save();if(may.ask||first)may=await NativeWork.ask().catch(()=>may);if(byHand&&!may.may)await NativeWork.settings().catch(()=>{})}
      if(may.may)api.remind();refresh();return may;
    },
    lines,
    remind(){if(!NativeWork)return;const t=T();NativeWork.remind({on:t.day!==0,hour:Number.isFinite(t.hour)?t.hour:17,lines:t.day===0?[]:lines()}).catch(()=>{})},
    now(){return NativeWork?NativeWork.remindNow().then(r=>!!r.shown).catch(()=>false):Promise.resolve(false)},
  };
  function refresh(){if(window.SHELL)SHELL.refresh()}
  /* What she could say, first what is really waiting for him, then a word that is true on any day. */
  function lines(){
    const l=[],c=Object.entries(DATA.classes||{}).filter(([k])=>!(DATA.room&&DATA.room.seen||{})[k.replace('/','-')]).sort((a,b)=>b[1].at-a[1].at),q=DATA.making&&Array.isArray(DATA.making.q)?DATA.making.q.length:0;
    const page=[...DATA.books].filter(b=>b.touched||b.used).sort((a,b)=>(b.used||0)-(a.used||0))[0];
    if(q)l.push({title:'I can record again',text:q===1?'One class is waiting for my voice. Open StudyFolio and I will finish it.':`${q} classes are waiting for my voice. Open StudyFolio and I will go on with them.`,go:'work'});
    if(c[0])l.push({title:'Your class is ready',text:`“${c[0][1].t}”, ${Math.max(1,Math.round(c[0][1].secs/60))} minutes. Come and sit with me.`,go:'class:'+c[0][0]});
    if(api.back>0)l.push({title:api.back===1?'One question is back':'Some questions are back',text:'You met them some days ago. Try them again, with new numbers, while they are still fresh.',go:'again'});
    if(page)l.push({title:'Go on where you stopped',text:`${page.title||'Your notebook'} is open at your page. One question is enough to begin.`,go:'book:'+page.id});
    if(c[1])l.push({title:'One more for you',text:`I made a class on “${c[1][1].t}”. Watch it, then try one yourself.`,go:'class:'+c[1][0]});
    l.push(
      {title:'Ten quiet minutes',text:'You, your notebook and one topic. That is enough for today.',go:'school'},
      {title:'Try it again',text:'Pick one question that beat you before. You know more now than you did then.',go:'home'},
      {title:'Teach me something',text:'Explain one topic to me in your own words. If you can teach it, you own it.',go:'home'},
      {title:'Something new?',text:'Open a topic you have never touched. I will start from the very beginning.',go:'school'},
      {title:'Did class make sense today?',text:'If one line did not, bring it to me and we will look at it together.',go:'home'});
    return l.slice(0,9);
  }
  /* a message was touched */
  async function go(g){if(!g||g===going)return;going=g;setTimeout(()=>{going=''},1500);if(window.SHELL)await SHELL.whenApp();if(g==='update'){UP.later=0;checkUpdate(false);return}if(window.SHELL&&SHELL.go)SHELL.go(g)}
  if(NativeWork){
    try{Promise.resolve(NativeWork.addListener('net',isBack)).catch(()=>{});Promise.resolve(NativeWork.addListener('go',e=>go(e&&e.go))).catch(()=>{})}catch(e){}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)api.remind();else NativeWork.may().then(m=>{if(m.may!==may.may){may=m;refresh()}}).catch(()=>{})});
  }
  /* once the notebooks are read and the welcome is over */
  api.start=async()=>{
    if(NativeWork){may=await NativeWork.may().catch(()=>may);const w=await NativeWork.went().catch(()=>null);if(w&&w.go)go(w.go);
      if(!RO&&!may.may&&!T().asked&&DATA.books.length)setTimeout(()=>{if(!document.hidden)api.ask()},4000);api.remind()}
    if(RO)return;const m=DATA.making,wait=(m&&Array.isArray(m.q)&&m.q.length)||auto().classes,want=(Array.isArray(DATA.want)&&DATA.want.length)||auto().topics,voice=Array.isArray(DATA.voices)&&DATA.voices.length,rec=Array.isArray(DATA.wantcls)&&DATA.wantcls.length;
    if(wait||want||voice||rec)setTimeout(async()=>{try{if(want)(await import('./topics.js')).TOPICS.go();if(voice)(await import('./voices.js')).VOICES.go();if(rec){const{REC}=await import('./recorded.js');await REC.start();REC.go()}if(wait)(await import('./maker.js')).MAKER.go()}catch(e){console.warn('work',e)}},5000);
  };
  return api;
})();
window.WORK=WORK;
