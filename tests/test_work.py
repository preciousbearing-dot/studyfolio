"""What goes on by itself (0.37.0, src/js/work.js, update.js, topics.js): an update that goes on from where it stopped, its list of what is new, the look for one
again when the internet is back; topics with a ring that fills, that wait for the internet and go on; messages: what is ready, one word a day, and where a
touch on them leads. Android's side is stood in for. Run after tools/build_www.sh: python3 tests/test_work.py [update topics tell look]"""
import json, os, sys
from playwright.sync_api import sync_playwright
from test_shapes import check, fails, until
from test_topics import FAR, To

PIC = os.environ.get('PIC')
PHONE = r"""window.FAR=%s;window.SAID=[];const EV={};window.fire=(n,o)=>(EV[n]||[]).forEach(f=>f(o));const hear=async(n,f)=>{(EV[n]??=[]).push(f);return{remove(){}}};
window.UPD={info:null,fail:false,st:{state:'idle',done:0,total:29e6,speed:0,error:'',allowed:true,kept:0,wanted:false},calls:[]};
window.Capacitor={Plugins:{
 StudyFolioTopics:{addListener:hear,async get({name}){if(window.HOLD)await new Promise(r=>{const t=setInterval(()=>{if(!window.HOLD){clearInterval(t);r()}},30)});if(!window.FAR||window.OFF)throw new Error('Could not fetch it');if(!(name in FAR))throw new Error('no');return{text:FAR[name]}}},
 StudyFolioWork:{addListener:hear,async may(){return window.MAY||{may:true,ask:false}},async ask(){SAID.push(['ask']);window.MAY={may:true};return MAY},async went(){return{go:window.GO||''}},async settings(){},async work(o){SAID.push(['work',o])},async tell(o){SAID.push(['tell',o]);return{shown:true}},async remind(o){SAID.push(['remind',o])},async remindNow(){return{shown:true}}},
 StudyFolioUpdate:{async check(){UPD.calls.push('check');if(UPD.fail)throw new Error('x');return UPD.info||{available:false}},async status(){return{...UPD.st}},async download(){UPD.calls.push('download');Object.assign(UPD.st,{state:'running',done:UPD.st.kept});return{...UPD.st}},async cancel(){UPD.calls.push('cancel');Object.assign(UPD.st,{state:'idle',kept:UPD.st.done});return{...UPD.st}},async install(){UPD.calls.push('install')},async cleanup(){},async allow(){}}}};
Object.defineProperty(window,'AWAY',{set(v){Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))}});"""
INFO = {'available': True, 'version': '0.37.0', 'code': 140, 'bytes': 29e6, 'notes': ['Updates that go on: after a break they continue from where they stopped.', 'A ring shows how far a download is.', 'Whole topics: Amani makes the class of every part, one after another.'], 'older': [{'version': '99.0.0', 'notes': ['Amani remembers: what you told her last time.']}, {'version': '0.0.1', 'notes': ['Old thing']}]}
def app(p, far=None, **o): A = To(p, init=PHONE % json.dumps(far or FAR['1']), **o); return A

