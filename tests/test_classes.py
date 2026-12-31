"""The class maker (0.35.0, src/js/maker.js): a class made out of a part of a downloaded lesson: written by a stand-in for a free model, spoken by a stand-in for
her voice, tied, kept, played in the Classroom, made again, taken away; no key, a used-up voice (the words are kept), another account's voice, no model at all.
Run after tools/build_www.sh: python3 tests/test_classes.py [make bad line recorded lists old show all]     (all: every part of every topic laid out on the board, in four pieces: all1 .. all4)"""
import json, os, pathlib, sys
from playwright.sync_api import sync_playwright
from aiphone import PHONE
from test_shapes import check, fails
from test_topics import To, FAR
from test_board import Bo

ROOT = pathlib.Path(__file__).resolve().parent.parent; PIC = os.environ.get('PIC')
TOPICS = """window.FAR=%s;window.Capacitor.Plugins.StudyFolioTopics={async get({name}){if(!(name in FAR))throw new Error('no');return {text:FAR[name]}}};window.Capacitor.Plugins.StudyFolioVoice={addListener:async()=>{},speak:async()=>{},stop:async()=>{},awake:async o=>{(window.AWAKE??=[]).push(o.on)}};"""
# a model that keeps the rules, but for one number that no fact holds, until it is told
WORDS = r"""q=>{const u=q.messages.at(-1).content,t=JSON.stringify(q.messages);if(/You check what a tutor says/.test(t))return ['{"wrong":[{"n":2,"why":"no"}]}'];const n=(q.messages.find(m=>/The steps, in order/.test(m.content))?.content.match(/\n\d+\. \[/g)||[]).length,AB='Come Now See Right Let Good Watch Here So And Then Next Quiet Look Well Sure Yes Fine Calm Bright Once Again Soon Still Just Down'.split(' ');window.ASKS=(window.ASKS||0)+1;
return [JSON.stringify({steps:Array.from({length:n},(_,i)=>({n:i+1,how:'warm, sure of herself',before:((i===3||i===5)&&ASKS===1?'There are ninety seven of them':AB[i%26]+' we take it slowly together'),after:i%3?'':'Do you see it?'}))})]}"""
class Cl(To, Bo): pass
def app(p, keys, far=None, pre='', **o):
    A = Cl(p, init=pre + f'window.KEYS0={json.dumps(keys)};' + PHONE + TOPICS % json.dumps(far or FAR['1']), **o); A.ev(f'(PHONE.words={WORDS},0)'); return A
def part(A):
    A.school(); A.topic(); A.tap('Get the lesson', 1200); A.pg.click('.sh-lescard'); A.w(600); A.pg.locator('.sh-part').nth(2).click(); A.w(900)

