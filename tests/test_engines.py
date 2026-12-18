"""The MathLive and Hybrid keyboard settings, in a phone-sized browser. Run tools/ci_web.sh first."""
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
    pg = ctx.new_page(); errs = []; cdp = ctx.new_cdp_session(pg)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.on('response', lambda r: r.status >= 400 and errs.append(f'{r.status} {r.url}'))
    w, ev = pg.wait_for_timeout, pg.evaluate
    shot = lambda n: SHOTS and pg.screenshot(path=f'{SHOTS}/ml-{n}.png')
    k = lambda l: (pg.click(f'#kb [aria-label="{l}"]'), w(40))
    latex = lambda: ev('active() && active().latex')
    clean = lambda: ev('blocks().every(b => b.latex == null || MathLive.validateLatex(b.latex).length === 0)')
    # a fresh line near the top of the page, opened by a real tap
    fresh = lambda y=150: (ev('leave(); S.kb=false; S.sel=null; S.pages.push([]); S.dates.push(today()); S.pg=S.pages.length-1; render()'), w(150),
                           pg.click('#page', position={'x': 120, 'y': y}), w(500))

    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
    enter(pg); pg.click('[data-go="settings"]')
    check('three keyboard settings, Hybrid is the default', ev('[...document.querySelectorAll("[data-set=engine]")].map(b=>b.innerText)') == ['Classic', 'MathLive', 'Hybrid'] and ev('engine()') == 'hybrid')
    pg.click('text=Hybrid'); w(200); shot('settings'); check('Hybrid can be chosen', ev('DATA.engine') == 'hybrid')
    pg.click('[aria-label="Back"]'); pg.click('.fab'); pg.click('text=Create notebook'); w(400)

    # ---- Hybrid: our keys, MathLive underneath
    pg.click('#page', position={'x': 120, 'y': 150}); w(500)
    check('Hybrid writes in a MathLive field with our keys', ev('!!document.querySelector("#page math-field") && !!document.querySelector("#kb .row") && !mathVirtualKeyboard.visible'))
    for key in ['3', 'x', 'a⁄b', '4', '▶', '+', '√', '9', '▶', '=']: k(key)
    check(f'fraction takes what is before it, then a root {latex()}', latex() == '\\frac{3x}{4}+\\sqrt9=')
    k('⌫'); check('backspace', latex() == '\\frac{3x}{4}+\\sqrt9')
    pg.click('text=↶ Undo'); w(300); check('undo', latex() == '\\frac{3x}{4}+\\sqrt9=')
    k('↵ next line'); w(300)
    for key in ['x', 'x²', '+', '1']: k(key)
    check('next line starts a new note', latex() == 'x^2+1' and ev('blocks().length') == 2 and ev('blocks()[1].y > blocks()[0].y'))
    shot('hybrid')
    for tab in ['Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus', 'ABC']:
        ev('t => pickTab(t)', tab); w(100)
        total = ev('document.querySelectorAll("#kb .row .k").length'); bad = []
        for i in range(total):
            label = ev('i => document.querySelectorAll("#kb .row .k")[i].getAttribute("aria-label")', i)
            if label in ('↵ next line', '⌫', '⇧', '◀', '▶', '▲', '▼'): continue
            ev('(() => { const b=active(); b.latex=""; b.root.length=0; S.tab=' + repr(tab) + '; MF.pos=null; refresh() })()')
            pg.locator('#kb .row .k').nth(i).click()
            got = latex()
            if not got or ev('MathLive.validateLatex(active().latex).length') or 'merror' in ev('mlMarkup(active().latex)'): bad.append((label, got))
        check(f'Hybrid {tab}: every key writes valid maths {bad}', total > 20 and not bad and not errs)
    ev('S.tab="Basic"'); fresh()
    k('x'); k('xⁿ'); k('2'); k('▶'); k('+'); k('5'); w(200)
    check('typing in an exponent and leaving it', latex() == 'x^2+5')
    box = pg.locator('#page math-field').bounding_box()
    pg.mouse.click(box['x'] + 2, box['y'] + box['height'] / 2); w(300); k('7')
    check(f'tapping inside the maths moves the cursor {latex()}', latex().startswith('7'))
    ev('S.tab="ABC"; keys()'); fresh()
    for key in ['h', 'i', 'space', 'a']: k(key)
    check('ABC keys write words as ordinary text in Hybrid', ev('active().latex == null && active().root.map(a=>a.t).join("") === "hi a"'))
    ev('S.tab="Basic"; keys()'); fresh(); k('2'); k('+'); k('2')
    pg.click('[data-tab="Phone"]'); w(300); cdp.send('Input.insertText', {'text': 'metres'}); w(200)
    check('Phone tab after maths writes words on a new line', ev('blocks().length') == 2 and ev('blocks()[0].latex') == '2+2' and ev('active().root.map(a=>a.t).join("")') == 'metres')
    pg.click('[data-tab="Basic"]'); w(200)
    ev('leave(); S.kb=false; S.sel=null; render()'); w(200)
    pg.click('#page .blk >> nth=0'); w(400)
    check('tapping a saved maths note reopens it', latex() == '2+2' and ev('!!document.querySelector("#page math-field")'))
    k('1'); check('and it carries on from the end', latex() == '2+21')
    # press and hold, duplicate, delete
    ev('leave(); S.kb=false; S.sel=null; render()'); w(200)

    def touch(type_, pts): cdp.send('Input.dispatchTouchEvent', {'type': type_, 'touchPoints': pts})
    b = pg.locator('#page .blk >> nth=0').bounding_box()
    touch('touchStart', [{'x': b['x'] + 4, 'y': b['y'] + b['height'] / 2}]); w(600); touch('touchEnd', []); w(300)
    check('press and hold shows the buttons on a maths note', ev('!!document.querySelector(".grip")'))
    pg.click('.grip >> text=Duplicate'); w(300)
    check('duplicate keeps the maths', ev('blocks().filter(b => b.latex === "2+21").length') == 2)
    # deleting the last character of an empty line removes it
    fresh(); k('5'); k('⌫'); k('⌫')
    check('backspace on an empty line removes it', ev('blocks().length') == 0 and ev('!S.kb'))

    # ---- a note written with the classic editor, then edited with MathLive
    ev('DATA.engine="classic"'); fresh(); k('a⁄b'); k('1'); k('▶'); k('2'); k('▶'); k('+'); k('x²')
    check('Classic still works as before', latex() is None and ev('active().root.length > 0 && !document.querySelector("math-field")'))
    ev('DATA.engine="hybrid"; render()'); w(400)
    check('opening it in Hybrid does not change it by itself', ev('active().latex == null'))
    k('1')
    check(f'first change converts it faithfully {latex()}', latex() is not None and 'frac12' in latex().replace('{', '').replace('}', '') and '^2' in latex() and clean())
    ev('DATA.engine="classic"; render()'); w(400); k('+'); k('3')
    check('a MathLive note stays editable after switching back to Classic', latex().endswith('+3') and ev('!!document.querySelector("#page math-field")'))

    bad = []
    for tab in ['Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus']:
        ev('t => { DATA.engine="classic"; S.tab=t; keys() }', tab); fresh(); ev('t => pickTab(t)', tab)
        total = ev('document.querySelectorAll("#kb .row .k").length')
        for i in range(total):
            label = ev('i => document.querySelectorAll("#kb .row .k")[i].getAttribute("aria-label")', i)
            if label in ('↵ next line', '⌫', '⇧', '◀', '▶', '▲', '▼', 'space'): continue
            ev('(() => { const b=active(); delete b.latex; b.root.length=0; cur={row:b.root,i:0}; refresh() })()')
            pg.locator('#kb .row .k').nth(i).click()
            r = ev('(() => { const t = toLatex(active()); return [t, MathLive.validateLatex(t).map(e => e.code), mlMarkup(t).includes("ML__error")] })()')
            if r[1] or r[2]: bad.append((label, r))
    check(f'every Classic key converts cleanly to MathLive {bad[:6]}', not bad)

    # ---- MathLive's own keyboard
    ev('DATA.engine="mathlive"'); fresh(420); w(800)
    check('MathLive keyboard appears, ours is hidden', ev('mathVirtualKeyboard.visible && !document.querySelector("#kb .row")'))
    check('page ends above the MathLive keyboard', ev('document.querySelector("#kb").getBoundingClientRect().bottom <= mathVirtualKeyboard.boundingRect.top + 2'))
    check('line being written stays visible', ev('document.querySelector("#page math-field").getBoundingClientRect().bottom <= document.querySelector("#stage").getBoundingClientRect().bottom'))
    for cap in ['7', '+', '8']: pg.locator(f'.MLK__keycap[data-keycap-value="{cap}"]:visible, .MLK__keycap[aria-label="{cap}"]:visible').first.click(); w(150)
    check(f'its keys write into the note {latex()}', latex() == '7+8')
    shot('mathlive')
    pg.click('[data-tab="Phone"]'); w(500)
    check('Phone tab hides the MathLive keyboard', ev('!mathVirtualKeyboard.visible && document.activeElement.id === "phone"'))
    pg.click('[data-tab="Basic"]'); w(600); check('and it comes back', ev('mathVirtualKeyboard.visible'))
    ev('goBack()'); w(600); check('Back closes the MathLive keyboard first', ev('!S.kb && !mathVirtualKeyboard.visible && S.screen === "page"'))
    check('no space left behind by the keyboard', ev('document.querySelector("#app").getBoundingClientRect().height') == 800)
    ev('go("library")'); w(300); check('keyboard gone outside the page', ev('!mathVirtualKeyboard.visible'))
    n = ev('JSON.stringify(DATA.books[0].pages.map(p => p.map(b => b.latex ?? null)))')
    ev('flush()'); pg.reload(); w(700)
    check('setting and maths survive a restart', ev('DATA.engine') == 'mathlive' and ev('JSON.stringify(DATA.books[0].pages.map(p => p.map(b => b.latex ?? null)))') == n)
    check(f'no errors, missing files or blocked loads {errs[:5]}', not errs)

print('FAILED' if failed else 'ALL PASSED', len(failed))
raise SystemExit(1 if failed else 0)
