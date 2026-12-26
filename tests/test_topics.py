"""Topics that come as packs (0.29.0, src/js/topics.js): one that came with the app, reading and practising it, its full solutions after marking; a newer
printing that comes by itself (what he did stays, a corrected answer is marked again); one he asks for; no internet, a damaged file, a newer form.
Every picture of a lesson. Android's side (StudyFolioTopicsPlugin.java) is stood in for; what it hands over is a printing made by tests/engine/smallpack.mjs.
Run after tools/build_www.sh: python3 tests/test_topics.py [here newer get look pics]"""
import hashlib, io, json, os, pathlib, subprocess, sys, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright
from test_exercise import Ex
from test_shapes import check, fails, until, OPEN

ROOT = pathlib.Path(__file__).resolve().parent.parent; PIC = os.environ.get('PIC'); TMP = tempfile.TemporaryDirectory(); D = pathlib.Path(TMP.name) / 'p'
subprocess.run(['node', str(ROOT / 'tests/engine/smallpack.mjs'), str(D)], check=True)
FAR = {n: {f.name: f.read_text() for f in (D / n).iterdir()} for n in '12'}
PHONE = """window.FAR=%s;window.ASKED=[];window.Capacitor={Plugins:{StudyFolioTopics:{async get({name}){ASKED.push(name);if(!window.FAR||!(name in FAR))throw new Error('Could not fetch it');return {text:FAR[name]}}}}};"""

class To(Ex):
    def inked(self, sel):
        """how many pixels of each of these really carry ink on the screen"""
        out = []
        for e in self.pg.locator(sel).all():
            e.scroll_into_view_if_needed(); im = Image.open(io.BytesIO(e.screenshot())).convert('L'); h = im.histogram(); bg = h.index(max(h)); out.append(sum(n for i, n in enumerate(h) if abs(i - bg) > 90))
        return out
    def pic(self, n):
        if PIC: self.pg.screenshot(path=f'{PIC}/{n}.png')
    def tap(self, t, w=600):
        if not isinstance(t, str): return super().tap(t)   # a place on the page
        self.pg.locator(f'#shell >> text={t}').last.click(); self.w(w)
    def back(self): self.ev('goBack()'); self.w(400)
    def txt(self): return self.pg.inner_text('#shell')
    def school(self): self.ev('goBack()'); self.w(300); self.ev("S.screen==='book2'&&goBack()"); self.w(1700); self.pg.click('#shell .sh-tab >> text=School'); self.w(500); self.pg.click('#shell .sh-mathtile'); self.w(600)
    def topic(self, t='Indices'): self.pg.locator('#shell .sh-topicgo', has_text=t).first.click(); self.w(900)
    def far(self, o): self.ev('f=>{window.FAR=f}', o)
def app(p, far, **o):
    """a phone where the server has this printing; the app itself comes with none"""
    A = To(p, init=PHONE % json.dumps(far), **o); A.ev("STUDY.setHome(DATA.books[0],'Mathematics')"); return A