def make(p):
    A = app(p, {'gemini': 'AIza-made-up-key-1234', 'groq': 'gsk_made-up-key-5678'}); ev = A.ev; pg = A.pg; part(A); check('a part of a lesson offers its class', 'Let Amani teach this part' in A.txt()); pg.locator('.sh-making').scroll_into_view_if_needed(); A.pic('c1')
    A.tap('Make this class', 50); A.wait('MAKER.state("indices/factor").job'); A.pic('c2'); A.wait("DATA.classes['indices/factor']", 60000); A.w(500); c = ev("DATA.classes['indices/factor']"); check('it is made, by the model, with a listener', c['by'] == 'model' and c['sure'] == 1 and c['secs'] > 30, c)
    asks = ev('PHONE.asks.map(a=>[a.id,a.path])'); check('one request for her voice', sum(a[1] == '/interactions' for a in asks) == 1, asks); check('a number out of nowhere was sent back', 2 <= ev('ASKS') <= 3, ev('ASKS'))
    b = ev("PHONE.asks.find(a=>a.path==='/interactions').body"); b = json.loads(b); check('her own voice, her own way of speaking', b['generation_config']['speech_config'][0]['voice'] == 'voice_6puqmf9s42fm' and all(x['annotations'][0]['style'].startswith('a 20 year old bestie studying beside her friend; knows this fully') for x in b['input'][0]['content']))
    check('the listener got the sound', ev('PHONE.wav') > 500000 and ev("PHONE.asks.find(a=>/transcriptions/.test(a.path)).fields['timestamp_granularities[]']") == 'word'); check('the screen stayed on meanwhile', ev('AWAKE')[0] is True and ev('AWAKE')[-1] is False and ev('AWAKE.some((x,i)=>i&&x&&!AWAKE[i-1])'), ev('AWAKE'))
    A.pic('c3'); pg.click('.sh-read .sh-watch'); A.wait('!!window.BOARD&&BOARD.state().playing', 20000); A.wait('BOARD.now()>3'); check('it plays with its sound', ev('BOARD.voice()') == 'here' and abs(ev('BOARD.now()-BOARD.heard()')) < 0.25, ev('[BOARD.voice(),BOARD.now(),BOARD.heard()]'))
    d = ev("(async()=>{const r=await new Promise(k=>{const q=indexedDB.open('studyfolio-classes');q.onsuccess=()=>{q.result.transaction('classes').objectStore('classes').getAll().onsuccess=e=>k(e.target.result[0])}});return [r.mime,r.sound.length,r.take.end]})()"); check('its sound is small', d[0] == 'audio/ogg' and d[1] < d[2] * 6000, d)
    # the pen begins each piece when its first word is said (the hums tell where the words are)
    ev('BOARD.go(1,1)'); A.w(1500); check('begun in the middle, the sound is there too', abs(ev('BOARD.now()-BOARD.heard()')) < 0.25); A.pic('c4'); A.back(); A.w(300)
    A.back(); A.back(); A.back(); A.w(300); pg.click('#shell .sh-tab >> text=Class'); A.w(600); check('it stands in the Classroom', 'Your classes' in A.txt() and '1 class' in A.txt()); pg.locator('text=Your classes').scroll_into_view_if_needed(); A.pic('c5'); pg.reload(); A.w(2500)
    ev("typeof SHELL"); pg.click('#shell .sh-tab >> text=Class'); A.w(600); pg.locator('.sh-classroom section', has_text='Your classes').locator('.sh-part').first.click(); A.wait('!!window.BOARD&&BOARD.now()>1', 20000); check('and plays after the app was closed, without internet', ev('BOARD.voice()') == 'here'); A.done('make')

def bad(p):
    A = app(p, {}); part(A); check('without a key it says which', 'your free Google key' in A.txt()); A.tap('Add a free key', 500); check('and leads there', 'Google Gemini' in A.txt()); A.done('no key')
    A = app(p, {'gemini': 'AIza-made-up-key-1234'}); ev = A.ev; ev("PHONE.mode.voice='used'"); part(A); check('it says what a listener would add', 'free Groq key as well' in A.txt()); A.tap('Make this class', 300); A.wait('MAKER.state("indices/factor").held', 40000); A.w(300)
    check('a used-up voice is said plainly', ('It goes on at' in A.txt() or 'It goes on tomorrow at' in A.txt()) and 'used up' in A.txt(), A.txt()[-400:]); check('it waits until the free day begins again', 0 < ev('DATA.making.wait-Date.now()') < 25 * 3600e3 and ev('DATA.making.q') == ['indices/factor'], ev('DATA.making')); A.pic('c6'); n = ev('ASKS'); ev("PHONE.mode.voice='cut'"); A.tap('Try now', 300); A.wait('MAKER.state("indices/factor").held==="off"', 40000); check('the words that were written are used again', ev('ASKS') == n, ev('ASKS'))
    ev("PHONE.mode.voice='other'"); A.w(300); A.tap('Go on', 300); A.wait("DATA.classes['indices/factor']", 40000); check('with another account her voice is set up there, once', ev('DATA.room.voice') == 'voice_ofhisown' and ev("PHONE.asks.filter(a=>a.path==='/voices').length") == 1); check('without a listener the pauses do', ev("DATA.classes['indices/factor'].sure") == 0)
    t = ev("""(async()=>{const r=await new Promise(k=>{const q=indexedDB.open('studyfolio-classes');q.onsuccess=()=>{q.result.transaction('classes').objectStore('classes').getAll().onsuccess=e=>k(e.target.result[0])}});return r.take.boards.map(b=>b.s.every((x,i)=>!i||x>b.s[i-1]))})()"""); check('its steps go on in time', all(t), t)
    A.w(300); A.tap('Delete the class', 500); check('taken away again', ev('Object.keys(DATA.classes).length') == 0 and 'Let Amani teach this part' in A.txt()); A.done('bad')
    A = app(p, {'gemini': 'AIza-made-up-key-1234', 'groq': 'gsk_made-up-key-5678'}); ev = A.ev; ev("(PHONE.words=()=>['I would rather not.'],0)"); part(A); A.tap('Make this class', 300); A.wait("DATA.classes['indices/factor']", 60000); check('a model that talks nonsense: the lesson\'s own words', ev("DATA.classes['indices/factor'].by") == 'lesson'); A.done('nonsense')

