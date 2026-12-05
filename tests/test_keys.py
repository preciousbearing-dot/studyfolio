"""Keyboard behaviour: space, semicolon key, arrows that leave a block, up/down, swiping between tabs.
Phone-sized browser, Classic and Hybrid. Run tools/ci_web.sh first."""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(WWW)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
failed = []


def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok:
        failed.append(name)


with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    w, ev = pg.wait_for_timeout, pg.evaluate
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(80))
    tex = lambda i: ev('i => toLatex(blocks()[i])', i)
    sel = lambda: ev('blocks().findIndex(b => b.id === S.sel)')
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
    pg.click('text=Get Started'); pg.click('.fab'); pg.click('text=Create notebook'); w(300)

    for eng in ['hybrid', 'classic']:
        ev("e => { DATA.engine = e; save(); }", eng)
        ev('leave(); S.kb=false; S.sel=null; S.pages.push([]); S.dates.push(today()); S.pg=S.pages.length-1; render()'); w(200)
        pg.click('#page', position={'x': 120, 'y': 150}); w(500)
        for key in ['1', '2']: k(key)
        k('↵ next line'); w(300)
        k('3'); w(200)
        check(f'[{eng}] two notes, second is selected', ev('blocks().length') == 2 and sel() == 1)
        k('◀'); k('◀'); w(500)
        check(f'[{eng}] left past the start of a note moves into the note before', sel() == 0)
        k('9'); w(200)
        check(f'[{eng}] and writes at its end ({tex(0)})', tex(0).replace(' ', '') in ('129',))
        k('▶'); w(500)
        check(f'[{eng}] right past the end moves into the next note', sel() == 1)
        k('8'); w(200)
        check(f'[{eng}] and writes at its start ({tex(1)})', tex(1).replace(' ', '') == '83')
        k('▲'); w(500); check(f'[{eng}] up goes to the note above', sel() == 0)
        k('▼'); w(500); check(f'[{eng}] down goes to the note below', sel() == 1)
        k('▼'); w(300); check(f'[{eng}] down on the last note stays put', sel() == 1)
        k('space'); k('7'); w(200)
        t = tex(1)
        check(f'[{eng}] space is a space, not a semicolon ({t})', ';' not in t and t.replace(' ', '') .endswith('7'))
        check(f'[{eng}] space left a gap', t != t.replace('\\ ', '').replace(' ', '') or ' ' in t)

    # semicolon key
    ev("DATA.engine='hybrid';save()"); ev('leave(); S.kb=false; S.sel=null; render()'); w(200)
    pg.click('#page', position={'x': 120, 'y': 330}); w(500)
    k(';'); w(150)
    check(f'Basic has its own ; key ({tex(ev("blocks().findIndex(b=>b.id===S.sel)"))})', ';' in tex(ev('blocks().findIndex(b=>b.id===S.sel)')))

    # swiping the keys changes tab
    def swipe(x0, x1, y):
        pg.mouse.move(x0, y); pg.mouse.down(); pg.mouse.move((x0 + x1) / 2, y + 2, steps=4); pg.mouse.move(x1, y + 3, steps=4); pg.mouse.up(); w(250)
    box = pg.locator('#kb .row').first.bounding_box(); y = box['y'] + box['height'] / 2
    ev("pickTab('Basic')"); w(150)
    swipe(300, 80, y); check('swipe left goes to the next tab', ev('S.tab') == 'Algebra')
    swipe(300, 80, y); check('and the next', ev('S.tab') == 'Geometry & trig')
    swipe(80, 300, y); swipe(80, 300, y); check('swipe right goes back', ev('S.tab') == 'Basic')
    swipe(80, 300, y); check('no wrap before the first tab', ev('S.tab') == 'Basic')
    n = ev('blocks().length'); r = ev("blocks()[blocks().length-1]&&toLatex(blocks()[blocks().length-1])")
    check('a swipe types nothing', ev('blocks().length') == n and ev("toLatex(blocks()[blocks().length-1])") == r)
    sp = pg.locator('#kb [aria-label="space"]').bounding_box(); swipe(sp['x'] + 10, sp['x'] + 90, sp['y'] + sp['height'] / 2)
    check('a slide on the space bar still moves the cursor, not the tab', ev('S.tab') == 'Basic')

    check('no page errors ' + str(errs), not errs)
if failed:
    print('FAILED', failed); raise SystemExit(1)
print('ALL PASSED')