def here(p):
    A = app(p, FAR['1']); ev = A.ev; pg = A.pg; A.school(); check('School looks for topics when it opens', ev('ASKED') == ['index.json']); A.topic(); check('what can be had is offered, not taken', 'Get the lesson' in A.txt() and '15 short parts' in A.txt() and ev('ASKED.length') == 1, A.txt()); A.pic('t1')
    A.tap('Get the lesson', 1200); check('it came, and is a lesson like any other', 'Get the lesson' not in A.txt() and '15 short parts' in A.txt(), A.txt()); pg.click('.sh-lescard'); A.w(700); check('its own title, its parts, its exams', pg.inner_text('#sh-les-title') == 'Indices and standard form' and pg.locator('.sh-part').count() == 15 and 'NECO' in A.txt()); A.pic('t2')
    ev('window.FAR=null'); pg.locator('.sh-part').nth(0).click(); A.w(700); check('a part that is only read has no practice', pg.locator('.sh-lesend .sh-cta').count() == 0 and 'Now you' not in A.txt()); A.back(); pg.locator('.sh-part').nth(2).click(); A.w(800); check('it opens without internet, its maths drawn', ev("[...document.querySelectorAll('.sh-line>span[aria-hidden]')].every(e=>e.dataset.drawn)") and pg.locator('.sh-ex').count() > 0)
    check('it says what the practice is', 'Six questions go into your notebook, those you have not met first' in A.txt()); pg.locator('.sh-lesend').scroll_into_view_if_needed(); A.w(400); check('read', ev('DATA.les.indices.factor') > 0); pg.locator('.sh-lesend .sh-cta').click(); until(pg, OPEN); A.w(900); s = "Object.values(DATA.books[0].sets).find(s=>s.key==='indices-factor')"
    check('six of its questions, each knowing where it came from', ev(f'{s}.qs.length') == 6 and ev(f"{s}.qs.every(q=>/^indices.monic/.test(q.src)&&q.a)") and ev(f'{s}.topic') == 'Indices' and ev(f'{s}.part') == 'Solving by factors', ev(f'{s}'))
    q = ev(f'{s}.qs[0].id'); ev(f"EXER.act('pick {q}')"); A.w(400); check('no solution before it is marked', 'full solution' not in pg.inner_text('#app > .sheet')); ev(f"(()=>{{const s={s};s.sub=Date.now();s.qs.forEach((q,i)=>{{q.st=2;q.mk=q.first=i?'r':'w'}})}})();S.sheet=null;render()"); ev(f"EXER.act('pick {q}')"); A.w(300); A.pic('t3'); pg.click('#app > .sheet >> text=See the full solution'); until(pg, "!!document.querySelector('.exsol .exsl>i[data-drawn]')"); A.w(200)
    check('the full solution: every line drawn, with its why', ev("[...document.querySelectorAll('.exsol .exsl>i')].every(e=>e.dataset.drawn&&e.getBoundingClientRect().height>12&&e.getBoundingClientRect().right<=innerWidth)") and pg.locator('.exsol small').count() > 0 and 'to watch for' in pg.inner_text('#app > .sheet'), pg.inner_text('#app > .sheet')); n = A.inked('.exsol .exsl'); check('its lines are really to be seen', len(n) == ev("document.querySelectorAll('.exsol .exsl').length") and min(n) > 150, n); check('no typing marks', '$' not in pg.inner_text('.exsol')); A.pic('t4'); pg.click('#app > .sheet >> text=Back'); A.w(300); check('back to the question', 'full solution' in pg.inner_text('#app > .sheet')); ev("S.sheet=null;render()")
    ev("STUDY.act('contents')"); A.w(300); check('Contents names the part', 'solving by factors' in pg.inner_text('#app > .sheet')); ev("S.sheet=null;render()"); ev('closeBook()'); A.w(700); check('closing comes back to the part, with the score', '5 of 6' in A.txt(), A.txt()[-400:]); A.done('here')