def line(p):
    """the whole topic, one class after another; paused, closed in the middle, opened again; nothing that was done is done twice"""
    A = app(p, {'gemini': 'AIza-made-up-key-1234', 'groq': 'gsk_made-up-key-5678'}); ev = A.ev; pg = A.pg; ev("(window.voices=()=>PHONE.asks.filter(a=>a.path==='/interactions').length,0)"); part(A); A.back(); check('the lesson offers all its classes', 'Make the other ' in A.txt(), A.txt()[:300]); A.pic('q1')
    A.tap('Make the other', 300); A.wait('MAKER.line().now', 20000); all_ = ev('DATA.making.q'); check('every part stands in the line, a test does not', len(all_) >= 10 and len(set(all_)) == len(all_), all_); A.pic('q2')
    A.wait('Object.keys(DATA.classes||{}).length>=1', 60000); check('the next one begins by itself', ev('DATA.making.q.length') == len(all_) - 1); A.wait("MAKER.line().now?.step==='listen'", 60000); now = ev('MAKER.line().now.key'); v = ev('voices()')
    pg.reload(); A.w(2600); ev(f'(PHONE.words={WORDS},0)'); A.wait('window.MAKER&&(MAKER.line().now||Object.keys(DATA.classes).length>1)', 20000); check('opened again it goes on by itself, with the same class', now in ev('[MAKER.line().now&&MAKER.line().now.key,...Object.keys(DATA.classes)]'), now)
    A.wait(f"DATA.classes['{now}']", 60000); check('her voice was not asked for again: what was recorded is kept', ev(f"PHONE.asks.filter(a=>a.path==='/interactions').length") <= 1, v)
    ev('MAKER.stop()'); A.wait('!MAKER.line().now', 20000); n = ev('Object.keys(DATA.classes).length'); A.w(900); check('paused, it stays paused', ev('MAKER.line().held') == 'stopped' and ev('Object.keys(DATA.classes).length') == n)
    ev("PHONE.mode.voice='used'"); ev('MAKER.goOn()'); A.wait("MAKER.line().held==='used'", 60000); q = ev('DATA.making.q.length'); check('the day is used up: the rest waits, none is lost', q + n == len(all_) and ev('MAKER.line().wait>Date.now()'), [q, n, len(all_)])
    ev("PHONE.mode.voice=''"); ev('DATA.making.wait=Date.now()+700;0'); ev('MAKER.go()'); A.wait(f'Object.keys(DATA.classes).length>{n}', 60000); check('and goes on when it is back', True)
    ev('MAKER.clear()'); A.wait('!MAKER.line().now&&!DATA.making.q.length', 20000); done = ev('Object.keys(DATA.classes).length'); ev('WORK.auto().classes=1'); ev('MAKER.go()'); A.wait(f'Object.keys(DATA.classes).length>{done}', 60000); check('"Make every class" finds the next one itself', True); ev('WORK.auto().classes=0'); ev('MAKER.clear()'); A.w(300)
    k = ev("(()=>{const k=Object.keys(DATA.classes)[0];delete DATA.classes[k].mk;save();return k})()"); check('a class of before is known as old, and still plays', ev(f"MAKER.state('{k}').old") is True); A.done('line')

