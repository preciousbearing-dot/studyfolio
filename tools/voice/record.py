"""The voice of a lesson at the board: says it, listens to what was said, ties the pen to it, and writes src/voice/<lesson>/<part>.ogg and .json.
  python3 tools/voice/record.py say  <lesson> <work> part part ...   one request for these parts together (at most about 10 minutes of speech, 1400 words)
  python3 tools/voice/record.py hear <lesson> <work> part ...        words and their times, and what was heard otherwise than written
  python3 tools/voice/record.py mend <lesson> <work> from-to part ...  listens again to these seconds alone, where it heard nothing the first time
  python3 tools/voice/record.py drop <lesson> <work> from-to part ...  takes these seconds out of the sound (a word said twice); then hear again near it
  python3 tools/voice/record.py cut  <lesson> <work> part ...        the waits put in, the sound and its times written into the app
  python3 tools/voice/record.py weave <lesson> <work> <old.json> <old work> old+group new+group ... : part part ...   new sentences set into a part that
       was recorded before; README.md says how
<work> is a folder outside the repo; it keeps the raw sound. The key is read from GEMINI_API_KEY2 (or from the variable that SF_VOICE_KEY names) and never written anywhere. README.md has the rest."""
import base64, difflib, json, os, re, subprocess, sys, time, urllib.error, urllib.request, wave
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VOICE = os.environ.get('SF_VOICE', 'voice_6puqmf9s42fm')      # Amani, the bestie (his Voice 1); it is kept by the service until December 2027
BASE = 'a 20 year old bestie studying beside her friend; knows this fully, confident, sweet, smiling; '
ENV = 15
node = lambda *a: load(a[1]) if a[1].endswith('.json') else json.loads(subprocess.run(['node', f'{ROOT}/tools/voice/script.mjs', *a], capture_output=True, text=True, check=True).stdout)
load = lambda f: json.load(open(f))
# a lesson of the app is written into the app; a folder of classes (from.mjs) keeps the sound and its times beside the words
place = lambda les: les if os.path.isdir(les) else f'{ROOT}/src/voice/{les}'
times = lambda les, p: f'{place(les)}/{p}' + ('.take.json' if os.path.isdir(les) else '.json')
def save(o, f): json.dump(o, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
def sound(f):
    w = wave.open(f); sr = w.getframerate(); r = w.readframes(1 << 30); return np.frombuffer(r[:len(r) // 2 * 2], np.int16).astype(np.float32), sr
def write(a, sr, f):
    w = wave.open(f, 'wb'); w.setparams((1, 2, sr, 0, 'NONE', '')); w.writeframes(np.clip(a, -32768, 32767).astype(np.int16).tobytes()); w.close()

def say(les, work, parts):
    T = node('say', les); turns = [t for p in parts for t in T[p]['turns']]
    body = {'model': 'gemini-3.8-flash-tts', 'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': t['text'] + ' <short pause>', 'annotations': [{'type': 'speech_metadata', 'style': BASE + t['style']}]} for t in turns]}], 'response_format': {'type': 'audio'}, 'generation_config': {'speech_config': [{'voice': VOICE}]}}
    q = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/interactions', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': os.environ[os.environ.get('SF_VOICE_KEY', 'GEMINI_API_KEY2')]}); t0 = time.time()
    try: r = json.load(urllib.request.urlopen(q, timeout=590))
    except urllib.error.HTTPError as e: sys.exit(f'{e.code} {e.read().decode()[:700]}')
    d = [p['data'] for s in r.get('steps', []) for p in (s.get('content') or []) if p.get('data')]
    if not d: sys.exit('no sound came: ' + json.dumps(r)[:500])
    n = '+'.join(parts); open(f'{work}/{n}.wav', 'wb').write(base64.b64decode(d[0])); a, sr = sound(f'{work}/{n}.wav'); save({'parts': parts, 'sign': {p: T[p]['sign'] for p in parts}}, f'{work}/{n}.req.json')
    print(n, f'{len(a) / sr:.0f} s of speech in {time.time() - t0:.0f} s, tokens', r.get('usage', {}).get('total_output_tokens'))

