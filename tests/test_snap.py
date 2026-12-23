"""Snapping questions from a book (0.23.0, spec EX-04), with a made-up photo and a stand-in for Android's side that answers as an AI service does.
Run after tools/build_www.sh: python3 tests/test_snap.py [read wrong key look]"""
import base64, io, json, os, sys
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from test_exercise import Ex
from test_shapes import check, fails

PIC = os.environ.get('PIC')
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
PHONE = r'''(() => {
  const hear = [], P = window.PHONE = { asks: [], stops: [], answers: [], keys: [KEYS] };
  const say = (call, type, o = {}) => hear.forEach(f => f({ call, type, ...o })), list = () => ({ lost: false, keys: P.keys.map(id => ({ id, end: 'abcd' })) });
  window.Capacitor = { Plugins: { StudyFolioAI: {
    async addListener(n, f) { hear.push(f); return { remove() {} }; }, async keys() { return list(); }, async stop({ call }) { P.stops.push(call); },
    async ask({ call, id, path, body }) { setTimeout(() => {
      if (path !== '/chat/completions') { say(call, 'head', { status: 200, headers: { 'content-type': 'application/json' } }); say(call, 'chunk', { text: '{"data":[]}' }); return say(call, 'end'); }
      P.asks.push({ id, body }); const a = P.answers.length > 1 ? P.answers.shift() : P.answers[0]; if (a === 'silent') return; if (a === 'offline') return say(call, 'error', { message: 'UnknownHostException' });
      const q = JSON.parse(body), c = o => 'data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: q.model, ...o }) + '\n\n';
      const words = typeof a === 'string' ? a : JSON.stringify(a);
      if (!q.stream) { say(call, 'head', { status: 200, headers: { 'content-type': 'application/json' } }); say(call, 'chunk', { text: JSON.stringify({ id: 'x', object: 'chat.completion', created: 1, model: q.model, choices: [{ index: 0, message: { role: 'assistant', content: words }, finish_reason: 'stop' }] }) }); return say(call, 'end'); }
      say(call, 'head', { status: 200, headers: { 'content-type': 'text/event-stream' } }); say(call, 'chunk', { text: c({ choices: [{ index: 0, delta: { content: words }, finish_reason: null }] }) + c({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + 'data: [DONE]\n\n' }); say(call, 'end');
    }, 30); } } } };
})();'''
LEAD = 'Solve the following equations.'
GOOD = {'questions': [{'n': 1, 'lead': LEAD, 'text': 'x^2 - 5x + 6 = 0', 'figure': False, 'unsure': False}, {'n': 2, 'lead': LEAD, 'text': '2x + 3 = 11', 'figure': False, 'unsure': True}, {'n': 3, 'lead': LEAD, 'text': 'x^2 = 9', 'figure': True, 'unsure': False}]}
def photo(w=1500, h=2000):
    im = Image.new('RGB', (w, h), '#e9e4d8'); d = ImageDraw.Draw(im); d.rectangle((0, 0, w, 60), fill='#ff0000'); d.text((150, 300), LEAD, fill='black', font_size=60)
    for i, t in enumerate(['1.  x² - 5x + 6 = 0', '2.  2x + 3 = 11', '3.  x² = 9']): d.text((180, 480 + i * 170), t, fill='black', font_size=70)
    b = io.BytesIO(); im.save(b, 'JPEG'); return {'name': 'page.jpg', 'mimeType': 'image/jpeg', 'buffer': b.getvalue()}
class Sn(Ex):
    def __init__(self, p, *a, keys=("gemini",), **k):
        js = PHONE.replace('KEYS', ','.join(f'"{i}"' for i in keys)); super().__init__(p, *a, init=js, **k)
    def snap(self, which='snap', answers=(GOOD,)):
        self.ev('a=>{PHONE.answers=a}', list(answers)); self.ev("DESK.act('exercise')"); self.w(400); self.pick(which)
    def pick(self, which='snap', f=None):
        with self.pg.expect_file_chooser() as fc: self.pg.tap(f'[data-arg={which}]')
        self.cap = self.ev("document.querySelector('#snfile').getAttribute('capture')"); fc.value.set_files(f or photo()); self.w(700)
    def go(self, a, w=600): self.pg.tap(f'[data-sn={a}]'); self.w(w)
    def say(self): return self.pg.inner_text('.snsay')
    def sent(self, i=-1):
        b = json.loads(self.ev('PHONE.asks')[i]['body']); u = [c for m in b['messages'] if isinstance(m['content'], list) for c in m['content'] if c['type'] == 'image_url'][0]['image_url']['url']; return b, Image.open(io.BytesIO(base64.b64decode(u.split(',')[1])))