def old(p):
    """classes of an older version: checked with the listener alone; a whole one is kept, a broken one says so; nothing of Google's day is used"""
    A = app(p, {'gemini': 'AIza-made-up-key-1234', 'groq': 'gsk_made-up-key-5678'}); ev = A.ev; pg = A.pg; part(A); A.tap('Make this class', 50); A.wait("DATA.classes['indices/factor']", 60000); A.w(400)
    n = "PHONE.asks.filter(a=>a.path==='/interactions').length"; v = ev(n)
    # what a listener hears of the finished class: its own words at their times
    ev("""(async()=>{const r=await new Promise(k=>{const q=indexedDB.open('studyfolio-classes');q.onsuccess=()=>{q.result.transaction('classes').objectStore('classes').getAll().onsuccess=e=>k(e.target.result[0])}});const C=await import('./engine/classplan.js');let t=.3;window.HEARD=C.turns(r.boards).flatMap(x=>x.words.map(w=>{const p=[t,t+.3,w];t+=.36;return p}))})()"""); A.wait('window.HEARD')
    age = "(()=>{const c=DATA.classes['indices/factor'];delete c.mk;delete c.chk;save();MAKER.drop('no/no')})(),0"; look = lambda: (pg.locator('text=Check every word').scroll_into_view_if_needed(), A.tap('Check every word', 100), A.wait("DATA.classes['indices/factor'].chk!==undefined", 20000), A.w(400))
    A.back(); ev(age); A.w(300); check('the lesson offers to check it', 'Check the class you made before' in A.txt(), A.txt()[:500]); A.pic('o1'); pg.locator('.sh-part').nth(2).click(); A.w(700); check('and so does the part', "none of Google's free recordings" in A.txt()); A.pic('o2')
    ev("PHONE.plan=HEARD,0"); look(); check('a whole one is kept', ev("DATA.classes['indices/factor'].chk") == 0 and not ev("MAKER.state('indices/factor').old"), ev("DATA.classes['indices/factor']"))
    A.back(); ev(age); A.w(200); pg.locator('.sh-part').nth(2).click(); A.w(700); ev("PHONE.plan=[...HEARD.slice(0,40),...HEARD.slice(34,40),...HEARD.slice(40,90),...HEARD.slice(97)],0"); look(); check('a broken one says how many sentences', 2 <= ev("DATA.classes['indices/factor'].chk") <= 5 and 'broken' in A.txt(), [ev("DATA.classes['indices/factor']"), A.txt()[-400:]]); A.pic('o3'); check("nothing of Google's day was used", ev(n) == v)
    A.done('old')

def recorded(p, without=()):
    """a class Amani recorded for everyone (classes/): got, watched, taken off, a whole topic at once, broken off, damaged; never made on the phone too.
    without: parts of Indices that count as not recorded yet (the topic is whole since 31 December, others are not)"""
    ix = json.loads((ROOT / 'topics/index.json').read_text())['topics']; e = max((t for t in ix if t['id'] == 'indices'), key=lambda t: t['version']); C = ROOT / 'classes'; keys = json.loads((C / 'index.json').read_text())['classes']; mine = [k for k in keys if k.startswith('indices/') and k not in without]
    whole = len(mine) == len(json.loads((ROOT / 'topics' / e['file']).read_text())['parts']); lst = json.dumps({'v': 1, 'classes': {k: c for k, c in keys.items() if k not in without}})
    import base64; rec = {'index.json': lst, **{f'{k}.json': (C / f'{k}.json').read_text() for k in mine}}; ogg = {f'{k}.ogg': base64.b64encode((C / f'{k}.ogg').read_bytes()).decode() for k in mine}
    A = app(p, {'gemini': 'AIza-made-up-key-1234'}, {'index.json': (ROOT / 'topics/index.json').read_text(), e['file']: (ROOT / 'topics' / e['file']).read_text()},
            pre=f"(()=>{{const f=window.fetch;window.fetch=(u,...a)=>String(u)==='classes/index.json'?Promise.resolve(new Response({json.dumps(lst)})):f(u,...a)}})();"); ev = A.ev; pg = A.pg
    ev("([r,o])=>{window.CALLS=[];window.NET='';Capacitor.Plugins.StudyFolioTopics.recorded=async({name})=>{CALLS.push(name);await new Promise(k=>setTimeout(k,60));if(NET==='off')throw new Error('no');if(name.endsWith('.ogg')){const d=o[name];if(!d)throw new Error('no');return {data:NET==='bad'?d.slice(0,-8)+'AAAAAAA=':d}}if(!r[name])throw new Error('no');return {text:r[name]}}}", [rec, ogg])
    A.school(); A.topic(); A.tap('Get the lesson', 1500); pg.click('.sh-lescard'); A.w(900); check('the lesson offers what is recorded', f'Get Amani\'s {len(mine)} recorded classes' in A.txt() or 'recorded class' in A.txt(), A.txt()[:500]); check('nothing is left to be made' if whole else 'and only the others can be made', ('Make the other' in A.txt()) != whole and 'Make all' not in A.txt(), A.txt()[:500]); pg.locator('.sh-allcls').first.scroll_into_view_if_needed(); A.pic('r1')
    pg.locator('.sh-part').nth(0).click(); A.w(900); check('a part says that her class is to be had, and what it weighs', 'Her recorded class' in A.txt() and 'MB' in A.txt() and 'Make this class' not in A.txt(), A.txt()[-500:]); pg.locator('.sh-making').scroll_into_view_if_needed(); A.pic('r2')
    ev("NET='off'"); A.tap('Get it and watch', 700); check('no internet: it waits', 'goes on by itself' in A.txt() and ev('DATA.wantcls') == ['indices/what'], A.txt()[-300:]); ev("NET=''"); ev("import('./js/recorded.js').then(m=>m.REC.go())"); A.wait("DATA.classes&&DATA.classes['indices/what']", 9000); A.w(500)
    if pg.locator('.sh-board').count() == 0: pg.click('.sh-read .sh-watch')
    A.wait('!!window.BOARD&&BOARD.now()>1.5', 20000); check('it plays in her voice, the pen with it', ev('BOARD.voice()') == 'here' and abs(ev('BOARD.now()-BOARD.heard()')) < 0.25, ev('[BOARD.voice(),BOARD.now(),BOARD.heard()]')); ev('BOARD.go(2,1)'); A.w(2500); A.pic('r3'); A.back(); A.w(400)
    A.tap('Take it off the phone', 600); check('taken off, it can be had again', 'Get it and watch' in A.txt() and not ev("DATA.classes['indices/what']")); ev("NET='bad'"); A.tap('Get it and watch', 900); check('a damaged one is refused', 'did not come through whole' in A.txt() and not ev("DATA.classes['indices/what']"), A.txt()[-300:]); ev("NET=''")
    A.back(); A.w(500); pg.locator('.sh-allcls').first.click(); A.wait(f"Object.values(DATA.classes).filter(c=>c.by==='amani').length==={len(mine)}", 20000); A.w(400); check('all of them at once', ('Amani has a class here for every part' if whole else f'{len(mine)} recorded classes are on your phone') in A.txt() and not ev('DATA.wantcls.length'), A.txt()[:500]); A.pic('r4')
    ev("import('./js/maker.js').then(m=>{m.MAKER.all('indices')}),0"); left = [k for k in (f"indices/{q['id']}" for q in json.loads((ROOT / 'topics' / e['file']).read_text())['parts'] if q['id'] != 'all') if k not in mine]; A.wait('DATA.making&&DATA.making.q.length', 20000) if left else A.w(3000); n = ev('(DATA.making?.q||[]).slice()'); ev('MAKER.clear()'); check('what is recorded is never made here, and all the others are', n == left, [n, left]); A.done('recorded')

