"""Runs the built app on an Android emulator (CI), the way a phone does: real Android WebView, real touches.
Spec stage S0: "an Android emulator step in CI with screenshots". The screen is set to 360 x 640 (density 2), the budget
check of the spec (section 8). Touches go through `adb shell input`, so they reach the app as finger taps, not as
browser events; the page is read through the WebView's DevTools socket with a small client of the DevTools protocol
(Playwright cannot attach to an Android WebView: it asks for browser contexts the WebView does not have).
Usage (with an emulator running and the APK built): python3 tools/emulator_check.py <apk> <app id> <out dir>
Writes screenshots and summary.txt into <out dir>; exits 1 if a check fails or the app shows an error."""
import base64, json, os, pathlib, re, subprocess, sys, time, traceback, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tests'))
from sfenter import enter, until
import websocket  # pip install websocket-client


class Page:
    """The few things the checks need from a page, over the DevTools protocol: evaluate, click, wait, page errors."""
    def __init__(self, ws_url):
        self.ws = websocket.create_connection(ws_url, timeout=30, suppress_origin=True)
        self.n, self.errors = 0, []
        self.send('Runtime.enable')

    def send(self, method, **params):
        self.n += 1; me = self.n
        self.ws.send(json.dumps({'id': me, 'method': method, 'params': params}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get('method') == 'Runtime.exceptionThrown':
                d = m['params']['exceptionDetails']
                self.errors.append((d.get('exception') or {}).get('description') or d.get('text'))
            if m.get('id') == me:
                if 'error' in m: raise RuntimeError(m['error'])
                return m.get('result', {})

    def evaluate(self, js):
        r = self.send('Runtime.evaluate', expression=js, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r: raise RuntimeError(r['exceptionDetails'].get('text'))
        return r.get('result', {}).get('value')

    def click(self, sel):
        self.evaluate(f'document.querySelector({json.dumps(sel)}).click()')

    def wait_for_timeout(self, ms):
        time.sleep(ms / 1000)


def app_page(port, tries=30):
    """the app's page among the DevTools targets"""
    for _ in range(tries):
        try:
            for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json', timeout=3)):
                if t.get('type') == 'page' and t.get('webSocketDebuggerUrl'): return Page(t['webSocketDebuggerUrl'])
        except Exception: pass
        time.sleep(1)
    raise RuntimeError('no page to attach to')

apk, app, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
GONE = []   # the emulator itself has stopped answering: nothing more is asked of it
def adb(*a, check=True, raw=False, wait=90):
    """one adb command, never waited for longer than `wait` seconds (runs of 0.32.0: the emulator went away and adb hung until the 30-minute limit)"""
    try: return subprocess.run(['adb', *a], check=check, capture_output=True, text=not raw, timeout=wait).stdout
    except subprocess.TimeoutExpired:
        GONE.append(a)
        if check: raise RuntimeError(f'the emulator does not answer: adb {" ".join(a)[:80]}') from None
        return b'' if raw else ''
lines, fails = [], []
def check(name, ok):
    lines.append(('ok   ' if ok else 'FAIL ') + name); print(lines[-1])
    if not ok: fails.append(name)
def shot(name):
    (out / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p', check=False, raw=True, wait=40))

def died(kind, err, tb):
    """The run broke off (the app or its page went away): keep what Android says about it."""
    traceback.print_exception(kind, err, tb)
    # is the emulator still there, and what does the machine it runs on say of it?
    say = lambda *c: subprocess.run(c, capture_output=True, text=True, timeout=20).stdout.strip()
    try: host = f"adb: {say('timeout', '15', 'adb', 'devices')}\nemulator: {say('pgrep', '-af', 'qemu')[:200] or 'its process is gone'}\n{say('free', '-m')}\n{say('sh', '-c', 'sudo dmesg 2>/dev/null | tail -25')}"
    except Exception as e: host = f'(nothing: {e})'
    (out / 'host.txt').write_text(host); print(host)
    if GONE or 'emulator-' not in host.split('emulator:')[0] or 'offline' in host.split('emulator:')[0]:
        lines.append(f'FAIL the emulator itself went away, not the app: {kind.__name__}: {err}'); print(lines[-1])
        (out / 'summary.txt').write_text('\n'.join(lines) + '\n'); sys.stdout.flush(); os._exit(1)
    pid = (adb('shell', 'pidof', app, check=False) or '').strip()
    log = adb('logcat', '-d', '-b', 'all', check=False) or ''
    (out / 'logcat.txt').write_text(log)
    (out / 'meminfo.txt').write_text((adb('shell', 'cat', '/proc/meminfo', check=False) or '') + (adb('shell', 'dumpsys', 'meminfo', app, check=False) or ''))
    shot('99_broke_off')
    lines.append(f'FAIL the run broke off: {kind.__name__}: {err}; the app is ' + (f'still running (pid {pid})' if pid else 'gone')); print(lines[-1])
    why = re.compile(r'FATAL|F DEBUG|lowmemorykiller|lmkd|am_kill|am_proc_died|am_crash|am_anr|ANR in|has died|OutOfMemory|Out of memory|renderer|render process|Fatal signal|SIGTRAP|SIGKILL|SIGSEGV', re.I)
    for l in [l for l in log.splitlines() if why.search(l)][-60:]: print('  | ' + l[:260])
    (out / 'summary.txt').write_text('\n'.join(lines) + '\n')
sys.excepthook = died

adb('wait-for-device')
adb('shell', 'wm', 'size', '720x1280'); adb('shell', 'wm', 'density', '320')
adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1', check=False)   # the on-screen keyboard shows, as on a phone
# Android's WebView keeps a link to Google's font provider (Play services). A fresh emulator updates and restarts Play services within
# its first minutes, and Android then closes every app that holds the link: "am_kill ... depends on provider ... FontsProvider in dying
# proc" (CI run 95, 22 Dec). It is not ours to prevent, so Play services is off here, and the kill is tested on purpose further down.
# (and no notices: other Google apps then ask for Play services in a box over the top of the page, where the pill is tapped)
adb('shell', 'settings', 'put', 'global', 'heads_up_notifications_enabled', '0'); adb('shell', 'cmd', 'notification', 'set_dnd', 'none', check=False)
adb('shell', 'pm', 'disable-user', '--user', '0', 'com.google.android.gms', check=False)
adb('install', '-r', apk); adb('shell', 'pm', 'grant', app, 'android.permission.POST_NOTIFICATIONS', check=False)   # his yes to Android's question about messages

def start_app():
    """starts the app and attaches to its page through the WebView's DevTools socket (debug builds only)"""
    adb('shell', 'monkey', '-p', app, '-c', 'android.intent.category.LAUNCHER', '1')
    time.sleep(6)
    for _ in range(30):
        pid = adb('shell', 'pidof', app, check=False).strip()
        if pid and f'@webview_devtools_remote_{pid}' in adb('shell', 'cat', '/proc/net/unix'): break
        time.sleep(1)
    else: return None
    adb('forward', 'tcp:9333', f'localabstract:webview_devtools_remote_{pid}')
    return app_page(9333)

pg = start_app()
check('the app starts and its page can be reached', pg is not None)
if not pg:
    shot('01_start'); (out / 'summary.txt').write_text('\n'.join(lines) + '\n'); sys.exit(1)

def tap(x, y):  # css pixels -> screen pixels (density 2)
    adb('shell', 'input', 'tap', str(int(x * 2)), str(int(y * 2))); time.sleep(0.6)

if True:
    ev = pg.evaluate
    enter(pg, 30000)
    shot('01_home')
    check('Home is showing', ev("S.screen==='home'"))
    vw, vh = ev('[innerWidth, innerHeight]')
    lines.append(f'     screen {vw} x {vh} css px')
    # the test notebook of the spec, opened like a tapped cover
    ev("SAFE_API.loadTestBook()")
    until(pg, "S.screen==='book2' && !!document.querySelector('#page .blk')", 20000); time.sleep(1.5)
    shot('02_testbook')
    check('the test notebook opens with its writing', ev("document.querySelectorAll('#page .blk').length") > 5)
    # B-19 / CUR-02: a tap where the keys will appear must type nothing
    before = ev("NB2.state.ed.ed.doc.order.length")
    tap(vw / 2, vh - 40); time.sleep(0.8)
    shot('03_tap_bottom')
    check('the keys open after a tap on the page', ev('S.kb'))
    check('B-19: the opening tap typed nothing', ev("NB2.state.ed.ed.doc.order.length") == before)
    # B-11 / VIEW-09: the cursor is above the keys
    cr = ev("(()=>{const c=document.querySelector('#caret'),k=document.querySelector('.tools')||document.querySelector('#kb');return c&&k?[c.getBoundingClientRect().bottom,k.getBoundingClientRect().top]:null})()")
    check('B-11: the cursor is above the tools and keys', cr and cr[0] <= cr[1])
    # typing with real taps on our keys
    for label in ('3', 'a⁄b', '4'):
        r = ev(f"(()=>{{const b=document.querySelector('#kb [data-k=\"{label}\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}})()")
        tap(*r)
    shot('04_typed')
    check('three key taps wrote 3/4', any(n.get('type') == 'frac' for b in ev("Object.values(NB2.state.ed.ed.doc.blocks)") for n in b['row']))
    # zoom and Fit (pinch cannot be done by adb input; the zoom buttons of Aa Style are used)
    ev('setZoom(2)'); time.sleep(0.5); shot('05_zoom200')
    ev('setZoom(1)'); time.sleep(0.5)
    # B-21 / VIEW-09: the Phone tab on the last line; the Android keyboard must not cover the cursor or the Phone bar
    ev("$('#stage').scrollTop=1e5"); time.sleep(0.4)
    ly = ev("(()=>{const p=document.querySelector('#page').getBoundingClientRect(),k=NB2.state.R.scale(),h=p.height/k;return p.top+(96+32*Math.floor((h-96)/32-1)-10)*k})()")
    tap(vw * 0.55, ly)
    ev("document.querySelector('#kb [data-tab=\"Phone\"]').scrollIntoView({inline:'center',block:'nearest'})"); time.sleep(0.4)   # the tab strip scrolls sideways
    r = ev("(()=>{const b=document.querySelector('#kb [data-tab=\"Phone\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()")
    tap(*r); time.sleep(0.5)
    r = ev("(()=>{const b=document.querySelector('#kb .phint button');return b?[b.getBoundingClientRect().left+10,b.getBoundingClientRect().top+8]:null})()")
    if r: tap(*r)
    time.sleep(2.5)
    shot('06_phone_tab')
    check('B-21: the Phone tab is open', ev("S.tab==='Phone'"))
    lines.append('     Phone tab has the focus: ' + str(ev("[document.activeElement&&document.activeElement.id,document.hasFocus()]")))
    st = ev("(()=>{const c=document.querySelector('#caret'),k=document.querySelector('#kb');return {dbg:window.SF_DBG||null,ih:innerHeight,ime:S.ime||0,caret:c?c.getBoundingClientRect().bottom:null,kbTop:k.getBoundingClientRect().top,kbBottom:k.getBoundingClientRect().bottom}})()")
    lines.append(f'     Phone tab: {st}')
    # where Android itself has the keyboard (not the app's own number): its window frame, in screen pixels
    dw = adb('shell', 'dumpsys', 'window', 'InputMethod', check=False) or ''
    tops = sorted({int(m.group(1)) for m in re.finditer(r'\[0,(\d+)\]\[720,1280\]', dw) if 200 < int(m.group(1)) < 1240})
    shown = 'mInputShown=true' in (adb('shell', 'dumpsys', 'input_method', check=False) or '')
    lines.append(f'     Android keyboard: shown {shown}, frame tops {tops}')
    ime = (st['dbg'] or {}).get('ime', 0)
    seen_top = min([(1280 - ime) / 2] + [t / 2 for t in tops])   # the keyboard's top edge, in css px
    check('B-21: the Android keyboard opened for the Phone tab', shown or bool(tops))
    check(f'B-21: the app was told the keyboard height ({ime} px)', ime > 0)
    check(f'B-21: the Phone bar sits just above the Android keyboard (bar {st["kbTop"]:.0f}-{st["kbBottom"]:.0f}, keyboard from {seen_top:.0f})', 0 <= st['kbTop'] and seen_top - 4 <= st['kbBottom'] <= seen_top + 1)
    check(f'B-21: no empty band between the app and the keyboard (app {st["ih"]} tall)', st['ih'] >= seen_top - 2)
    check('B-21: the cursor is on screen, above the Phone bar', st['caret'] is not None and 12 <= st['caret'] <= min(st['kbTop'], seen_top))
    # PHONE-03 (0.8.3): the Android keyboard stays open while typing, after a tap on the page and after a tap on a tool
    adb('shell', 'input', 'text', 'hello%sworld'); time.sleep(1.2)
    typed = ev("Object.values(NB2.state.ed.ed.doc.blocks).some(b=>b.row.map(n=>n.v||' ').join('').includes('hello'))")
    tap(vw * 0.5, 150); time.sleep(0.8)                      # a tap on the page, above the keyboard
    r = ev("(()=>{const b=document.querySelector('.tools [data-arg=\"box\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()")
    tap(*r); time.sleep(1.2)
    shown2 = 'mInputShown=true' in (adb('shell', 'dumpsys', 'input_method', check=False) or '')
    focus2 = ev("document.activeElement&&document.activeElement.id")
    shot('07_phone_after_taps')
    lines.append(f'     after typing and two taps: keyboard shown {shown2}, focus {focus2}, typed {typed}')
    check('PHONE-03: text typed with the Android keyboard reaches the note', typed)
    check('PHONE-03: the Android keyboard stays open after a tap on the page and on a tool', shown2 and focus2 == 'phonein')
    # B-26 (0.8.4): Aa on the Phone tab closes the Android keyboard and takes its place (D-25), so nothing types under it; a tap on
    # the page closes Aa and brings the keyboard back
    ime_on = lambda: 'mInputShown=true' in (adb('shell', 'dumpsys', 'input_method', check=False) or '')
    count = lambda: ev("JSON.stringify(NB2.state.ed.ed.doc)")
    r = ev("(()=>{const b=document.querySelector('.tools [data-do=\"tools\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()")
    tap(*r); time.sleep(1.5)
    panel, shown3 = ev("!!document.querySelector('.pgtools')"), ime_on()
    shot('08_aa_on_phone_tab')
    before = count()
    adb('shell', 'input', 'text', 'zz'); time.sleep(1)
    check(f'B-26: Aa opens and the Android keyboard closes (panel {panel}, keyboard shown {shown3})', panel and not shown3)
    check('B-26: keys sent while Aa is open write nothing on the page', count() == before)
    pt = ev("(()=>{const p=document.querySelector('.pgtools');return p?p.getBoundingClientRect().top:innerHeight})()")
    lines.append(f'     Aa docked: top {pt:.0f} of {ev("innerHeight")} css px')
    tap(vw / 2, max(120, pt - 90)); time.sleep(1.5)          # on the page, above the docked panel
    shown4, focus4 = ime_on(), ev("document.activeElement&&document.activeElement.id")
    shot('09_aa_closed')
    panel4 = ev("!!document.querySelector('.pgtools')")
    lines.append(f'     after Aa and a tap outside: panel {panel4}, keyboard shown {shown4}, focus {focus4}')
    check('B-26: a tap outside closes Aa and types nothing', not panel4 and count() == before)
    check('B-26: the Android keyboard comes back after Aa closes', shown4 and focus4 == 'phonein')
    adb('shell', 'input', 'keyevent', '4'); time.sleep(1)    # Back: the keyboard closes
    ev("S.tab='Basic';render()")
    k = ev('TIMING.stats()')
    # 0.8.9: the page pill (small, top right) shows when the keys close, and a real tap on it opens the top bar
    ev("S.kb=false;S.bars=false;S.panel=false;S.cur=false;render()"); time.sleep(0.4)
    vis = "(p=>!!p&&p.classList.contains('on')&&!p.classList.contains('gone'))(document.querySelector('.work > .pgpill'))"
    if not ev(vis):                                           # writing under it: move the page and show it again
        ev("$('#stage').scrollTop+=300;pillShow()"); time.sleep(0.3)
    r = ev("(()=>{const b=document.querySelector('.work > .pgpill');if(!b)return null;const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    check('0.8.9: the page pill shows at the top right', bool(r) and ev(vis) and r[0] > ev('innerWidth') * 0.7)
    if r and ev(vis):
        shot('10_pill_top_right')
        tap(*r); time.sleep(0.8); shot('10b_pill_opens_bar')
        check('0.8.9: a tap on the pill opens the top bar', ev('S.bars'))
        ev("S.bars=false;render()"); time.sleep(0.3)
        time.sleep(3.2)
        check('0.8.9: the pill fades by itself', not ev(vis))
    # InkHand's three ways of drawing (INK-08) on a real WebView: compare the pictures with each other
    ev("S.bars=false;S.kb=false;S.panel=false;window._way=JSON.stringify([DATA.ink||null,S.hand]);document.querySelector('#stage').scrollTop=0")
    for i, v in enumerate(('strokes', 'picture', 'font')):
        ev(f"DATA.ink={{...DATA.ink,on:1,way:'{v}'}};render()"); time.sleep(2)
        n = ev("['svg.ih','canvas.ih','.ihf'].map(q=>document.querySelectorAll('#page '+q).length)")
        check(f'0.9.4: InkHand is drawn in the way chosen: {v} {n}', n[i] > 0 and sum(n) == n[i])
        shot(f'14_ink_{i + 1}_{v}')
    ev("[DATA.ink,S.hand]=JSON.parse(window._way);DATA.ink=DATA.ink||undefined;render()"); time.sleep(0.5)
    # the tools on the desk (tools.md T1) on a real WebView: the handle by a real tap, a ladder by real keys, rough paper
    ev("S.bars=false;S.kb=true;S.tab='Basic';render();keys();(()=>{const d=NB2.state.ed.ed.doc,b=Object.values(d.blocks),y=Math.max(...b.map(x=>x.y))+320;NB2.state.ed.setCursor({free:true,x:68,y});render();NB2.follow()})()"); time.sleep(0.8)
    r = ev("(()=>{const b=document.querySelector('.dkh').getBoundingClientRect();return [b.right-8,b.top+b.height/2]})()")
    tap(*r); time.sleep(0.6); shot('15_toolbar')
    check('0.9.5: a tap on the handle opens the toolbar', ev('!!S.desk'))
    ev("S.desk=false;render();NB2.addTable('ladder',{cols:3})"); time.sleep(0.5)
    for word in ('12', '18', '30', '2', '6', '9', '15'):
        for ch in word:
            r = ev(f"(()=>{{const b=document.querySelector('#kb [data-k=\"{ch}\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}})()"); tap(*r)
        ev('NB2.nextLine()'); time.sleep(0.2)
    shot('15b_ladder')
    tbl = ev("(d=>{const t=Object.values(d.blocks).flatMap(b=>b.row).find(n=>n.kind==='ladder');return t&&['t001','t002','t003','t000','t011','t012','t013'].map(k=>t[k].map(n=>n.v).join('')).join(' ')})(NB2.state.ed.ed.doc)")
    check(f'0.9.5: a ladder filled with real key taps [{tbl}]', tbl == '12 18 30 2 6 9 15')
    ev("DESK.act('rough')"); time.sleep(1.2); shot('15c_rough')
    check('0.9.5: rough paper is over the page and has the cursor', ev("!!S.rg&&NB2.rough.on"))
    # its handle pulled by a real finger with the keys open, there and back (0.9.7)
    ev("S.kb=true;render();kbOpened()"); time.sleep(0.6)
    grip = lambda: ev("(r=>[r.left+9,r.top+r.height/2])(document.querySelector('.rg-edge').getBoundingClientRect())")
    lefts = []
    for to in (220, 30, 120):
        x, y = grip(); adb('shell', 'input', 'swipe', *[str(int(v * 2)) for v in (x, y, to, y)], '500'); time.sleep(0.7)
        lefts.append(ev("[Math.round(document.querySelector('#rough').getBoundingClientRect().left),document.querySelectorAll('.pull,.pulling').length]"))
    check(f'0.9.7: rough paper pulled narrow, widest and back with the keys open {lefts}', [n for _, n in lefts] == [0, 0, 0] and abs(lefts[0][0] - 211) < 14 and lefts[1][0] == 44 and abs(lefts[2][0] - 111) < 14)
    shot('15d_rough_pulled')
    ev("DESK.settings('calc')"); time.sleep(0.6); shot('15e_tool_settings'); ev('goBack()'); time.sleep(0.4)
    ev("NB2.roughClose()"); time.sleep(0.8)
    check('0.9.5: closed, the page is there again', ev("!S.rg&&!NB2.rough.on"))
    # the calculator (tools.md T2) in both designs, its keys pressed by real taps
    for skin in ('slip', 'dial'):
        ev("window._c=0;DATA.calc={...(DATA.calc||{}),skin:'%s',mode:'sci',x:1,y:1};S.kb=false;render();(async()=>{await DESK.act('calc');window._c=1})()" % skin)
        for _ in range(20):
            time.sleep(0.5)
            if ev("window._c===1&&S.calc==='open'"): break
        ev("CALC.press('C')")
        for cap in ('root', '5', 'sq', '+', '7', 'sq', '='):
            r = ev(f"(()=>{{const b=document.querySelector('#calc [data-k=\"{cap}\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}})()"); tap(*r); time.sleep(0.15)
        time.sleep(0.4); shot(f'16_calc_{skin}')
        got = ev("(r=>r&&r.main.nodes[0].type+' '+(r.main.nodes[0].rad||[]).map(n=>n.v).join('')+' '+r.sub.nodes.map(n=>n.v).join(''))(CALC.result())")
        check(f'0.9.6: the calculator ({skin}) with real key taps [{got}]', got == 'root 74 8.602')
        ev("CALC.fold()"); time.sleep(0.4); shot(f'16b_calc_{skin}_folded'); ev("CALC.close()"); ev("window.CALC&&(CALC.state.mode='sci')"); time.sleep(0.3)
    # shapes (tools.md T3): a triangle typed with real key taps, a corner pulled by a real finger, a side taken by the calculator
    ev("S.bars=false;S.tab='Geometry & trig';S.kb=true;render();keys();(()=>{const d=NB2.state.ed.ed.doc,b=Object.values(d.blocks),y=Math.max(...b.map(x=>x.y))+320;NB2.state.ed.setCursor({free:true,x:68,y});render();NB2.follow()})()"); time.sleep(0.8)
    def keycap(c):
        r = ev(f"(()=>{{const b=document.querySelector('#kb [data-k=\"{c}\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}})()"); tap(*r); time.sleep(0.2)
    keycap('△')
    for _ in range(20):
        time.sleep(0.4)
        if ev("!!(window.SHAPER&&SHAPER.state&&document.querySelector('#figline'))"): break
    time.sleep(0.5); shot('17_shape_start')
    for c in ('5', '↵ next line', '6', '0', '↵ next line', '7'): keycap(c)
    time.sleep(0.4); figs = "[...document.querySelectorAll('#page .fg')].at(-1)"
    val = ev("(h=>h&&['s0','a1','s1'].map(k=>(h.fig.val[k]||{}).t).join(' '))(NB2.fig.here())"); shot('17b_shape_typed')
    check(f'0.10.0: a triangle in 7 real key taps [{val}]', val == '5 60 7')
    keycap('↵ next line'); time.sleep(0.3); r = ev("(b=>b&&(r=>[r.left+r.width/2,r.top+r.height/2])(b.getBoundingClientRect()))(document.querySelector('#figline [data-fg=rest]'))")
    if r: tap(*r); time.sleep(0.5)
    shot('17c_shape_rest'); rest = ev(figs + ".textContent.replace(/\\s/g,'')"); check(f'0.10.0: Show the rest works out CA and two angles [{rest}]', '39' in rest and '76.1' in rest and '43.9' in rest)
    ev("NB2.addFigure('tri')"); time.sleep(0.8); at = lambda i: ev("(f=>{const r=f.getBoundingClientRect(),k=NB2.fig.scale(),p=f._g.pts['%s'];return [r.left+p[0]*k,r.top+p[1]*k]})(%s)" % (i, figs))
    a = at('p0'); w0 = ev("JSON.stringify(NB2.fig.here().fig)"); adb('shell', 'input', 'swipe', *[str(int(v * 2)) for v in (a[0], a[1], a[0] + 40, a[1] + 20)], '700'); time.sleep(0.8); shot('17d_shape_pulled')
    check('0.10.0: a corner pulled by a finger changes the shape, and the ring is gone', ev("JSON.stringify(NB2.fig.here().fig)") != w0 and not ev("!!document.querySelector('#figring')"))
    ev("window._c=0;DATA.calc={...(DATA.calc||{}),skin:'slip',mode:'sci',x:1,y:1};S.kb=false;render();(async()=>{await DESK.act('calc');window._c=1})()")
    for _ in range(20):
        time.sleep(0.5)
        if ev("window._c===1&&S.calc==='open'"): break
    ev("CALC.press('C')"); seen = ev("(()=>{const st=document.querySelector('#stage'),f=[...document.querySelectorAll('#page .fg')].at(-2).getBoundingClientRect();st.scrollTop+=f.top-st.getBoundingClientRect().top-30;return 1})()"); time.sleep(0.5)
    side = ev("(f=>{const r=f.getBoundingClientRect(),k=NB2.fig.scale(),l=f._g.labels.find(x=>x.kind==='val'&&x.id==='s0');return l?[l.id,r.left+l.x*k,r.top+l.y*k]:null})([...document.querySelectorAll('#page .fg')].at(-2))")
    if side: tap(side[1], side[2]); time.sleep(0.5)
    shot('17e_shape_calc'); got = ev("(r=>r?r.main.nodes.map(n=>n.v||' ').join(''):'')(CALC.result())"); check(f'0.10.0: a tap on a value puts it in the calculator with its unit [{side} {got}]', 'cm' in got)
    ev("CALC.close();S.kb=true;render();kbOpened()"); time.sleep(0.4)
    # drawing with a finger (DRAW-01 to DRAW-03): a triangle drawn by Android's own touch events
    ev("NB2.draw()"); time.sleep(1.5); nf = ev("document.querySelectorAll('#page .fg').length"); free = ev("(()=>{const l=[...document.querySelectorAll('#page .fg,#page .blk')].map(e=>e.getBoundingClientRect().bottom),st=document.querySelector('#stage');st.scrollTop+=Math.max(0,...l)-st.getBoundingClientRect().top-20;return 1})()"); time.sleep(0.6)
    box = ev("(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()"); cs = [(box[0] + box[2] * .45, box[1] + box[3] * .3), (box[0] + box[2] * .25, box[1] + box[3] * .75), (box[0] + box[2] * .75, box[1] + box[3] * .74), (box[0] + box[2] * .455, box[1] + box[3] * .31)]
    way = [(a[0] + (b[0] - a[0]) * i / 7, a[1] + (b[1] - a[1]) * i / 7) for a, b in zip(cs, cs[1:]) for i in range(8)]; me = lambda t, q: f'input motionevent {t} {int(q[0] * 2)} {int(q[1] * 2)}'
    adb('shell', '; '.join([me('DOWN', way[0])] + [me('MOVE', q) for q in way[1:]] + [me('UP', way[-1])])); time.sleep(1.2); shot('17f_drawn')
    card = ev("(document.querySelector('#drawfoot b')||{}).textContent||''"); check(f'0.10.1: a triangle drawn by a finger is read and tidied [{card}]', ev("document.querySelectorAll('#page .fg').length") == nf + 1 and card.startswith('Triangle'))
    # three separate lines whose ends meet (DRAW-07), then √27 as a value (KEYF-06)
    ev("(()=>{const l=[...document.querySelectorAll('#page .fg,#page .blk')].map(e=>e.getBoundingClientRect().bottom),st=document.querySelector('#stage');st.scrollTop+=Math.max(0,...l)-st.getBoundingClientRect().top-10;return 1})()"); time.sleep(0.5)
    box = ev("(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),f=document.querySelector('#drawfoot'),b=f?Math.min(s.bottom,f.getBoundingClientRect().top):s.bottom;return [s.left,s.top,s.width,b-s.top]})()"); at3 = [(box[0] + box[2] * x, box[1] + box[3] * y) for x, y in ((.48, .22), (.24, .8), (.78, .8))]
    for q in range(3):
        a, b = at3[q], at3[(q + 1) % 3]; way = [(a[0] + (b[0] - a[0]) * i / 9, a[1] + (b[1] - a[1]) * i / 9 + 2) for i in range(10)]
        adb('shell', '; '.join([me('DOWN', way[0])] + [me('MOVE', z) for z in way[1:]] + [me('UP', way[-1])])); time.sleep(1.2)
    shot('17g_three_lines'); card = ev("(document.querySelector('#drawfoot')||{}).textContent||''"); check(f'0.10.2: three separate lines are one triangle [{card[:60]}]', card.startswith('Triangle') and '3 strokes' in card)
    b = ev("(e=>e&&(r=>[r.left+r.width/2,r.top+r.height/2])(e.getBoundingClientRect()))([...document.querySelectorAll('#drawfoot button')].find(e=>/Add values/.test(e.textContent)))")
    if b:
        tap(*b); time.sleep(1.2); ev("NB2.act('s',['sqrt',1]);NB2.act('ch','2');NB2.act('ch','7')"); time.sleep(0.5); shot('17h_root_value'); val = ev("(h=>h&&(h.fig.val.s0||{}).t)(NB2.fig.here())"); check(f'0.10.2: √27 as a value [{val}]', val == '√27')
    ev("S.draw&&DRAWER.close();S.kb=true;render();kbOpened()"); time.sleep(0.4)
    # a path of bearings and a tower seen from an eye above the ground (DIA-01, DIA-02)
    ev("NB2.addFigure('bear')"); time.sleep(0.8); ev("['0','6','0'].forEach(c=>NB2.act('ch',c));SHAPER.key('next');['1','2'].forEach(c=>NB2.act('ch',c));SHAPER.key('next')"); time.sleep(0.4)
    b = ev("(e=>e&&(r=>[r.left+r.width/2,r.top+r.height/2])(e.getBoundingClientRect()))(document.querySelector('[data-fg=leg]'))")
    if b: tap(*b); time.sleep(0.6); ev("['1','5','0'].forEach(c=>NB2.act('ch',c));SHAPER.key('next');NB2.act('ch','5');SHAPER.key('next')"); time.sleep(0.4)
    r = ev("(e=>e&&(r=>[r.left+r.width/2,r.top+r.height/2])(e.getBoundingClientRect()))(document.querySelector('[data-fg=rest]'))")
    if r: tap(*r); time.sleep(0.6)
    shot('17i_bearings'); got = ev("[...document.querySelectorAll('#page .fg')].map(g=>g._g.labels.filter(l=>l.id==='a2').map(l=>l.text||'')).flat().join(' ')"); check(f'0.11.0: 12 km on 060°, 5 km on 150°, and back on 262.62° [{got}]', '262.62°' in got)
    # a cyclic quadrilateral with two angles, and the theorem behind the third (DIA-03)
    ev("SHAPER.key('done')"); ev("NB2.addFigure('cyc')"); time.sleep(0.8); ev("['8','2'].forEach(c=>NB2.act('ch',c));SHAPER.key('next');['1','0','5'].forEach(c=>NB2.act('ch',c));SHAPER.state.part=null;NB2.fig.draw()"); time.sleep(0.4)
    r = ev("(e=>e&&(r=>[r.left+r.width/2,r.top+r.height/2])(e.getBoundingClientRect()))(document.querySelector('[data-fg=rest]'))")
    if r: tap(*r); time.sleep(0.6)
    ev("SHAPER.state.part='a2';NB2.fig.draw()"); time.sleep(0.4); shot('17k_circle'); got = ev("(document.querySelector('#figline .fgm')||{}).textContent||''"); check(f'0.13.0: a cyclic quadrilateral says why [{got}]', 'Opposite angles' in got)
    # a graph: its table typed, a point plotted by Android's own touch, joined (DIA-04)
    ev("SHAPER.key('up');NB2.addFigure('graph')"); time.sleep(1); ev("['1','2','3'].forEach((c,i)=>{NB2.act('ch',c);SHAPER.key('next')});SHAPER.key('next');['1','4','2'].forEach(c=>{NB2.act('ch',c);SHAPER.key('next')})"); time.sleep(0.5)
    ev("window._gp=null;import('/engine/graphfig.js').then(F=>{const e=[...document.querySelectorAll('#page .fg')].find(x=>x._g&&x._g.graph),k=NB2.fig.scale(),q=F.dims(e._f).to([2,4]),st=document.querySelector('#stage'),s=st.getBoundingClientRect(),at=()=>{const r=e.getBoundingClientRect();return [r.left+q[0]*k,r.top+q[1]*k]};st.scrollTop+=at()[1]-(s.top+s.bottom)/2;setTimeout(()=>{window._gp=at()},300)})"); time.sleep(1.2); r = ev("window._gp")
    if r: tap(*r); time.sleep(0.6)
    got = ev("JSON.stringify((SHAPER.state&&NB2.fig.here()||{fig:{rows:[{}]}}).fig.rows[0].p)"); shot('17l_graph'); check(f'0.14.0: a touch on the graph paper plots (2, 4) [{got}]', got == '[[2,4]]')
    # a Venn diagram: its numbers, a part shaded by Android's own touch, the rest worked out (DIA-05)
    ev("SHAPER.key('up');NB2.addFigure('venn')"); time.sleep(1); ev("['50','30','25'].forEach(n=>{[...n].forEach(c=>NB2.act('ch',c));SHAPER.key('next')});SHAPER.state.part='0';SHAPER.state.fresh=true;['1','0'].forEach(c=>NB2.act('ch',c))"); time.sleep(0.4)
    ev("(e=>e&&e.click())(document.querySelector('#figline [data-fg=vmore]'))"); time.sleep(0.3); ev("(()=>{SHAPER.state.part=null;SHAPER.state.bar=true;NB2.fig.draw();document.querySelector('#figline [data-fg=vshade]').click()})()"); time.sleep(0.4)
    ev("window._vp=null;import('/engine/vennfig.js').then(F=>{const e=[...document.querySelectorAll('#page .fg')].find(x=>x._f&&x._f.kind==='venn'),k=NB2.fig.scale(),q=F.dims(e._f).at[1],st=document.querySelector('#stage'),s=st.getBoundingClientRect(),at=()=>{const r=e.getBoundingClientRect();return [r.left+q[0]*k,r.top+q[1]*k]};st.scrollTop+=at()[1]-(s.top+s.bottom)/2;setTimeout(()=>{window._vp=at()},300)})"); time.sleep(1.2); r = ev("window._vp")
    if r: tap(*r); time.sleep(0.6)
    got = ev("JSON.stringify((f=>[f.sh,f.v])((SHAPER.state&&NB2.fig.here()||{fig:{}}).fig))"); ev("document.querySelector('#figline [data-fg=vdone]').click();document.querySelector('#figline [data-fg=vrest]').click()"); time.sleep(0.5); shot('17m_venn'); check(f'0.15.0: a touch shades A only, the numbers are kept [{got}]', '"0":"10"' in str(got) and str(got).startswith('[2,'))
    # a number line: an end placed by Android's own touch, then a histogram typed (DIA-05)
    ev("SHAPER.key('up');NB2.addFigure('nline')"); time.sleep(1.2)
    ev("window._np=null;import('/engine/nlinefig.js').then(F=>{const e=[...document.querySelectorAll('#page .fg')].find(x=>x._f&&x._f.kind==='nline'),k=NB2.fig.scale(),d=F.dims(e._f),st=document.querySelector('#stage'),s=st.getBoundingClientRect(),at=v=>{const r=e.getBoundingClientRect();return [r.left+d.to(v)*k,r.top+d.y*k]};st.scrollTop+=at(0)[1]-(s.top+s.bottom)/2;setTimeout(()=>{window._np=[at(-2),at(3)]},300)})"); time.sleep(0.8); r = ev("window._np")
    if r: tap(*r[0]); time.sleep(0.5); tap(*r[1]); time.sleep(0.5)
    got = ev("JSON.stringify((SHAPER.state&&NB2.fig.here()||{fig:{}}).fig.rows)"); shot('17n_nline'); check(f'0.16.0: two touches draw −2 to 3 [{got}]', got == '[[{"a":-2,"ac":false,"b":3,"bc":false}]]')
    ev("SHAPER.key('next');SHAPER.key('up');NB2.addFigure('hist')"); time.sleep(1); ev("['1-10','11-20','21-30',''].forEach(n=>{[...n].forEach(c=>NB2.act('ch',c));SHAPER.key('next')});['4','9','5'].forEach(n=>{NB2.act('ch',n);SHAPER.key('next')})"); time.sleep(0.5)
    ev("SHAPER.state.bar=true;NB2.fig.draw();document.querySelector('#figline [data-fg=cmark]').click()"); time.sleep(0.6); got = ev("JSON.stringify((f=>[f.xs,f.f,!!f.mark])((SHAPER.state&&NB2.fig.here()||{fig:{}}).fig))"); shot('17o_chart'); check(f'0.16.0: a histogram typed, its mode marked [{got}]', got == '[["1–10","11–20","21–30"],["4","9","5"],true]')
    # the formula sheet and the log tables: found, drawn, read and put on the page (REF-01, REF-02); a starter by its search (DIA-07)
    ev("SHAPER.key('up');DESK.act('formulas')"); time.sleep(2.5); shot('17p_formulas'); got = ev("String(document.querySelectorAll('.fxl[data-drawn] .blk').length)"); check(f'0.17.0: the formulas are drawn [{got}]', got.isdigit() and int(got) >= 3)
    ev("S.sheet=null;render();DESK.act('tables4')"); time.sleep(1.5); ev("(i=>{i.value='23.47';i.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector('#ffq'))"); time.sleep(0.5); shot('17q_tables'); got = ev("(document.querySelector('.ffa')||{}).textContent||''"); check(f'0.17.0: a logarithm is read off the table [{got}]', got == 'log 23.47 = 1.3705')
    ev("DESK.act('ffput')"); time.sleep(1); ev("DESK.act('shapes')"); time.sleep(0.6); ev("DESK.act('starters')"); time.sleep(1); ev("(i=>{i.value='two tangnts';i.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector('#stq'))"); time.sleep(0.4); ev("document.querySelector('#stl button').click()"); time.sleep(1.2); got = ev("((SHAPER.state&&NB2.fig.here()||{fig:{}}).fig.kind)||''"); shot('17r_starter'); check(f'0.17.0: a starter diagram on the page [{got}]', got != ''); ev("SHAPER.key('up')"); time.sleep(0.4)
    # the question card (REF-03): above the page, folded by Android's own touch, then taken away so the later pictures are as before
    ev("setSheet(book(),S.pg,{q:'A ladder 13 m long leans against a wall.\\n(a) How high does it reach?\\n(b) Solve x^2 - 5x + 6 = 0.'});render()"); time.sleep(0.8); shot('17s_question'); r = ev("(()=>{const r=document.querySelector('#qcard .qx').getBoundingClientRect();return [r.left+60,r.top+12]})()")
    if r: tap(*r); time.sleep(0.8)
    got = ev("String(document.querySelector('#qcard').className)"); check(f'0.17.0: a tap folds the question [{got}]', got == 'qshut'); ev("setSheet(book(),S.pg,{q:''});render()"); time.sleep(0.5)
    # the next two on an empty page: by now this one has no room left; the full page is put back after them
    ev("SHAPER.key('up')"); time.sleep(0.3); ev("window.__full=book().pages[S.pg];book().pages[S.pg]=emptyDoc();NB2.state.pg=-1;render()"); time.sleep(0.8)
    # Check my working: a slip put on the page, found, then the page as it was
    n0 = ev("NB2.calc.doc().order.length"); ev("(async()=>{const {mathify}=await import('./engine/mathify.js');NB2.putLines(['3(x+2)=21','3x+2=21','3x=19'].map(t=>mathify(t)||[...t].map(v=>({type:'char',v,mode:'math'}))))})()"); time.sleep(1.5); ev("DESK.act('check')"); time.sleep(2); shot('17t_check'); got = ev("[...document.querySelectorAll('#page .wmk')].map(m=>m.className.split(' ')[1]).join(' ')"); check(f'0.18.0: the slip is marked, the line after it ticked [{got}]', 'wrong' in got and 'ok' in got)
    ev("MARKER.close()"); time.sleep(0.3); ev("NB2.undo()"); time.sleep(0.5); n1 = ev("NB2.calc.doc().order.length"); check(f'0.18.0: undone, the page is as it was [{n0} {n1}]', n0 == n1)
    # the four-sided shapes (FIG-12): a trapezium by its values, finished and with its marks
    ev("NB2.addFigure('trap')"); time.sleep(1); ev("[...'14'].forEach(c=>NB2.act('ch',c));SHAPER.key('next');NB2.act('ch','8');SHAPER.key('next');NB2.act('ch','5')"); time.sleep(1); shot('17u_four'); got = ev("JSON.stringify((f=>[f.kind,Object.values(f.val||{}).map(v=>v.t)])((SHAPER.state&&NB2.fig.here()||{fig:{}}).fig))"); check(f'0.19.0: a trapezium with its sides [{got}]', got == '["trap",["14","8","5"]]')
    ev("SHAPER.key('up')"); time.sleep(0.4); ev("book().pages[S.pg]=window.__full;NB2.state.pg=-1;render()"); time.sleep(0.8)
    # exercises (0.21.0): a set put in, a question opened by Android's own touch, answered, marked; then the notebook as it was
    ev("window.__pg=S.pg;EXER.act('new')"); time.sleep(1); ev("(i=>{i.value='Solve these equations.\\n1. x^2 - 5x + 6 = 0\\n2. (x+1)/2 = 5\\n3. A garden is 3 m longer than it is wide and its area is 40 m^2. Find its width, and then the length of the fence that goes round it.';i.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector('#exin'))"); time.sleep(0.5); ev("EXER.act('put')"); time.sleep(1.5)
    r = ev("(()=>{const r=document.querySelector('.exq').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"); tap(*r); time.sleep(1); got = ev("String(S.sheet)"); check(f'0.21.0: a touch on a question asks how [{got}]', got == 'exq'); ev("EXER.act('solve')"); time.sleep(1.5)
    ev("(async()=>{const {mathify}=await import('./engine/mathify.js');NB2.putLines(['x=2','x=3'].map(t=>[...t].map(v=>({type:'char',v,mode:'math'}))))})()"); time.sleep(1); shot('17w_solve'); ev("EXER.act('done')"); time.sleep(1); ev("EXER.act('mark')"); time.sleep(2); ev("S.sheet=null;render()"); time.sleep(0.6); shot('17v_list'); got = ev("Object.values(book().sets)[0].qs[0].mk"); check(f'0.21.0: marked right [{got}]', got == 'r')
    ev("EXER.act('pick q1');EXER.act('see')"); time.sleep(1); got = ev("document.querySelectorAll('.exf').length"); check(f'0.22.0: his working unfolds in the list [{got}]', got == 1); shot('17z_unfolded'); ev("EXER.act('see')"); time.sleep(0.6)
    ev("EXER.act('goneOk')"); time.sleep(1); ev("NB2.sheet.settle();while(book().pages.length>window.__pg+1){const p=book().pids.pop();book().pages.pop();book().dates.pop();if(book().looks)delete book().looks[p]}S.pg=window.__pg;NB2.sheet.reopen();render();save()"); time.sleep(0.8)
    # the AI services (0.20.0): Android keeps a key and makes a real call with it. The key is made up, so the service itself must refuse it.
    ev("(async()=>{const {AI}=await import('./js/ai.js');await AI.ready;window.__ai=AI.can()?await AI.setKey('groq','gsk_notarealkeyjustatest0000'):{say:'no plugin'}})().catch(e=>{window.__ai={say:'failed: '+e.message}})")
    for _ in range(30):
        got = ev("window.__ai?JSON.stringify(window.__ai):''")
        if got: break
        time.sleep(1)
    check(f'0.20.0: a made-up key goes to the service and is refused there [{got}]', 'key_refused' in (got or ''))
    ev("window.__k='';AI.ready.then(async()=>{const r=await NativeAI.keys();window.__k=JSON.stringify(r);await AI.removeKey('groq');window.__k2=JSON.stringify(await NativeAI.keys())})"); time.sleep(1.5)
    got = [ev("window.__k"), ev("window.__k2||''")]; check(f'0.20.0: Android keeps the key and shows only its end, then forgets it {got}', '"end":"0000"' in got[0] and 'notareal' not in got[0] and '"keys":[]' in got[1])
    # the ruler over the page (SET-01): a line drawn along its edge by Android's own touch, with its length
    ev("S.kb=false;render();NB2.kit('ruler')"); time.sleep(1.5)
    r = ev("(()=>{const v=SETKIT.view(),p=v.out(SETKIT.at.p),u=32*v.k;return [p[0]+v.st.left,p[1]+v.st.top-16,p[0]+v.st.left+5*u,p[1]+v.st.top-16]})()")
    if r: x = [str(int(v * 2)) for v in r]; adb('shell', 'input', 'swipe', *x, '900'); time.sleep(0.8)
    shot('17j_ruler'); got = ev("(document.querySelector('.kts b')||{}).textContent||''"); check(f'0.12.0: a line drawn along the ruler [{got}]', got.startswith('Line drawn')); ev("SETKIT.close()"); time.sleep(0.5)
    # the phone turned on its side with a notebook open (EDGE-30), as Android's own rotation does it
    if os.environ.get('SF_TURN', '1') == '1':
        ev("S.bars=false;S.tab='Basic';S.kb=true;render();keys()"); time.sleep(0.5)
        before = ev("JSON.stringify([S.pg,NB2.state.ed.ed.cursor,NB2.state.ed.ed.doc])")
        adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'); adb('shell', 'settings', 'put', 'system', 'user_rotation', '1'); time.sleep(4)
        check('0.9.2: the open notebook turns with the phone', ev('innerWidth>innerHeight&&wide()'))
        check('0.9.2: the same page, cursor and writing', ev("JSON.stringify([S.pg,NB2.state.ed.ed.cursor,NB2.state.ed.ed.doc])") == before)
        check('0.9.2: the keys stand beside the page', ev("document.querySelector('#stage').getBoundingClientRect().right<=document.querySelector('#kb').getBoundingClientRect().left+1"))
        shot('12_landscape_keys')
        ev('DO.kb()'); time.sleep(0.8); shot('12b_landscape_page')
        ev('closeBook()'); time.sleep(4)
        check('0.9.2: the shelves are upright again', ev('innerWidth<innerHeight'))
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '0'); time.sleep(2); shot('12c_upright_again')
    # one notebook for each subject (0.22.0): a topic of School, its notes in a notebook made there, and back to the topic
    ev("S.screen==='book2'&&closeBook()"); time.sleep(3); q = "[...document.querySelectorAll('#shell %s')].find(e=>e.textContent.includes('%s')).click()"
    ev(q % ('.sh-tab', 'School')); time.sleep(1.5); shot('17z_school'); ev("document.querySelector('#shell .sh-mathtile').click()"); time.sleep(1.5); shot('17z_subject'); ev(q % ('.sh-topicgo', 'Quadratic equations')); time.sleep(1); ev(q % ('.sh-kind', 'My notes')); time.sleep(1); ev(q % ('.sh-cta', 'Make it')); time.sleep(2)
    got = ev("(document.querySelector('#page .ptitle')||{}).innerText||''"); check(f'0.22.0: Notes opens a page with the topic on top [{got}]', got == 'Quadratic equations'); ev("(async()=>{const {mathify}=await import('./engine/mathify.js');NB2.putLines(['x^2-5x+6=0','(x-2)(x-3)=0'].map(t=>mathify(t)||[...t].map(v=>({type:'char',v,mode:'math'}))))})()"); time.sleep(1); shot('17x_topic')
    # Back closes the keys, then the cursor, then the notebook (GEST-02): no more than three presses
    def leave(what):
        for n in range(1, 4):
            adb('shell', 'input', 'keyevent', '4'); time.sleep(1.8)
            if ev(f"!!document.querySelector('#shell {what}')&&S.screen==='home'"): break
        return n
    leave('.sh-topicpage'); got = ev("String(!!document.querySelector('#shell .sh-topicpage')&&S.screen)"); check(f'0.22.0: Back returns to the topic [{got}]', got == 'home'); shot('17y_topic_school')
    # its lesson (0.24.0): a part read, its practice put into the notebook, and Back to the part
    ev("(async()=>{const {TOPICS}=await import('./js/topics.js');try{const r=await Capacitor.Plugins.StudyFolioTopics.get({name:'index.json'});window.GOT=JSON.parse(r.text).topics.length}catch(e){window.GOT=String(e)}await TOPICS.look(true);window.GOTSAY=TOPICS.msg()})()"); time.sleep(8); got = ev("[typeof GOT==='number',GOT,GOTSAY,window.Capacitor.Plugins.StudyFolioTopics?1:0]"); check(f'0.29.0: Android fetches the list of topics [{got}]', bool(got) and got[0])
    ev("document.querySelector('#shell .sh-lescard').click()"); time.sleep(1); shot('18a_lesson'); ev(q % ('.sh-part', 'Solving by factors')); time.sleep(1.5); ev("document.querySelectorAll('.sh-exbtns .sh-chip:last-child')[0].click()"); time.sleep(1); shot('18b_part')
    got = ev("[...document.querySelectorAll('.sh-line>span:first-child')].filter(e=>e.offsetHeight>12&&e.querySelector('.c')).length"); check(f'0.24.0: the maths of the lesson is drawn [{got}]', got >= 5)
    ev("document.querySelector('.sh-lesend .sh-cta').click()"); time.sleep(2.5); got = ev("String(Object.values(book().sets||{}).map(s=>s.key+s.qs.length))"); check(f'0.24.0: six questions of practice are in the notebook [{got}]', got == 'quad-factor6'); shot('18c_practice')
    leave('#sh-part-title'); got = ev("(document.querySelector('#sh-part-title')||{}).innerText||''"); check(f'0.24.0: Back returns to the part [{got}]', got == 'Solving by factors'); 
    # a film with a see-through ground, in a class (0.43.0): it plays, its middle is paper and its corner is nothing
    got = ev("(async()=>{const N=Capacitor.Plugins.StudyFolioTopics,c=JSON.parse((await N.recorded({name:'indices/what.json'})).text),{showsOf}=await import('./engine/boards.js'),s=showsOf(c)[0];if(!s)return JSON.stringify(['none']);const b=atob(s.film),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=URL.createObjectURL(new Blob([a],{type:'video/webm'}));await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error('error '+(v.error&&v.error.code)));setTimeout(()=>no(new Error('slow')),15000)});v.currentTime=.1;await new Promise(k=>{v.onseeked=k;setTimeout(k,4000)});await new Promise(k=>setTimeout(k,500));const q=document.createElement('canvas');q.width=v.videoWidth;q.height=v.videoHeight;const g=q.getContext('2d');g.drawImage(v,0,0);const A=(x,y)=>[...g.getImageData(Math.round(x*q.width),Math.round(y*q.height),1,1).data];return JSON.stringify([q.width,A(.5,.55),A(.02,.02)])})().catch(e=>JSON.stringify([String(e&&e.message)]))"); g = json.loads(got); check(f'0.43.0: a film with a see-through ground plays on Android [{got}]', len(g) == 3 and g[1][3] > 240 and min(g[1][:3]) > 150 and g[2][3] < 12)
    # the recorded classes of topics (0.42.0): the list and one class come over Android's own door, whole
    got = ev("(async()=>{const N=Capacitor.Plugins.StudyFolioTopics,l=JSON.parse((await N.recorded({name:'index.json'})).text).classes,k=Object.keys(l)[0],t=(await N.recorded({name:k+'.json'})).text,o=(await N.recorded({name:k+'.ogg'})).data;let no='';try{await N.recorded({name:'../version.json'})}catch(e){no='refused'}return JSON.stringify([Object.keys(l).length,new TextEncoder().encode(t).length===l[k].n,atob(o).length===l[k].on,no])})().catch(e=>JSON.stringify([0,String(e&&e.message)]))"); g = json.loads(got); check(f'0.42.0: Android fetches a recorded class, whole [{got}]', g[0] >= 3 and g[1:] == [True, True, 'refused'])
    # the Classroom (0.26.0): her recording plays, the pen keeps with it, and it can be begun in its middle
    # this emulator has its animations off, and then the board hides her hand: the page is told otherwise for this part
    pg.send('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'no-preference'}])
    ev("document.querySelector('#shell .sh-read .sh-watch').click()"); until(pg, "!!window.BOARD&&BOARD.state().playing&&BOARD.now()>1", 90000); time.sleep(5); n = ev("import('./js/voices.js').then(m=>m.VOICES.left('quad')).then(l=>l.of-l.n)"); check(f'0.40.0: Android fetched her voice for this class [{n}]', str(n) == '1'); got = ev("JSON.stringify([BOARD.voice(),+BOARD.now().toFixed(2),+BOARD.heard().toFixed(2)])"); check(f'0.26.0: her voice plays and the pen is with it [{got}]', json.loads(got)[0] == 'here' and json.loads(got)[2] > 1 and abs(json.loads(got)[1] - json.loads(got)[2]) < 0.4); shot('18d_board')
    ev("BOARD.seek(BOARD.take.boards[1].t+4)"); time.sleep(5); got = ev("JSON.stringify([BOARD.voice(),+(BOARD.now()-BOARD.take.boards[1].t).toFixed(2),+(BOARD.heard()-BOARD.take.boards[1].t).toFixed(2)])"); check(f'0.26.0: begun in its middle, the sound is there too [{got}]', json.loads(got)[0] == 'here' and json.loads(got)[2] > 4.5 and abs(json.loads(got)[1] - json.loads(got)[2]) < 0.4); shot('18e_board_middle')
    got = ev("(()=>{const h=document.querySelector('.bd-hand'),i=h.querySelector('img'),r=i.getBoundingClientRect();return JSON.stringify([+h.style.opacity,i.naturalWidth,Math.round(r.left),Math.round(r.top)])})()"); g = json.loads(got); check(f'0.26.0: her hand is on the page [{got}]', g[0] == 1 and g[1] > 0 and -40 < g[2] < 360 and -40 < g[3] < 640)
    got = ev("(async()=>{const l=[];for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,100));l.push(BOARD.now()-BOARD.heard())}BOARD.pause();return Math.max(...l.map(Math.abs)).toFixed(3)})()"); check(f'0.26.0: the picture and the sound stay together [{got} s at most]', float(got) < 0.4); 
    # a small question mark at a line (0.27.0): the revision is said over the class, out of the middle of its own recording, and the class goes on after it
    ev("(()=>{const n=BOARD.asks().findIndex(l=>l.length);BOARD.whole(n)})()"); time.sleep(.5); shot('19a_marks'); ev("[...document.querySelectorAll('.bd-ask')].find(e=>!e.hidden).click()"); until(pg, "!!window.QUICK&&QUICK.state().playing&&QUICK.now()>1", 30000); time.sleep(4); got = ev("JSON.stringify([QUICK.voice(),+QUICK.now().toFixed(2),+QUICK.heard().toFixed(2)])"); check(f'0.27.0: a quick revision is said, her pen with it [{got}]', json.loads(got)[0] == 'here' and json.loads(got)[2] > 3 and abs(json.loads(got)[1] - json.loads(got)[2]) < 0.4); shot('19b_revision'); ev("goBack()"); time.sleep(1.5); check('0.27.0: then the class goes on', ev("BOARD.state().playing&&!document.querySelector('.sh-quick')")); ev("BOARD.pause()")
    ev("goBack()"); time.sleep(.6); ev("goBack()"); time.sleep(.6); ev("goBack()"); time.sleep(.6); ev("goBack()"); time.sleep(.6); pg.send('Emulation.setEmulatedMedia', features=[])
    ev("SAFE_API.trash(DATA.books.find(b=>b.home).id)"); time.sleep(1); adb('shell', 'input', 'keyevent', '4'); time.sleep(1); ev(q % ('.sh-tab', 'Home')); time.sleep(1)
    # Amani (0.32.0): a finger on her icon opens the chat, she solves on the phone alone, and Android's Back folds her away
    time.sleep(1.5); shot('20a_amani'); f = ev("(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('.am-fab').getBoundingClientRect())"); tap(*f); time.sleep(2); shot('20b_chat')
    got = ev("document.querySelector('.am-sheet').getAttribute('aria-hidden')"); check(f'0.32.0: a touch on Amani opens the chat [{got}]', got != 'true')
    ev("AMANI.put('mode','full');AMANI.send('2x^2 - 3x - 2 = 0')"); time.sleep(4); got = ev("[...document.querySelectorAll('.am-a')].pop().innerText"); check(f'0.32.0: she solves it on the phone, with no call [{got[:60]}]', 'no call used' in got and '2' in got); shot('20c_solved'); ev("AMANI.put('mode','hint')")
    adb('shell', 'input', 'keyevent', '4'); time.sleep(1.5); check('0.32.0: Back folds her into the icon', ev("document.querySelector('.am-sheet').getAttribute('aria-hidden')") == 'true')
    # the class maker (0.35.0): her voice's own door with a made-up key, which Google must refuse, and whether this WebView can make the small sound
    got = ev("(async()=>{const m=await import('./js/ai.js'),A=window.AI||m.AI;await A.ready;const n=Capacitor.Plugins.StudyFolioAI;await n.setKey({id:'gemini',key:'AIzaSyMadeUpKeyForTheEmulator000000000'}).catch(()=>{});let r;try{await A.speak({model:'gemini-3.8-flash-tts',input:'hello',stream:true});r='spoke'}catch(e){r=e.code||String(e)}await n.removeKey({id:'gemini'}).catch(()=>{});let o='no encoder';try{o=(await AudioEncoder.isConfigSupported({codec:'opus',sampleRate:24000,numberOfChannels:1,bitrate:32000})).supported?'opus':'no opus'}catch(e){}return [r,o]})()"); check(f'0.35.0: her voice is asked for through its own door, and refuses a made-up key {got}', got[0] == 'key_refused')
    # files and PDF (0.41.0): Android's own PDF reader draws a page of a file, and a notebook page goes to its print screen
    pdf = b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents 5 0 R>>endobj 4 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj 5 0 obj<</Length 24>>stream\n0 0 1 rg 0 200 300 200 re f\nendstream endobj\ntrailer<</Root 1 0 R>>\n'
    got = ev("(async()=>{const {FILEBOX:F}=await import('./js/papers.js'),n=Capacitor.Plugins.StudyFolioPapers;const r=await n.put({id:'femulator1',name:'Past questions.pdf',data:'%s'});DATA.files=[{id:'femulator1',name:'Past questions',kind:r.kind,pages:r.pages,bytes:r.bytes,at:Date.now(),page:0}];const p=await F.page('femulator1',0,300),i=new Image();i.src=p.url;await i.decode();const c=document.createElement('canvas');c.width=p.w;c.height=p.h;const x=c.getContext('2d');x.drawImage(i,0,0);const at=(a,b)=>[...x.getImageData(a,b,1,1).data].slice(0,3).map(v=>Math.round(v/255)).join('');return [r.kind,r.pages,p.w,p.h,at(150,50),at(150,350)].join(' ')})().catch(e=>'no '+e.message)" % base64.b64encode(pdf).decode()); check(f'0.41.0: Android draws a page of a PDF, the right way up [{got}]', got == 'pdf 2 300 400 001 111')
    # the covers are hidden here: the emulator's own graphics die when it draws the shelf (six short runs, 26 Dec: alive only without the covers); his phone draws them
    ev("(()=>{const s=new CSSStyleSheet();s.replaceSync('.sh-books{visibility:hidden!important}');document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]})()")
    ev("SHELL.refresh()"); ev(q % ('.sh-tab', 'Library')); time.sleep(1); ev(q % ('[role=tab]', 'Files')); time.sleep(1.5); ev("document.querySelector('.sh-fopen').click()"); time.sleep(2.5); check('0.41.0: the file opens in the Library', ev("document.querySelectorAll('.sh-leaf img').length") >= 1); shot('22b_file'); ev("goBack()"); time.sleep(.8)
    ev("import('./js/papers.js').then(m=>m.FILEBOX.drop('femulator1'))"); time.sleep(.5); ev(q % ('[role=tab]', 'Notebooks'))
    ev("import('./js/pdf.js').then(m=>{const b=DATA.books.find(b=>b.title==='Test notebook')||DATA.books[0];window.__pr='';m.make({id:b.id,from:0,to:0}).then(r=>{window.__pr=r||'closed'})});0"); time.sleep(9); shot('22a_print'); got = adb('shell', 'dumpsys', 'activity', 'activities', check=False) or ''; check('0.41.0: a page goes to the print screen of Android', 'printspooler' in got)
    adb('shell', 'input', 'keyevent', '4'); time.sleep(2.5); got = ev("window.__pr"); check(f'0.41.0: closed again, the app is as it was [{got}]', got == 'closed' and not ev("document.documentElement.hasAttribute('data-print')")); ev(q % ('.sh-tab', 'Home')); time.sleep(1)
    # the guided tour (0.41.0), by real taps on Next
    ev("SHELL.openBook((DATA.books.find(b=>b.title==='Test notebook')||DATA.books[0]).id,0)"); time.sleep(3); ev("guideMe()"); time.sleep(3); shot('22c_guide'); seen = 0
    while ev("!!document.querySelector('#guide')") and seen < 14:
        seen += 1; f = ev("(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('.gd-next').getBoundingClientRect())"); tap(*f); time.sleep(.8)
        if seen == 5: shot('22d_guide_keys')
    check(f'0.41.0: the guided tour goes through its ten steps and ends [{seen}]', seen == 10); ev("closeBook()"); time.sleep(2)
    # work that goes on in the background, and messages (0.37.0): Android's side of src/js/work.js
    ev("WORK.on('class',{title:\"Amani's class: Emulator\",text:'Amani is recording…',share:.4})"); time.sleep(3); got = adb('shell', 'dumpsys', 'activity', 'services', app, check=False) or ''; check('0.37.0: a service keeps the app alive while a class is made', 'StudyFolioWorkService' in got and 'isForeground=true' in got)
    note = lambda: adb('shell', 'dumpsys', 'notification', '--noredact', check=False) or ''; got = note(); check('0.37.0: one quiet line shows how far it is', "Amani's class: Emulator" in got); ev("WORK.off('class')"); time.sleep(2.5); got = adb('shell', 'dumpsys', 'activity', 'services', app, check=False) or ''; check('0.37.0: done, the service is gone', 'StudyFolioWorkService' not in got)
    ev("WORK.remind()"); time.sleep(.5); got = ev("WORK.now()"); time.sleep(1.5); n = note(); check(f'0.37.0: the word of today is shown, also on the lock screen [{got}]', got is True and 'pkg=' + app in n and 'vis=PUBLIC' in n); got = adb('shell', 'dumpsys', 'alarm', check=False) or ''; check('0.37.0: the next one is set for tomorrow or later today', 'app.studyfolio.REMIND' in got)
    adb('shell', 'cmd', 'statusbar', 'expand-notifications', check=False); time.sleep(2); shot('21a_message'); adb('shell', 'cmd', 'statusbar', 'collapse', check=False); time.sleep(1)
    ev("Capacitor.Plugins.StudyFolioUpdate.check().then(r=>{window.__u=JSON.stringify(r)},e=>{window.__u='no '+e.message})"); time.sleep(6); got = ev("window.__u||''"); check(f'0.37.0: Android looks for a new version [{got[:60]}]', '"available"' in got)
    try:   # an update goes on from where it stopped only if the server lets it
        r = urllib.request.urlopen(urllib.request.Request('https://github.com/preciousbearing-dot/studyfolio/releases/download/apk-latest/StudyFolio.apk', headers={'Range': 'bytes=1000000-1000099'}), timeout=30); got = [r.status, len(r.read()), r.headers.get('ETag')]
    except Exception as e: got = [str(e)]
    check(f'0.37.0: the server gives the rest of a file {got}', got[:2] == [206, 100] and bool(got[2]) and not got[2].startswith('W/'))
    # Android may close the app at any moment (memory, or Play services restarting: see below). What was written must be there
    # after it: write, kill the process without warning, start the app again, open the same page.
    ev("S.screen==='book2'&&closeBook()"); time.sleep(1.5)
    bid = ev("DATA.books.find(b=>/test/i.test(b.title)).id")
    ev(f"SHELL.openBook({json.dumps(bid)},0)")
    until(pg, "S.screen==='book2' && !!document.querySelector('#page .blk')", 20000); time.sleep(1)
    ev("for(const c of '86421357')NB2.act('ch',c)"); time.sleep(1)
    wrote = ev("JSON.stringify(NB2.state.ed.ed.doc.blocks)")
    pid = adb('shell', 'pidof', app, check=False).strip()
    adb('shell', 'su', '0', 'kill', '-9', pid, check=False); time.sleep(2)
    after = adb('shell', 'pidof', app, check=False).strip()
    pg2 = start_app(); errs1 = pg.errors; pg = pg2; pg.errors = errs1; ev = pg.evaluate
    enter(pg, 30000)
    ev(f"SHELL.openBook({json.dumps(bid)},0)")
    until(pg, "S.screen==='book2' && !!document.querySelector('#page .blk')", 20000); time.sleep(1)
    shot('13_after_kill')
    check('the app was really killed', bool(pid) and after != pid)
    check('what was written a second before the kill is still on the page', '8' in wrote and ev("JSON.stringify(NB2.state.ed.ed.doc.blocks)") == wrote)
    # the stress notebook on a real WebView (times only: the emulator draws in software)
    ev("S.screen==='book2'&&closeBook()"); time.sleep(1.5)
    t = ev("(async()=>{const t=performance.now();await SAFE_API.loadStressBook();return performance.now()-t})()")
    until(pg, "S.screen==='book2' && document.querySelectorAll('#page .blk').length===500", 60000); time.sleep(2)
    shot('11_stress_page')
    redraw = ev("(()=>{const t=performance.now();S.bars=true;render();document.body.offsetHeight;return performance.now()-t})()")
    key = ev("(()=>{const t=performance.now();NB2.act('ch','7');document.body.offsetHeight;return performance.now()-t})()")
    turn = ev("(()=>{DATA.flip='off';const t=performance.now();NB2.turn(1);document.body.offsetHeight;return performance.now()-t})()")
    lines.append(f'     stress notebook: made and opened {t:.0f} ms, bar on the 500-note page {redraw:.0f} ms, a key {key:.0f} ms, a turn {turn:.0f} ms')
    check('the stress notebook opens with its 500 notes on the first page', ev('book().pages.length') == 100)
    lines.append(f"     key speed: typical {k['median']} ms, slowest 5% {k['p95']} ms ({k['n']} keys)")
    errs = pg.errors
    # last of all: twice the emulator itself was gone soon after this one (runs 148 and 150), and then nothing after it was tried
    # a scene worked out live on her board (0.43.0): Android's own WebGL draws the balance, and it tips
    got = ev("(async()=>{const N=Capacitor.Plugins.StudyFolioTopics,c=JSON.parse((await N.recorded({name:'linear-equations/what.json'})).text),{showsOf}=await import('./engine/boards.js'),{ROOM}=await import('./js/room.js'),s=showsOf(c)[0];if(!s)return JSON.stringify(['none']);const h=document.createElement('div');h.id='SCN';h.className='sh-boardwrap black';h.style.cssText='display:block;z-index:9999';const e=document.createElement('div');e.className='sh-board';e.style.cssText='position:absolute;left:0;top:0;width:360px;height:600px';h.append(e);document.body.append(h);const B=window.SCN=ROOM.create(e,c.boards,{take:c.take,shows:[s],say(){}});for(let i=0;i<150&&!B.scene().ready;i++)await new Promise(r=>setTimeout(r,200));const look=t=>{B.seek(t);const k=document.createElement('canvas');k.width=90;k.height=64;const g=k.getContext('2d');g.drawImage(e.querySelector('.bd-live'),0,0,90,64);return [...g.getImageData(0,0,90,64).data]},a=look(s.acts[0][0]-.3),b=look(s.acts[0][0]+1.6);return JSON.stringify([B.scene().ready,Math.max(...a),+(a.reduce((q,v,i)=>q+Math.abs(v-b[i]),0)/a.length).toFixed(2)])})().catch(e=>JSON.stringify([0,String(e&&e.message)]))"); g = json.loads(got); check(f'0.43.0: the balance is drawn and tips [{got}]', len(g) == 3 and g[0] is True and g[1] > 120 and g[2] > .5); time.sleep(.5); shot('23a_balance'); ev("(()=>{SCN.end();document.getElementById('SCN').remove();return 0})()")
    check('no page errors', not errs)
    if errs: lines.extend('     ' + str(e) for e in errs[:5])
crash = adb('logcat', '-d', '-s', 'AndroidRuntime:E', check=False)
# the log holds every app's crashes: each is written down, one of ours fails the run (one that names no app counts as ours)
falls = (crash or '').split('FATAL EXCEPTION')[1:]
for f in falls: lines.extend('     ' + x[:300] for x in ('FATAL EXCEPTION' + f).splitlines()[:14])
check('no crash of ours in the Android log', not [f for f in falls if 'Process: ' not in f or 'Process: app.studyfolio' in f])
(out / 'summary.txt').write_text('\n'.join(lines) + '\n')
sys.exit(1 if fails else 0)
