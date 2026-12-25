/* The four themes, each a light and a dark one; the letters; the sky over a whole day; the two bubbles Amani speaks in.
   A theme is a ground, an ink, one strong colour and one that answers it. The sculptures follow: pc is [blue, red] as this theme sees them. */
const THEMES={
paper:{n:'Paper',s:'White, ink and cobalt',
 l:{paper:'#f5f5f3',raise:'#ffffff',sunk:'#e9e9e6',ink:'#131418',ink2:'#5d6068',line:'rgba(19,20,24,.13)',blue:'#2b3fd0',onblue:'#fff',act:'#131418',onact:'#fff',red:'#cc361d',good:'#1d7a50',page:'#fefefc',rule:'#a9c6e2',margin:'#e39a94',pen:'#1d3a94',deep:'#1b2150'},
 d:{paper:'#000000',raise:'#141519',sunk:'#202127',ink:'#ffffff',ink2:'#aeb1bb',line:'rgba(255,255,255,.17)',blue:'#98a6ff',onblue:'#0a0d2e',act:'#ffffff',onact:'#000',red:'#ff7a5e',good:'#58d69a',page:'#08090b',rule:'#26344b',margin:'#7b3f3d',pen:'#cfd8ff',deep:'#161b45'}},
adire:{n:'Adire',s:'Indigo cloth and persimmon',pc:[[.145,.19,.52],[.93,.45,.12]],
 l:{paper:'#e3eaf7',raise:'#f9fbff',sunk:'#d2dcef',ink:'#0c1440',ink2:'#4c5884',line:'rgba(16,28,92,.17)',blue:'#232f8f',onblue:'#fff',act:'#141d63',onact:'#fff',red:'#b8430a',good:'#176b52',page:'#f8faff',rule:'#9fb7e0',margin:'#e59a6c',pen:'#1a2a86',deep:'#141d63'},
 d:{paper:'#040819',raise:'#0f1737',sunk:'#1a2450',ink:'#f1f5ff',ink2:'#a5b2d8',line:'rgba(178,200,255,.2)',blue:'#8fb6ff',onblue:'#04102e',act:'#f1f5ff',onact:'#060b24',red:'#ff9457',good:'#5fdcb0',page:'#070d26',rule:'#23356b',margin:'#8a4a2a',pen:'#c9dcff',deep:'#131c4c'}},
harmattan:{n:'Harmattan',s:'Dust, clay and a clear sky',pc:[[.76,.27,.11],[.13,.33,.72]],
 l:{paper:'#f0dfd3',raise:'#fff9f4',sunk:'#e4cdbd',ink:'#28130b',ink2:'#735446',line:'rgba(70,30,12,.18)',blue:'#a9360f',onblue:'#fff',act:'#28130b',onact:'#fff',red:'#1f55b5',good:'#3f6b1c',page:'#fffaf5',rule:'#b9cbdd',margin:'#e0937a',pen:'#1d3a94',deep:'#4a1c0c'},
 d:{paper:'#090402',raise:'#1d100a',sunk:'#2f1c13',ink:'#fff4ec',ink2:'#cbb0a1',line:'rgba(255,214,188,.19)',blue:'#ff9767',onblue:'#2c0c01',act:'#fff4ec',onact:'#170a05',red:'#8db8ff',good:'#a9d977',page:'#100804',rule:'#3a2a24',margin:'#8a4129',pen:'#ffdcc6',deep:'#3a170b'}},
zobo:{n:'Zobo',s:'Hibiscus, blush and marigold',pc:[[.56,.06,.27],[.96,.56,.1]],
 l:{paper:'#f8e6ec',raise:'#fffbfc',sunk:'#efd0da',ink:'#2b0a1b',ink2:'#775063',line:'rgba(84,10,46,.16)',blue:'#97104a',onblue:'#fff',act:'#3b0b24',onact:'#fff',red:'#b04600',good:'#1c6f55',page:'#fffbfc',rule:'#d9bccd',margin:'#e78fa8',pen:'#4b1a6b',deep:'#4c0a2b'},
 d:{paper:'#0a0207',raise:'#200b17',sunk:'#341426',ink:'#fff1f6',ink2:'#d2a9bc',line:'rgba(255,190,216,.19)',blue:'#ff8fba',onblue:'#34051b',act:'#fff1f6',onact:'#1a0610',red:'#ffb14d',good:'#6cdcb4',page:'#13050d',rule:'#40203a',margin:'#8f2f55',pen:'#ffd3e6',deep:'#450b2a'}}};
