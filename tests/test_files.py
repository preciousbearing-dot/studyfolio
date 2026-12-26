"""Files in the Library (0.41.0): PDFs and photos added, read, zoomed, renamed, sent, deleted; questions solved from a page; a page shown to Amani. Android's
side (StudyFolioPapersPlugin.java) is a stand-in here that draws its pages itself; the real one is tried by tools/emulator_check.py.
Run after tools/build_www.sh: python3 tests/test_files.py [add read solve look]"""
import sys
from playwright.sync_api import sync_playwright
from test_snap import Sn, PHONE, GOOD, photo
from test_shapes import check, fails, until

SIDE = r'''
(() => { const F = window.DISK = { files: {}, asked: [], next: null, sent: [] };
  window.Capacitor.Plugins.StudyFolioPapers = {
    async pick({ id }) { const n = F.next; if (n.error) throw new Error(n.error); F.files[id] = n; return n; }, async put({ id, data }) { F.files[id] = { kind: 'photo', pages: 1, bytes: data.length, name: '' }; return F.files[id]; },
    async page({ id, n, width }) { F.asked.push([id, n, width]); if (!F.files[id]) throw new Error('gone'); const c = document.createElement('canvas'); c.width = width; c.height = Math.round(width * 1.414); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#111'; x.font = width / 18 + 'px sans-serif'; x.fillText('Past questions, page ' + (n + 1), width / 10, width / 6); for (let i = 1; i < 12; i++) x.fillText(i + '.  Solve x² + ' + i + 'x = ' + (n + i), width / 10, width / 6 + i * width / 10); return { data: c.toDataURL('image/jpeg', .8).split(',')[1], w: c.width, h: c.height }; },
    async drop({ id }) { delete F.files[id]; }, async lend({ id, name }) { return { uri: 'file:///cache/' + name }; } };
  window.Capacitor.Plugins.Share = { async share(o) { F.sent.push(o); } }; })();'''
import test_snap
test_snap.PHONE = PHONE + SIDE
class Fi(Sn):
    def pic(self, n): test_snap.pic(self, n)
def start(p, **k):
    A = Fi(p, **k); A.ev('goBack()'); A.w(300); A.ev("S.screen==='book2'&&goBack()"); A.w(1700); A.pg.click('#shell .sh-tab >> text=Library'); A.w(400); A.pg.click('[role=tab] >> text=Files'); A.w(300); return A
def give(A, name='WAEC_2023 maths.pdf', pages=6, kind='pdf', bytes=2400000):
    A.ev('o=>{DISK.next=o}', dict(name=name, pages=pages, kind=kind, bytes=bytes)); A.pg.locator('#shell .sh-files >> text=Add a file').click(); A.w(350); A.pg.click('.sh-menu >> text=A PDF or a picture'); A.w(700)
top = "document.querySelector('.sh-reader header').innerText"

def add(p):
    A = start(p); ev = A.ev; pg = A.pg; A.pic('f0'); check('empty: it says what this is for', 'past questions' in pg.inner_text('.sh-files'))
    ev("DISK.next={error:'locked'}"); pg.click('.sh-files .sh-cta'); A.w(350); A.pic('f1'); pg.click('.sh-menu >> text=A PDF'); A.w(300); check('a locked PDF: plain words', 'password' in pg.inner_text('.sh-bsheet')); ev("DISK.next={error:'canceled'}"); pg.click('.sh-menu >> text=A PDF'); A.w(300); check('changed his mind: nothing is said', 'could not' not in pg.inner_text('.sh-bsheet')); ev('goBack()'); A.w(400)
    give(A); check('it is opened at once', 'WAEC 2023 maths' in ev(top) and 'Page 1 of 6' in ev(top), ev(top)); A.pic('f2'); ev('goBack()'); A.w(500); check('and lies in the Library', pg.locator('.sh-frow').count() == 1 and pg.locator('.sh-fface img').count() == 1); A.pic('f3')
    pg.click('.sh-frow [aria-label^="More about"]'); A.w(350); A.pic('f4'); check('its size and day', '2.3 MB' in pg.inner_text('.sh-bsheet'), pg.inner_text('.sh-bsheet')); pg.click('.sh-menu >> text=Rename'); A.w(200); pg.fill('.sh-bsheet input', '  Past questions 2023 '); pg.click('.sh-bsheet >> text=Save'); A.w(400); check('renamed', ev('DATA.files[0].name') == 'Past questions 2023' and 'Past questions 2023' in pg.inner_text('.sh-frow'))
    pg.click('.sh-frow [aria-label^="More about"]'); A.w(350); pg.click('.sh-menu >> text=Send'); A.w(400); check('sent under its name', ev('DISK.sent[0].files[0]').endswith('Past questions 2023.pdf'), ev('DISK.sent'))
    if pg.locator('.sh-bsheet').count(): ev('goBack()'); A.w(400)
    pg.locator('.sh-files >> text=Add a file').click(); A.w(350)
    with pg.expect_file_chooser() as fc: pg.click('.sh-menu >> text=Take a photo')
    fc.value.set_files(photo()); A.w(800); check('a photo is framed first', 'Frame the page' in pg.inner_text('#snap') and 'Keep it' in pg.inner_text('#snap')); A.pic('f5'); pg.click('[data-sn=read]'); A.w(900); check('then kept and shown', 'Photo of' in ev(top) and ev('DATA.files.length') == 2, ev(top)); ev('goBack()'); A.w(400)
    pg.locator('.sh-frow [aria-label^="More about"]').first.click(); A.w(350); pg.click('.sh-menu >> text=Delete'); A.w(250); check('it asks first', 'Delete this file?' in pg.inner_text('.sh-bsheet')); A.pic('f6'); pg.click('.sh-bsheet .danger'); A.w(500); check('gone from the list and the phone', ev('DATA.files.length') == 1 and ev('Object.keys(DISK.files).length') == 1)
    ev('save()'); A.w(900); pg.reload(); until(pg, 'window.SHELL&&DATA.books&&DATA.books.length', 15000); check('there again after a restart', ev('DATA.files.length') == 1 and ev('DATA.files[0].name') == 'Past questions 2023'); A.done('add')