def lists(p):
    """27 Dec, found on his phone: after an update the list kept from an earlier look stood in the way of the newer one that came with the app"""
    C = ROOT / 'classes'; j = json.loads((C / 'index.json').read_text()); ix = json.loads((ROOT / 'topics/index.json').read_text()); new = 'bearings/journeys'; had = 'indices/what'
    old = {'v': 1, 'classes': {k: e for k, e in j['classes'].items() if not k.startswith('bearings/')}}; old['classes'][had] = {**old['classes'][had], 'sha': 'a' * 64}   # that one was recorded anew since
    far = {'v': 1, 'classes': {**j['classes'], 'bearings/later': j['classes'][new]}}; less = {**ix, 'topics': [t for t in ix['topics'] if t['id'] != 'bearings']}
    A = app(p, {}, {'index.json': json.dumps(ix)}); ev = A.ev; pg = A.pg; A.w(500)
    ev("""async([l,t])=>{const a=(await import('./js/made.js')).MADE;await a.keep('words',{id:'recorded:list',raw:l,tried:Date.now()});await TOPICS.start();
      await new Promise((ok,no)=>{const q=indexedDB.open('studyfolio-topics',1);q.onsuccess=()=>{const x=q.result.transaction('meta','readwrite');x.objectStore('meta').put(t,'index');x.objectStore('meta').put(Date.now(),'tried');x.oncomplete=()=>{q.result.close();ok()};x.onerror=no}})}""", [old, less])
    pg.reload(); A.w(2500); REC = "import('./js/recorded.js').then(async m=>{await m.REC.start();%s})"
    ev("(DATA.classes={'%s':{at:1,secs:9,t:'x',topic:'Indices',by:'amani',sure:1,v:'%s',show:1}},0)" % (had, 'a' * 64))
    check('a new class of an update is there at once, without internet', ev(REC % f"return m.REC.has('{new}')")); check('a class he has stays his meanwhile', ev(REC % f"return m.REC.here('{had}')"))
    check('a new topic of an update too', ev("TOPICS.missing()").count('bearings') == 1)
    ev("r=>{window.CALLS=[];window.NET='off';Capacitor.Plugins.StudyFolioTopics.recorded=async({name})=>{CALLS.push(name);if(NET==='off'||name!=='index.json')throw new Error('no');return {text:r}};const g=Capacitor.Plugins.StudyFolioTopics.get;window.TASKED=[];Capacitor.Plugins.StudyFolioTopics.get=async o=>{TASKED.push(o.name);return g(o)}}", json.dumps(far))
    look = REC % 'await m.REC.look();return m.REC.has("bearings/later")'
    check('no internet: nothing is lost', not ev(look) and ev(REC % f"return m.REC.has('{new}')")); ev("NET=''"); check('the newest list is asked for after an update, the day not waited for', ev(look), ev('CALLS')); n = ev('CALLS.length'); ev(look); check('and not again at once', ev('CALLS.length') == n)
    ev('TOPICS.look()'); check('for the topics too', ev('TASKED') == ['index.json'], ev('TASKED')); ev('TOPICS.look()'); check('once', ev('TASKED.length') == 1, ev('TASKED'))
    ev(f"DATA.classes={{}},DATA.wantcls=[],save()"); A.w(600); pg.reload(); A.w(2500); check('opened again, the newest list is still there', ev(REC % 'return m.REC.has("bearings/later")'))
    ev("(window.CALLS=[],Capacitor.Plugins.StudyFolioTopics.recorded=async({name})=>{CALLS.push(name);throw new Error('no')},0)"); ev(REC % 'await m.REC.look()'); check('and is not asked for again within the hour', ev('CALLS') == [])
    ev("(window.NOW0=Date.now(),Date.now=()=>NOW0+61*60e3,0)"); ev(REC % 'await m.REC.look()'); check('after an hour it is', ev('CALLS') == ['index.json']); A.done('lists')