/* what the app's notebook is told: the same colours under the names its own style sheets use */
const NBV=(t,d)=>{const c=t[d?'d':'l'];return{'--forest':c.blue,'--onp':c.onblue,'--brass':c.blue,'--bg':c.paper,'--fg':c.ink,'--mute':c.ink2,'--card':c.raise,'--chipbg':c.sunk,'--rule':c.line,'--bar':c.raise,'--onbar':c.ink,'--key':c.raise,'--keyalt':c.sunk,'--red':c.red,'--good':c.good,'--act':c.act,'--onact':c.onact,'--sunk':c.sunk,'--deep':c.deep}};
const NBP=(t,d)=>{const c=t[d?'d':'l'];return{'--paper':c.page,'--ink':c.pen,'--line':c.rule,'--margin':c.margin}};
/* the notebook as it is in the app today: Forest, from shell/src/theme.ts */
const F0={l:{'--forest':'#153C32','--onp':'#F6F1E7','--brass':'#A9803A','--bg':'#F6F1E7','--fg':'#1C2622','--mute':'#5B6661','--card':'#FFFDF8','--chipbg':'#EAE2D2','--rule':'#DDD3C1','--bar':'#153C32','--onbar':'#F6F1E7','--key':'#FFFDF8','--keyalt':'#EAE2D2'},d:{'--forest':'#D3B47A','--onp':'#0C1A16','--brass':'#D3B47A','--bg':'#0C1A16','--fg':'#EEE8DC','--mute':'#A3ADA7','--card':'#13261F','--chipbg':'#1C3029','--rule':'#24392F','--bar':'#13261F','--onbar':'#EEE8DC','--key':'#1C3029','--keyalt':'#0C1A16'},
 p:[{'--paper':'#fcfbf7','--ink':'#1f2b57','--line':'#9cc6da','--margin':'#d98c99'},{'--paper':'#16211D','--ink':'#DCE6F2','--line':'#2f4a52','--margin':'#7a4650'}]};
/* one matrix turns cobalt into a theme's own colour and red into its answer, and leaves white white */
function pics(t){if(!t.pc)return'';const src=[[.25,.32,.87],[.89,.28,.2],[1,1,1]],to=[...t.pc,[1,1,1]],[a,b,c]=src,
  det=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]),
  inv=[[(b[1]*c[2]-b[2]*c[1]),(a[2]*c[1]-a[1]*c[2]),(a[1]*b[2]-a[2]*b[1])],[(b[2]*c[0]-b[0]*c[2]),(a[0]*c[2]-a[2]*c[0]),(a[2]*b[0]-a[0]*b[2])],[(b[0]*c[1]-b[1]*c[0]),(a[1]*c[0]-a[0]*c[1]),(a[0]*b[1]-a[1]*b[0])]].map(r=>r.map(x=>x/det));
  return[0,1,2].map(k=>[0,1,2].map(i=>inv[i].reduce((s,x,j)=>s+x*to[j][k],0).toFixed(4)).join(' ')+' 0 0').join(' ')+' 0 0 0 1 0'}

/* ---- letters: the interface and the voice that goes with it ---- */
const G='https://fonts.googleapis.com/css2?display=swap&family=';
const TYPE={editorial:['Editorial','Schibsted Grotesk','Newsreader','400 33px/1.08','-.025em',''],
 studio:['Studio','Geist','Instrument Serif','400 37px/1.02','-.02em','Geist:wght@400..800&family=Instrument+Serif:ital@0;1'],
 atelier:['Atelier','Instrument Sans','Fraunces','400 32px/1.08','-.035em','Instrument+Sans:wght@400..700'],
 poster:['Poster','Bricolage Grotesque','Source Serif 4','400 32px/1.1','-.03em','Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..600;1,8..60,400'],
 signal:['Signal','Funnel Display','Literata','400 30px/1.12','-.03em','Funnel+Display:wght@400..800&family=Literata:ital,opsz,wght@0,7..72,400..600;1,7..72,400'],
 clear:['Clear','Hanken Grotesk','Playfair','400 33px/1.08','-.02em','Hanken+Grotesk:wght@400..800&family=Playfair:ital,opsz,wght@0,5..1200,400..600;1,5..1200,400']};
const HELLO={pair:['With the letters'],bodoni:['Bodoni','400 31px/1.1','Bodoni Moda','-.02em',''],gloock:['Gloock','400 30px/1.12','Gloock','-.01em','Gloock'],fraunces:['Fraunces','400 32px/1.08','Fraunces','-.035em',''],plain:['Grotesk','600 29px/1.08','','-.04em','']};
const READ={pair:['With the letters'],news:['Newsreader','Newsreader'],source:['Source Serif','Source Serif 4','Source+Serif+4:ital,opsz,wght@0,8..60,400..600;1,8..60,400'],lit:['Literata','Literata','Literata:ital,opsz,wght@0,7..72,400..600;1,7..72,400'],grot:['Grotesk',''],kalam:['Kalam','Kalam']};
const fetched={};const font=f=>{if(!f||fetched[f])return;fetched[f]=1;document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:G+f}))};

