'use strict';
/* Key speed (spec PERF-01, PERF-08): the time from a key press to the frame that shows it.
   Only times are kept (the last 300 keys, in memory), never what was typed. Settings shows them in the test app. */
var TIMING=window.TIMING={   /* var: the engine module (nb2.js) reaches it as window.TIMING */
 keys:[],t0:0,
  mark(e){this.t0=e&&e.timeStamp?e.timeStamp:performance.now()},
  /* called after the page is drawn: the next frame is the one that shows the key */
  drawn(){const t0=this.t0;if(!t0)return;this.t0=0;requestAnimationFrame(t=>{this.keys.push(Math.max(0,t-t0));if(this.keys.length>300)this.keys.shift()})},
  stats(){const a=this.keys.slice().sort((x,y)=>x-y),q=p=>a.length?Math.round(a[Math.min(a.length-1,Math.floor(p*a.length))]):0;return{n:a.length,median:q(.5),p95:q(.95)}}};
