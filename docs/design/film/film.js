import * as T from '/vendor/three/three.module.min.js';
const q=new URLSearchParams(location.search),K=+(q.get('k')||1),W=Math.round(1080*K),H=Math.round(1920*K);
const o=document.getElementById('o');o.width=W;o.height=H;const g=o.getContext('2d');
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*x*(x*(x*6-15)+10)},out=(a,b,t)=>1-Math.pow(1-clamp((t-a)/(b-a)),4),mix=(a,b,p)=>a+(b-a)*p,D=Math.PI/180;
const gl=document.createElement('canvas');const R=new T.WebGLRenderer({canvas:gl,antialias:true,alpha:true,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setSize(W,H,false);R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.12;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,W/H,.1,400);
/* ---- sky, the same for the dome and for what the water mirrors ---- */
const SKY=`uniform float uDay;uniform float uT;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 top=vec3(.004,.014,.045),mid=vec3(.012,.058,.150),low=vec3(.050,.150,.270),warm=vec3(1.0,.36,.11);
 float side=pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(.55,0.,-1.))),0.),5.);
 vec3 c=mix(low,mid,smoothstep(0.,.20,y));c=mix(c,top,smoothstep(.12,.75,y));c+=warm*side*exp(-y*13.)*.60;c+=vec3(.55,.22,.20)*side*exp(-y*6.)*.22;
 return c*mix(.10,1.,uDay);}
vec3 stars(vec3 d){if(d.y<.03)return vec3(0.);vec2 u=vec2(atan(d.x,-d.z)*70.,asin(d.y)*70.);vec2 i=floor(u),f=fract(u)-.5;float r=h21(i);vec2 p=(vec2(h21(i+3.1),h21(i+7.7))-.5)*.7;float s=smoothstep(.055,.0,length(f-p))*step(.90,r);return vec3(.8,.9,1.)*s*(.35+.65*h21(i+1.7))*smoothstep(.10,.40,d.y)*mix(1.,.35,uDay)*(.8+.2*sin(uT*2.+r*90.));}`;
const U={uDay:{value:1},uT:{value:0}};
const dome=new T.Mesh(new T.SphereGeometry(180,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:SKY+'varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(sky(n)+stars(n),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));scene.add(dome);
/* ---- the sea ---- */
const WAVES=[[.9,.30,5.2,.045,.9],[-.5,.85,3.4,.030,1.1],[.25,-.97,2.1,.018,1.4],[-.93,-.35,1.45,.011,1.7]];
const wY=(x,z,t)=>WAVES.reduce((s,[dx,dz,l,a,v])=>s+a*Math.sin((dx*x+dz*z)*6.2832/l+t*v),0);
let det='';{let a=0;const rnd=i=>{const s=Math.sin(i*91.7)*43758.5;return s-Math.floor(s)};for(let i=0;i<15;i++){a+=2.39996;const l=1.15*Math.pow(.80,i)+.03,k=6.2832/l,A=.17*Math.pow(l,.35)*(.8+.4*rnd(i));det+=`{float f=1.-smoothstep(${(l*26).toFixed(2)},${(l*80).toFixed(2)},dist);if(f>.0){float ph=dot(p+w*.${10+i},vec2(${Math.cos(a).toFixed(4)},${Math.sin(a).toFixed(4)}))*${k.toFixed(3)}+uT*${(1.5*Math.sqrt(k)*.62).toFixed(3)}+${(rnd(i+9)*6).toFixed(2)};float e=exp(sin(ph)-1.);n+=vec2(${Math.cos(a).toFixed(4)},${Math.sin(a).toFixed(4)})*cos(ph)*e*${A.toFixed(4)}*f;}}\n`}}
const UW={...U,uM:{value:null},uRes:{value:new T.Vector2(W,H)},uB:{value:new T.Vector3()},uH:{value:0},uSpd:{value:0},uNorth:{value:0},uArc:{value:0},uTrail:{value:0},uLine:{value:0},uLamp:{value:1},uTop:{value:0}};
const sea=(()=>{const n=330,half=150,pos=[],ix=[],f=i=>{const u=i/n*2-1;return Math.sign(u)*(Math.abs(u)*9+Math.pow(Math.abs(u),5)*(half-9))};for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)pos.push(f(i),0,f(j));for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;ix.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(pos,3));G.setIndex(ix);
const v=WAVES.map(([dx,dz,l,a,s])=>`{float k=6.2832/${l.toFixed(3)};float ph=(${dx.toFixed(3)}*w.x+${dz.toFixed(3)}*w.z)*k+uT*${s.toFixed(3)};w.y+=${a.toFixed(3)}*sin(ph)*fl;n0+=vec2(${dx.toFixed(3)},${dz.toFixed(3)})*k*${a.toFixed(3)}*cos(ph)*fl;}`).join('\n');
return new T.Mesh(G,new T.ShaderMaterial({uniforms:UW,vertexShader:`uniform float uT;varying vec3 P;varying vec2 n0;void main(){vec4 w4=modelMatrix*vec4(position,1.);vec3 w=w4.xyz;n0=vec2(0.);float fl=1.-smoothstep(20.,60.,length(w.xz-cameraPosition.xz));${v} P=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
fragmentShader:SKY+`uniform sampler2D uM;uniform vec2 uRes;uniform vec3 uB;uniform float uH,uSpd,uNorth,uArc,uTrail,uLine,uLamp,uTop;varying vec3 P;varying vec2 n0;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.25*vn(p*2.1+3.)+.13*vn(p*4.3+7.)+.07*vn(p*8.7+1.);}
float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a;float h=clamp(dot(p-a,e)/max(dot(e,e),1e-6),0.,1.);return length(p-a-e*h);}
void main(){vec2 p=P.xz;float dist=length(cameraPosition-P);vec2 w=vec2(vn(p*.7+uT*.1),vn(p*.7+9.-uT*.08))*2.;vec2 n=vec2(0.);
${det}
float gust=.55+.75*vn(p*.16+vec2(uT*.06,0.));n*=gust;
vec3 V=normalize(cameraPosition-P);vec3 N=normalize(vec3(-n0.x-n.x,1.,-n0.y-n.y));
float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);fr=min(fr,.9);vec3 r=reflect(-V,N);r.y=abs(r.y)+.015;vec3 refl=sky(normalize(r));
vec3 deep=vec3(.004,.030,.062)*mix(.2,1.,uDay),lit=vec3(.012,.115,.165)*mix(.12,1.,uDay);float up=clamp(P.y*5.+.45+dot(n,n)*1.2,0.,1.);vec3 body=mix(deep,lit,up*(.45+.4*uTop));
vec3 c=mix(body,refl,fr);
vec2 suv=gl_FragCoord.xy/uRes+vec2(N.x,-abs(N.z)*.7)*vec2(.05,.075);vec4 m=texture2D(uM,suv);c=mix(c,m.rgb*.75,m.a*clamp(fr*2.2+.22,0.,.8)*(1.-uTop));
/* the lamp on the water */
vec3 L=vec3(uB.x,uB.y+1.35,uB.z)-P;float dl=length(L);L/=dl;vec3 hv=normalize(L+V);c+=vec3(1.,.55,.20)*uLamp*(pow(max(dot(N,hv),0.),140.)*2.6/(1.+dl*.25)+.10/(1.+dl*dl*1.1));
/* the wake, in the boat's own frame */
vec2 d=p-uB.xz;float sa=sin(uH),ca=cos(uH);float al=dot(d,vec2(sa,-ca)),ac=dot(d,vec2(ca,sa));float back=-al-.35;float wd=.24+.17*max(back,0.);float fo=fbm(p*5.+uT*.1),k=exp(-max(back,0.)*.34)*step(0.,back+.2);
float edge=smoothstep(.17,.0,abs(abs(ac)-wd)-.02*fo)*k;float mid=smoothstep(wd,.0,abs(ac))*k*exp(-max(back,0.)*.35);float fm=clamp((edge*1.0+mid*1.3)*smoothstep(.32,.66,fo+.22*(edge+mid)),0.,1.)*uSpd;
float hullf=smoothstep(.15,.0,abs(length(vec2(ac/.36,al/1.06))-1.)*.4)*smoothstep(.35,.62,fo)*(.25+.6*uSpd);c=mix(c,vec3(.62,.76,.84)*mix(.2,.85,uDay),clamp(fm+hullf*.6,0.,.92));
/* what the bearing draws on the water: north, the turn, the way */
float px=max(.012,dist*.0021);vec3 mint=vec3(.42,1.,.80),pe=vec3(1.,.42,.17),wh=vec3(1.);
if(uNorth>0.){float s=seg(p,vec2(0.,-.0),vec2(0.,-26.*uNorth));float v=smoothstep(px*2.0,px*.7,s);c=mix(c,mint*1.05,v*.95);c+=mint*.12*exp(-s*5.)*uNorth;}
if(uLine>0.){vec2 e=vec2(sin(40.*.0174533),-cos(40.*.0174533));float s=seg(p,vec2(0.),e*26.*uLine);float a=dot(p,e);float v=smoothstep(px*2.4,px*.8,s)*smoothstep(.36,.40,fract(a*1.35-.1)+.0);c=mix(c,wh*1.1,v*.9);c+=wh*.05*exp(-s*5.);}
if(uArc>0.){float ra=length(p),an=atan(p.x,-p.y);float R0=2.4;float ins=step(0.,an)*step(an,uArc);float s=abs(ra-R0);float v=smoothstep(px*3.4,px*1.3,s)*ins;c=mix(c,pe*1.5,v);c+=pe*.30*exp(-s*7.)*ins;c+=pe*.16*ins*smoothstep(R0,R0-.02,ra)*(.35+.65*ra/R0);
 vec2 tip=vec2(sin(uArc),-cos(uArc))*R0;c+=pe*.7*exp(-length(p-tip)*9.);}
if(uTrail>0.){vec2 e=vec2(sin(40.*.0174533),-cos(40.*.0174533));}
float fog=smoothstep(22.,120.,dist);c=mix(c,sky(normalize(vec3(-V.x,.012,-V.z))),fog*.92);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}))})();sea.frustumCulled=false;scene.add(sea);
/* ---- the boat ---- */
const boat=new T.Group(),std=(c,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:.42,metalness:0,envMapIntensity:1,...o}),add=(geo,m,x=0,y=0,z=0,up=boat)=>{const e=new T.Mesh(geo,m);e.position.set(x,y,z);e.castShadow=e.receiveShadow=true;up.add(e);return e};
const half=u=>.335*Math.pow(clamp(1-Math.pow(Math.max(0,(u-.42)/.58),2.3)),.72)*(.86+.14*ss(0,.2,u)),sheer=u=>.30+.05*Math.pow(1-u,2)+.27*Math.pow(u,3.2),zAt=u=>1-2.05*u; /* u 0 stern .. 1 bow, bow to -z */
const loft=(y0f,y1f,inset,mt,flare=.0)=>{const nu=70,nv=12,ps=[],ix=[],uv=[];for(const s of[-1,1])for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i/nu,v=j/nv,b=y0f(u),t=y1f(u),y=mix(b,t,v),f=clamp((y+.16)/(sheer(u)+.16)),w=half(u)*(Math.pow(f,.34)*(.80+.2*f)+flare)-inset,rake=.17*Math.pow(u,6)*f;ps.push(s*Math.max(0,w),y,zAt(u)-rake);uv.push(u,v)}const m=(nu+1)*(nv+1);for(const s of[0,1])for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=s*m+i*(nv+1)+j,b=a+nv+1;s?ix.push(a,a+1,b,b,a+1,b+1):ix.push(a,b,a+1,b,b+1,a+1)}const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(ps,3));G.setAttribute('uv',new T.Float32BufferAttribute(uv,2));G.setIndex(ix);G.computeVertexNormals();return add(G,mt)};
const both={side:T.DoubleSide},white=std(0xf1ece0,{clearcoat:.5,clearcoatRoughness:.3,...both}),red=std(0xd8502a,{clearcoat:.4,...both}),navy=std(0x123a63,{clearcoat:.6,...both}),wood=std(0x9b6a3c,{roughness:.6}),dark=std(0x1b2230,{roughness:.5,metalness:.4});
loft(()=>-.16,()=>.05,0,red);loft(()=>.05,u=>sheer(u)-.095,0,navy);loft(u=>sheer(u)-.095,u=>sheer(u)-.06,-.004,std(0xf0b35a,both));loft(u=>sheer(u)-.06,u=>sheer(u)+.02,0,white);loft(u=>sheer(u)-.05,u=>sheer(u)+.02,.028,white);
{const n=60,ps=[],ix=[],c=[];for(let i=0;i<=n;i++){const u=i/n,y=sheer(u)-.055,w=Math.max(0,half(u)*.985-.02);ps.push(-w,y,zAt(u)-.17*Math.pow(u,6),w,y,zAt(u)-.17*Math.pow(u,6))}for(let i=0;i<n;i++){const a=i*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(ps,3));G.setIndex(ix);G.computeVertexNormals();add(G,std(0x8a5f38,{roughness:.7,...both}))}
{const s=new T.Shape(),h=half(0)-.002;const G=new T.PlaneGeometry(1,1);/* the stern board */const ps=[],ix=[];const n=12;for(let j=0;j<=n;j++){const y=mix(-.16,sheer(0)+.02,j/n),f=clamp((y+.16)/(sheer(0)+.16)),w=half(0)*Math.pow(f,.34)*(.8+.2*f);ps.push(-w,y,1,w,y,1)}for(let j=0;j<n;j++){const a=j*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}const B=new T.BufferGeometry();B.setAttribute('position',new T.Float32BufferAttribute(ps,3));B.setIndex(ix);B.computeVertexNormals();add(B,navy);
const nm=document.createElement('canvas');nm.width=512;nm.height=128;const c=nm.getContext('2d');c.fillStyle='#f3e9d6';c.font="600 74px SG";c.textAlign='center';c.fillText('AMANI',256,88);const tx=new T.CanvasTexture(nm);tx.colorSpace=T.SRGBColorSpace;boat.userData.nm=[nm,c,tx];add(new T.PlaneGeometry(.40,.10),new T.MeshStandardMaterial({map:tx,transparent:true,roughness:.6}),0,.165,1.004).castShadow=false}
const rbox=(w,h,d,r=.02)=>{const s=new T.Shape(),x=w/2-r,y=d/2-r;s.absarc(x,y,r,0,Math.PI/2);s.absarc(-x,y,r,Math.PI/2,Math.PI);s.absarc(-x,-y,r,Math.PI,1.5*Math.PI);s.absarc(x,-y,r,1.5*Math.PI,2*Math.PI);const G=new T.ExtrudeGeometry(s,{depth:h-.02,bevelEnabled:true,bevelSize:.008,bevelThickness:.01,bevelSegments:3,curveSegments:6});G.rotateX(-Math.PI/2);return G};
const cab=new T.Group();cab.position.set(0,.255,.28);boat.add(cab);add(rbox(.40,.36,.56,.04),white,0,0,0,cab);add(rbox(.405,.045,.565,.04),red,0,.02,0,cab);add(rbox(.50,.032,.70,.05),red,0,.365,-.02,cab);
const glow=new T.MeshBasicMaterial({color:new T.Color(2.6,1.35,.48)}),fram=std(0x2a2f3a);const win=(w,h,x,y,z,ry)=>{const f=add(new T.BoxGeometry(w+.026,h+.026,.012),fram,x,y,z,cab);f.rotation.y=ry;const p=add(new T.PlaneGeometry(w,h),glow,x+Math.sin(ry)*.0075,y,z+Math.cos(ry)*.0075,cab);p.rotation.y=ry;p.castShadow=false};
win(.125,.12,-.09,.225,.292,0);win(.125,.12,.09,.225,.292,0);for(const s of[-1,1])for(const z of[-.15,.02,.18])win(.115,.12,s*.212,.225,z,s*Math.PI/2);win(.14,.12,-.09,.225,-.292,Math.PI);win(.14,.12,.09,.225,-.292,Math.PI);
const fun=add(new T.CylinderGeometry(.052,.060,.23,36),std(0xf0b35a),.0,.49,.13,cab);add(new T.CylinderGeometry(.054,.054,.05,36),dark,0,.60,.13,cab);add(new T.CylinderGeometry(.0575,.0585,.035,36),navy,0,.50,.13,cab);
const mast=add(new T.CylinderGeometry(.010,.014,.95,12),wood,0,.72,-.30);add(new T.CylinderGeometry(.007,.007,.34,8),wood,0,1.02,-.30).rotation.z=Math.PI/2;const lampM=new T.MeshBasicMaterial({color:new T.Color(6,3.2,1.1)});const lamp=add(new T.SphereGeometry(.034,20,16),lampM,0,1.22,-.30);lamp.castShadow=false;const rope=(a,b)=>{const c=new T.CatmullRomCurve3([new T.Vector3(...a),new T.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2-.03,(a[2]+b[2])/2),new T.Vector3(...b)]);add(new T.TubeGeometry(c,20,.0032,5),std(0xd9cdb4,{roughness:.9}))};rope([0,1.15,-.3],[0,.60,-1.14]);rope([0,1.15,-.3],[.0,.66,.30]);
for(const s of[-1,1]){const pts=[];for(let i=0;i<=24;i++){const u=.52+.44*i/24;pts.push(new T.Vector3(s*(half(u)*.93),sheer(u)+.13,zAt(u)-.15*Math.pow(u,6)))}add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,.0065,6),white);for(let i=0;i<=24;i+=4){const p=pts[i];add(new T.CylinderGeometry(.005,.005,.12,6),white,p.x,p.y-.06,p.z)}}
{const t=add(new T.TorusGeometry(.055,.020,12,32),std(0xf06a35),.225,.42,.30);t.rotation.y=Math.PI/2;for(let i=0;i<4;i++){const a=add(new T.CylinderGeometry(.0215,.0215,.022,12),white,.225,.42+Math.sin(i*Math.PI/2+.78)*.055,.30+Math.cos(i*Math.PI/2+.78)*.055);a.rotation.x=-(i*Math.PI/2+.78)+Math.PI/2*0;}}
{const net=std(0x6f8f88,{roughness:1});for(let i=0;i<5;i++){const e=add(new T.TorusGeometry(.13-.013*i,.022,8,28),net,-.02+.012*Math.sin(i*2),.29+.028*i,.79+.01*Math.cos(i*3));e.rotation.x=Math.PI/2}for(let i=0;i<7;i++)add(new T.SphereGeometry(.024,14,10),std(0xf0703a),-.02+.12*Math.cos(i*.9),.42-.01*(i%3),.79+.10*Math.sin(i*.9))}
scene.add(boat);const pl=new T.PointLight(0xffa552,2.4,6,1.7);pl.position.set(0,1.22,-.30);boat.add(pl);const pw=new T.PointLight(0xffb060,.8,2.2,1.8);pw.position.set(0,.55,.85);boat.add(pw);
const hemi=new T.HemisphereLight(0x8fb9e6,0x0c2438,1.25),rim=new T.DirectionalLight(0xffa069,2.6),fill=new T.DirectionalLight(0x9cc4f2,1.15);rim.position.set(5,2.6,-8);fill.position.set(-4,5,7);fill.castShadow=true;fill.shadow.mapSize.set(2048,2048);Object.assign(fill.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.5,far:20});fill.shadow.bias=-.0008;fill.shadow.normalBias=.01;scene.add(hemi,rim,fill,fill.target);
{const P=new T.PMREMGenerator(R),s=new T.Scene();s.add(new T.Mesh(new T.SphereGeometry(50,32,20),dome.material));scene.environment=P.fromScene(s,.02).texture;scene.environmentIntensity=.8;}
/* ---- the phone ---- */
const phone=new T.Group();{const w=1,h=2.164,r=.135,sh=(w,h,r)=>{const s=new T.Shape(),x=w/2-r,y=h/2-r;s.absarc(x,y,r,0,Math.PI/2);s.absarc(-x,y,r,Math.PI/2,Math.PI);s.absarc(-x,-y,r,Math.PI,1.5*Math.PI);s.absarc(x,-y,r,1.5*Math.PI,2*Math.PI);return s};
const b=new T.Mesh(new T.ExtrudeGeometry(sh(w+.035,h+.035,r+.017),{depth:.07,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:6,curveSegments:24}),new T.MeshPhysicalMaterial({color:0x2b3442,metalness:.9,roughness:.28}));b.position.z=-.09;const f=new T.Mesh(new T.ShapeGeometry(sh(w+.03,h+.03,r+.015),24),new T.MeshBasicMaterial({color:0x04060a}));f.position.z=.0005;
const G=new T.ShapeGeometry(sh(w,h,r),24),p=G.attributes.position,uv=G.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);const tx=new T.Texture();tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;tx.generateMipmaps=true;const s=new T.Mesh(G,new T.MeshBasicMaterial({map:tx,toneMapped:false}));s.position.z=.002;phone.add(b,f,s);}
const ph2=phone.clone(),ph3=phone.clone();for(const p of[ph2,ph3]){const m=p.children[2];m.material=m.material.clone()}
const pScene=new T.Scene();pScene.add(ph2,ph3);pScene.environment=scene.environment;pScene.environmentIntensity=2.2;pScene.add(phone,new T.HemisphereLight(0x9cc4f2,0x101820,1.4));const pr=new T.DirectionalLight(0xffb27a,3);pr.position.set(4,3,2);pScene.add(pr);const pCam=new T.PerspectiveCamera(24,W/H,.1,50);
/* ---- the camera's way ---- */
const VIEWS=[ /* t, position, looks at, fov */
 [0,[1.3,1.55,10.6],[.35,1.75,-6],32],[4.3,[1.05,1.55,9.9],[.30,1.62,-6],32],[7.0,[.25,1.95,8.8],[.05,1.05,-4],33],[10.6,[-.75,2.25,8.5],[.22,1.02,-4],33],[12.9,[-1.15,2.3,8.5],[.38,1.0,-4],33]];