def newer(p):
    A = app(p, FAR['1']); ev = A.ev; pg = A.pg; A.school(); A.topic(); A.tap('Get the lesson', 1200); ev("DATA.les.indices={zero:5,factor:5,what:5}")
    ev("""(()=>{const q=(n,t,a,o)=>({id:'q'+n,t,a,st:2,...o});DATA.books[0].sets={s1:{topic:'Indices',at:1,key:'indices-zero',sub:9,qs:[q(1,'x^2 + 5x + 6 = 0','x = 1',{src:'indices/monic-1',mk:'r',first:'r'}),q(2,'x^2 - 9x + 14 = 0','x = 99',{src:'indices/monic-2',mk:'w',first:'w'}),q(3,'2 + 2','4',{mk:'r',first:'r'})]}};save()})()""")
    A.back(); f2 = FAR['2']; A.far(f2); ev("LESSONS_MOD=import('./js/topics.js').then(m=>m.TOPICS.look(true))"); until(pg, "window.TOPICS.msg()==='One topic is newer now.'"); A.w(300); check('the newer printing came by itself; what he does not have was not taken', ev('ASKED').count('indices.2.json') == 1 and not any('binary' in n for n in ev('ASKED')))
    q = ev('DATA.books[0].sets.s1.qs'); check('an answer that was put right, to be marked again', q[1]['a'] == 'x = 2 or x = 7' and 'mk' not in q[1] and 'first' not in q[1], q); check('the rest stays', q[2]['mk'] == 'r' and q[0]['mk'] == 'r', q); check('what he read is noted as changed', ev('DATA.packs.indices.up') == ['factor'], ev('DATA.packs.indices'))
    check('a topic School does not list stands by itself', 'MORE TOPICS' in A.txt().upper() and 'Vectors in a plane' in A.txt(), [ev('TOPICS.others()'), A.txt()[-300:]]); A.topic(); check('progress stays, also of a part with another name', '3 of 15 parts read' in A.txt(), A.txt()); pg.click('.sh-lescard'); A.w(700); t = A.txt(); check('it says what was improved', 'This lesson was improved' in t and 'one answer was put right' in t and 'The answer of one question in your notebook was put right' in t, t[:700]); A.pic('t5')
    check('the changed part says so', 'Changed since you read it' in pg.locator('.sh-part').nth(2).inner_text() and 'Changed' not in pg.locator('.sh-part').nth(0).inner_text()); check('the score kept under the old name', pg.locator('.sh-part').nth(1).locator('em').inner_text() == '2/3', pg.locator('.sh-part').nth(1).inner_text()); A.tap('All right', 300); check('put away', 'improved' not in A.txt()); pg.locator('.sh-part').nth(2).click(); A.w(700); check('the new words are there', 'new in the second printing' in A.txt()); pg.locator('.sh-lesend').scroll_into_view_if_needed(); A.w(500); A.back(); check('read again: no longer marked', 'Changed' not in A.txt() and 'improved' not in A.txt())
    sol = ev("TOPICS.solution('indices/monic-1','x^2 + 5x + 6 = 0').then(s=>s&&s.a)"); check('the replaced question still has its own solution', sol == 'x = -2 or x = -3', sol); A.back(); A.back(); ev('window.FAR=null'); pg.reload(); from_start(A); ev("window.FAR=null"); pg.click('#shell .sh-tab >> text=School'); A.w(500); pg.click('#shell .sh-mathtile'); A.w(600); A.topic(); check('all of it is there after closing the app, without internet', '3 of 15 parts read' in A.txt(), A.txt()); ev("goBack()"); A.done('newer')