NUM = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(); TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',')
def spell(n): return NUM[n] if n < 20 else TENS[n // 10] + (' ' + NUM[n % 10] if n % 10 else '') if n < 100 else NUM[n // 100] + ' hundred' + (' and ' + spell(n % 100) if n % 100 else '') if n < 1000 else next(spell(n // q) + w + (' ' + spell(n % q) if n % q else '') for q, w in ((10**9, ' billion'), (10**6, ' million'), (1000, ' thousand')) if n >= q)
def many(n): w = spell(n); return w[:-1] + 'ies' if w[-1] == 'y' else w + ('es' if w[-1] == 'x' else 's')      # two 2s: twos
def norm(t, by=lambda d: d[0] == '0' and len(d) > 1):
    """by(figures): are they said one by one? 050 is zero five zero. Or 'hundreds': 1800 is eighteen hundred"""
    t = t.lower().replace('okay', 'ok').replace('²', ' squared ').replace('½', ' half ').replace('+', ' plus ').replace('=', ' equals ').replace('%', ' percent ').replace('×', ' times ').replace('√', ' root '); t = re.sub(r'(?<=\d),(?=\d{3})', '', t)
    t = re.sub(r"(?<![\d.,])(\d{1,6})['’]?s\b", lambda m: f' {many(int(m[1]))} ', t)
    t = re.sub(r'^[-−](?=\d|[a-z]$)', ' minus ', t); t = re.sub(r'\.(\d+)', lambda m: ' point ' + ' '.join(NUM[int(c)] for c in m[1]), t); t = re.sub(r'\d+', lambda m: ' ' + (spell(int(m[0]) // 100) + ' hundred' if by(m[0]) == 'hundreds' else ' '.join(NUM[int(c)] for c in m[0]) if by(m[0]) else spell(int(m[0])) if len(m[0]) < 13 else m[0]) + ' ', t)
    return re.sub(r'[^a-z ]', ' ', re.sub(r"['’]", '', t)).split()
SAME = {'okay': 'ok', 'an': 'a', 'be': 'b', 'bee': 'b', 'see': 'c', 'sea': 'c', 'ex': 'x', 'why': 'y', 'eight': 'a', 'ay': 'a', 'kay': 'k', 'okay': 'ok', 'equal': 'equals', 'too': 'two', 'to': 'two', 'for': 'four', 'route': 'root', 'square': 'squared'}
same = lambda w: SAME.get(w, w)
def hears(W, A=()):
    """the words a listener heard, each with its time. It writes 250 for "two five zero" and for "two hundred and fifty" alike: A, the words as written, says which was meant; where they have both, the one nearer to its place. The four zero in "zero four zero" is 40 only after a zero that was heard"""
    B, tm, J = [], [], []; find = lambda q: [i for i in range(len(A) - len(q) + 1) if list(A[i:i + len(q)]) == q]
    for x in W:         # 42,000 comes in two pieces: 42 and ,000
        if J and re.match(r',\d{3}(?!\d)', x[2]) and re.search(r'\d$', J[-1][2]): J[-1] = [J[-1][0], x[1], J[-1][2] + x[2]]
        else: J.append(x)
    for n, (s, e, t) in enumerate(J):
        def by(d):
            if len(d) < 2: return False
            if re.fullmatch(r'[1-9][1-9]00', d) and find((spell(int(d[:2])) + ' hundred').split()) and not find(spell(int(d)).split()): return 'hundreds'
            one, all_ = [i for i in find([NUM[int(c)] for c in d]) if not i or A[i - 1] not in NUM[:10] or B and same(B[-1]) == same(A[i - 1])], find(spell(int(d)).split()) if len(d) < 13 and d[0] != '0' else []; p = n / len(J) * len(A)
            return min(abs(i - p) for i in one) <= min([abs(i - p) for i in all_] or [1e9]) if one else d[0] == '0' and not all_
        q = norm(t, by)
        for i, x in enumerate(q): B.append(x); tm.append((s + (e - s) * i / len(q), s + (e - s) * (i + 1) / len(q)))
    return B, tm

def hear(les, work, parts):
    from faster_whisper import WhisperModel
    n = '+'.join(parts); f = f'{work}/{n}.wav'; pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', '16000', '-ac', '1', '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768
    m = WhisperModel('small.en', compute_type='int8', cpu_threads=int(os.environ.get('SF_THREADS', 2)))
    seg, _ = m.transcribe(pcm, word_timestamps=True, condition_on_previous_text=False, initial_prompt='x squared, plus six x, equals minus one. b squared minus four a c, all over two a. x plus three, all squared, equals eight. x is two, or x is minus five. Three times three is nine.')
    save([[round(w.start, 2), round(w.end, 2), w.word.strip()] for s in seg for w in s.words], f'{work}/{n}.words.json'); lay(les, work, parts, True)

def mend(les, work, args):
    from faster_whisper import WhisperModel
    a, b = map(float, args[0].split('-')); n = '+'.join(args[1:]); W = load(f'{work}/{n}.words.json')
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), '-to', str(b), '-i', f'{work}/{n}.wav', '-ar', '16000', '-ac', '1', '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768
    seg, _ = WhisperModel('small.en', compute_type='int8', cpu_threads=2).transcribe(pcm, word_timestamps=True, condition_on_previous_text=False)
    # its first and last second are cut in the middle of words: they stay as they were
    new = [[round(w.start + a, 2), round(w.end + a, 2), w.word.strip()] for s in seg for w in s.words]; new = [w for w in new if a + 1 < (w[0] + w[1]) / 2 < b - 1]
    save([w for w in W if (w[0] + w[1]) / 2 <= new[0][0]] + new + [w for w in W if (w[0] + w[1]) / 2 >= new[-1][1]], f'{work}/{n}.words.json'); print(' '.join(w[2] for w in new))

def drop(les, work, args):
    a, b = map(float, args[0].split('-')); n = '+'.join(args[1:]); z, sr = sound(f'{work}/{n}.wav'); W = load(f'{work}/{n}.words.json'); f = int(sr * .01); l, r = z[:int(a * sr)].copy(), z[int(b * sr):].copy(); l[-f:] *= np.linspace(1, 0, f); r[:f] *= np.linspace(0, 1, f)
    print('out:', [w for w in W if a < (w[0] + w[1]) / 2 < b]); write(np.concatenate([l, r]), sr, f'{work}/{n}.wav'); save([w if w[1] <= a + .3 and (w[0] + w[1]) / 2 < a else [round(max(a, w[0] - b + a), 2), round(w[1] - b + a, 2), w[2]] for w in W if not a < (w[0] + w[1]) / 2 < b], f'{work}/{n}.words.json')

def lay(les, work, parts, tell=False):
    """the words as written, each with its time in the recording"""
    n = '+'.join(parts); T = node('say', les); W = load(f'{work}/{n}.words.json'); a, sr = sound(f'{work}/{n}.wav'); req = load(f'{work}/{n}.req.json'); A, own, laughs = [], [], []
    for p in parts:
        if req['sign'][p] != T[p]['sign'] and tell: print('!!', p, 'was changed after it was recorded')
        for k, t in enumerate(T[p]['turns']): laughs += [len(A) + i for i in t['laughs']]; A += t['words']; own += [(p, k)] * len(t['words'])
    B, tm = hears(W, A)
    at = [None] * len(A); M = difflib.SequenceMatcher(None, [same(x) for x in A], [same(x) for x in B], autojunk=False)
    for m in M.get_matching_blocks():
        for i in range(m.size): at[m.a + i] = tm[m.b + i]
    if tell:
        print(f'## {n}: {len(A)} words written, {len(B)} heard')
        for op, i, j, u, v in M.get_opcodes():
            if op != 'equal': print(f'  {own[min(i, len(own) - 1)][0]} {own[min(i, len(own) - 1)][1] + 1}: {" ".join(A[max(0, i - 2):i])} [{" ".join(A[i:j])}] heard [{" ".join(B[u:v])}] at {tm[min(u, len(tm) - 1)][0]:.1f}')
    i = 0
    while i < len(at):
        if at[i] is None:
            j = i
            while j < len(at) and at[j] is None: j += 1
            l, h = at[i - 1][1] if i else 0, at[j][0] if j < len(at) else len(a) / sr
            if h - l < 0.12 * (j - i):      # no room was left between the words heard: it is taken from the one before
                l = max(at[i - 1][0] + 0.05 if i else 0, h - 0.2 * (j - i))
                if i: at[i - 1] = (at[i - 1][0], l)
            for q in range(i, j): at[q] = (l + (h - l) * (q - i) / (j - i), l + (h - l) * (q - i + 1) / (j - i))
            i = j
        else: i += 1
    hop = sr // 100; e = np.sqrt((a[:len(a) // hop * hop].reshape(-1, hop) ** 2).mean(1)); quiet = max(60, np.percentile(e, 80) * .06)
    def onset(i):      # a word begins where the sound rises after the quiet before it: a listener counts the silence as part of the next word
        u, v = int(max(0, (at[i - 1][1] - .12) if i else 0) * 100), int((at[i][1] - .06) * 100); x = v
        while x > u and e[x - 1] < quiet * 1.5: x -= 1
        while x > u:
            if x - u >= 12 and (e[x - 12:x] < quiet * 1.5).all(): return max(0, x / 100 - .03)
            x -= 1
        t = at[i][0]; lo = max(0, (at[i - 1][0] + at[i - 1][1]) / 2 if i else 0, t - .25); hi = min(t + .2, at[i][1]); p = int(lo * 100); q = max(p + 1, int(hi * 100)); return (p + int(np.argmin(e[p:q]))) / 100 if p < len(e) else t
    return A, own, at, onset, laughs, a, sr, e, quiet

def weave(les, work, args):
    """a part whose words were only added to: every sentence is taken from where it was said, the old ones from the old recording"""
    k = args.index(':'); old, was, *groups = args[:k]; parts = args[k + 1:]; T = node('say', les); have = {}; f = lambda sr: int(sr * .012)
    for g in groups:
        news = os.path.exists(f'{work}/{g}.words.json') and g + '.json' in os.listdir(work); A, own, at, onset, _, a, sr, e, quiet = lay(f'{work}/{g}.json' if news else old, work if news else was, g.split('+')); S = node('say', f'{work}/{g}.json' if news else old)
        level = np.sqrt((a[np.abs(a) > 300] ** 2).mean()) or 1; at0 = [i for i, o in enumerate(own) if not i or own[i - 1] != o]; on = [max(0, onset(i) - .06) for i in at0]
        for n, i in enumerate(at0):
            j = at0[n + 1] if n + 1 < len(at0) else len(A); u, v = on[n], on[n + 1] if n + 1 < len(on) else len(a) / sr; have[S[own[i][0]]['turns'][own[i][1]]['text']] = (a[int(u * sr):int(v * sr)] * (2900 / level), [[max(0, at[q][0] - u), max(0, at[q][1] - u), A[q]] for q in range(i, j)], sr, news)
    P, W, x, sr, new = [], [], 0, None, 0
    for t in (t for p in parts for t in T[p]['turns']):
        if t['text'] not in have: sys.exit('nowhere said: ' + t['text'])
        z, ws, sr, n = have[t['text']]; z = z.copy(); k = f(sr); z[:k] *= np.linspace(0, 1, k); z[-k:] *= np.linspace(1, 0, k); new += n; P.append(z); W += [[round(b + x, 3), round(c + x, 3), w] for b, c, w in ws]; x += len(z) / sr
    n = '+'.join(parts); write(np.concatenate(P), sr, f'{work}/{n}.wav'); save(W, f'{work}/{n}.words.json'); save({'parts': parts, 'sign': {p: T[p]['sign'] for p in parts}}, f'{work}/{n}.req.json'); print(f'{n}: {x:.0f} s, {len(P)} sentences, {new} of them new'); lay(les, work, parts, True)

def cut(les, work, parts):
    A, own, at, onset, laughs, a, sr, e, quiet = lay(les, work, parts); need = load(f'{work}/needs.json'); out = place(les); os.makedirs(out, exist_ok=True)
    first = [next(i for i, o in enumerate(own) if o[0] == p) for p in parts]; on = []
    for i in range(len(A)): on.append(max(onset(i), on[-1] + 0.02 if on else 0))
    # a part begins a little before its first word, and ends where the next one begins
    edge = [max(0, on[f] - (0.4 if not i else 0.25)) for i, f in enumerate(first)] + [len(a) / sr]
    for i in range(1, len(parts)): edge[i] = max(edge[i], at[first[i] - 1][1])
    level = np.sqrt((a[np.abs(a) > 300] ** 2).mean()) or 1
    for n, p in enumerate(parts):
        i0, i1 = first[n], first[n + 1] if n + 1 < len(parts) else len(A); t0, t1 = edge[n], edge[n + 1]; z = a[int(t0 * sr):int(t1 * sr)] * (2900 / level); t1 = len(z) / sr; words = [[round(at[i][0] - t0, 3), round(at[i][1] - t0, 3)] for i in range(i0, i1)]; ls = []
        for q in laughs:
            if not i0 <= q <= i1: continue
            if q == i1 and n + 1 < len(parts) and q in first: u, v = at[q - 1][1] - t0, t1
            elif q == i0: continue
            else: u, v = at[q - 1][1] - t0, (on[q] - t0 if q < i1 else t1)
            w = e[int((u + t0) * 100):int((v + t0) * 100)]; loud = np.where(w > quiet * 2)[0]
            if len(loud) > 8: ls.append([u + loud[0] / 100, u + loud[-1] / 100])
        save({'need': need[p], 'words': words, 'onset': [round(on[i] - t0, 3) for i in range(i0, i1)], 'end': t1, 'laughs': ls}, f'{work}/{p}.times.json'); r = node('tie', les, p, f'{work}/{p}.times.json')
        P, x, f = [], 0, int(sr * .012)
        def piece(u, v):
            c = z[u:v].copy(); k = min(f, len(c) // 2)
            if k: c[:k] *= np.linspace(0, 1, k); c[-k:] *= np.linspace(1, 0, k)
            return c
        waits = sorted(r.pop('waits')); r['w'] = [round(on[i] - t0 + sum(g for s, g in waits if s <= on[i] - t0 + 1e-3), 2) for i in range(i0, i1)]
        for s, g in waits: y = int(s * sr); P += [piece(x, y), np.zeros(int(g * sr), np.float32)]; x = y
        P += [piece(x, len(z)), np.zeros(int(1.3 * sr), np.float32)]; o = np.concatenate(P); r['end'] = round(len(o) / sr - .05, 2); write(o, sr, f'{work}/{p}.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{work}/{p}.wav', '-c:a', 'libopus', '-b:a', '32k', '-ac', '1', '-application', 'voip', f'{out}/{p}.ogg'], check=True)
        h = sr // ENV; env = np.sqrt((o[:len(o) // h * h].reshape(-1, h) ** 2).mean(1)); env = np.convolve(env / np.percentile(env, 96), [.2, .6, .2], 'same').clip(0, 1.16); r['env'] = ''.join('0123456789abcdefghijklmnopqrstuvwxyz'[int(round(v * 30))] for v in env); save(r, times(les, p))
        print(f'{p}: {r["end"]:.0f} s, {len(waits)} waits together {sum(g for _, g in waits):.1f} s, the longest {max([g for _, g in waits] or [0]):.2f}; laughs heard {len(ls)}; {os.path.getsize(f"{out}/{p}.ogg") // 1024} KB')

if __name__ == '__main__':
    cmd, les, work, *parts = sys.argv[1:]; {'say': say, 'hear': hear, 'mend': mend, 'drop': drop, 'weave': weave, 'cut': cut}[cmd](les, work, parts)