function pose(t){const v3=a=>new T.Vector3(...a);let i=0;while(i<VIEWS.length-2&&t>VIEWS[i+1][0])i++;const a=VIEWS[i],b=VIEWS[i+1],n=VIEWS.length;
 const at=(k,c)=>{const m=j=>{const p=VIEWS[Math.max(0,j-1)],q=VIEWS[Math.min(n-1,j+1)];return (g2(q,k,c)-g2(p,k,c))/((q[0]-p[0])||1)},h=b[0]-a[0],x=clamp((t-a[0])/h),x2=x*x,x3=x2*x;return (2*x3-3*x2+1)*g2(a,k,c)+(x3-2*x2+x)*h*(i?m(i):0)+(-2*x3+3*x2)*g2(b,k,c)+(x3-x2)*h*(i+1<n-1?m(i+1):0)};
 return{p:[0,1,2].map(c=>at(1,c)),l:[0,1,2].map(c=>at(2,c)),f:at(3)}}
const g2=(v,k,c)=>k===3?v[3]:v[k][c];
const mir=new T.WebGLRenderTarget(W>>1,H>>1,{type:T.HalfFloatType}),mirCam=new T.PerspectiveCamera();UW.uM.value=mir.texture;
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},mask=sheet(W,H),mg=mask.getContext('2d'),typ=sheet(W,H),tg=typ.getContext('2d'),bl=sheet(W>>2,H>>2),bg=bl.getContext('2d');
const HE=40*D,dir=[Math.sin(HE),-Math.cos(HE)];
const CLIP={ship:[16.4,210],coin:[23.25,163],cone:[28.75,138],balance:[33.25,160]};const texs={};
async function put(ph,src){let e=texs[src];if(!e){const im=new Image();im.src='app/'+src;await im.decode();const x=new T.Texture(im);x.colorSpace=T.SRGBColorSpace;x.anisotropy=8;x.needsUpdate=true;e=texs[src]=x;const k=Object.keys(texs).filter(n=>/jpg/.test(n));if(k.length>4){texs[k[0]].dispose();delete texs[k[0]]}}const m=ph.children[2].material;if(m.map!==e){m.map=e;m.needsUpdate=true}}
const clip=(n,t)=>`${n}/${String(Math.min(CLIP[n][1]-1,Math.max(0,Math.round((t-CLIP[n][0])*30)))).padStart(4,'0')}.jpg`;
const grain=(()=>{const c=sheet(512,512),x=c.getContext('2d'),d=x.createImageData(512,512);let s=7;for(let i=0;i<d.data.length;i+=4){s=(s*16807)%2147483647;const v=s%255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);return c})();
const px=v=>v*K,font=(c,w,s,f)=>{c.font=`${w} ${px(s)}px ${f}`};
const spaced=(c,s,x,y,sp,al='left')=>{c.letterSpacing=px(sp)+'px';c.textAlign=al;c.fillText(s,px(x),px(y));c.letterSpacing='0px'};
const SUB=[[.5,4.2,'“Next time you see a question like this,|do not start with the calculator.”',2.15],[4.36,6.1,'“Follow the boat first.”'],[6.62,10.75,'From north, clockwise, slowly, until forty degrees.'],[10.78,12.75,'We say zero four zero.'],[13.2,16.5,'Twenty kilometres on that line, and it does not bend.'],[23.3,24.6,'“Heads or tails?”'],[24.68,26.6,'“Okay. Up it goes.”'],[27.75,28.45,'“Tails!”'],[28.85,31.95,'“The bottom swings out, and the side rolls open.”'],[32.5,33.2,'“Flat!”'],[33.25,34.8,'“Watch.”'],[35.7,38.7,'“Ah! You see that? It tipped.”'],[39.6,41.1,'“Do not just cram it.”',0,1],[46.0,47.7,'“And see how fast it is.”',0,1],[51.95,53.45,'“How do you know it is right?”',0,1],[59.85,61.4,'“You will like that one.”',0,1]];
 const great=(txt,y,size,al,face="SG",wt=800,x=540,each)=>{if(al<=0)return;tg.globalCompositeOperation='source-over';tg.clearRect(0,0,W,H);font(tg,wt,size,face);tg.letterSpacing=px(-size*.045)+'px';tg.textAlign='left';const w=tg.measureText(txt).width,x0=px(x)-w/2;const put=(fn)=>{let X=x0;[...txt].forEach((c,i)=>{const a=each?each(i):1,wd=tg.measureText(c).width;tg.globalAlpha=al*a;fn(c,X,px(y+(1-a)*40));X+=wd});tg.globalAlpha=1};
  tg.fillStyle='#f4f1ea';put((c,X,Y)=>tg.fillText(c,X,Y));tg.globalCompositeOperation='destination-out';tg.drawImage(mask,0,0);tg.drawImage(mask,0,0);g.drawImage(typ,0,0);
  tg.globalCompositeOperation='source-over';tg.clearRect(0,0,W,H);tg.strokeStyle='rgba(255,255,255,.95)';tg.lineWidth=px(2.6);tg.lineJoin='round';put((c,X,Y)=>tg.strokeText(c,X,Y));tg.globalCompositeOperation='destination-in';tg.drawImage(mask,0,0);tg.globalCompositeOperation='source-over';g.drawImage(typ,0,0);tg.letterSpacing='0px'};
