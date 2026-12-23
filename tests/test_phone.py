"""Stage S4, part 2 (0.8.5): typing with any phone keyboard, swapping keyboards, short screens, the arrow row, text size 32, one
input mode at a time, focus after menus, not colour alone. Judged at 360 x 800 on what is drawn. The phone keyboard is played by
Chromium's own input method (CDP Input.imeSetComposition / Input.insertText: a word being written, then the word chosen), and the
Android side's keyboard report by sfKeyboard(px), as test_at.py does for B-21. A real Gboard, SwiftKey or Samsung keyboard can only
be checked on his phone.
Run: tools/build_www.sh <node_modules> && python3 tests/test_phone.py"""
import functools, http.server, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'

fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

with sync_playwright() as p:
    br = p.chromium.launch()
    c = br.new_context(viewport={'width': 360, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    cdp = c.new_cdp_session(pg)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)
    box = lambda sel: pg.locator(sel).first.bounding_box() if pg.locator(sel).count() else None
    boxes = lambda sel: [pg.locator(sel).nth(i).bounding_box() for i in range(pg.locator(sel).count())]
    k = lambda l: (pg.click(f'#kb [data-k="{l}"]'), w(60))
    tab = lambda t: (w(450), ev(f"document.querySelector('#kb [data-tab=\"{t}\"],.tools [data-tab=\"{t}\"]').click()"), w(150))
    doc = lambda: ev('NB2.state.ed.ed.doc')
    def flat(row):
        out = ''
        for n in row:
            if n['type'] == 'char': out += n['v']
            elif n['type'] == 'space': out += ' '
            else: out += '<' + n['type'] + '>'
        return out
    def text():   # the whole page, wrapped lines joined back
        d = doc(); out = []
        for i in d['order']:
            b = d['blocks'][i]; t = flat(b['row'])
            if b.get('cont') and out: out[-1] += (' ' if b.get('sp') else '') + t
            else: out.append(t)
        return out
    def book(pages=None, title='Phone'):
        if ev("S.screen==='book2'"): ev('closeBook()'); w(900)
        src = {'format': 'studyfolio-library', 'version': 1, 'books': [{'title': title, 'engine': 2, 'pages': pages or [{'nextId': 1, 'blocks': {}, 'order': []}]}]}
        i = ev('t=>importText(t).added[0].id', json.dumps(src))
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(700)
        return i
    def at(x, y):
        r = box('#page'); kk = ev('NB2.state.R.scale()')
        return r['x'] + x * kk, r['y'] + y * kk
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    def compose(t): cdp.send('Input.imeSetComposition', {'text': t, 'selectionStart': len(t), 'selectionEnd': len(t)}); w(40)
    def commit(t): cdp.send('Input.insertText', {'text': t}); w(60)
    focused = lambda: ev("document.activeElement&&document.activeElement.id") == 'phonein'
    mode = lambda: ev('NB2.mode()')
    caret = lambda: box('#caret')

    # ================= KEY-15, A11Y-01: the arrow row =================
    book(); tap(*at(120, 224))
    nav = boxes('#kb .row.nav .k')
    arrows = [b for b, l in zip(nav, ev("[...document.querySelectorAll('#kb .row.nav .k')].map(e=>e.dataset.k)")) if l in ('◀', '▲', '▼', '▶', '⌫')]
    check(f'KEY-15 the arrow row: ◀ ▲ ▼ ▶ and ⌫ at least 40 px wide at 360 ({[round(b["width"]) for b in nav]})', len(arrows) == 5 and all(b['width'] >= 39.5 for b in arrows))
    check('KEY-15 the arrow row fits the screen, every key 44 px tall', all(b['x'] >= 0 and b['x'] + b['width'] <= 360.5 and b['height'] >= 43.5 for b in nav))
    nl = box('#kb [data-k="↵ next line"]')
    check(f'KEY-15 next line still says so and is the widest key of the row ({nl["width"]:.0f} px)', nl['width'] >= max(b['width'] for b in nav) - .5 and 'next line' in pg.locator('#kb [data-k="↵ next line"]').inner_text())
    k('7'); k('◀'); k('8'); k('▶'); k('↵ next line'); k('9')
    check(f'KEY-15 the narrower keys still work ({text()})', text() == ['87', '9'])
    tab('ABC')
    check('KEY-15 on ABC the arrow row is at least 40 px too', all(b['width'] >= 39.5 for b in boxes('#kb .row.nav .k')[:4]))
    tab('Basic')

    # ================= STYLE-01: text size up to 32 =================
    ev('setSize(18)'); w(300)
    for _ in range(12): ev('DO.larger()'); w(80)
    check(f'STYLE-01 A+ goes up to 32 and stops there ({ev("DATA.fs")})', ev('DATA.fs') == 32)
    ev('setSize(40)'); w(100)
    check('STYLE-01 nothing larger than 32 is taken', ev('DATA.fs') == 32)
    w(600); d = doc()
    over = [i for i in d['order'] if pg.locator(f'#page .blk[data-b="{i}"]').count() and (pg.locator(f'#page .blk[data-b="{i}"]').bounding_box()['x'] + pg.locator(f'#page .blk[data-b="{i}"]').bounding_box()['width'] - box('#page')['x']) / ev('NB2.state.R.scale()') > 587]
    check(f'STYLE-01 at 32 nothing passes the right edge ({over})', not over and ''.join(text()) == '879')
    ev('DO.tools()'); w(300)
    check(f'STYLE-01 Aa shows 32 ({pg.locator(".pgtools .szrow b").first.inner_text()})', pg.locator('.pgtools .szrow b').first.inner_text() == '32')
    ev('DO.tools()'); w(200)
    ev('setSize(18)'); w(500)

    # ================= PHONE-05: autocorrect, suggestions and swipe typing =================
    book(); tap(*at(120, 224)); tab('Phone')
    check('PHONE-05 Phone gives the focus to the phone keyboard\'s box', focused())
    for part in ('t', 'th', 'there', 'therefo'): compose(part)
    check(f'PHONE-05 a word being written shows on the page as it grows ({text()})', text() == ['therefo'])
    commit('therefore ')
    check(f'PHONE-05 swiping "therefore" and accepting the suggestion gives exactly one word ({text()})', text() == ['therefore '])
    compose('teh'); commit('the ')
    check(f'PHONE-05 autocorrect replaces the word, no doubles ({text()})', text() == ['therefore the '])
    # a suggestion tapped for the word just written: the keyboard swaps that word in the box (select it, write the new one)
    ev("(()=>{const t=document.getElementById('phonein'),v=t.value,i=v.lastIndexOf('the ');t.setSelectionRange(i,i+4)})()")
    commit('then ')
    check(f'PHONE-05 a suggestion that replaces the last word gives the right letters ({text()})', text() == ['therefore then '])
    pg.keyboard.press('Backspace'); pg.keyboard.press('Backspace'); w(100)
    check(f'PHONE-05 backspace takes off one letter at a time ({text()})', text() == ['therefore the'])
    commit(' 😀'); w(80)
    ev("(()=>{const t=document.getElementById('phonein'),v=t.value;t.setSelectionRange(v.length-2,v.length)})()"); commit('😁')
    page = ''.join(text())
    check(f'PHONE-05 an emoji swapped for another is one character, never half of one ({page!r})', page.endswith('the 😁') and not any(0xD800 <= ord(ch) <= 0xDFFF for ch in page))
    pg.keyboard.press('Backspace'); w(100)
    check(f'PHONE-05 ... and one backspace takes the whole emoji off ({"".join(text())!r})', ''.join(text()) == 'therefore the ')
    # switching tabs in the middle of a word finishes the word first
    compose('ang')
    tab('Basic')
    check(f'PHONE-05 switching to Basic in the middle of a word keeps the word ({text()}), and the phone keyboard closes', text() == ['therefore the ang'] and not focused())
    k('7')
    check(f'PHONE-05 ... and the next key writes after it ({text()})', text() == ['therefore the ang7'])
    # the cursor moved on the page while a word was being written: the word stays where it was, nothing doubles
    tab('Phone'); compose('abc'); commit('abc')
    tap(*at(120, 352)); w(200)
    bv = ev("document.getElementById('phonein').value")
    check(f'PHONE-05 a tap elsewhere starts the box afresh ({bv!r})', bv == ' ' and focused())
    commit('x')
    t = text()
    check(f'PHONE-05 ... the word stays where it was and the next letter goes to the new place ({t})', sum(s.count('abc') for s in t) == 1 and t[-1] == 'x')
    pg.keyboard.press('Enter'); w(150); commit('ok')
    check(f'PHONE-04 PHONE-05 Enter is still next line ({text()[-2:]})', text()[-1] == 'ok')

    # ================= PHONE-08, EDGE-16: leaving the app, changing keyboard in Android's settings =================
    def hide_app(hidden=True):
        ev(f"(()=>{{Object.defineProperty(document,'hidden',{{configurable:true,get:()=>{'true' if hidden else 'false'}}});document.dispatchEvent(new Event('visibilitychange'))}})()")
    compose(' wor')
    hide_app(True); ev("document.getElementById('phonein').blur()"); w(200)   # away: Android's keyboard picker takes the focus
    check(f'PHONE-08 the word being written when the app is left is kept ({text()[-1]})', text()[-1] == 'ok wor')
    hide_app(False); w(250)
    check(f'EDGE-16 back in the app, the Phone tab gives the phone keyboard the focus again ({ev("S.tab")})', ev('S.tab') == 'Phone' and focused())
    commit('k')
    check(f'EDGE-16 ... and the new keyboard carries on the same note ({text()[-1]})', text()[-1] == 'ok work')

    # ================= PHONE-07, EDGE-18: the keyboard's height changes while it is open =================
    def lastline():
        book(); ev("$('#stage').scrollTop=1e5"); w(200)
        ph = ev("document.querySelector('#page').getBoundingClientRect().height/NB2.state.R.scale()")
        tap(*at(200, 96 + 32 * int((ph - 96) / 32 - 1) - 10)); tab('Phone')
        for ch in 'x = 5': pg.keyboard.type(ch); w(40)
        w(200)
    lastline()
    for gb in (260, 300, 420, 200):   # Gboard, its suggestion strip, the emoji panel or a tall keyboard, a smaller one
        ev(f"window.sfKeyboard&&sfKeyboard({gb})"); w(450)
        cr, kb_ = caret(), box('#kb'); top = 800 - gb
        check(f'PHONE-07 EDGE-18 a keyboard {gb} px tall: the bar sits on it and the cursor line is above both', abs(kb_['y'] + kb_['height'] - top) <= 1.5 and cr and cr['y'] + cr['height'] + 15 <= kb_['y'] and cr['y'] >= 0)
    ev("window.sfKeyboard&&sfKeyboard(0)"); w(400)
    check('EDGE-18 the keyboard gone: the bar is back at the foot', abs(box('#kb')['y'] + box('#kb')['height'] - 800) <= 1.5)

    # ================= EDGE-33: a very short screen =================
    ev("window.sfKeyboard&&sfKeyboard(520)"); w(500)
    check(f'EDGE-33 a keyboard that leaves the page under 30%: the bar and the tabs are one row ({ev("S.short")})',
          ev('!!S.short') and pg.locator('.tools.one').count() == 1 and not pg.locator('#kb #tabs').is_visible() and box('.tools')['height'] <= 52)
    names = ev("[...document.querySelectorAll('.tools [data-tab]')].map(e=>e.dataset.tab)")
    check(f'EDGE-33 every tab is in that row ({names})', names == ['Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus', 'ABC', 'Phone'] and pg.locator('.tools [data-tab="Phone"].on').count() == 1)
    kx = box('.tools [data-do="kb"]'); pg.locator('.tools [data-tab="Calculus"]').scroll_into_view_if_needed(); w(200)
    check('EDGE-33 ▾ stays at the left while the row scrolls', abs(box('.tools [data-do="kb"]')['x'] - kx['x']) <= 1)
    cr, tl = caret(), box('.tools')
    check('EDGE-33 the cursor line is still above the bar', cr and cr['y'] + cr['height'] <= tl['y'] and cr['y'] >= 0)
    flips = ev("new Promise(r=>{let n=0,s=S.short;const t=setInterval(()=>{shortCheck();if(S.short!==s){n++;s=S.short}},30);setTimeout(()=>{clearInterval(t);r(n)},400)})")
    check(f'EDGE-33 the choice holds still ({flips} flips)', flips == 0)
    ev("document.querySelector('.tools [data-tab=\"Basic\"]').click()"); w(500)
    check(f'EDGE-33 a tab picked in that row works ({ev("S.tab")})', ev('S.tab') == 'Basic')
    ev("window.sfKeyboard&&sfKeyboard(0)"); w(600)
    check('EDGE-33 room again: two rows as usual', not ev('!!S.short') and pg.locator('.tools.one').count() == 0 and pg.locator('#kb #tabs').is_visible())

    # ================= PHONE-06: swapping Basic and Phone moves the page once, and only as far as it must =================
    def scrolls(fn, ms=900):
        ev("window.__sc=[];$('#stage').addEventListener('scroll',window.__scf=()=>__sc.push($('#stage').scrollTop))")
        t0 = ev("$('#stage').scrollTop"); fn(); w(ms)
        out = ev("(()=>{$('#stage').removeEventListener('scroll',__scf);return __sc})()")
        return t0, out
    lastline(); w(300)
    kph = box('#kb')['height']
    t0, sc = scrolls(lambda: tab('Basic'))
    kb_ = box('#kb'); cr = caret(); moved = (sc[-1] - t0) if sc else 0
    check(f'PHONE-06 Phone to Basic: the page moves once ({len(set(sc))} positions) by no more than the keys grew ({moved:.0f} <= {kb_["height"] - kph:.0f})',
          len(set(sc)) <= 1 and moved <= kb_['height'] - kph + 2)
    check('PHONE-06 ... and the cursor line ends above the keys', cr and cr['y'] + cr['height'] <= box('.tools')['y'])
    t0, sc = scrolls(lambda: tab('Phone'))
    check(f'PHONE-06 Basic to Phone: the page stays still ({sc})', not sc or all(abs(x - t0) < 1 for x in sc))
    book(); tap(*at(120, 224)); tab('Phone')
    t0, sc = scrolls(lambda: tab('Basic'))
    check(f'PHONE-06 a cursor high on the page: swapping does not move the page at all ({sc})', not sc)

    # ================= GEST-01: one input mode at a time =================
    one = []
    def step(name):
        m = mode(); one.append((name, m))
        return m
    book(); tap(*at(120, 224)); tab('Basic'); k('2')
    check(f'GEST-01 keys open: one place for input {step("keys")}', step('keys')['focus'] == ['keys'])
    tab('Phone')
    check(f'GEST-01 Phone: the phone keyboard only {mode()}', step('phone')['focus'] == ['phone'] and focused())
    pg.click('.tools [data-do="tools"]'); w(400)
    check(f'GEST-01 Aa: the panel only, the phone keyboard closed {mode()}', step('aa')['focus'] == ['aa'] and not focused())
    ev('goBack()'); w(300)
    check(f'GEST-01 Aa closed: the phone keyboard is back {mode()}', step('phone again')['focus'] == ['phone'] and focused())
    # a note's menu with the keys open: Aa ends the menu
    tab('Basic'); bid = doc()['order'][0]
    r = box(f'#page .blk[data-b="{bid}"]'); pg.mouse.move(r['x'] + 6, r['y'] + r['height'] / 2); pg.mouse.down(); w(650); pg.mouse.up(); w(250)
    held = step('note menu')
    pg.click('.tools [data-do="tools"]'); w(400)
    m = step('aa over a menu')
    check(f'GEST-01 Aa opened over a note\'s menu ends the menu ({held["menu"]} -> {m["menu"]})', held['menu'] == 'note' and m['menu'] is None and m['focus'] == ['aa'] and pg.locator('#nbbar').is_hidden())
    pg.mouse.click(180, 120); w(500)
    # the margin: the numbering pad takes the place of the keys
    tab('Phone'); tap(*at(30, 288))
    check(f'GEST-01 a tap in the margin: the numbering pad only, the phone keyboard closed {mode()}', step('numpad')['focus'] == ['numpad'] and not focused())
    tab('Basic')
    check(f'GEST-01 another tab picked: the margin ends {mode()}', step('leave margin')['focus'] == ['keys'])
    check(f'GEST-01 never two places for input at once ({[n for n, m_ in one if len(m_["focus"]) > 1]})', all(len(m_['focus']) <= 1 for _, m_ in one))

    # ================= GEST-05: closing a menu goes back to the same cursor, without a keyboard =================
    book(); tap(*at(120, 224)); k('4'); k('5'); cur0 = ev('NB2.state.ed.ed.cursor')
    a = at(300, 352 + 10); pg.mouse.move(*a); pg.mouse.down(); w(650); pg.mouse.up(); w(300)
    check(f'GEST-05 a line\'s menu: the keys close ({mode()})', mode()['menu'] == 'line' and not ev('S.kb'))
    ev('NB2.back()'); w(250)
    check('GEST-05 the line menu closed: the same cursor, shown, and no keyboard', ev('NB2.state.ed.ed.cursor') == cur0 and not ev('S.kb') and ev('S.cur') and pg.locator('#page.rest').count() == 1 and caret() is not None)
    bid = doc()['order'][0]; r = box(f'#page .blk[data-b="{bid}"]')
    pg.mouse.move(r['x'] + 4, r['y'] + r['height'] / 2); pg.mouse.down(); w(650); pg.mouse.up(); w(250)
    tap(*at(400, 600))
    check('GEST-05 a note\'s menu closed by a tap on the page: the same cursor, no keyboard', mode()['menu'] is None and ev('NB2.state.ed.ed.cursor') == cur0 and not ev('S.kb'))

    # ================= A11Y-03: not colour alone =================
    tap(*at(120, 224))
    def differs(on, off):
        """the chosen one differs from the others by more than colour: a ring, an outline, a line, a weight or a tick"""
        return ev("""([a,b])=>{const A=document.querySelector(a),B=document.querySelector(b);if(!A||!B)return 'missing';
          const s=getComputedStyle(A),t=getComputedStyle(B),pa=getComputedStyle(A,'::before').content,pb=getComputedStyle(B,'::before').content;
          const shape=x=>[x.boxShadow.replace(/rgba?\\([^)]*\\)/g,'c'),x.outlineStyle+x.outlineWidth,x.borderTopWidth+x.borderBottomWidth+x.borderBottomStyle,x.fontWeight,x.textDecorationLine,x.width].join('|');
          return shape(s)!==shape(t)||pa!==pb}""", [on, off])
    pg.click('.tools [data-arg="hl"]'); w(200)
    check('A11Y-03 Highlight on is marked by a ring, not only yellow', differs('.tools [data-arg="hl"]', '.tools [data-arg="box"]') is True)
    pg.click('.tools [data-arg="hl"]'); w(200)
    check('A11Y-03 the ink in use is marked by a ring', differs('.tools [data-ink][aria-pressed="true"]', '.tools [data-ink][aria-pressed="false"]') is True)
    check('A11Y-03 the open tab is marked by weight and a line', differs('#kb [data-tab].on', '#kb [data-tab]:not(.on)') is True)
    pg.click('.tools [data-do="tools"]'); w(400)
    check('A11Y-03 the chosen writing style in Aa carries a tick', differs('.pgtools .chip.on', '.pgtools .chip:not(.on)') is True)
    pg.mouse.click(180, 120); w(500)
    ev("""(()=>{const d=document.createElement('div');d.id='a11y3';d.innerHTML='<button class="sh-chip on">A</button><button class="sh-chip">B</button><button class="sh-covpick on">C</button><button class="sh-covpick">D</button><button class="sh-paper on">E</button><button class="sh-paper">F</button>';document.getElementById('shell').appendChild(d)})()""")
    for cls in ('sh-chip', 'sh-covpick', 'sh-paper'):
        check(f'A11Y-03 the shell\'s chosen {cls} is marked by more than colour', differs(f'#a11y3 .{cls}.on', f'#a11y3 .{cls}:not(.on)') is True)
    ev("document.getElementById('a11y3').remove()")

    # 0.12.0 (found by the Android check of 0.11.0): a tap in the gap that is there while the phone keyboard slides up must not close it
    book(); tap(*at(300, 300)); w(300); tab('Phone'); w(400)
    was = ev("document.activeElement.id"); ev("document.querySelector('#kb').style.transform='translateY(-90px)'"); w(100)
    under = ev("(()=>{const e=document.elementFromPoint(180,780);return !e.closest('#page,.tools,#kb,#nbbar')})()"); tap(180, 780)
    check(f'PHONE-03 a tap beside the page and the keys leaves the phone keyboard open ({was}, in the gap {under})', was == 'phonein' and under and ev("document.activeElement.id") == 'phonein')
    ev("document.querySelector('#kb').style.transform=''"); cdp.send('Input.insertText', {'text': 'ok'}); w(200); check('PHONE-03 and what is typed next is written', 'ok' in ' '.join(text()))

    check(f'no page errors ({errs[:3]})', not errs)
    br.close()

print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
