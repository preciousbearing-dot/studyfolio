"""InkHand in the notebook, in a phone-sized browser. Run tools/ci_web.sh first."""
import functools, http.server, os, pathlib, threading
from playwright.sync_api import sync_playwright
from sfenter import enter

WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'
SHOTS = os.environ.get('SHOTS')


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
    ctx = p.chromium.launch().new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.on('response', lambda r: r.status >= 400 and errs.append(f'{r.status} {r.url}'))
    w, ev = pg.wait_for_timeout, pg.evaluate
    shot = lambda n: SHOTS and pg.screenshot(path=f'{SHOTS}/ink-{n}.png')
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(40))
    drawn = lambda: ev('document.querySelectorAll("#page .ih g").length')
    boxes = lambda: ev('[...document.querySelectorAll("#page .blk")].map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})')
    fresh = lambda y=150: (ev('leave(); S.kb=false; S.sel=null; S.pages.push([]); S.dates.push(today()); S.pg=S.pages.length-1; render()'), w(150),
                           pg.click('#page', position={'x': 120, 'y': y}), w(500))

    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
    enter(pg)
    check('Hybrid is the keyboard from the start', ev('engine()') == 'hybrid')
    pg.click('[data-go="settings"]'); w(100)
    check('Settings has InkHand', ev('!!document.querySelector("[data-go=inkhand]")'))
    pg.click('[data-go="inkhand"]'); w(600)
    check('practice page opens inside Settings', ev('S.screen') == 'inkhand' and ev('!!document.querySelector("#inkframe")'))
    fr = pg.frame_locator('#inkframe')
    fr.locator('#opt').click(); w(200)
    check('its options open', fr.locator('#sheet').is_visible())
    fr.locator('[data-skin="robot"]').click(); fr.locator('[data-set="size"][data-v="0.115"]').click(); w(100)
    shot('options')
    ev('goBack()'); w(200)
    check('Back closes the options first', ev('S.screen') == 'inkhand' and not fr.locator('#sheet').is_visible())
    ev('goBack()'); w(200)
    check('Back then returns to Settings', ev('S.screen') == 'settings')
    check('choices are kept for the notebook', ev('JSON.parse(localStorage.getItem("inkhand")).skin') == 'robot')
    ev('localStorage.setItem("inkhand", JSON.stringify({skin:"elegant",size:.095,style:"ink",hand:1,left:0,rate:1}))')
    pg.click('[aria-label="Back"]'); pg.click('.fab'); pg.click('text=Create notebook'); w(400)

    # ---- the notebook: handwriting over the same layout
    pg.click('#page', position={'x': 120, 'y': 150}); w(500)
    for key in ['3', 'x', 'a⁄b', '4', '▶', '+', '√', '9', '▶', '=']: k(key)
    w(300)
    check('characters are written as pen strokes', drawn() >= 6)
    check('printed glyphs are hidden, not removed', ev('document.querySelector("#page math-field").shadowRoot.querySelectorAll("[data-ih]").length') >= 6)
    check('the layer cannot be touched', ev('getComputedStyle(document.querySelector("#page .ih")).pointerEvents') == 'none')
    latex = ev('active() && active().latex')
    check(f'typing is unaffected {latex}', latex == '\\frac{3x}{4}+\\sqrt9=')
    on = boxes(); shot('maths')
    k('⌫'); w(200); check('backspace removes its ink', ev('active().latex') == '\\frac{3x}{4}+\\sqrt9')
    k('=')
    # a character typed now is animated, with the hand
    ev('window.__seen=0; (function f(){const h=document.querySelector("#inkhand");if(h&&+h.style.opacity>0)__seen++;requestAnimationFrame(f)})()')
    k('1'); w(100)
    check('the hand appears while a new character is written', ev('__seen') > 0 and ev('+document.querySelector("#inkhand").style.opacity') == 1)
    w(1800); check('the hand fades when idle', ev('+getComputedStyle(document.querySelector("#inkhand")).opacity') < .05)
    check('finished strokes are plain (no leftover dashes)', ev('[...document.querySelectorAll("#page .ih path")].every(p=>!p.style.strokeDasharray)'))
    # undo and a fresh open do not animate
    ev('window.__seen=0'); pg.click('text=↶ Undo'); w(300)
    check('undo does not call the hand', ev('__seen') == 0)

    # ---- the page is not changed: same boxes with InkHand switched to Standard
    ev('leave(); S.kb=false; S.sel=null; render()'); w(400)
    ink = boxes()
    ev('localStorage.setItem("inkhand", JSON.stringify({skin:"elegant",size:.095,style:"std",hand:1,left:0,rate:1})); render()'); w(400)
    std = boxes()
    check(f'layout identical with and without InkHand {ink} {std}', ink == std)
    check('Standard text draws no ink at all', drawn() == 0 and ev('document.querySelectorAll("#page [data-ih]").length') == 0)
    ev('localStorage.setItem("inkhand", JSON.stringify({skin:"elegant",size:.095,style:"ink",hand:1,left:0,rate:1})); render()'); w(400)
    check('and it returns when switched back', drawn() >= 6)

    # ---- Classic notes and plain words
    ev('DATA.engine="classic"'); fresh(200)
    for key in ['2', 'x²', '+', '5']: k(key)
    w(300); check('Classic maths is written too', drawn() >= 3)
    ev('DATA.engine="hybrid"')
    ev('t => pickTab(t)', 'ABC'); w(100)
    fresh(260)
    for key in ['h', 'i']: k(key)
    w(300); check('plain words are written', drawn() >= 2)
    shot('words')
    ev('leave(); S.kb=false; render()'); w(300)
    ev('window.__t=0'); pg.click('text=Next', timeout=2000) if False else None
    # a phone that already has notebooks (saved before 0.3.0, Classic chosen) moves to Hybrid once
    ev("""() => new Promise(ok => { const r = indexedDB.open('studyfolio', 1); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite');
        const g = tx.objectStore('kv').get('state'); g.onsuccess = () => { const v = g.result; delete v.hy; v.engine = 'classic'; tx.objectStore('kv').put(v, 'state'); }; tx.oncomplete = ok; }; })""")
    pg.reload(); w(800)
    check('an older save moves to Hybrid once', ev('engine()') == 'hybrid' and ev('DATA.hy') == 1)
    ev('DATA.engine="classic"; flush()'); pg.reload(); w(800)
    check('and a later choice of Classic is kept', ev('engine()') == 'classic')
    check('no errors in the console', not errs)
    if errs: print(errs[:5])

if failed:
    raise SystemExit(f'{len(failed)} failed: {failed}')
print('all InkHand checks passed')