function subs(t){ for(const[a,b,s,cut,pill]of SUB){const al=ss(a-.05,a+.25,t)*(1-ss(b-.25,b,t));if(al<=0)continue;const pt=s.split('|'),L=pt.length>1?[t<cut?pt[0]:pt[1]]:wrap(s);g.globalAlpha=al;g.textAlign='center';font(g,400,45,'NI');if(pill){const w=g.measureText(L[0]).width+px(76);g.fillStyle='rgba(8,12,40,.88)';g.beginPath();g.roundRect(px(540)-w/2,px(1462),w,px(82),px(41));g.fill()}g.fillStyle='#f6f3ec';g.shadowColor='rgba(2,8,20,.8)';g.shadowBlur=px(18);L.forEach((l,i)=>g.fillText(l,px(540),px((pill?1516:1572)+i*56-(L.length-1)*28)));g.shadowBlur=0;g.globalAlpha=1}
}
function finish(t){ /* a fine grain, and dark in and out */
 g.globalCompositeOperation='overlay';g.globalAlpha=.055;const ox=(Math.floor(t*30)*137)%512,oy=(Math.floor(t*30)*211)%512;for(let y=-oy;y<H;y+=512)for(let x=-ox;x<W;x+=512)g.drawImage(grain,x,y);g.globalAlpha=1;g.globalCompositeOperation='source-over';
 const dk=Math.max(1-ss(0,.45,t),ss(67.3,68,t));const fl=t>62.45&&t<63.05?1-Math.abs(t-62.75)/.3:0;if(dk>0||fl>0){g.fillStyle=`rgba(3,8,18,${Math.max(dk,fl)})`;g.fillRect(0,0,W,H)}}

