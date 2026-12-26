import json,sys,base64,glob,os
sys.path.insert(0,'/home/user/studyfolio/tests')
from playwright.sync_api import sync_playwright
from test_board import Bo, INIT
OUT,TS=sys.argv[1],eval(sys.argv[2]); os.makedirs(OUT,exist_ok=True); H=int(os.environ.get('H','560'))
c=json.load(open('/home/user/studyfolio/classes/indices/what.json')); b=c['boards'][:1]; k=json.loads(json.dumps(c['take'])); k['boards']=k['boards'][:1]; k['end']=41.2
F=sorted(glob.glob('f/*.png')); at=[int(os.path.basename(f)[:-4])/1000 for f in F]
def frame(t):
    n=max([i for i,a in enumerate(at) if a<=t+.001] or [0]); return F[n]
with sync_playwright() as p:
    A=Bo(p,init=INIT,scale=2) if 'scale' in Bo.__init__.__code__.co_varnames else Bo(p,init=INIT)
    A.pg.evaluate("""async([b,k,H])=>{const {ROOM}=await import('./js/room.js');const o=document.createElement('div');o.className='sh-boardwrap black';o.id='zo';o.style.cssText='position:fixed;left:0;top:0;width:360px;height:'+H+'px;z-index:99999;border-radius:0';document.querySelector('#shell').append(o);await document.fonts.ready;const d=document.createElement('div');d.className='sh-board';d.style.cssText='position:absolute;inset:0';o.append(d);window.D=d;window.ZB=ROOM.create(d,b,{say(){},take:k});const m=document.createElement('img');m.style.cssText='position:absolute;left:0;top:128px;width:360px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent);opacity:0';d.prepend(m);window.M=m;const g=document.createElement('i');g.style.cssText='position:absolute;left:-10px;top:150px;width:380px;height:300px;background:radial-gradient(ellipse 50% 50% at 50% 55%,rgba(190,190,235,.13),transparent);opacity:0';d.prepend(g);window.G=g;await new Promise(r=>setTimeout(r,400))}""",[b,k,H])
    last=None; cd=A.pg.context.new_cdp_session(A.pg)
    for i,t in enumerate(TS):
        f=frame(t); e=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x))); op=e((t-1.0)/.8)*(1-e((t-18.95)/.8)); dy=(1-e((t-1.0)/.9))*26+e((t-18.95)/.8)*20
        if f!=last: A.pg.evaluate("async u=>{M.src=u;await M.decode()}",'data:image/png;base64,'+base64.b64encode(open(f,'rb').read()).decode()); last=f
        A.pg.evaluate("([t,o,y])=>{M.style.opacity=o;G.style.opacity=o;M.style.transform=`translateY(${y}px)`;ZB.seek(t)}",[t,op,dy]); A.pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        r=cd.send('Page.captureScreenshot',{'format':'jpeg','quality':95,'clip':{'x':0,'y':0,'width':360,'height':H,'scale':2 if len(sys.argv)<4 else float(sys.argv[3])}}); open(f'{OUT}/{i:05d}.jpg','wb').write(base64.b64decode(r['data']))