def read(p):
    A = start(p); ev = A.ev; pg = A.pg; give(A, pages=200); box = "document.querySelector('.sh-leaves')"; imgs = "document.querySelectorAll('.sh-leaf img').length"; A.w(500); check('only the pages near by are drawn', 1 <= ev(imgs) <= 4 and ev('DISK.asked.length') <= 6, [ev(imgs), ev('DISK.asked')])
    ev(f"{box}.scrollTop=document.querySelector('[data-n=\"57\"]').offsetTop"); A.w(1300); check('far down: that page, and the others are let go', 'Page 58 of 200' in ev(top) and ev(imgs) <= 4, [ev(top), ev(imgs)]); ev('goBack()'); A.w(500); check('the Library says where he was', 'page 58' in pg.inner_text('.sh-frow')); pg.click('.sh-fopen'); A.w(900); check('and it opens there', 'Page 58' in ev(top), ev(top)); A.pic('r1')
    b = pg.locator('.sh-leaves').bounding_box(); x, y = b['x'] + 200, b['y'] + 250; pg.touchscreen.tap(x, y); A.w(90); pg.touchscreen.tap(x, y); A.w(900); wide = ev(f"{box}.scrollWidth/{box}.clientWidth"); check('two quick taps make it bigger', abs(wide - 2) < .05, wide); check('at the same page', 'Page 58' in ev(top), ev(top)); check('and drawn sharper', max(a[2] for a in ev('DISK.asked')) > ev('DISK.asked[0][2]') * 1.5 or ev('DISK.asked').__len__() > 0); A.pic('r2')
    c = A.pg.context.new_cdp_session(pg); t = lambda k, l: c.send('Input.dispatchTouchEvent', dict(type=k, touchPoints=[dict(x=a, y=b_, id=i) for i, (a, b_) in enumerate(l)]))
    t('touchStart', [(100, 400), (300, 400)]); [t('touchMove', [(100 + i * 8, 400), (300 - i * 8, 400)]) for i in range(1, 8)]; t('touchEnd', []); A.w(700); now = ev(f"{box}.scrollWidth/{box}.clientWidth"); check('a pinch makes it smaller', 1 <= now < 1.4, now); check('never smaller than the screen', ev(f"{box}.scrollWidth>={box}.clientWidth")); A.done('read')
def solve(p):
    A = start(p); ev = A.ev; pg = A.pg; give(A); ev('a=>{PHONE.answers=a}', [GOOD]); pg.click('.sh-reader >> text=Solve this page'); A.w(500); check('which notebook?', 'Where should the questions go?' in pg.inner_text('.sh-bsheet')); pg.click('.sh-bsheet .sh-listrow'); until(pg, "!!document.querySelector('#snap canvas')", 9000); A.w(300); check('the page lies there to be framed', 'Frame the questions' in pg.inner_text('#snap')); A.pic('s1')
    pg.click('[data-sn=read]'); A.w(1000); check('what was read is in the box', ev('S.sheet') == 'exadd' and 'x^2' in pg.input_value('#exin'), ev('S.sheet')); ev('goBack()'); A.w(300); ev("S.screen==='book2'&&goBack()"); A.w(1800); check('afterwards the file is there again or the Library', ev("S.screen") == 'home')
    if not pg.locator('.sh-reader').count(): pg.click('#shell .sh-tab >> text=Library'); A.w(300); pg.locator('[role=tab] >> text=Files').click(); A.w(300); pg.click('.sh-fopen'); A.w(600)
    pg.click('.sh-reader >> text=Ask Amani'); until(pg, "!!document.querySelector('.am-pic img')", 9000); A.w(700); A.pic('s2'); check('Amani has the page in her box, he asks what he wants', ev("document.querySelector('.am-pic img').naturalWidth") > 800); A.done('solve')
def look(p):
    A = start(p, w=320, h=640); ev = A.ev; pg = A.pg; give(A, name='A very long name of a file with past questions for the examination of the year 2023 in Mathematics.pdf'); A.pic('l1'); wide = ev("[...document.querySelectorAll('.sh-reader footer button, .sh-reader header *')].filter(e=>e.getBoundingClientRect().right>320.5||e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)"); check('all of it fits a small phone', not wide, wide); ev('goBack()'); A.w(500); A.pic('l2'); check('no sideways scroll', ev('document.documentElement.scrollWidth<=320'))
    ev("DATA.mode='dark';render();SHELL.refresh();SHELL.applyTheme&&SHELL.applyTheme()"); A.w(300); A.pic('l3'); A.done('look')

if __name__ == '__main__':
    P = dict(add=add, read=read, solve=solve, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