/* the middle: the other demonstrations, and the app itself, on one blue */
const SC=[ /* from, to, word, x of the letters, how the phone stands: [y, z of the camera, turn from, turn to, lean] */
 {a:23.25,b:28.75,k:'coin',w:['Toss it.'],c:['#2438c9','#101d74'],p:[-.80,4.0,-.42,-.16,.05]},
 {a:28.75,b:33.25,k:'cone',w:['Open it.'],c:['#1f55c9','#0c2768'],p:[-.80,4.0,.40,.15,-.05]},
 {a:33.25,b:38.75,k:'balance',w:['Tip it.'],c:['#2438c9','#101d74'],p:[-.80,4.0,-.34,-.10,.05]}];
const ground=(c,t,gx,gy)=>{const l=g.createLinearGradient(0,0,0,H);l.addColorStop(0,c[0]);l.addColorStop(1,c[1]);g.fillStyle=l;g.fillRect(0,0,W,H);const q=g.createRadialGradient(gx*W,gy*H,0,gx*W,gy*H,W*1.1);q.addColorStop(0,'rgba(140,178,255,.42)');q.addColorStop(1,'rgba(140,178,255,0)');g.fillStyle=q;g.fillRect(0,0,W,H);
 g.strokeStyle='rgba(255,255,255,.055)';g.lineWidth=px(1.2);g.beginPath();for(let x=0;x<=1080;x+=90){g.moveTo(px(x),0);g.lineTo(px(x),H)}for(let y=((-t*10)%90);y<1920;y+=90){g.moveTo(0,px(y));g.lineTo(W,px(y))}g.stroke()};
