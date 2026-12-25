"""Landscape (spec EDGE-30): turning the phone keeps the page, the cursor and what is open; with the keys closed the page has the
whole width, and the keys, Aa and Pages stand in a column beside it, never over it. Run: python3 tests/test_land.py"""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
OPEN = "S.screen==='book2'&&!document.querySelector('#shell .sh-fly')"
fails = []
def check(name, ok, why=''):
    print(('ok   ' if ok else 'FAIL ') + name + ('' if ok else f'  [{why}]'))
    if not ok: fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True, device_scale_factor=2)
    # stands in for Android: records what the app asks for (native.js, StudyFolioScreen)
    c.add_init_script("window.TURN=[];window.Capacitor={Plugins:{StudyFolioScreen:{turnable:o=>{TURN.push(o.on);return Promise.resolve()}}}}")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def turn(wd, h): pg.set_viewport_size({'width': wd, 'height': h}); w(450)
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    doc = lambda: ev("JSON.stringify(NB2.state.ed.ed.doc.blocks)")
    cur = lambda: ev("JSON.stringify(NB2.state.ed.ed.cursor)")
    rect = lambda q: ev("(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})(%s)" % json.dumps(q))
    k = lambda: ev("document.querySelector('#page').getBoundingClientRect().width/600")
    topu = lambda: ev("document.querySelector('#stage').scrollTop") / k()           # the page line at the top of the screen
    shows = lambda: (lambda c_, s: c_ and c_['h'] > 0 and c_['t'] >= s['t'] - 1 and c_['b'] <= s['b'] + 1 and c_['l'] >= s['l'] and c_['r'] <= s['r'])(rect('#caret'), rect('#stage'))
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Turning'); pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)
    check('EDGE-31 the phone may turn only once a notebook is open', ev('TURN') == [True], ev('TURN'))
    tap(100, 115)
    ev("for(let i=0;i<24;i++){for(const ch of '3x+5=20')NB2.act('ch',ch);NB2.nextLine()}"); w(300)
    for ch in 'x=5': ev(f"NB2.act('ch','{ch}')")
    w(200); d0, c0 = doc(), cur()

    for (W, H) in ((760, 360), (640, 360), (915, 412)):
        turn(W, H)
        s, kb, tl = rect('#stage'), rect('#kb'), rect('.work > .tools')
        check(f'{W}x{H} EDGE-30 the page, its writing and the cursor are the same', doc() == d0 and cur() == c0 and ev('S.kb') and ev('S.pg') == 0)
        check(f'{W}x{H} the cursor is in sight', shows(), (rect('#caret'), s))
        check(f'{W}x{H} the page has the full height, the keys beside it, not over it', s['h'] == H and s['r'] <= kb['l'] + 1 and s['r'] <= tl['l'] + 1 and kb['b'] <= H + 1 and kb['r'] <= W + 1, (s, kb, tl))
        check(f'{W}x{H} at least 9 lines of the page to see', s['h'] / k() / 32 >= 9, s['h'] / k() / 32)
        for t in ('Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus', 'ABC'):
            ev(f"pickTab({json.dumps(t)})"); w(60)
            small = ev("[...document.querySelectorAll('#kb .k')].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.k,Math.round(r.width),Math.round(r.height),r.bottom<=innerHeight&&r.right<=innerWidth]}).filter(x=>x[1]<24||x[2]<34||!x[3])")
            check(f'{W}x{H} {t}: every key on the screen, tall enough to hit', small == [], small)
            over = ev("[...document.querySelectorAll('#kb .k')].filter(e=>{const g=document.createRange();g.selectNodeContents(e);const a=g.getBoundingClientRect(),r=e.getBoundingClientRect();return a.left<r.left-1||a.right>r.right+1}).map(e=>e.dataset.k)")
            check(f'{W}x{H} {t}: nothing spills out of its key', over == [], over)
        ev("pickTab('Basic')"); w(60)
        # the tools: the drawn sign of each (its icon or word), the pressed ink with its ring; none touches the next
        t_ = ev("[...document.querySelectorAll('.work>.tools>.tb,.work>.tools .dot')].map(e=>{const g=document.createRange();g.selectNodeContents(e);let r=e.matches('.dot')?e.getBoundingClientRect():(e.querySelector('svg')||g).getBoundingClientRect();const p=e.matches('.dot[aria-pressed=true]')?3:0;return [r.left-p,r.right+p]}).sort((a,b)=>a[0]-b[0])")
        check(f'{W}x{H} the tools and inks do not touch each other', all(a[1] <= b2[0] + .5 for a, b2 in zip(t_, t_[1:])), t_)
        turn(360, 760)
        check(f'{W}x{H} and back upright: the same page and cursor, in sight above the keys', doc() == d0 and cur() == c0 and shows() and rect('#stage')['b'] <= rect('#kb')['t'] + 1)

    # ---- keys closed: the page takes the whole width; the place on the page is kept
    ev('DO.kb()'); w(300); ev("document.querySelector('#stage').scrollTop=150;document.querySelector('#stage').scrollLeft=0"); w(200)
    ev('S.cur=false;render()'); w(100); u0 = topu(); turn(760, 360)
    check('keys closed: the page has the whole width', rect('#stage')['w'] == 760 and abs(k() - 760 / 600) < .01)
    check('... and the line at the top is still the line at the top', abs(topu() - u0) < 4, (u0, topu()))
    turn(360, 760); check('... also back upright', abs(topu() - u0) < 4, (u0, topu()))
    turn(760, 360)
    # a tap opens the keys beside the page: what was tapped stays under the finger
    ev("document.querySelector('#stage').scrollTop=300"); w(150)
    y = 200; u = (300 + y) / k(); tap(150, y); s = rect('#stage'); cy = ev("(r=>(r.top+r.bottom)/2)(document.querySelector('#caret').getBoundingClientRect())")
    check('a tap opens the keys beside the page, and the tapped line stays under the finger', ev('S.kb') and s['r'] < 500 and abs(cy - y) < 24, (cy, y, s))
    check('no key was typed by that tap', doc() == d0)
    ev("NB2.act('ch','7')"); w(100); check('a key writes there', doc() != d0 and shows()); ev('NB2.undo()'); w(100)

    # ---- strips, Aa, the bar, Pages, notes and the title sheet
    for key in ('x', '=', '÷', '±'):
        r = pg.locator(f'#kb .k[data-k="{key}"]').bounding_box(); pg.mouse.move(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); pg.mouse.down(); w(420)
        f = rect('#fpop'); mx, my = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        check(f'the strip of {key} is on the screen and not under the finger', f and f['l'] >= 0 and f['t'] >= 0 and f['r'] <= 760 and f['b'] <= 360 and not (f['l'] < mx < f['r'] and f['t'] < my < f['b']), (f, r))
        pg.mouse.up(); w(80); ev('closePop()'); w(420)
    check('holding keys wrote nothing', doc() == d0)
    ev('DO.tools()'); w(400); a, s = rect('.pgtools'), rect('#stage')
    check('Aa stands beside the page, over the full height', a['l'] >= s['r'] - 1 and a['b'] <= 361 and s['h'] == 360, (a, s))
    pg.locator('.pgtools [data-set="paper"][data-v="grid"]').scroll_into_view_if_needed(); pg.click('.pgtools [data-set="paper"][data-v="grid"]'); w(200)
    check('... and a change shows on the page beside it', ev("document.querySelector('#page').classList.contains('grid')")); ev("S.paper='ruled';render()")
    turn(360, 760); a = rect('.pgtools'); check('turned with Aa open: Aa stays open, docked at the foot', ev('S.panel') and a and a['l'] == 0 and a['t'] > 300 and a['b'] <= 761, a)
    turn(760, 360); ev('DO.tools()'); w(300); ev('DO.bars()'); w(300)
    tb, s = rect('.top.over'), rect('#stage'); check('the top bar is over the page only', 0 <= tb['l'] <= 10 and s['r'] - 10 <= tb['r'] <= s['r'] + 1 and 0 <= tb['t'] <= 10, (tb, s))
    ev('DO.bars()'); ev('NB2.pages.open()'); w(700); n, s = rect('#pnav'), rect('#stage')
    check('Pages stands beside the page', n['l'] >= s['r'] - 1 and n['r'] <= 761 and rect('#pnav .pnt')['b'] <= 360, (n, s))
    turn(360, 760); check('turned with Pages open: it stays open', ev('NB2.pages.isOpen') and rect('#pnav')['l'] == 0); turn(760, 360)
    ev('NB2.pages.close()'); w(400)
    if not ev('S.kb'): tap(150, 200)
    ev("NB2.hint('A short note')"); w(80); h, s = rect('#nbnote'), rect('#stage')
    check('a short note stays over the page, off the keys', h['r'] <= s['r'] and h['b'] <= 360, (h, s)); ev("document.querySelector('#nbnote').remove()")
    ev('S.kb=false;S.cur=false;render();openTitle()'); w(300); pg.set_viewport_size({'width': 760, 'height': 170}); w(400)
    i, d = rect('#ptin'), rect('[data-do="titleOk"]')
    check('the title sheet fits above a phone keyboard on its side', i['t'] >= 0 and d['b'] <= 170, (i, d)); ev('goBack()'); w(150); turn(760, 360)

    # ---- the Phone tab with a phone keyboard over half the screen
    tap(150, 200); ev("pickTab('Phone')"); w(200); pg.set_viewport_size({'width': 760, 'height': 170}); w(1100)
    check('the Phone tab on its side: the cursor is in sight and the box has the keys', shows() and ev("document.activeElement.id") == 'phonein', (rect('#caret'), rect('#stage')))
    d1 = doc(); pg.keyboard.type('hi'); w(200); check('... typing writes', doc() != d1 and shows()); ev("while(JSON.stringify(NB2.state.ed.ed.doc.blocks)!==JSON.stringify(%s)&&NB2.state.ed.ed.history.undo.length)NB2.undo()" % d1)
    ev("pickTab('Basic')"); turn(760, 360)

    # ---- zoom, a selection, a held note; turning the page
    ev('S.kb=false;S.cur=false;render();setZoom(2)'); w(300); turn(360, 760); check('zoomed and turned: still zoomed, still on the paper', abs(ev('S.z') - 2) < .01 and abs(k() - 1.2) < .02 and rect('#page')['b'] > 100)
    ev('fitPage()'); w(500); turn(760, 360)
    ev('NB2.turn(1)'); w(1300); check('the page turns on its side', ev('S.pg') == 1); ev('NB2.turn(-1)'); w(1300); check('... and back, with its writing', ev('S.pg') == 0 and doc() == d0)
    # a tablet or an upright phone with its keyboard up is not a phone on its side
    turn(412, 330); check('an upright phone with the phone keyboard up keeps the upright layout', not ev("document.documentElement.hasAttribute('data-wide')"))
    turn(1280, 800); check('a tablet keeps the upright layout', not ev("document.documentElement.hasAttribute('data-wide')") and rect('#app')['w'] <= 460)
    turn(760, 360); ev('goBack()'); w(200)
    for _ in range(4):
        if ev("S.screen") != 'home': ev('goBack()'); w(200)
    w(1400); check('Back closes the notebook, and the app goes upright again', ev('S.screen') == 'home' and ev('TURN') == [True, False], ev('TURN'))
    check('no page errors', not errs, errs[:3])
    b.close()
print(f'\n{len(fails)} FAILED: ' + ' | '.join(fails) if fails else '\nALL PASS')
sys.exit(1 if fails else 0)