def show(p):
    """a thing that moves on the board (the sheet that folds itself): with her voice, stopped with it, gone when it is done; the class of an older app gets it"""
    import base64
    ix = json.loads((ROOT / 'topics/index.json').read_text())['topics']; e = max((t for t in ix if t['id'] == 'indices'), key=lambda t: t['version']); C = ROOT / 'classes'; k = 'indices/what'
    A = app(p, {}, {'index.json': (ROOT / 'topics/index.json').read_text(), e['file']: (ROOT / 'topics' / e['file']).read_text()}); ev = A.ev; pg = A.pg
    ev("([r,o])=>{Capacitor.Plugins.StudyFolioTopics.recorded=async({name})=>name.endsWith('.ogg')?{data:o}:{text:r[name]}}", [{'index.json': (C / 'index.json').read_text(), k + '.json': (C / (k + '.json')).read_text()}, base64.b64encode((C / (k + '.ogg')).read_bytes()).decode()])
    A.school(); A.topic(); A.tap('Get the lesson', 1500); pg.click('.sh-lescard'); A.w(700); pg.locator('.sh-part').nth(0).click(); A.w(700); A.tap('Get it and watch', 700); A.wait(f"DATA.classes&&DATA.classes['{k}']", 9000); A.w(600)
    if pg.locator('.sh-board').count() == 0: pg.click('.sh-read .sh-watch')
    f = lambda: ev('BOARD.films()[0]'); near = lambda: ev('Math.abs(BOARD.films()[0].at-(BOARD.now()-2.7))')
    A.wait('!!window.BOARD&&BOARD.now()>3.4', 20000); check('the sheet is there and folds with her voice', f()['on'] and not f()['lost'] and near() < .2, [f(), ev('BOARD.now()')]); A.pic('s1')
    A.wait('BOARD.now()>7.5'); check('and stays with it', near() < .2, near()); check('it moves by itself, not by jumps', ev("!document.querySelector('.bd-film').paused")); ev('BOARD.pause()'); A.w(400); a = f()['at']; A.w(500); check('she stops, it stops', f()['at'] == a and near() < .12, near()); A.pic('s2')
    ev('BOARD.seek(11.6)'); A.w(700); check('put somewhere else, it is there too', near() < .12, near()); A.pic('s3'); ev('BOARD.rate(1.5)'); ev('BOARD.play()'); A.w(1500); check('faster with her', near() < .3, near()); ev('BOARD.rate(1)')
    ev('BOARD.pause()'); ev('BOARD.seek(17)'); A.w(600); A.pic('s4'); ev('BOARD.seek(21)'); A.w(500); check('gone when she goes on', not f()['on']); A.pic('s5')
    ev('BOARD.go(1,0)'); A.w(400); check('not on another board', not f()['on'])
    pg.emulate_media(reduced_motion='reduce'); ev('BOARD.seek(6)'); A.w(600); check('without motion: the folded sheet, still', f()['on'] and abs(f()['at'] - 9.8) < .1 and ev("document.querySelector('.bd-film').paused"), f()); A.pic('s6'); pg.emulate_media(reduced_motion='no-preference')
    A.back(); A.w(400); check('nothing is left behind', pg.locator('.bd-film').count() == 0)
    ev(f"(()=>{{delete DATA.classes['{k}'].show;return 0}})()"); check('a class kept by an older app is asked for again', ev(f"import('./js/recorded.js').then(m=>m.REC.here('{k}'))") is False); A.done('show')