def shelf(p):
    """School's list with the real shelf (topics/): what is not here has a button, the exams that ask for it, a whole class at once, two lessons of one topic"""
    real = {f.name: f.read_text() for f in (ROOT / 'topics').glob('*.json')}; A = app(p, real); ev = A.ev; pg = A.pg
    check('the app carries none of them, only the list', ev("fetch('topics/index.json').then(r=>r.json()).then(j=>j.topics.length)") == 0 and ev("fetch('topics/known.json').then(r=>r.json()).then(j=>j.topics.length)") > 30 and ev("fetch('topics/surds.1.json').then(r=>r.ok).catch(()=>false)") is False)
    A.school(); A.w(700); check('no topic is left without a place', 'More topics' not in A.txt() and ev('TOPICS.others()') == []); row = lambda t: pg.locator('.sh-topic', has_text=t).first
    check('the exams stand under a topic', 'WAEC, NECO, JAMB' in row('Number bases').inner_text(), row('Number bases').inner_text()); check('no lesson to be had: the tick', row('Modular arithmetic').locator('.sh-tick').count() == 1 and row('Modular arithmetic').locator('.sh-get').count() == 0)
    box = row('Sets').locator('.sh-get').bounding_box(); check('the button is big enough for a finger', box['width'] >= 44 and box['height'] >= 44, box); check('nothing is wider than the screen', ev("[...document.querySelectorAll('.sh-topic,.sh-getall')].every(e=>e.getBoundingClientRect().right<=innerWidth&&e.scrollWidth<=e.clientWidth+1)")); A.pic('topics_list')
    row('Sets').locator('.sh-get').click(); until(pg, "TOPICS.all().then(l=>l.length===1)"); A.w(300); check('one touch, and the tick stands there', row('Sets').locator('.sh-tick').count() == 1 and row('Sets').locator('.sh-get').count() == 0)
    A.topic('Simple equations'); check('a topic with two lessons offers the first', 'Get the lesson' in A.txt()); A.tap('Get the lesson', 900); check('then the second too, beside it', pg.locator('.sh-lescard').count() == 2 and 'Get the lesson' in A.txt(), A.txt()); A.tap('Get the lesson', 900); check('both are here, each by its name', pg.locator('.sh-lescard').count() == 2 and 'Variation' in A.txt() and 'change of subject' in A.txt() and 'Get the lesson' not in A.txt(), A.txt()); A.pic('topics_two'); A.back()
    A.tap('Download all of SS1', 300); until(pg, "document.querySelector('.sh-getall')===null", 20000); check('a whole class at once', pg.locator('.sh-get').count() == 0 and 'The lessons of SS1 are on your phone' in A.txt(), A.txt()[:300]); A.pic('topics_all')
    ev('window.FAR=null'); A.tap('SS3', 500); row('Surds'); pg.locator('.sh-get').first.click(); A.w(500); check('no internet: he is told, nothing is lost', 'internet' in A.txt() and pg.locator('.sh-get').count() > 3)
    A.done('shelf')

def from_start(A):
    from sfenter import enter
    enter(A.pg); A.w(500)

def get(p):
    A = app(p, FAR['1']); ev = A.ev; pg = A.pg; A.school(); A.topic(); f = dict(FAR['1']); f['indices.1.json'] = f['indices.1.json'].replace('fence', 'fense', 1); A.far(f); A.tap('Get the lesson', 900); check('a damaged file is not taken', 'did not come through whole' in A.txt() and 'Get the lesson' in A.txt(), A.txt()); ev('window.FAR=null'); A.tap('Get the lesson', 700); check('no internet: it says so, and stays wanted', 'It goes on by itself' in A.txt() and ev('DATA.want') == ['indices'], A.txt()[-500:]); A.far(FAR['1']); A.tap('Get the lesson', 1200); check('then it comes', 'Get the lesson' not in A.txt())
    bad = dict(FAR['2']); t = bad['indices.2.json'].replace('one', 'two', 1); bad['indices.2.json'] = t; A.far(bad); ev("TOPICS.look(true)"); A.w(700); check('a damaged newer printing leaves the one he has', ev("TOPICS.all().then(l=>l.map(x=>x.version))") == [1] and 'did not come through' in ev('TOPICS.msg()'))
    n = json.loads(FAR['2']['index.json']); e = [x for x in n['topics'] if x['id'] == 'indices'][0]; e['form'] = 99; A.far({'index.json': json.dumps(n)}); ev("TOPICS.look(true)"); A.w(600); check('and he is told why', 'needs the newest StudyFolio' in ev('TOPICS.msg()')); check('a form of a later app is left alone', ev("TOPICS.all().then(l=>l.map(x=>[x.version,x.newer]))") == [[1, True]]); A.back(); ev("SHELL.open('settings')"); A.w(500); A.tap('On this phone'); t = A.txt(); check('Settings shows what is here', 'Indices and standard form' in t and 'Version 1' in t and 'needs the newest StudyFolio' in t, t[-500:]); A.pic('t6'); A.far(FAR['1']); A.tap('Look for newer lessons', 900); check('asked by hand, it answers', 'You have the newest of every topic.' in A.txt()); A.back(); A.back()
    ev("openBook(DATA.books[0].id)"); until(pg, OPEN); A.far(FAR['2']); ev("TOPICS.look(true)"); A.w(900); check('nothing changes under an open notebook', ev("TOPICS.all().then(l=>l[0].version)") == 1); ev('closeBook()'); A.w(900); ev("TOPICS.forTopic('Indices')"); A.w(500); check('it is put in place afterwards', ev("TOPICS.all().then(l=>l[0].version)") == 2)
    check('packs are in no saved copy and no daily copy', ev("JSON.stringify(DATA).includes('al-Khwarizmi')") is False); A.done('get')