/* ---- the sky: [hour, top, low, light, how dark]. Every minute lies between two of them ---- */
const SKY=[[0,'#0a0e2b','#1f2763','#b9c4ff',1],[3.5,'#0d1233','#2a2f6e','#b9c4ff',1],[4.8,'#1c1f55','#a35a86','#ffb58a',.85],[5.7,'#5c62ad','#ffb48c','#ffd9a0',.3],[6.6,'#a8c6f5','#ffdcae','#fff0c4',0],[9,'#a9d2fb','#e6f1fb','#fff6d6',0],[12.5,'#8fc6fb','#dceefc','#ffffff',0],[15.5,'#9ccaf7','#f7ebd2','#ffeebc',0],[17.3,'#a9b9ef','#ffd2a0','#ffdb94',0],[18.4,'#7a74bd','#ff9e78','#ffbd78',.25],[19.2,'#33336f','#c0698a','#ff9f86',.8],[20.3,'#151a48','#3c4190','#c0c9ff',1],[24,'#0a0e2b','#1f2763','#b9c4ff',1]];
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function skyAt(h){let i=1;while(SKY[i][0]<h)i++;const a=SKY[i-1],b=SKY[i],k=(h-a[0])/(b[0]-a[0]),m=j=>{const p=hx(a[j]),q=hx(b[j]);return`rgb(${p.map((v,n)=>Math.round(v+(q[n]-v)*k))})`};return{top:m(1),low:m(2),light:m(3),dark:a[4]+(b[4]-a[4])*k,
  /* the light crosses from the left at dawn to the right at dusk; the moon does the same through the night */
  x:h>=5&&h<=19?(h-5)/14:((h+24-19)%24)/10}}

/* ---- the two bubbles, drawn to the size of what she says ---- */
function bubble(kind,w,h,left,under){
  const I='var(--bi)',F='var(--bf)',T=12,W=w+4,H=h+T,flip=`transform="${left?`translate(${w} 0) scale(-1 1)`:''} ${under?`translate(0 ${H}) scale(1 -1)`:''}"`,n=w-25;
  if(kind==='speech'){const r=Math.min(h/2,32),pill=(x,y,ww,hh)=>`<rect x="${x}" y="${y}" width="${ww}" height="${hh}" rx="${r}"/>`;
    return`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><g ${flip}><g fill="${I}">${pill(4,3.5,w-2.6,h-3)}</g><g fill="${F}" stroke="${I}" stroke-width="2.2" stroke-linejoin="round">${pill(1.2,1.2,w-2.4,h-2.4)}<path d="M${n-17} ${h-1.4}q3 9 17 ${T-1}q-5-6-4-${T-1}"/></g><path d="M${n-17.5} ${h-4}h15v3.6h-15z" fill="${F}"/><path d="M${w-r-3} 7.500a${r-7} ${r-7} 0 0 1 ${r-4} ${r-5}" fill="none" stroke="${I}" stroke-width="2" stroke-linecap="round"/></g></svg>`}
  const egg=(dx,dy,g)=>{let d='';for(let i=0;i<48;i++){const a=i*Math.PI/24,s=v=>Math.sign(v)*Math.abs(v)**.78;d+=(i?'L':'M')+(w/2+dx+(w/2-1.4+g)*s(Math.cos(a))).toFixed(1)+' '+(h/2+dy+(h/2-1.4+g)*s(Math.sin(a))).toFixed(1)}return`<path d="${d}z"/>`};
  const c=[[w*.8,h*.87,h*.13,h*.12]],tr=[[n-1,h+1.6,5.4],[n+7,h+9,2.7]],E=(l,dx,dy,g=0)=>l.map(e=>`<ellipse cx="${e[0]+dx}" cy="${e[1]+dy}" rx="${e[2]+g}" ry="${(e[3]??e[2])+g}"/>`).join('');
  return`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><g ${flip}><g fill="${I}">${egg(1.6,3,0)}${egg(0,0,1.1)}${E(c,1.600,3)}${E(c,0,0,1.100)}</g><g fill="${F}">${egg(0,0,-1.1)}${E(c,0,0,-1.100)}</g><g fill="${F}" stroke="${I}" stroke-width="1.900">${E(tr,0,0)}</g></g></svg>`}
