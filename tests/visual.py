"""Visual self-test: draws tricky notes in every writing style and saves screenshots to $SHOTS (default /tmp).
Run tools/ci_web.sh first. Look at the PNGs; the checks below catch overlaps by pixels."""
from PIL import Image
import functools, http.server, json, os, pathlib, threading
from playwright.sync_api import sync_playwright
from sfenter import enter

WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'
SHOTS = os.environ.get('SHOTS') or '/tmp'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(WWW)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
failed = []
def check(name, ok, extra=''):
    print(('ok   ' if ok else 'FAIL ') + name + (' ' + str(extra) if extra != '' else ''))
    if not ok: failed.append(name)

STYLES = ['InkHand', 'Kalam', 'Patrick Hand', 'Caveat', 'Standard']
NOTES = [  # (x, y in page px, latex or None, text)
    (44, 20, None, 'Topic: Fractions'),
    (44, 160, '\\text{Magnitude:}\\frac{3}{4},\\frac{2}{3},\\frac{1}{2},\\frac{5}{8},\\frac{5}{12}.', None),
    (44, 256, '\\sqrt{\\frac{8}{5}+8-\\frac{9}{5}}', None),
    (44, 352, '\\sqrt{\\frac{9}{3}}', None),
    (44, 448, '\\overgroup{AB}', None),
    (44, 544, '\\frac{98}{3}\\div\\frac{6}{3}', None),
    (44, 640, '\\sqrt{x+1}', None),
]
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 384, 'height': 900}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    w, ev = pg.wait_for_timeout, pg.evaluate
    pg.add_init_script('window.Capacitor={Plugins:{App:{addListener(n,cb){window.__back=cb},exitApp(){}}}};')
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
    enter(pg); pg.click('.fab'); pg.click('text=Create notebook'); w(300)
    for st in STYLES:
        ev(f"()=>{{setWriting('{st}');blocks().length=0;}}")
        for x, y, lat, txt in NOTES:
            if lat: ev(f"blocks().push(blk({x},{y},[],{{latex:{json.dumps(lat)}}}))")
            else: ev(f"blocks().push(blk({x},{y},[...{json.dumps(txt)}].map(c=>ch(null,c))))")
        ev('render()'); w(1500)
        pg.screenshot(path=f"{SHOTS}/visual_{st.replace(' ', '_')}.png")
        # pixel checks on what is drawn: no blue ruling in the topic area (first 96 px of the page), and ruling does exist below it
        top = ev("document.querySelector('#page').getBoundingClientRect().top"); k = ev("document.querySelector('#page').getBoundingClientRect().width/360")
        im = Image.open(f"{SHOTS}/visual_{st.replace(' ', '_')}.png").convert('RGB'); px = im.load()
        isblue = lambda q: q[2] > q[0] + 30 and q[2] > 200
        rows = lambda a, b: [y for y in range(int((top + a * k) * 2), int((top + b * k) * 2)) if sum(1 for x in range(620, 720) if isblue(px[x, y])) > 50]
        check(f'no blue lines in the topic area ({st})', not rows(2, 94), len(rows(2, 94)))
        check(f'blue lines are drawn below the topic area ({st})', len(rows(100, 330)) >= 6)
    check('no page errors', not errs, errs)
    br.close()
print('FAILED' if failed else 'ALL PASSED', len(failed)); raise SystemExit(1 if failed else 0)