def look(p):
    f = json.loads(FAR['1']['indices.1.json']); b = f['parts'][2]['b']; b.insert(1, ['pic', {'type': 'pie', 'data': {}, 'say': 'A circle cut into **four** slices, the biggest is $90°$.'}]); b.insert(1, ['table', ['Power', '2^3', 'Meaning'], [['base', '2', 'the number at the bottom'], ['index', '3', 'x^2'], ['order matters', '1 to 4', 'No']]]); f['parts'][2]['goal'] = 'Know what $2^12$ is.'; b.insert(1, ['p', 'Here $log_2(10)$ is small, and so is 2̅.5386.']); b.insert(1, ['ex', 'Find $2^2$', [['√17≈4.12', ''], ['2^2=4', 'as $2^30$ is long']], 'Done.']); t = json.dumps(f, ensure_ascii=False); n = json.loads(FAR['1']['index.json']); n['topics'][0]['sha'] = hashlib.sha256(t.encode()).hexdigest()
    A = app(p, {'index.json': json.dumps(n), 'indices.1.json': t}, w=320, h=640); pg = A.pg; A.ev("DATA.mode='dark';SHELL.applyTheme&&SHELL.applyTheme()"); A.school(); A.topic(); A.tap('Get the lesson', 1200); pg.click('.sh-lescard'); A.w(600); pg.locator('.sh-part').nth(2).click(); A.w(700); x = pg.inner_text('.sh-read'); check('a picture the app cannot draw is told in words', 'four slices' in x and 'PICTURE: PIE' in x.upper()); check('No and 1 to 4 in a table are words, not letters of maths', not A.ev("[...document.querySelectorAll('.sh-read td .sh-mv')].some(e=>/[Not]/.test(e.textContent))")); check('≈ has the air that = has', A.ev("[...document.querySelectorAll('.sh-read .op')].some(e=>e.textContent==='≈')")); check('a table of words and maths, no marks left', not any(c in x for c in '$^*_'), x[:600]); check('the base of a log stands low, and a bar number has its line over the 2 alone', A.ev("[document.querySelector('.sh-read p sub').textContent,document.querySelector('.sh-over').textContent]") == ['2', '2'], x[:300]); q = A.ev("QCARD.words('2̅.3000 + log(8)/log(2)')"); check('and so in a question', '<span class="exover">2</span>' in q and q.count('class="qf"') == 1, q); check('fits a small phone', A.ev("(()=>{const s=[...document.querySelectorAll('.sh-scroll')].pop();return s.scrollWidth<=s.clientWidth+1})()")); pg.locator('.sh-exbtns >> text=Show all').first.click(); A.w(300); check('maths in the goal and in the small reasons is drawn, a power of two digits whole', A.ev("[document.querySelector('.sh-goal sup')?.textContent,...[...document.querySelectorAll('.sh-read small sup')].slice(0,1).map(e=>e.textContent)].join()") == '12,30', A.ev("document.querySelector('.sh-goal').innerHTML")); A.pic('t7'); A.done('look')

