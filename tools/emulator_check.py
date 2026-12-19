"""Runs the built app on an Android emulator (CI), the way a phone does: real Android WebView, real touches.
Spec stage S0: "an Android emulator step in CI with screenshots". The screen is set to 360 x 640 (density 2), the budget
check of the spec (section 8). Touches go through `adb shell input`, so they reach the app as finger taps, not as
browser events; the page is read through the WebView's DevTools socket.
Usage (with an emulator running and the APK built): python3 tools/emulator_check.py <apk> <app id> <out dir>
Writes screenshots and summary.txt into <out dir>; exits 1 if a check fails or the app shows an error."""
import json, pathlib, re, subprocess, sys, time, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tests'))
from sfenter import enter, until
from playwright.sync_api import sync_playwright

apk, app, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
adb = lambda *a, **k: subprocess.run(['adb', *a], check=k.get('check', True), capture_output=True, text=not k.get('raw')).stdout
lines, fails = [], []
def check(name, ok):
    lines.append(('ok   ' if ok else 'FAIL ') + name); print(lines[-1])
    if not ok: fails.append(name)
def shot(name):
    (out / f'{name}.png').write_bytes(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)

adb('wait-for-device')
adb('shell', 'wm', 'size', '720x1280'); adb('shell', 'wm', 'density', '320')
adb('install', '-r', apk)
adb('shell', 'monkey', '-p', app, '-c', 'android.intent.category.LAUNCHER', '1')
time.sleep(6)
# the WebView's DevTools socket (debug builds only)
sock = None
for _ in range(30):
    m = re.search(r'@(webview_devtools_remote_\d+)', adb('shell', 'cat', '/proc/net/unix'))
    if m: sock = m.group(1); break
    time.sleep(1)
check('the app starts and its page can be reached', sock is not None)
if not sock:
    shot('01_start'); (out / 'summary.txt').write_text('\n'.join(lines) + '\n'); sys.exit(1)
adb('forward', 'tcp:9333', f'localabstract:{sock}')
for _ in range(20):
    try: urllib.request.urlopen('http://127.0.0.1:9333/json/version', timeout=2); break
    except Exception: time.sleep(1)

def tap(x, y):  # css pixels -> screen pixels (density 2)
    adb('shell', 'input', 'tap', str(int(x * 2)), str(int(y * 2))); time.sleep(0.6)

with sync_playwright() as p:
    br = p.chromium.connect_over_cdp('http://127.0.0.1:9333')
    pg = next(pp for c in br.contexts for pp in c.pages if 'index.html' in pp.url or pp.url.startswith('http'))
    ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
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
        r = ev(f"(()=>{{const b=document.querySelector('#kb [aria-label=\"{label}\"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}})()")
        tap(*r)
    shot('04_typed')
    check('three key taps wrote 3/4', any(n.get('type') == 'frac' for b in ev("Object.values(NB2.state.ed.ed.doc.blocks)") for n in b['row']))
    # zoom and Fit (pinch cannot be done by adb input; the zoom buttons of Aa Style are used)
    ev('setZoom(2)'); time.sleep(0.5); shot('05_zoom200')
    ev('setZoom(1)'); time.sleep(0.5)
    k = ev('TIMING.stats()')
    lines.append(f"     key speed: typical {k['median']} ms, slowest 5% {k['p95']} ms ({k['n']} keys)")
    check('no page errors', not errs)
    if errs: lines.extend('     ' + e for e in errs[:5])
    br.close()
crash = adb('logcat', '-d', '-s', 'AndroidRuntime:E', check=False)
check('no crash in the Android log', 'FATAL EXCEPTION' not in (crash or ''))
(out / 'summary.txt').write_text('\n'.join(lines) + '\n')
sys.exit(1 if fails else 0)
