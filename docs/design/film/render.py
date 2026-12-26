import sys,os,base64,time,json,threading,http.server,functools
from playwright.sync_api import sync_playwright
S='/tmp/claude-0/s/905283288481/scratchpad/film'; W='/home/user/studyfolio/build/www'
k=sys.argv[1]; ts=eval(sys.argv[2]); pre=sys.argv[3]
class Hd(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p):
        p=p.split('?')[0]; return (W if p.startswith('/vendor') else S)+p
    def log_message(s,*a): pass
v=http.server.ThreadingHTTPServer(('127.0.0.1',0),Hd); threading.Thread(target=v.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(); g.on('console',lambda m:print(m.text[:1500]) if m.type in('error','warning') else 0); g.on('pageerror',lambda e:print('ERR',str(e)[:800]))
    g.goto(f'http://127.0.0.1:{v.server_port}/film.html?k={k}'); g.wait_for_function('window.READY',timeout=15000); t0=time.time()
    for t in ts:
        f=f'{pre}{round(t*30):04d}.jpg'
        if os.path.exists(f) and '--new' not in sys.argv: continue
        open(f+'.tmp','wb').write(base64.b64decode(g.evaluate('t=>F(t)',t))); os.rename(f+'.tmp',f)
    print(len(ts),'frames',round(time.time()-t0,1),'s')
