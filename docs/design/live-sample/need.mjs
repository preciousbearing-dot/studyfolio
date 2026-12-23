import fs from 'fs'; import vm from 'vm';
globalThis.glyph=vm.runInThisContext(fs.readFileSync('site/js/inkdata.js','utf8')+'\n;glyph');
const {THINGS}=await import('./site/js/live.js'); const out={};
for(const id in THINGS){const t=THINGS[id];let n=0,l=null;for(const s of t.strokes){if(l)n+=Math.hypot(s[0][0]-l[0],s[0][1]-l[1])*.55;s.forEach((p,i)=>i&&(n+=Math.hypot(p[0]-s[i-1][0],p[1]-s[i-1][1])));l=s[s.length-1]}out[id]={len:n,box:t.box,pg:t.pg}}
fs.writeFileSync('things.json',JSON.stringify(out));
/* nothing lies on anything else, and all of it is on the page */
const T=Object.entries(THINGS).filter(([k,t])=>t.chars&&!['ax','jk','AB','NO'].includes(k)); for(const[k,t]of T){if(t.box[0]<16||t.box[2]>354||t.box[3]>14.3*36)console.log('off the page',k,t.box.map(Math.round));for(const[m,u]of T)if(k<m&&t.pg===u.pg&&t.box[0]<u.box[2]&&u.box[0]<t.box[2]&&t.box[1]<u.box[3]&&u.box[1]<t.box[3])console.log('touch',k,m)}
console.log(['a','b','r1','E','T1','sq','I'].map(k=>k+' '+out[k].len.toFixed(0)).join(', '));