const phones=(a=1)=>{R.setClearColor(0,0);R.render(pScene,pCam);g.save();g.globalAlpha=.5*a;g.filter=`blur(${px(44)}px) brightness(0)`;g.drawImage(gl,px(26),px(64),W,H);g.restore();g.globalAlpha=a;g.drawImage(gl,0,0,W,H);g.globalAlpha=1};
const big=(txt,y,size,p,x=540,al=1)=>{ /* the letters rise one after the other out of their own line */ font(g,800,size,'SG');g.letterSpacing=px(-size*.045)+'px';g.textAlign='left';g.fillStyle='#f4f1ea';const w=g.measureText(txt).width;let X=px(x)-w/2;g.save();g.beginPath();g.rect(0,px(y-size*.86),W,px(size*1.12));g.clip();g.globalAlpha=al;[...txt].forEach((c,i)=>{const q=out(i*.035,.62+i*.035,p);g.fillText(c,X,px(y+(1-q)*size*1.05));X+=g.measureText(c).width});g.restore();g.letterSpacing='0px'};
const small=(txt,y,a,size=41)=>{if(a<=0)return;g.globalAlpha=a;g.textAlign='center';g.fillStyle='#dfe7ff';font(g,400,size,'NI');g.fillText(txt,px(540),px(y+(1-a)*14));g.globalAlpha=1};
const KEYS=[.42,.56,.72,.88,1.04,1.16,1.27,1.46,1.62,1.74,1.90,2.05,2.24,2.40,2.54,2.70],LINES=[.05,.3,.75,1.35,1.75,2.15,2.6,3.05];
async function middle(t){R.toneMappingExposure=1.1;g.globalCompositeOperation='source-over';g.globalAlpha=1;g.filter='none';pCam.position.set(0,0,6);pCam.fov=24;
 const sc=SC.find(s=>t<s.b);if(sc){const u=t-sc.a,n=sc.b-sc.a,q=out(0,1.1,u),z=u/n,off=ss(n-.28,n,u);ground(sc.c,t,.5+.25*(sc.p[2]<0?1:-1),.35);big(sc.w[0],612,286,u-.05,540,1);
  ph2.visible=ph3.visible=false;await put(phone,clip(sc.k,t));phone.scale.setScalar(1);phone.position.set(0,sc.p[0]-(1-q)*1.9+off*.05,0);phone.rotation.set(-.10+.05*z,mix(sc.p[2],sc.p[3],q)+(sc.p[3]<0?.10:-.10)*z,sc.p[4]*(1-q));pCam.position.z=sc.p[1]+1.05-.22*z;pCam.updateProjectionMatrix();phones();const b=g.createLinearGradient(0,px(1330),0,H);b.addColorStop(0,'rgba(9,16,62,0)');b.addColorStop(.55,'rgba(9,16,62,.62)');b.addColorStop(1,'rgba(9,16,62,.94)');g.fillStyle=b;g.fillRect(0,px(1330),W,H);return}
 const T3=(a,b,c)=>{ph2.visible=!!b;ph3.visible=!!c;phone.visible=true;return Promise.all([put(phone,'ui/'+a+'.png'),b&&put(ph2,'ui/'+b+'.png'),c&&put(ph3,'ui/'+c+'.png')])};
 const fan=(u,n)=>{const e=out(.05,1.0,u),d=u*.03,go=ss(n-.3,n,u),k=1-out(0,.85,u);phone.scale.setScalar(1);phone.position.set(0,-.53-k*2.6-go*.1,.25);phone.rotation.set(-.05,-.08+u*.05,0);ph2.position.set(mix(-.1,-.80,e)-d,-.60-k*2.6,-.55);ph2.rotation.set(-.05,.42+u*.03,.05*e);ph3.position.set(mix(.1,.80,e)+d,-.60-k*2.6,-.55);ph3.rotation.set(-.05,-.42-u*.03,-.05*e);pCam.position.z=7.75-.12*u;phones()};
 const one=(u,tn,z=4.7,y=-.62,rise=1)=>{const q=out(0,.9,u);phone.scale.setScalar(1);phone.position.set(0,y-(1-q)*1.9*rise,0);phone.rotation.set(-.06,tn*(1.6-.9*q)-.12*tn*u,0);pCam.position.z=z-.07*u;phones()};
 const N='#2a3fd6',M='#121f7c',C1='#1f55c9',C2='#0c2768';let u;
 if((u=t-38.75)<3.5){ground([N,M],t,.5,.45);big('All your work.',408,158,u-.05);small('Notebooks, lessons and progress, on one phone',478,ss(.4,.9,u));await T3('library','chart','school');fan(u,3.5);return}
 if((u=t-42.25)<3){ground([C1,C2],t,.7,.4);big('Small sums.',396,182,u-.02);let k=0,n='t00a';KEYS.forEach((a,i)=>{if(u>=a)n=(u<a+.085?'q':'t')+String(i+1).padStart(2,'0')+(u<a+.085?'':'b')});await T3(n);one(u,.15,6.25,-.36);return}
 if((u=t-45.25)<4){ground([N,M],t,.3,.4);big('Serious ones.',420,160,u-.02);const k=LINES.filter(x=>u>=x).length;await T3('w'+Math.min(8,k));one(u,-.20,4.8,-.66+.03*ss(2,3.6,u));return}
 if((u=t-49.25)<2.5){ground([C1,C2],t,.6,.4);const p=u<1.25;big(p?'Further ones.':'And graphs.',408,p?162:184,p?u-.02:u-1.27);await T3(p?'p1':'p2');one(p?u:u-1.25,p?.16:-.16,p?4.8:4.6,p?-.62:-.58,p?1:.35);return}
 if((u=t-51.75)<4){ground([N,M],t,.35,.4);big('It checks.',420,214,u-.02);small('Every line. It finds the one that went wrong.',492,ss(2.2,2.7,u));await T3(u<1.75?'work':'check');const z=ss(1.5,2.8,u);one(u,-.14,mix(5.0,4.5,z),-.72,.6);return}
 if((u=t-55.75)<3.5){ground([C1,C2],t,.5,.5);big('Its own keys.',408,164,u-.02);small('And a calculator that writes on the page',478,ss(.4,.9,u));const k=Math.min(6,Math.floor(u/.5)),A=['k-Basic','k-Algebra','k-Setsstats','k-Calculus','k-Basic','k-Algebra','k-Calculus'],B=['k-Calculus','k-Geometryt','k-Basic','k-Algebra','k-Geometryt','k-Setsstats','k-Geometryt'];await T3(u<2?'slip':'dial',A[k],B[k]);fan(u+.12,3.65);return}
 if((u=t-59.25)<3.5){const k=Math.min(3,Math.floor((u+.01)/.875)),A=['paper','adire','harmattan','zobo'],G=[[N,M],['#1b2a86','#0a1140'],['#a8431b','#4a1706'],['#9c1146','#3c0419']][k];ground(G,t,.5,.45);big('Your look.',408,206,u-.02);small('Paper, Adire, Harmattan, Zobo. Each has its dark.',478,ss(.3,.8,u));const a=A[k];await T3('th-'+a+'-light',a==='paper'?'k-Basic':'nk-'+a+'-light','th-'+a+'-dark');fan(u+.12,3.65);return}}
