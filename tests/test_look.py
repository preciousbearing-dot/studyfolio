"""The page's own light or dark, apart from the app (0.9.0, spec STYLE-07, D-31, his idea of 22 Dec). Aa has a Page row:
Match app (the default), Light and Dark. One setting for all notebooks, kept after a restart. With every theme and either app
mode, only the page (paper, lines, margin, writing) follows it; the keys, bars and Aa follow the app. On a light page the inks
keep their real colours (a navy note stays navy in a dark app); on a dark page they are drawn lighter. The change never moves
the writing. Reset the look puts it back to Match app.
Run: tools/build_www.sh <node_modules> && python3 tests/test_look.py"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)

OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
LIGHT_PAPER = 'rgb(252, 251, 247)'
NIGHT = {'forest': 'rgb(22, 33, 29)', 'midnight': 'rgb(20, 28, 42)', 'cocoa': 'rgb(34, 26, 21)', 'pure': 'rgb(29, 29, 29)'}
NAVY, BLACK = 'rgb(31, 43, 87)', 'rgb(29, 29, 29)'

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    paper = lambda: ev("getComputedStyle(document.querySelector('#page')).backgroundColor")
    pdark = lambda: ev("document.documentElement.hasAttribute('data-pdark')")
    adark = lambda: ev("document.documentElement.hasAttribute('data-dark')")
    var = lambda n: ev(f"getComputedStyle(document.querySelector('#app')).getPropertyValue('{n}').trim().toLowerCase()")
    ink_of = lambda i: ev(f"(()=>{{const e=document.querySelectorAll('#page .blk')[{i}];const c=e&&e.querySelector('.c');return c?getComputedStyle(c).color:''}})()")
    places = lambda: ev("[...document.querySelectorAll('#page .blk')].map(e=>e.style.left+','+e.style.top+','+e.offsetWidth+','+e.offsetHeight).join(';')")
    def look(theme, mode, page):
        ev(f"DATA.theme='{theme}';DATA.mode='{mode}';DATA.pagelook='{page}';render()"); w(150)
    def aa_open():
        if not ev('S.panel'): ev('DO.tools()'); w(250)
    pg.goto(URL); w(500); enter(pg)
    ev("DATA.look={nb:'old'};render()"); w(150)   # the notebook as it was: the new look has its own test (test_skin.py)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Look')
    pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN); w(150)

    # two notes: one in the page's own blue, one in black
    tap(180, 300)
    for ch in '12': ev(f"NB2.act('ch','{ch}')"); w(40)
    ev("NB2.ink('black')"); w(80); ev("NB2.nextLine()"); w(100)
    for ch in '34': ev(f"NB2.act('ch','{ch}')"); w(40)
    ev("NB2.ink('blue')"); w(80)
    ev('S.kb=false;S.cur=true;render()'); w(200)
    check('two notes on the page', ev("document.querySelectorAll('#page .blk').length") == 2)

    # ---- the Page row in Aa
    aa_open()
    chips = ev("[...document.querySelectorAll('.pgtools [data-set=\"pagelook\"]')].map(b=>b.textContent+(b.classList.contains('on')?'*':''))")
    check('Aa has a Page row: Match app, Light, Dark', [x.rstrip('*') for x in chips] == ['Match app', 'Light', 'Dark'], chips)
    check('Match app is chosen at first', chips and chips[0].endswith('*') and ev("(DATA.pagelook||'app')") == 'app', chips)
    check('the Page row sits in Aa, under its own heading', ev("[...document.querySelectorAll('.pgtools h4')].some(h=>h.textContent==='Page')"))

    # ---- Match app follows the app (as before)
    look('forest', 'light', 'app')
    check('Match app, light app: a light page', paper() == LIGHT_PAPER and not pdark(), paper())
    look('forest', 'dark', 'app')
    check('Match app, dark app: a dark page with light writing', paper() == NIGHT['forest'] and pdark() and ink_of(0) != NAVY, (paper(), ink_of(0)))

    # ---- a light page in a dark app, by the chip
    before = places(); aa_open()
    pg.click('.pgtools [data-set="pagelook"][data-v="light"]'); w(250)
    check('tapping Light chooses it and marks it', ev('DATA.pagelook') == 'light' and ev("document.querySelector('.pgtools [data-v=\"light\"]').classList.contains('on')"))
    check('the app stays dark: a light page in a dark app', adark() and not pdark() and paper() == LIGHT_PAPER, (adark(), pdark(), paper()))
    check('the keys and bars keep the app colours (dark)', var('--key') == '#1c3029' and var('--bar') == '#13261f', (var('--key'), var('--bar')))
    check('Aa itself stays dark', ev("(()=>{const m=getComputedStyle(document.querySelector('.pgtools')).color.match(/\\d+/g).map(Number);return m[0]+m[1]+m[2]>450})()"))
    check('the page ink keeps its real navy', ink_of(0) == NAVY, ink_of(0))
    check('black ink stays black on the light page', ink_of(1) == BLACK, ink_of(1))
    check('the margin and lines are the light page ones', var('--margin') == '#d98c99' and var('--line') == '#9cc6da', (var('--margin'), var('--line')))
    check('changing it never moves the writing', places() == before, (before, places()))
    check('Aa stays open while it changes', ev('S.panel') and pg.locator('.pgtools').count() == 1)

    # ---- a dark page in a light app
    pg.click('.pgtools [data-set="pagelook"][data-v="dark"]'); w(200)
    look('forest', 'light', 'dark')
    check('a dark page in a light app', not adark() and pdark() and paper() == NIGHT['forest'], (adark(), pdark(), paper()))
    check('the keys and bars keep the app colours (light)', var('--key') == '#fffdf8' and var('--bar') == '#153c32', (var('--key'), var('--bar')))
    check('on the dark page the writing is drawn light', ink_of(0) != NAVY and ink_of(1) != BLACK, (ink_of(0), ink_of(1)))

    # ---- every theme, both ways
    for t in ['forest', 'midnight', 'cocoa', 'pure']:
        look(t, 'dark', 'light')
        ok1 = paper() == LIGHT_PAPER and adark() and not pdark() and ink_of(0) == NAVY
        look(t, 'light', 'dark')
        ok2 = paper() == NIGHT[t] and not adark() and pdark()
        check(f'{t}: a light page in dark mode and a dark page in light mode', ok1 and ok2, (t, paper()))
    look('forest', 'dark', 'dark')
    check('Dark in a dark app: dark page', pdark() and paper() == NIGHT['forest'])
    look('forest', 'light', 'light')
    check('Light in a light app: light page', not pdark() and paper() == LIGHT_PAPER)

    # ---- the hold strip of the keys is drawn in the app's colours, not the page's
    look('forest', 'light', 'dark'); ev('S.panel=false;S.kb=true;S.tab="Basic";render()'); w(300)
    k = pg.locator('#kb .k', has_text='x²').first.bounding_box()
    pg.mouse.move(k['x'] + 10, k['y'] + 10); pg.mouse.down(); w(450)
    pop = ev("(()=>{const p=document.querySelector('#fpop');return p?getComputedStyle(p).backgroundColor:''})()")
    pg.mouse.up(); w(200); ev('closePop&&closePop()')
    check('a hold strip on a dark page in a light app is light, like the keys', pop and pop != NIGHT['forest'], pop)

    # ---- one setting for every notebook, kept after a restart
    ev('S.kb=false;render();save()'); w(800)
    pg.reload(); w(500); enter(pg); w(300)
    check('after a restart the choice is back (Dark) and the page variables follow it', ev('DATA.pagelook') == 'dark' and pdark() and not adark(), (ev('DATA.pagelook'), pdark(), adark()))
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Second')
    pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN); w(150)
    check('another notebook opens with the same dark page', paper() == NIGHT['forest'], paper())

    # ---- Reset the look
    aa_open(); pg.click('.pgtools [data-do="lookReset"]'); w(250)
    check('Reset the look puts it back to Match app', ev('DATA.pagelook') == 'app' and not pdark() and paper() == LIGHT_PAPER, (ev('DATA.pagelook'), paper()))
    ev("DATA.pagelook='nonsense';render()"); w(150)
    check('an unknown value counts as Match app', not pdark() and paper() == LIGHT_PAPER and ev("document.querySelector('.pgtools [data-v=\"app\"]')?.classList.contains('on')"))

    check('no page errors', not errs, errs[:3])
    c.close(); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
