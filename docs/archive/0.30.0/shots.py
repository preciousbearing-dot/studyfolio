"""Takes the pictures in screens/ (as PNG, into build/shots). Needs build/www of the version wanted; run from the top of the repository:
. tools/pw_env.sh && python3 docs/archive/0.30.0/shots.py light (or dark)"""
import functools,http.server,threading,sys,os,json
sys.path.insert(0,'tests')
from playwright.sync_api import sync_playwright
from sfenter import enter,until
O='build/shots/';os.makedirs(O,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='build/www'));threading.Thread(target=sv.serve_forever,daemon=True).start()
dark=sys.argv[1]=='dark'
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),device_scale_factor=3,has_touch=True,is_mobile=True);g=c.new_page();g.on('pageerror',lambda e:print('ERR',e))
    ev=g.evaluate;w=g.wait_for_timeout
    g.goto(f'http://127.0.0.1:{sv.server_port}/index.html')
    if not dark:
        w(1200);g.screenshot(path=O+'01-splash.png')
    until(g,"!!window.SHELL&&SHELL.phase()!=='splash'")
    if not dark:w(700);g.screenshot(path=O+'02-tour.png')
    enter(g);w(400);ev(open('docs/design/new-look-2/nb/book.js').read()+";window.__s=NBSEED");ev("canSave=false;save=()=>{};DATA.books=structuredClone(__s.books);DATA.name='Precious';DATA.lastExport=Date.now();DATA.books.forEach((b,i)=>b.used=Date.now()-i*36e5);DATA.ink={on:1,way:'picture',speed:'normal'};SHELL.refresh()");w(900)
    if ev("S.screen")=='book2':ev("goBack()");w(1500)
    if dark:ev("DATA.mode='dark';save();SHELL.applyTheme&&SHELL.applyTheme();SHELL.refresh()");w(600)
    n=[3]
    def shot(k):g.screenshot(path=O+f'{n[0]:02d}-{k}{"-dark" if dark else ""}.png');n[0]+=1
    def tab(t):g.click(f'#shell .sh-tab >> text={t}');w(1100)
    shot('home')
    for t in('Library','School','Classroom'):
        try:tab(t);shot(t.lower())
        except Exception as e:print(t,str(e)[:150])
    tab('School')
    print(ev("[...document.querySelectorAll('#shell button')].map(b=>(b.getAttribute('aria-label')||b.textContent).slice(0,30)).join(' | ')")[:900])
    try:
        g.locator('#shell button',has_text='Quadratic equations').first.click(timeout=4000);w(1200);shot('topic')
    except Exception as e:print('topic',str(e)[:120])
    ev("goBack()");w(600);tab('Home')
    g.locator('#shell button',has_text='Open page').first.click(timeout=6000);w(2600);ev("NB2.turn(3-S.pg)");w(1500);shot('notebook')
    ev("S.kb||DO.kb()");w(900);shot('keyboard');ev("DESK.act('calc')");w(1500);shot('calculator')
    print(ev("[DATA.mode,DATA.theme,S.calc,DATA.books.map(b=>b.title)]"));b.close()
