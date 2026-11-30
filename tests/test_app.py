"""Phone-sized browser test of the built app. Run: tools/build_www.sh <node_modules> && python3 tests/test_app.py"""
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
shots = os.environ.get('SHOTS')
fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True)
    pg = c.new_page(); cdp = c.new_cdp_session(pg); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html')
    shot = lambda n: shots and pg.screenshot(path=f'{shots}/{n}.png')
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def swipe(x1, y1, x2, y2):
        touch('touchStart', [{'x': x1, 'y': y1}])
        for i in range(1, 9): touch('touchMove', [{'x': x1+(x2-x1)*i/8, 'y': y1+(y2-y1)*i/8}]); w(16)
        touch('touchEnd', []); w(800)
    k = lambda l: pg.click(f'#kb [aria-label="{l}"]')
    def tap_page(x, y):
        pg.click('#page', position={'x': x, 'y': y}); w(400)
    pg.click('text=Get Started'); shot('lib')
    pg.click('.fab'); pg.fill('#nb-who', 'Precious'); pg.click('text=Create notebook'); w(400)
    check('new notebook opens on an empty page', ev('blocks().length') == 0)
    tap_page(15, 150); k('1'); k('.')
    k('↵ next line'); k('2'); k('.')
    check('margin numbering stays in the margin', ev('blocks().map(b=>[b.m,b.x])') == [[True, 4], [True, 4]])
    check('margin text does not cross the red line', ev('[...document.querySelectorAll(".blk")].every(e=>e.getBoundingClientRect().right<=36*innerWidth/360+1)'))
    pg.click('text=Done'); w(200)
    tap_page(120, 150)
    for x in ['3', 'x', 'a⁄b', '4', '▶', '+', '√', '9', '▶', '=']: k(x)
    check('fraction built with one key', ev('blocks().at(-1).root.map(a=>a.s||a.l)') == ['frac', '+', 'sqrt', '='])
    k('↵ next line'); k('x')
    check('next line keeps the note start', ev('blocks().at(-1).x===blocks().at(-2).x && blocks().at(-1).y>blocks().at(-2).y'))
    counts = set()
    for key in ['◀']*3 + ['▶']*3:
        k(key); counts.add(ev('document.querySelectorAll("#page .caret").length'))
    check('exactly one cursor', counts == {1})
    shot('page'); pg.click('text=Done'); w(200)
    n = ev('blocks().length'); y0 = ev('blocks().at(-1).y')
    box = pg.locator('#page .blk').last.bounding_box(); x, y = box['x']+4, box['y']+box['height']/2
    touch('touchStart', [{'x': x, 'y': y}]); w(600)
    for i in range(1, 8): touch('touchMove', [{'x': x+8*i, 'y': y+20*i}]); w(20)
    touch('touchEnd', []); w(300)
    check('hold and drag moves a note', ev('blocks().at(-1).y') > y0 and ev('blocks().length') == n)
    swipe(330, 600, 50, 600); check('swipe left turns the page', ev('S.pg') == 1)
    swipe(50, 600, 330, 600); check('swipe right goes back', ev('S.pg') == 0)
    swipe(190, 150, 190, 420); check('swipe down shows the bar', ev('S.bars'))
    pg.click('[aria-label="Back"]'); w(500); shot('shelf')
    pg.reload(); w(900); pg.click('text=Get Started')
    check('notebook and pages survive a restart', ev('DATA.books.length===1 && DATA.books[0].pages[0].length') == n)
    pg.click('[data-open]'); w(500); check('reopens with its notes', ev('document.querySelectorAll(".blk").length') == n)
    pg.mouse.click(250, 650); w(60); pg.mouse.click(250, 650); w(500); check('double tap zooms without adding a note', ev('S.zoom && blocks().length') == n)
    ev("go('library')"); w(300); ev("openBook(DATA.books[0].id)"); w(400)
    pg.click('#page', position={'x': 120, 'y': 150}) if not ev('S.zoom') else None
    ev("leave(); const b=blk(44,H-32,[ch('1')]); blocks().push(b); S.sel=b.id; cur={row:b.root,i:1}; S.kb=true; render()"); w(300)
    k('↵ next line'); w(900); check('next line at the bottom continues on a new page', ev('S.pg===1 && active().y===TOP && !!document.querySelector("#kb button")'))
    ev("go('library')"); w(300); box = pg.locator('[data-open]').first.bounding_box(); pg.mouse.move(box['x']+30, box['y']+30); pg.mouse.down(); w(800); pg.mouse.up(); w(200)
    check('holding a cover asks before deleting', ev("S.sheet==='del' && DATA.books.length===1"))
    pg.click('text=Delete notebook'); w(300); check('delete removes the notebook', ev('DATA.books.length===0'))
    shot('empty')
    # ---- Android back button and updater, with stand-ins for the two native plugins
    pg.add_init_script('''window.__exits=0;window.__st={state:"idle",allowed:false};
      window.Capacitor={Plugins:{App:{addListener(n,cb){window.__back=cb},exitApp(){window.__exits++}},
      StudyFolioUpdate:{async check(){return{available:true,version:"9.9.9",code:99,bytes:4194304,notes:["Better keys <b>"]}},
        async status(){return{...window.__st}},async download(){window.__st={state:"running",allowed:true,done:1048576,total:4194304,speed:524288};return{...window.__st}},
        async cancel(){window.__st={state:"idle",allowed:true};return{...window.__st}},async openSettings(){window.__st.allowed=true},
        async install(){window.__installed=(window.__installed||0)+1},async cleanup(){}}}};''')
    pg.reload(); w(900)
    back = lambda: (ev('window.__back()'), w(250))
    pg.click('text=Get Started'); pg.click('.fab'); back()
    check('back from new notebook returns to library', ev('S.screen') == 'library')
    pg.click('.fab'); pg.click('text=Create notebook'); w(400); tap_page(120, 150); k('5')
    back(); check('back closes the keyboard first', ev('S.screen==="page" && !S.kb && blocks().length===1'))
    swipe(190, 150, 190, 420); pg.click('text=Paper'); back(); check('back closes a sheet', ev('!S.sheet && S.screen==="page"'))
    if ev('S.bars'): back()
    check('back hides the toolbar', ev('!S.bars && S.screen==="page"'))
    back(); check('back leaves the notebook', ev('S.screen') == 'library')
    back(); check('first back on library only warns', ev('!!document.querySelector("#exit") && window.__exits===0'))
    shot('exit'); w(2600); back(); check('warning expires', ev('window.__exits===0'))
    back(); check('second back within the time exits', ev('window.__exits===1'))
    check('no update pop-up straight away', not ev('!!document.querySelector("#update")'))
    w(9000); check('update pop-up appears about 10 s after opening', ev('document.querySelector("#update").innerText.includes("Better keys <b>")'))
    pg.click('#update [data-up="allow"]'); ev('document.dispatchEvent(new Event("visibilitychange"))'); w(700)
    check('after permission the download starts with progress', ev('document.querySelector("#update").innerText.includes("25%")'))
    shot('download'); back(); check('back hides the pop-up, download continues', ev('!document.querySelector("#update") && window.__st.state==="running"'))
    ev('window.__st={state:"ready",allowed:true}'); w(900)
    check('hidden download comes back as ready, without forcing the installer', ev('!window.__installed && !!document.querySelector("#update [data-up=install]")'))
    pg.click('#update [data-up="install"]'); w(300); check('Install opens the Android installer', ev('window.__installed===1'))
    pg.click('#update [data-up="later"]'); ev('window.__st={state:"idle",allowed:true}; showUpdate()'); pg.click('#update [data-up="start"]'); w(600)
    ev('window.__st={state:"ready",allowed:true}'); w(900); check('a watched download opens the installer by itself', ev('window.__installed===2'))
    check('no page errors', not errs); print(errs)
    b.close()
srv.shutdown()
sys.exit(1 if fails else 0)