export async function frame(t){
 const endAt=62.75,E=t>=endAt;U.uT.value=t+3;const day=E?.9:mix(.10,1,ss(3.9,6.3,t));U.uDay.value=day;
 const turn=ss(7.5,10.15,t)*HE,go=clamp(t-13.0),s0=t<13?0:(t<14.6?.5*1.15*Math.pow(t-13,2)/1.6*1.0:.92*1+1.15*(t-14.6)*1);let run=t<13?0:t<14.6?.359*(t-13)*(t-13):.92+1.15*(t-14.6),spd=E?.75:ss(13,14.6,t);
 let bx=dir[0]*run,bz=dir[1]*run,he=turn,rise=E?0:ss(15.3,17.6,t);
 if(E){he=-.10;const u=t-endAt;bx=.32-u*.05;bz=-1.6-u*.5}
 const by=wY(bx,bz,U.uT.value);const e=.5,sl=(wY(bx,bz-e,U.uT.value)-wY(bx,bz+e,U.uT.value)),sr=(wY(bx+.3,bz,U.uT.value)-wY(bx-.3,bz,U.uT.value));boat.position.set(bx,by*.9+.02,bz);boat.rotation.set(sl*.5+spd*.035,-he,sr*.35+Math.sin(t*1.1)*.018,'YXZ');
 UW.uB.value.copy(boat.position);UW.uH.value=he;UW.uSpd.value=spd;UW.uNorth.value=E?0:out(6.95,8.3,t);UW.uArc.value=E?0:turn;UW.uLine.value=E?0:out(12.6,14.4,t);UW.uTop.value=rise;UW.uLamp.value=1;
 sea.position.set(bx,0,bz);
 let v=pose(Math.min(t,12.9));if(!E&&t>12.9){const f=ss(13,16.4,t),r=run;v={p:[v.p[0]+bx*f*1.02,v.p[1]+.1*f,v.p[2]+bz*f*.85],l:[v.l[0]+bx*.9*f+.5*f,v.l[1]-.35*f,v.l[2]+bz*f],f:v.f};const top=[bx*.62,10.5,bz*.62+.02];v.p=v.p.map((x,i)=>mix(x,top[i],rise));v.l=v.l.map((x,i)=>mix(x,[bx*.62,0,bz*.62-.02][i],Math.min(1,rise*1.25)));}
 if(E){const u=t-endAt;v={p:[-.35+u*.03,1.12,7.2-u*.28],l:[0,1.85,-6],f:32}}
 cam.fov=v.f;cam.position.set(...v.p);cam.up.set(0,1,0);if(rise>.9)cam.up.set(0,mix(1,0,(rise-.9)*10),-1);cam.lookAt(...v.l);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 fill.position.set(bx-4,5,bz+7);fill.target.position.set(bx,0,bz);hemi.intensity=1.25*day;rim.intensity=2.6*day;fill.intensity=1.15*day;scene.environmentIntensity=.8*day;
 if(!E&&t>=23.25){await middle(t,great);subs(t);finish(t);return}
 /* the boat in the water's mirror */
 sea.visible=dome.visible=false;boat.scale.set(1,-1,1);const py=boat.position.y;boat.position.y=-py;boat.traverse(m=>{if(m.isMesh)m.castShadow=false});R.setRenderTarget(mir);R.setClearColor(0,0);R.clear();const tm=R.toneMapping;R.toneMapping=T.NoToneMapping;const rx=boat.rotation.x,rz=boat.rotation.z;boat.rotation.x=-rx;boat.rotation.z=-rz;R.render(scene,cam);boat.rotation.x=rx;boat.rotation.z=rz;R.toneMapping=tm;R.setRenderTarget(null);boat.scale.set(1,1,1);boat.position.y=py;boat.traverse(m=>{if(m.isMesh&&!(m.material.isMeshBasicMaterial))m.castShadow=true});
 /* the boat alone: what stands before the letters */
 const T0=(!E&&t>6.6&&t<16.4)||E;if(T0){R.render(scene,cam);mg.clearRect(0,0,W,H);mg.drawImage(gl,0,0)}
 sea.visible=dome.visible=true;R.render(scene,cam);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.filter='none';g.drawImage(gl,0,0,W,H);
 /* great letters behind the boat, and only their line before it */
 if(!E){const a=ss(6.9,7.7,t)*(1-ss(12.75,13.2,t));const deg=Math.round(turn/D);great(String(deg).padStart(3,'0')+'°',1085,430,a,'SG',800,556);
  const b=ss(13.15,13.8,t)*(1-ss(15.7,16.3,t));if(b>0){const km=Math.round(20*ss(13.2,15.6,t));great(km+' km',1085,340,b,'SG',800,540)}}
 /* light spreads a little */
 bg.globalCompositeOperation='source-over';bg.filter='brightness(.72) contrast(2.6)';bg.drawImage(gl,0,0,W>>2,H>>2);bg.filter='none';g.globalCompositeOperation='screen';g.globalAlpha=.50;g.filter=`blur(${px(16)}px)`;g.drawImage(bl,0,0,W,H);g.globalAlpha=.35;g.filter=`blur(${px(54)}px)`;g.drawImage(bl,0,0,W,H);g.filter='none';g.globalAlpha=1;g.globalCompositeOperation='source-over';
 const shade=(y0,y1,a0,a1)=>{const s=g.createLinearGradient(0,px(y0),0,px(y1));s.addColorStop(0,`rgba(4,10,22,${a0})`);s.addColorStop(1,`rgba(4,10,22,${a1})`);g.fillStyle=s;g.fillRect(0,px(Math.min(y0,y1)),W,px(Math.abs(y1-y0)))};shade(1250,1920,0,.62);shade(0,420,.35,0);
 /* the question */
 if(t<4.9){const L=[['A boat sails 20 km on a bearing of',0],['040°, then 15 km on 120°.',1],['How far is it from home?',2]],off=1-ss(4.0,4.6,t);g.textAlign='left';font(g,400,58,'NR');const words=L.flatMap(([s],r)=>{let x=110;return s.split(' ').map(w=>{const a=[w,x,r];x+=g.measureText(w+' ').width/K;return a})});words.forEach(([w,x,r],i)=>{const a=ss(.1+i*.055,.7+i*.055,t)*off;g.globalAlpha=a;g.fillStyle=r===2?'#ffb48a':'#f1ede4';g.fillText(w,px(x),px(640+r*92+(1-a)*(off<1?-18:16)))});g.globalAlpha=ss(0,.5,t)*off;g.fillStyle='#f1ede4';font(g,600,26,'SG');spaced(g,'Question 7',110,530,0);g.fillRect(px(110),px(556),px(860)*out(0,1.2,t),px(1.6));g.globalAlpha=1}
 /* small letters on the water */
 const tag=(p3,s,col,size,a,dx=0,dy=0)=>{if(a<=0)return;const v=new T.Vector3(...p3).project(cam);g.globalAlpha=a;g.fillStyle=col;font(g,700,size,'SG');g.textAlign='center';g.shadowColor='rgba(3,12,26,.7)';g.shadowBlur=px(14);g.fillText(s,(v.x*.5+.5)*W+px(dx),(-v.y*.5+.5)*H+px(dy));g.shadowBlur=0;g.globalAlpha=1};
 if(!E&&t<17){tag([0,.05,-25],'N','#9df3d3',50,ss(7.3,7.9,t)*(1-ss(13.2,13.9,t)),0,-26)}
 /* the phone over the sea */
 if(!E&&t>16.4){const a=ss(16.45,17.7,t),z=ss(16.45,23.3,t);g.fillStyle=`rgba(5,14,30,${.62*a})`;g.fillRect(0,0,W,H);ph2.visible=ph3.visible=false;phone.scale.setScalar(1);await put(phone,clip('ship',t));phone.position.set(0,mix(-3.6,-.55,a),0);phone.rotation.set(mix(-.9,-.07,a)+.03*z,mix(.55,.15,a)-.24*z,mix(.12,.02,a));pCam.position.set(0,0,6.35-.28*z);R.setClearColor(0,0);R.render(pScene,pCam);
  g.save();g.globalAlpha=.55*a;g.filter=`blur(${px(46)}px) brightness(0)`;g.drawImage(gl,px(20),px(60),W,H);g.restore();g.drawImage(gl,0,0,W,H);
  const p1=ss(17.2,17.9,t);g.globalAlpha=p1;g.fillStyle='#f4f1ea';g.textAlign='center';font(g,800,92,'SG');g.letterSpacing=px(-3.4)+'px';g.fillText('He sails. She teaches.',px(540),px(384+(1-p1)*24));g.letterSpacing='0px';font(g,400,40,'NI');g.fillStyle='#c9d8e8';g.globalAlpha=ss(17.6,18.3,t);g.fillText('A real class inside StudyFolio',px(540),px(448));g.globalAlpha=1}
 if(E){const u=t-endAt,a=ss(.15,1.0,u);great('StudyFolio',1165,192,a,'SG',800,540);g.textAlign='center';font(g,400,58,'NI');g.fillStyle='#f4f1ea';const b=ss(.7,1.5,u);g.globalAlpha=b;g.fillText('Maths you can see.',px(540),px(968+(1-b)*16));font(g,600,29,'SG');const c=ss(1.2,2,u);g.globalAlpha=c*.92;g.fillStyle='#dbe6f1';g.fillText('Built for Nigerian secondary school students',px(540),px(1625));g.globalAlpha=1}
 subs(t);
 finish(t)
}
function wrap(s){if(s.length<38)return[s];const w=s.split(' ');let b=0,best=1e9;for(let i=1;i<w.length;i++){const d=Math.abs(w.slice(0,i).join(' ').length-w.slice(i).join(' ').length);if(d<best){best=d;b=i}}return[w.slice(0,b).join(' '),w.slice(b).join(' ')]}
await Promise.all(["800 100px SG","600 20px SG","700 20px SG","400 40px NR","400 40px NI"].map(f=>document.fonts.load(f)));{const[c0,c,tx]=boat.userData.nm;c.clearRect(0,0,512,128);c.fillText('AMANI',256,90);tx.needsUpdate=true}
window.F=async(t,ql=.95)=>{await frame(t);return o.toDataURL('image/jpeg',ql).slice(23)};window.READY=1;
