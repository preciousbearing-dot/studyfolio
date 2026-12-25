"""The AI keys screen and the door to the AI services (src/js/ai.js, conduit/), with a stand-in for Android's side
(StudyFolioAIPlugin.java) that answers as the real services do. Usage: python3 tests/test_ai.py [folder for pictures]"""
import pathlib, sys
from playwright.sync_api import sync_playwright
from sfenter import enter, until

ROOT = pathlib.Path(__file__).resolve().parent.parent
import http.server, threading, functools
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'build/www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
PICS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

PHONE = r'''(() => {
  const kept = JSON.parse(sessionStorage.getItem('fakekeys') || '{}'), hear = [];
  const P = window.PHONE = { asks: [], stops: [], mode: {}, clip: '' };
  const list = () => { sessionStorage.setItem('fakekeys', JSON.stringify(kept)); return { lost: !!P.lost, keys: Object.keys(kept).map(id => ({ id, end: kept[id].slice(-4) })) }; };
  const say = (call, type, o = {}) => hear.forEach(f => f({ call, type, ...o }));
  const MODELS = { gemini: ['models/gemini-3.8-flash', 'models/gemini-3.5-flash-lite'], groq: ['openai/gpt-oss-120b'], openrouter: [], nvidia: ['moonshotai/kimi-k3'] };
  window.Capacitor = { Plugins: {
    StudyFolioClipboard: { async read() { return { text: P.clip }; }, async write() {} },
    StudyFolioAI: {
      async addListener(n, f) { hear.push(f); return { remove() {} }; },
      async keys() { return list(); },
      async setKey({ id, key }) { if (P.full) throw new Error('The key could not be saved on this phone'); kept[id] = key; return list(); },
      async removeKey({ id }) { delete kept[id]; return list(); },
      async stop({ call }) { P.stops.push(call); },
      async ask({ call, id, path, body }) {
        P.asks.push({ id, path, body });
        const m = P.mode[id];
        setTimeout(() => {
          if (m === 'offline') return say(call, 'error', { message: 'UnknownHostException' });
          if (m === 'silent' && path === '/chat/completions') return;
          const answer = (status, o, headers = {}) => { say(call, 'head', { status, headers: { 'content-type': 'application/json', ...headers } }); say(call, 'chunk', { text: JSON.stringify(o) }); say(call, 'end'); };
          if (/wrong/.test(kept[id])) return answer(401, { error: { message: 'Invalid API Key' } });
          if (path === '/usage') return answer(200, { account: { plan_usage: 10, plan_limit: 1000 } });
          if (path === '/key') return answer(200, { data: { free_model_daily_requests: { used: 0, limit: 50, remaining: 50 } } });
          if (path === '/models') return answer(200, { data: MODELS[id].map(id => ({ id })) });
          if (m === 'used') return answer(429, { error: { message: 'Rate limit reached: requests per day (RPD): Limit 100. Please try again in 2h0m0s.' } });
          const q = JSON.parse(body), c = o => 'data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: q.model, ...o }) + '\n\n';
          const words = /7 × 8/.test(body) ? ['5', '6'] : ['x² − 5x', ' + 6 = 0 → ', 'x = 2 or 3'];
          say(call, 'head', { status: 200, headers: { 'content-type': 'text/event-stream' } });
          const all = words.map(w => c({ choices: [{ index: 0, delta: { content: w }, finish_reason: null }] })).join('') + c({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + 'data: [DONE]\n\n';
          for (let i = 0; i < all.length; i += 37) say(call, 'chunk', { text: all.slice(i, i + 37) });
          say(call, 'end');
        }, 20);
      },
    } } };
})();'''
SECRET = 'gsk_abcdefghijklmnop1234567890WXYZ'
KEYS = "[...document.querySelectorAll('#shell .sh-panel')].pop().innerText"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2 if PICS else 1)
    c.add_init_script(PHONE)
    pg = c.new_page(); errs = []; logs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: logs.append(m.text))
    pic = lambda n: PICS and pg.screenshot(path=str(PICS / f'{n}.png'))
    def last(): return pg.locator('#shell .sh-panel').last
    def screen():
        pg.goto(URL); enter(pg)
        check('nothing of the AI is loaded with the app', pg.evaluate('typeof window.AI') == 'undefined')
        pg.click('#shell [aria-label="Settings"]'); pg.click('#shell .sh-sets >> text=Amani')
        until(pg, "document.querySelectorAll('#sh-ai-title').length && " + KEYS + ".includes('Tavily')")
    screen()
    t = pg.evaluate(KEYS)
    check('five services, none with a key', all(x in t for x in ('Google Gemini', 'Groq', 'OpenRouter', 'NVIDIA', 'Tavily')) and 'Working' not in t)
    pic('ai1')

    last().get_by_text('Groq', exact=True).click()
    check('the way to a key is shown, with a link that opens outside the app', last().locator('a[target=_blank]').get_attribute('href') == 'https://console.groq.com/keys')
    pic('ai2')
    box = last().locator('input')
    check('the key is hidden as it is typed', box.get_attribute('type') == 'password')
    pg.evaluate("PHONE.clip='AIzaSyA-something-of-googles'"); last().get_by_text('Paste', exact=True).click(); pg.wait_for_timeout(100)
    last().get_by_text('Save and test').click(); pg.wait_for_timeout(100)
    check("another service's key is noticed and not sent anywhere", 'Google Gemini key' in pg.evaluate(KEYS) and pg.evaluate("PHONE.asks.length") == 0)
    pg.evaluate(f"PHONE.clip='  {SECRET}\\n'"); last().get_by_text('Paste', exact=True).click(); pg.wait_for_timeout(100)
    last().get_by_text('Save and test').click()
    until(pg, KEYS + ".includes('Working. It answered')")
    t = pg.evaluate(KEYS)
    check('a good key is saved and really tried', 'ends in WXYZ' in t and 'openai/gpt-oss-120b' in t)
    check('the key is not left in the box, the page, the saved data or the log', box.input_value() == '' and not pg.evaluate(
        "(k=>document.documentElement.outerHTML.includes(k)||JSON.stringify(localStorage).includes(k)||JSON.stringify(DATA).includes(k))('" + SECRET + "')") and not any(SECRET in l for l in logs))
    check('the page never puts a key on a request', SECRET not in pg.evaluate('JSON.stringify(PHONE.asks)'))
    pic('ai3')
    pg.evaluate('SHELL.back()'); pg.wait_for_timeout(200)
    check('the list says it works, and what is left today', 'Working, 1 asked today, about 99 left' in pg.evaluate(KEYS))

    last().get_by_text('NVIDIA', exact=True).click(); last().locator('input').fill('nvapi-wrong-wrong'); last().get_by_text('Save and test').click()
    until(pg, KEYS + ".includes('refused')")
    check('a wrong key is said to be refused', 'The key was refused' in pg.evaluate(KEYS)); pic('ai4')
    last().get_by_text('Remove this key').click(); last().get_by_text('Tap again to remove').click(); pg.wait_for_timeout(300)
    check('removing asks twice, then the key is gone', pg.evaluate("AI.list().find(s=>s.id==='nvidia').has") is False and pg.evaluate("document.querySelectorAll('#shell .sh-panel').length") == 2)
    last().get_by_text('Tavily', exact=True).click(); last().locator('input').fill('tvly-abcdefgh'); last().get_by_text('Save and test').click()
    until(pg, KEYS + ".includes('990 of 1000')"); check('Tavily is tried without spending a search', pg.evaluate("PHONE.asks.filter(a=>a.path==='/search').length") == 0)
    pg.evaluate('SHELL.back()'); pg.wait_for_timeout(150)
    last().get_by_text('Google Gemini', exact=True).click(); last().locator('input').fill('AIzaSyA-something-of-googles'); last().get_by_text('Save and test').click()
    until(pg, KEYS + ".includes('Working. It answered')")
    pg.evaluate('SHELL.back()'); pg.wait_for_timeout(150); pic('ai5')
    last().get_by_text('Test all').click(); until(pg, KEYS + ".includes('Test all')"); check('testing all of them', pg.evaluate("AI.list().filter(s=>s.has).every(s=>s.test.ok)"))

    ask = "(async(o={})=>{let t='',d;for await(const e of AI.stream({messages:[{role:'user',content:'Solve x² − 5x + 6 = 0'}],max:200,...o})){if(e.type==='delta')t+=e.text;if(e.type==='done')d=e}return [t,d.provider]})"
    r = pg.evaluate(ask + '()')
    check('an answer comes word by word, its signs whole', r[0] == 'x² − 5x + 6 = 0 → x = 2 or 3')
    pg.evaluate(f"PHONE.mode.{r[1]}='used'")
    r2 = pg.evaluate(ask + '()')
    check('one used up: the other answers', r2[0] == r[0] and r2[1] != r[1])
    pg.evaluate("PHONE.mode.gemini=PHONE.mode.groq='offline'")
    check('no internet is said plainly', pg.evaluate(ask + "().catch(e=>AI.explain(e).say)").startswith(('There is no internet', 'The internet')))
    pg.evaluate("PHONE.mode.gemini=PHONE.mode.groq='silent'")
    say = pg.evaluate("(async()=>{const c=new AbortController();setTimeout(()=>c.abort(),60);try{await " + ask + "({signal:c.signal})}catch(e){return AI.explain(e).code}})()")
    check('stopping stops it on the phone too', say in ('stopped', 'busy') and (say == 'busy' or pg.evaluate('PHONE.stops.length') > 0))
    pg.evaluate("PHONE.full=1"); pg.wait_for_timeout(50)
    last().get_by_text('OpenRouter', exact=True).click(); last().locator('input').fill('sk-or-v1-abcdefghijk'); last().get_by_text('Save and test').click(); pg.wait_for_timeout(300)
    check('a key that could not be saved is said', 'could not be saved' in pg.evaluate(KEYS))
    check('buttons are tall enough for a thumb', pg.evaluate("[...document.querySelectorAll('.sh-ai-acts button,.sh-ai-key input,.sh-steps a')].every(e=>e.getBoundingClientRect().height>=40)"))
    check('nothing runs off the side', pg.evaluate("[...document.querySelectorAll('#shell .sh-scroll')].every(e=>e.scrollWidth<=e.clientWidth)"))
    pg.wait_for_timeout(300); screen()
    until(pg, KEYS + ".includes('Key saved')")
    check('after closing the app: keys and counts are still there', pg.evaluate("AI.list().filter(s=>s.has).map(s=>s.id).join()") == 'gemini,groq,tavily' and 'asked today' in pg.evaluate(KEYS))
    pg.evaluate("DATA.mode='dark';window.SHELL.applyTheme&&SHELL.applyTheme()"); pg.wait_for_timeout(300); pic('ai6')
    check('no page errors', not errs)
    if errs: print(errs)
    c.close()
    c = b.new_context(viewport={'width': 360, 'height': 640}); pg = c.new_page(); screen()
    check('in a plain browser it says keys need the Android app', 'only be kept in the Android app' in pg.evaluate(KEYS))
    b.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)