def read(p):
    A = Sn(p); ev = A.ev; A.snap(); check('the camera is asked for', A.cap == 'environment'); check('the photo is there to be framed', ev("!!document.querySelector('#snap canvas')")); pic(A, 'n1')
    g = A.pg.locator('.snf .tl').bounding_box(); A.drag((g['x'] + 22, g['y'] + 22), (60, 90)); A.w(300); f = ev("(e=>[parseFloat(e.style.left),parseFloat(e.style.top)])(document.querySelector('.snf'))"); check('a corner is pulled in', f[0] > 15 and f[1] > 14, f); A.go('read', 900)
    b, im = A.sent(); check('only the framed part is sent, not too big', max(im.size) <= 1600 and im.getpixel((5, 5))[0] - im.getpixel((5, 5))[2] < 60, [im.size, im.getpixel((5, 5))]); check('nothing about him goes with it', 'Shapes' not in json.dumps(b['messages'][0]) and len(b['messages']) == 2)
    check('what was read is in the box, not in the notebook', ev('S.sheet') == 'exadd' and not ev('Object.keys(book().sets||{}).length') and A.pg.input_value('#exin').startswith(LEAD + '\n1. x^2'), A.pg.input_value('#exin')); t = A.pg.inner_text('.sheet'); check('it says what to look at again', 'closely at 2' in t and '3 needs a drawing' in t and '3 questions found' in t, t); check('the photo stands above it', ev("!!document.querySelector('.snstrip img')")); pic(A, 'n2')
    A.pg.tap('.snstrip'); A.w(200); check('a touch makes it bigger', ev("document.querySelector('.snstrip').offsetHeight") > 250); A.pg.fill('#exin', A.pg.input_value('#exin').replace('2x + 3 = 11', '2x + 3 = 15')); check('the topic is found', A.pg.input_value('#extopic') == 'Quadratic equations'); A.do('put', 800); s = A.set(); check('his correction is what goes in', [q['t'] for q in s['qs']] == ['x^2 - 5x + 6 = 0', '2x + 3 = 15', 'x^2 = 9'] and s['qs'][0]['lead'] == LEAD, s); check('the photo is gone', not ev("!!document.querySelector('.snstrip,#snap,#snfile')")); pic(A, 'n3')
    ev("EXER.act('add')"); A.w(400); check('... for the next time too', not ev("!!document.querySelector('.snstrip')")); A.pick('pic'); check('a picture he has already: no camera', A.cap is None); A.go('close'); check('Cancel goes back to the box', ev('S.sheet') == 'exadd' and not ev("!!document.querySelector('#snap')")); A.done('read')

def wrong(p):
    A = Sn(p); ev = A.ev; bad = {'questions': [{'n': 1, 'lead': '', 'text': '\\frac{1}{2}x = 4', 'figure': False, 'unsure': False}]}; A.snap(answers=('I cannot see it', bad, GOOD)); A.go('read', 1500); check('a poor answer is asked for again', len(ev('PHONE.asks')) == 3 and 'x^2 - 5x' in A.pg.input_value('#exin'), len(ev('PHONE.asks')))
    ev("PHONE.answers=[{questions:[]}]"); A.pick(); A.go('read', 900); check('no question there: it says so, the photo stays', 'No question' in A.say() and A.pg.locator('#snap').count() == 1, A.say()); pic(A, 'n4')
    ev("PHONE.answers=['offline']"); A.go('read', 1500); check('no internet: plain words', 'internet' in A.say(), A.say()); ev("PHONE.answers=['silent']"); A.go('read', 400); check('it says it is reading', 'Reading' in A.say()); pic(A, 'n5'); A.go('close', 500); check('Stop stops it', len(ev('PHONE.stops')) >= 1 and A.pg.locator('#snap').count() == 1 and A.pg.inner_text('[data-sn=close]') == 'Cancel', [ev('PHONE.stops'), A.say()])
    ev('goBack()'); A.w(300); check('Back closes the photo first', A.pg.locator('#snap').count() == 0 and ev('S.sheet') == 'exadd'); v = A.pg.input_value('#exin'); ev('a=>{PHONE.answers=a}', [GOOD]); A.pick(); A.go('read', 900); check('a second page goes on under the first', A.pg.input_value('#exin').startswith(v) and '6 questions' in A.pg.inner_text('#exfound'), [A.pg.input_value('#exin'), A.pg.inner_text('#exfound')])
    A.pick('pic', {'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': b'not a picture'}); check('a broken picture opens nothing', A.pg.locator('#snap').count() == 0 and ev('S.sheet') == 'exadd'); A.done('wrong')

def key(p):
    A = Sn(p, keys=('nvidia',)); ev = A.ev; ev("DESK.act('exercise')"); A.w(400); A.pg.tap('[data-arg=snap]'); A.w(500); check('no service of his can see: it says which key', 'Gemini or OpenRouter' in A.pg.inner_text('.sheet'), A.pg.inner_text('.sheet')); pic(A, 'n6'); A.pg.fill('#exin', '1. x=2'); check('typing goes on without it', '1 question' in A.pg.inner_text('#exfound')); A.done('key')

def look(p):
    A = Sn(p, w=320, h=640); ev = A.ev; A.snap(); check('it fits a small phone', ev("(()=>{const r=document.querySelector('.snpic').getBoundingClientRect();return r.left>=0&&r.right<=320&&document.querySelector('.snacts').getBoundingClientRect().bottom<=640})()")); pic(A, 'n7'); A.go('turn'); r = ev("(e=>e.width>e.height)(document.querySelector('.snpic canvas'))"); check('turned', r); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(500); check('on its side', ev("(()=>{const r=document.querySelector('.snpic').getBoundingClientRect();return r.height>120&&document.querySelector('.snacts').getBoundingClientRect().bottom<=360})()")); pic(A, 'n8'); A.go('read', 900); check('the sheet can be used on its side', ev("(e=>{e.scrollIntoView();const r=e.getBoundingClientRect();return r.bottom<=361&&r.top>=0})(document.querySelector('[data-arg=put]'))")); pic(A, 'n9'); A.done('look')

if __name__ == '__main__':
    P = dict(read=read, wrong=wrong, key=key, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