def live(p):
    """what moves worked out live: beside her words, stopped and moved with her voice, her writing and her hand under it; and a phone that cannot draw it still has the class"""
    import base64
    ix = json.loads((ROOT / 'topics/index.json').read_text())['topics']; e = max((t for t in ix if t['id'] == 'linear-equations'), key=lambda t: t['version']); C = ROOT / 'classes'; k = 'linear-equations/what'
    def go(flat=False, **o):
        A = app(p, {}, {'index.json': (ROOT / 'topics/index.json').read_text(), e['file']: (ROOT / 'topics' / e['file']).read_text()}, **o); ev = A.ev; pg = A.pg; A.got = []; pg.on('request', lambda r: A.got.append(r.url) if '/vendor/three/' in r.url else None)
        if flat: ev("(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/.test(k)?null:g.call(this,k,...a)};return 0})()")
        ev("([r,o])=>{Capacitor.Plugins.StudyFolioTopics.recorded=async({name})=>name.endsWith('.ogg')?{data:o}:{text:r[name]}}", [{'index.json': (C / 'index.json').read_text(), k + '.json': (C / (k + '.json')).read_text()}, base64.b64encode((C / (k + '.ogg')).read_bytes()).decode()])
        A.school(); A.topic('Simple equations'); A.tap('Get the lesson', 1500); pg.click('.sh-lescard'); A.w(700); check('no 3D is loaded before it is needed', not A.got); pg.locator('.sh-part').nth(0).click(); A.w(700); A.tap('Get it and watch', 700); A.wait(f"DATA.classes&&DATA.classes['{k}']", 9000); A.w(600)
        if pg.locator('.sh-board').count() == 0: pg.click('.sh-read .sh-watch')
        A.wait('!!window.BOARD&&BOARD.now()>1', 20000); return A, ev, pg
    dots = "(()=>{const c=document.querySelector('.bd-live'),k=document.createElement('canvas');k.width=90;k.height=64;const g=k.getContext('2d');BOARD.seek(BOARD.now());g.drawImage(c,0,0,90,64);const d=[...g.getImageData(0,0,90,64).data];return d})()"
    far = lambda a, b: sum(abs(x - y) for x, y in zip(a, b)) / len(a); box = "(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})"
    A, ev, pg = go(); c = json.loads((C / (k + '.json')).read_text()); s = c['show'][0]; act = s['acts']; A.wait('BOARD.scene().ready', 20000); check('it is there with her voice', ev('BOARD.scene()')['ready'] and len(A.got) == 2, [ev('BOARD.scene()'), A.got]); ev('BOARD.pause()')
    ev(f"BOARD.seek({act[0][0] - .4})"); A.w(300); a = ev(dots); check('it is seen', ev('BOARD.scene().on') and max(a) > 150, max(a)); A.pic('l1'); A.w(600); check('stopped, it stands still', far(a, ev(dots)) < .01); ev(f"BOARD.seek({act[0][0] + 1.6})"); A.w(300); b = ev(dots); check('the scale tips', far(a, b) > 1, far(a, b)); A.pic('l2')
    ev(f"BOARD.seek({act[0][0] - .4})"); A.w(200); check('back is back', far(a, ev(dots)) < .3, far(a, ev(dots))); ev('BOARD.play()'); A.w(1900); ev('BOARD.pause()'); check('it moves while she talks', far(a, ev(dots)) > .5)
    ev(f"BOARD.seek({s['to'] - .8})"); A.w(300); g = ev(box + "('.bd-live')"); h = ev(box + "('.bd-hand img')"); check('her hand is below it', h[1] > g[3] - 12, [g, h]); pp = ev('BOARD.pages()[0]'); w = [x['box'] for x in pp['boxes'][1:]]; check('and so is all she writes', all(x[1] > 250 for x in w if x[2] - x[0] < 320), w); A.pic('l3')
    check('it says what is seen', 'balance' in ev("document.querySelector('.bd-live').getAttribute('aria-label')")); ev('BOARD.seek(BOARD.take.boards[1].t-.2)'); A.w(200); check('it goes with its page', ev(box + "('.bd-live')")[0] < g[0] - 40); ev('BOARD.go(1,0)'); A.w(500); check('not on the next board', not ev('BOARD.scene().on')); ev('BOARD.go(0,0)'); ev('BOARD.rate(1.5)'); ev('BOARD.play()'); A.w(4000); check('and there again', ev('BOARD.scene().on')); ev('BOARD.rate(1)')
    pg.emulate_media(reduced_motion='reduce'); ev('BOARD.pause()'); ev(f"BOARD.seek({act[0][0] + .1})"); A.w(400); m = ev(dots); ev(f"BOARD.seek({act[0][0] + .5})"); A.w(300); check('without motion: what comes of it, still', far(m, ev(dots)) < .01 and far(m, a) > .5, far(m, a)); pg.emulate_media(reduced_motion='no-preference')
    ev("(()=>{document.querySelector('.bd-live').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();return 0})()"); A.w(500); ev('BOARD.go(0,1)'); ev('BOARD.play()'); A.w(1200); check('the drawing is lost: the class goes on', ev('BOARD.state().playing') and not ev('BOARD.scene().on'), ev('BOARD.scene()')); A.back(); A.w(400); check('nothing is left behind', pg.locator('.bd-live').count() == 0); A.done('live')
    A, ev, pg = go(flat=True); A.w(1500); check('a phone that cannot draw it: the class plays', ev('BOARD.state().playing') and not ev('BOARD.scene().ready') and not ev('BOARD.scene().on')); A.pic('l4'); A.done('live, no drawing')

