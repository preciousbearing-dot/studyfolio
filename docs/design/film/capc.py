import sys,os,json,base64; S='/tmp/claude-0/s/905283288481/scratchpad'; os.chdir(S+'/try'); sys.path.insert(0,'tests')
from playwright.sync_api import sync_playwright
import test_classes as X
ROOT=X.ROOT; C=ROOT/'classes'
def run(p,tid,title,part,k,name,times):
    ix=json.loads((ROOT/'topics/index.json').read_text())['topics']; e=max((t for t in ix if t['id']==tid),key=lambda t:t['version'])
    A=X.app(p,{}, {'index.json':(ROOT/'topics/index.json').read_text(), e['file']:(ROOT/'topics'/e['file']).read_text()}, w=390,h=844,**({'dpr':2} if 0 else {})); ev=A.ev; pg=A.pg
    ev("([r,o])=>{Capacitor.Plugins.StudyFolioTopics.recorded=async({name})=>name.endsWith('.ogg')?{data:o}:{text:r[name]}}",[{'index.json':(C/'index.json').read_text(),k+'.json':(C/(k+'.json')).read_text()},base64.b64encode((C/(k+'.ogg')).read_bytes()).decode()])
    A.school(); pg.get_by_text(CLS[title],exact=True).first.click(); A.w(500); A.topic(title); A.tap('Get the lesson',1500); pg.click('.sh-lescard'); A.w(700); pg.locator('.sh-part').nth(part).click(); A.w(700); A.tap('Get it and watch',700); A.wait(f"DATA.classes&&DATA.classes['{k}']",9000); A.w(600)
    if pg.locator('.sh-board').count()==0: pg.click('.sh-read .sh-watch')
    A.wait('!!window.BOARD&&BOARD.now()>1',20000); A.w(1500)
    ev("(()=>{window.PLAYICON=[...document.querySelectorAll('.sh-board button,.sh-boardwrap button')].map(b=>b.innerHTML);return 0})()"); ev('BOARD.pause()'); A.w(400)
    ev("(()=>{[...document.querySelectorAll('.sh-board button,.sh-boardwrap button')].forEach((b,i)=>{if(b.innerHTML!==PLAYICON[i]&&b.querySelector('svg'))b.innerHTML=PLAYICON[i]});return 0})()")
    os.makedirs(f'{S}/film/app/{name}',exist_ok=True); print(name,len(times),ev('[innerWidth,innerHeight,devicePixelRatio]'))
    for i,t in enumerate(times):
        ev(f'BOARD.seek({t:.3f})'); A.w(25); pg.screenshot(path=f'{S}/film/app/{name}/{i:04d}.jpg',type='jpeg',quality=93)
seg=lambda *a:[t for x,y in a for t in [x+i/30 for i in range(round((y-x)*30))]]
n=sys.argv[1]
def ship():
    # quick through the second leg, then her own speed
    o=[]
    for i in range(210):
        f=16.4+i/30; o.append(21.0+(f-16.4)*(13.6/2.1) if f<18.5 else 34.6+(f-18.5)*(5.6/.35) if f<18.85 else 40.2+(f-18.85) if f<20.85 else 42.2+(f-20.85)*(4.7/1.0) if f<21.85 else 46.9+(f-21.85))
    return o
CLS={'Bearings and distances':'SS2','Surface areas':'SS3','Probability':'SS1','Simple equations':'SS1'}
J={'ship':('bearings','Bearings and distances','bearings/journeys',ship()),'coin':('probability','Probability','probability/likely',seg((0,1.4),(6.15,10.2))),'balance':('linear-equations','Simple equations','linear-equations/what',seg((23.85,29.2))),'cone':('solids','Surface areas','solids/cones',seg((20.4,25.0)))}
if __name__=='__main__':
    tid,title,k,times=J[n]; ix=json.loads((ROOT/'topics/index.json').read_text())['topics']; e=max((t for t in ix if t['id']==tid),key=lambda t:t['version']); part=[q['id'] for q in json.loads((ROOT/'topics'/e['file']).read_text())['parts']].index(k.split('/')[1])
    if '--few' in sys.argv: times=times[::len(times)//2]
    with sync_playwright() as p: run(p,tid,title,part,k,n,times)