def pics(p):
    """every picture of tests/fixtures/pictures.mjs, on a small phone, light and dark: drawn, inside its sheet, every word to be seen, no word on another as the browser measures them"""
    G = json.loads(subprocess.run(['node', '--input-type=module', '-e', "import {GOOD} from './tests/fixtures/pictures.mjs';console.log(JSON.stringify(GOOD))"], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
    f = json.loads(FAR['1']['indices.1.json']); f['parts'][2]['b'] = [['pic', {'type': t, 'data': d, 'say': f'Picture {i}: $x^2$ is said here.'}] for i, (t, d, *_) in enumerate(G)]
    t = json.dumps(f, ensure_ascii=False); n = json.loads(FAR['1']['index.json']); e = n['topics'][0]; e["sha"] = hashlib.sha256(t.encode()).hexdigest(); 
    A = app(p, {'index.json': json.dumps(n), 'indices.1.json': t}, w=320, h=640); pg = A.pg; A.school(); A.topic(); A.tap('Get the lesson', 1200); pg.click('.sh-lescard'); A.w(600); pg.locator('.sh-part').nth(2).click(); A.w(900)
    check('every picture is drawn, none told in words', [pg.locator('.sh-picture > svg').count(), pg.locator('.sh-pic').count()] == [len(G), 0])
    bad = A.ev("""()=>[...document.querySelectorAll('.sh-picture')].flatMap((f,i)=>{const s=f.querySelector('svg'),v=s.viewBox.baseVal,k=s.getBoundingClientRect(),o=[],t=[...s.querySelectorAll('text')].map(e=>[e.textContent,e.getBBox()]);
        if(k.left<0||k.right>innerWidth||k.height<30||f.scrollWidth>f.clientWidth+1)o.push([i,'does not fit']);
        t.forEach(([w,b],j)=>{const h=b.height*.3;if(b.x<v.x-1||b.x+b.width>v.x+v.width+1||b.y+h<v.y-1||b.y+b.height-h>v.y+v.height+1)o.push([i,w,'out']);t.slice(j+1).forEach(([u,c])=>{if(Math.min(b.x+b.width,c.x+c.width)-Math.max(b.x,c.x)>1&&Math.min(b.y+b.height,c.y+c.height)-Math.max(b.y,c.y)-h*2>1)o.push([i,w,u])})});return o})"""); check('they fit, their words inside and apart', bad == [], bad)
    check('each is read out in words, without marks', A.ev("[...document.querySelectorAll('.sh-picture>svg')].every(e=>/^Picture \\d+: x.* is said here/.test(e.getAttribute('aria-label'))&&!/[$^]/.test(e.getAttribute('aria-label')))"), A.ev("document.querySelector('.sh-picture>svg').getAttribute('aria-label')"))
    for m in ('light', 'dark'):
        A.ev("m=>{DATA.mode=m;SHELL.applyTheme()}", m); A.w(400); w = A.ev("""()=>{const L=c=>{const x=document.createElement('canvas').getContext('2d');x.fillStyle=c;x.fillRect(0,0,1,1);const q=[...x.getImageData(0,0,1,1).data].slice(0,3).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*q[0]+.7152*q[1]+.0722*q[2]},R=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
            return [...document.querySelectorAll('.sh-picture')].flatMap((f,i)=>{const s=f.querySelector('svg'),g=L(getComputedStyle(s).backgroundColor);return [...s.querySelectorAll('text:not(.p-onc)')].map(e=>[i,e.textContent,+R(L(getComputedStyle(e).fill),g).toFixed(1)]).filter(q=>q[2]<4.5)})}"""); check(f'every word stands out from the paper, {m}', w == [], w[:6]); check(f'its colours are those chosen for {m}', A.ev("getComputedStyle(document.querySelector('.sh-picture')).getPropertyValue('--c0').trim()") == ('#3d62a8' if m == 'light' else '#5f8fdc')); A.pic(f'pics-{m}')
        if PIC: pg.locator('.sh-picture').nth(20).scroll_into_view_if_needed(); A.pic(f'pics-{m}-2'); pg.locator('.sh-picture').nth(44).scroll_into_view_if_needed(); A.pic(f'pics-{m}-3')
    A.done('pics')

if __name__ == '__main__':
    P = dict(here=here, newer=newer, get=get, look=look, pics=pics, shelf=shelf)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