def every(k):
    def run(p):
        """the real topics: every class of every part, its boards laid out by the board itself"""
        A = Cl(p, w=360, h=700); files = sorted(f for f in (ROOT / 'topics').glob('*.json') if f.name != 'index.json')[k::4]; bad = []; n = 0; left = 0
        for f in files:
            r = A.ev("""async t=>{const P=JSON.parse(t),C=await import('./engine/classplan.js'),{createBoard}=await import('./js/board.js');await document.fonts.ready;const out=[];
              for(const q of P.parts){const m=C.make(q);if(m.why){out.push([q.id,'none',m.why[0]]);continue}const h=document.createElement('div');h.style.cssText='position:fixed;left:0;top:0;width:360px;height:560px;visibility:hidden';document.body.append(h);
              try{const b=createBoard(h,m.boards),l=b.lost().trim(),pg=b.pages();if(l)out.push([q.id,'lost',l]);pg.forEach((x,i)=>{if(x.h>900)out.push([q.id,'tall',Math.round(x.h)]);x.boxes.forEach((a,j)=>{if(a.box[2]>356||a.box[0]<8)out.push([q.id,'out',a.t.slice(0,30)]);x.boxes.slice(j+1).forEach(c=>{if(a.box[0]<c.box[2]&&c.box[0]<a.box[2]&&a.box[1]+6<c.box[3]&&c.box[1]+6<a.box[3])out.push([q.id,'over',a.t+' '+c.t])})})});b.end()}catch(e){out.push([q.id,'broke',String(e)])}h.remove()}
              return [P.parts.length,out]}""", f.read_text()); n += r[0]; left += len({x[0] for x in r[1] if x[1] == 'lost'}); bad += [[f.stem[:14], *x] for x in r[1] if x[1] != 'lost']; print(f.stem, r[0], [x for x in r[1] if x[1] == 'lost'][:6]) if os.environ.get('MORE') else 0
        check(f'every class of {n} parts can be laid out', not bad, bad[:14]); check(f'few have a sign her pen does not know ({left}; the maker leaves those steps out)', left < n / 6); A.done('all')
    return run
if __name__ == '__main__':
    todo = {'make': make, 'bad': bad, 'line': line, 'recorded': recorded, 'gap': lambda p: recorded(p, ('indices/calc', 'indices/standard')), 'lists': lists, 'old': old, 'show': show, 'live': live, **{f'all{i + 1}': every(i) for i in range(4)}}; pick = sys.argv[1:] or list(todo)
    with sync_playwright() as p:
        for k in pick: print('##', k); todo[k](p)
    print(f'{len(fails)} FAILED' if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