def update(p):
    A = app(p); ev = A.ev; pg = A.pg; dl = lambda: pg.inner_text('#update'); ev("goBack()"); A.w(1800); ev("typeof S"); ev('UPD.fail=true'); ev('checkUpdate(false)'); A.w(200); check('no internet: nothing is said', pg.locator('#update').count() == 0)
    ev('i=>{UPD.fail=false;UPD.info=i}', INFO); ev("fire('net',{on:true})"); until(pg, "!!document.querySelector('#update')", 6000); check('the internet is back: it looks again by itself', 'StudyFolio 0.37.0' in dl(), dl())
    check('the list of what is new, a point for each', pg.locator('#update li').count() == 4 and pg.locator('#update li b').first.inner_text() == 'Updates that go on', dl()); check('and what he passed over, never what he has', 'from 99.0.0' in dl() and 'Old thing' not in dl(), dl()); A.pic('u1')
    pg.click('#update [data-up=start]'); A.w(200); ev("Object.assign(UPD.st,{done:14.5e6,speed:1e6})"); A.w(900); check('how much has come', '50%' in dl() and '27.7 MB' in dl() and '14 seconds left' not in dl() and 'seconds left' in dl(), dl()); check('the list stays while it comes', pg.locator('#update li').count() == 4); A.pic('u2')
    ev("Object.assign(UPD.st,{state:'waiting',speed:0})"); A.w(900); check('a break: it waits, from where it stopped', 'goes on by itself' in dl() and '50%' in dl(), dl()); pg.click('#update [data-up=cancel]'); A.w(700); check('paused, what came is kept', 'What has come is kept' in dl() and '50%' in dl() and pg.inner_text('#update .cta') == 'Go on', dl()); A.pic('u3')
    pg.click('#update [data-up=later]'); A.w(200); check('put away', pg.locator('#update').count() == 0); ev("UP.at=1;fire('net',{on:true})"); A.w(1400); check('it does not come up again by itself the same day', pg.locator('#update').count() == 0)
    ev("(UP.later=0,UPD.calls=[],Object.assign(UPD.st,{state:'idle',wanted:true,kept:14.5e6}),0)"); ev('checkUpdate(false)'); A.w(500); check('closed while it was coming: it goes on when the app is opened', 'download' in ev('UPD.calls') and '50%' in dl(), [ev('UPD.calls'), dl()])
    ev("Object.assign(UPD.st,{state:'ready',done:29e6,kept:0})"); A.w(900); check('then Android is asked to install it', 'install' in ev('UPD.calls')); A.done('update')

def topics(p):
    A = app(p); ev = A.ev; pg = A.pg; ev("STUDY.setHome(DATA.books[0],'Mathematics')"); A.school(); A.topic(); ev('HOLD=true'); A.tap('Get the lesson', 300); check('a ring stands where the button was', pg.locator('.sh-lescard .sh-ring').count() == 1 and 'leave it' in A.txt(), A.txt()); ev("fire('topic',{name:'indices.1.json',share:.4})"); A.w(300)
    check('it fills', pg.inner_text('.sh-lescard .sh-ring em') == '40' and '40' in pg.locator('.sh-lescard .sh-ring circle').nth(1).get_attribute('stroke-dasharray'), pg.locator('.sh-lescard .sh-ring').inner_html()); A.pic('g1'); check('Android is told to keep the app alive', ev("SAID.some(x=>x[0]==='work'&&x[1].id==='topics'&&x[1].on)"))
    A.back(); A.w(300); r = pg.locator('.sh-topic', has_text='Indices').first; check('and in the list', r.locator('.sh-ring').count() == 1 and '40 percent' in r.locator('.sh-get').get_attribute('aria-label')); A.pic('g2')
    ev('(OFF=true,HOLD=false,0)'); A.w(500); check('the internet goes: it stays wanted', ev('DATA.want') == ['indices'] and r.locator('.sh-ring').count() == 1, ev('DATA.want')); ev("OFF=false;fire('net',{on:true})"); until(pg, "TOPICS.all().then(l=>l.length===1)", 8000); A.w(300); check('back again: it comes by itself', ev('DATA.want') == [] and r.locator('.sh-tick').count() == 1); check('and Android may rest', ev("SAID.filter(x=>x[0]==='work').pop()[1].on") is False)
    ev("TOPICS.stopAll()"); A.done('topics')
    A = app(p); ev = A.ev; pg = A.pg; ev("STUDY.setHome(DATA.books[0],'Mathematics')"); ev("DATA.want=['indices'];save()"); A.w(500); pg.reload(); A.w(7500); check('asked for, then the app was closed: opened again it is fetched', ev("DATA.packs&&Object.keys(DATA.packs)") == ['indices'], ev('[DATA.want,DATA.packs]')); A.done('again')

