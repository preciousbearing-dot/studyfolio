"""The question card (0.17.0, spec tools.md REF-03), with real touches on a phone-sized screen.
Run after tools/build_www.sh: python3 tests/test_question.py [use pages look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
Q = 'A ladder 13 m long leans against a wall. Its foot is 5 m from the wall.\n(a) How high does it reach?\n(b) Solve x^2 - 5x + 6 = 0 and take 3/4 of the larger root.'
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
def put(A, q): A.ev("DESK.act('question')"); A.w(400); A.pg.fill('#qtin', q); A.pg.click('[data-arg=save]'); A.w(400)
def card(A): return A.ev("(c=>c?{h:c.offsetHeight,t:c.querySelector('.qx').innerText,shut:c.classList.contains('qshut')}:null)(document.querySelector('#qcard'))")
def box(A, s): return A.ev(f"(e=>{{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}})(document.querySelector({s!r}))")

def use(p):
    A = App(p); A.write(); check('no card until there is a question', card(A) is None); put(A, Q); c = card(A); check('the question is above the page', c and 'ladder 13 m' in c['t'] and not c['shut'], c); a, b = box(A, '#qcard'), box(A, '#stage'); check('... taking its own room, over none of the page', a[1] <= 1 and abs(a[3] - b[1]) < 1.5, [a, b]); pic(A, 'q1')
    check('its maths is drawn', A.ev("[document.querySelectorAll('#qcard sup').length,document.querySelectorAll('#qcard .qf').length].join()") == '1,1'); check('km/h and and/or stay words', A.ev("(()=>{setSheet(book(),S.pg,{q:'60 km/h and/or <b>x</b> 2_3^4'});render();return document.querySelector('.qx').innerHTML})()").startswith('60 km/h and/or &lt;b&gt;x')); A.ev(f"setSheet(book(),S.pg,{{q:{Q!r}}});render()")
    A.ev('S.kb=true;render()'); A.w(400); [A.keys(k) for k in '123']; A.w(200); check('he writes with the card there', A.ev("document.querySelector('#page').textContent.includes('123')") and card(A) and A.ev('S.kb')); y = A.ev("(e=>{for(const x of document.querySelectorAll('#page .blk'))if(x.textContent.includes('123'))return x.getBoundingClientRect().top})()"); pic(A, 'q2')
    A.ev("document.querySelector('#stage').scrollTop=260"); A.w(300); check('scrolled, the question stays', box(A, '#qcard')[1] <= 1); y = box(A, '#page')[1]
    A.pg.click('#qcard .qt'); A.w(400); c = card(A); check('a tap folds it to one line', c['shut'] and c['h'] <= 60, c); check('... and his writing does not move on the screen', abs(box(A, '#page')[1] - y) < 2, [y, box(A, '#page')[1]]); check('the keys stayed open', A.ev('S.kb')); pic(A, 'q3')
    A.pg.click('#qcard .qt'); A.w(400); check('... a tap opens it again', not card(A)['shut'] and abs(box(A, '#page')[1] - y) < 2)
    A.pg.click('#qcard .qe'); A.w(400); check('the pencil opens it to change', A.ev("document.querySelector('#qtin').value") == Q); A.pg.fill('#qtin', 'Find x.'); A.pg.click('[data-arg=save]'); A.w(300); check('... changed', card(A)['t'] == 'Find x.'); A.pg.click('#qcard .qe'); A.w(300); A.pg.click('[data-arg=off]'); A.w(300); check('... and taken away', card(A) is None and A.ev("!JSON.stringify(book().looks||{}).includes('Find')")); A.done('using the card')

def pages(p):
    A = App(p); A.write(); [A.keys(k) for k in '5+2']; A.ev("DESK.act('question')"); A.w(300); A.pg.click('[data-arg=note]'); check('the line he is on can be the question', '5+2' in A.ev("document.querySelector('#qtin').value").replace(' ', '')); A.pg.fill('#qtin', 'Page one question'); A.pg.click('[data-arg=save]'); A.w(400)
    A.ev("document.activeElement&&document.activeElement.blur();S.kb=false;S.bars=true;render();document.querySelector('[data-do=next]').click()"); A.w(1200); check('the next page has none', A.ev('S.pg') == 1 and card(A) is None, [A.ev('S.pg'), card(A)]); A.ev("document.querySelector('[data-do=prev]')?.click()"); A.w(1200); check('... back, it is there', A.ev('S.pg') == 0 and (card(A) or {}).get('t') == 'Page one question', card(A))
    r = A.ev("(()=>{const b=cleanLooks({'0':{q:'a\\u202eb\\u0007 <i>\\n\\n\\n\\nc',qf:'yes'},'1':{q:{}},'2':{q:'x'.repeat(5000),qf:true}},['0','1','2']);return [b['0'],b['1']||null,b['2'].q.length,b['2'].qf]})()"); check('from a file it is cleaned', r[0] == {'q': 'a b <i>\n\nc'} and r[1] is None and r[2] == 1200 and r[3] is True, r); A.done('page by page')

def look(p):
    A = App(p); A.write(); put(A, Q); A.ev("DATA.mode='dark';render()"); A.w(300); pic(A, 'q4'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(600); A.ev('S.kb=true;render()'); A.w(500); a, b, k = box(A, '#qcard'), box(A, '#stage'), A.ev("(e=>e?e.getBoundingClientRect().left:9999)(document.querySelector('#kb'))"); check('on its side with the keys, it stands over the page only', A.ev('S.kb') and a[2] <= k + 1 and abs(a[3] - b[1]) < 2 and b[3] - b[1] > 120, [a, b, k]); pic(A, 'q5'); A.keys('7'); A.w(300); c, b = box(A, '#caret'), box(A, '#stage'); check('... the cursor in sight as he types', c[1] >= b[1] - 1 and c[3] <= b[3] + 1, [c, b])
    A.ev("S.kb=false;render()"); A.w(400); a, b = box(A, '#qcard'), box(A, '#stage'); check('... and without them', abs(a[3] - b[1]) < 2, [a, b]); A.pg.set_viewport_size({'width': 412, 'height': 860}); A.w(500); put(A, ' '.join(['word'] * 230)); c, w = card(A), A.ev('innerHeight'); check('a very long question scrolls inside its card', c['h'] < w * .33, c); pl = A.ev("(e=>e?e.getBoundingClientRect().top:-1)(document.querySelector('.pgpill'))"); check('the page number stands under the card', pl == -1 or pl >= c['h'], [pl, c['h']]); A.done('its looks')

if __name__ == '__main__':
    run = [g for g in (use, pages, look) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