def tell(p):
    A = app(p); ev = A.ev; pg = A.pg; ev("goBack()"); A.w(1800); ev("DATA.classes={'indices/factor':{at:5,secs:240,t:'Solving by factors',topic:'Indices',by:'model',sure:1,v:'x',mk:2}};save()"); ev('SHELL.refresh()')
    ev("WORK.tell({id:'class',title:'Your class is ready',text:'“Solving by factors”, 4 min',go:'class:indices/factor'})"); A.w(500); check('in the app: a card', 'Your class is ready' in pg.inner_text('.sh-notecard') and not ev("SAID.some(x=>x[0]==='tell')")); A.pic('n1'); pg.click('.sh-notecard'); A.w(700); check('it leads to the class', pg.locator('.sh-boardwrap').count() == 1 and pg.locator('.sh-notecard').count() == 0); ev("SHELL.go('home')"); A.w(500)
    ev('AWAY=true'); ev("WORK.tell({id:'class',title:'Your class is ready',go:'class:indices/factor'})"); A.w(100); check('outside the app: a message of the phone', ev("SAID.filter(x=>x[0]==='tell').length") == 1); r = ev("SAID.filter(x=>x[0]==='remind').pop()[1]"); check('leaving hands over the words of the coming days', r['on'] and r['hour'] == 17 and len(r['lines']) >= 6, r)
    t = json.dumps(r['lines']).lower(); check('what is really waiting comes first; no guilt, no marks, no countdown', 'Solving by factors' in r['lines'][0]['text'] and not any(w in t for w in ['streak', 'missed', 'exam', 'score', 'days left', 'where have you']), t); ev('AWAY=false'); A.w(200)
    ev("fire('go',{go:'work'})"); A.w(600); check('a touch on a message goes to its place', 'Download every topic' in A.txt(), A.txt()[:200]); ev("SHELL.go('home')"); A.w(300)
    ev("DATA.tell.day=0;save();WORK.remind()"); A.w(100); check('switched off, none is handed over', ev("SAID.pop()[1].on") is False); ev("DATA.tell.ready=0;0"); n = ev("SAID.length"); ev("AWAY=true"); ev("WORK.tell({title:'x'})"); A.w(100); check('nor the others', ev("SAID.filter(x=>x[0]==='tell').length") == 1); A.done('tell')

def look(p):
    for w, h in ((360, 640), (412, 915)):
        for mode in ('light', 'dark'):
            A = app(p, w=w, h=h); ev = A.ev; pg = A.pg; ev("goBack()"); A.w(1800); ev(f"DATA.mode='{mode}';SHELL.applyTheme();SHELL.refresh()"); ev("window.MAY={may:false};0"); ev("SHELL.open('settings')"); A.w(500); A.pic(f'l_{w}_{mode}_set')
            pg.click('#shell .sh-sets button:has(b:text-is("Messages"))'); A.w(500); check(f'{w} {mode}: Messages', 'Amani, once a day' in A.txt()); A.pic(f'l_{w}_{mode}_msg'); ev('SHELL.back()'); pg.click('#shell .sh-sets button:has(b:text-is("On this phone"))'); A.w(600); A.pic(f'l_{w}_{mode}_packs')
            check(f'{w} {mode}: nothing is wider than the screen', ev("[...document.querySelectorAll('.sh-panel:last-child *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)")); ev('i=>{UPD.info=i}', INFO); ev('checkUpdate(true)'); A.w(700); b = pg.locator('#update .dialog').bounding_box(); check(f'{w} {mode}: the update fits, its buttons are in reach', b['x'] >= 0 and b['y'] >= 0 and b['y'] + b['height'] <= h and all(x['height'] >= 44 for x in [e.bounding_box() for e in pg.locator('#update .actions button').all()]), b); A.pic(f'l_{w}_{mode}_upd'); A.done('look')

if __name__ == '__main__':
    todo = {'update': update, 'topics': topics, 'tell': tell, 'look': look}; pick = sys.argv[1:] or list(todo)
    with sync_playwright() as p:
        for k in pick: print('##', k); todo[k](p)
    print(f'{len(fails)} FAILED' if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
