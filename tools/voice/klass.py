"""Classes for topic packs, from the words to a finished recording, in one go. docs/classes/kit/ says how a class is written.
  python3 tools/voice/klass.py record <folder> <work> [part ...]   checks the words, says them, listens, says again what was not heard or was said twice, ties the pen, listens to
                                                         the finished sound. Begun again it goes on where it stopped. No parts: all that are not finished
  python3 tools/voice/klass.py words  <folder> <work> [part ...]   the first step alone: nothing is recorded, nothing is used of the day's allowance
  python3 tools/voice/klass.py listen <folder> [part ...]          listens to finished sound again and writes <part>.report.json
  python3 tools/voice/klass.py status <classes> <topics>           every topic and part: written, recorded, finished (<topics>: the folder of the packs)
<folder> holds <part>.json, the boards; the sound (<part>.ogg), the pen's times (<part>.take.json) and the report are written beside it.
<work> keeps the raw sound while a class is not finished: outside every repository. Ends with 0 when all is finished, 1 when something must be mended,
3 when the voice's allowance of the day is used up (go on tomorrow with the same command)."""
import difflib, glob, json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import record as r
MOST = 1250        # words in one request: longer ones go blank more often
WEIGHT = set(r.NUM[1:]) | set(r.TENS[2:]) | set('hundred thousand million billion plus minus times over equals squared cubed root power not no never half third quarter positive negative divided zero'.split()) | set('abcdefghjklmnopqrstuvwxyz') - {'a', 'o', 's', 't'}
ALIKE = {'n': 'and in an end m', 'm': 'em am and n him', 'b': 'be bee p', 'p': 'pea be b', 'a': 'eight hey the', 'y': 'why', 'x': 'ex eggs axe', 'c': 'see sea', 'k': 'okay kay ok', 'equals': 'is equal equaled', 'times': 'time', 'two': 'to too', 'four': 'for', 'one': 'won', 'eight': 'ate a', 'zero': 'o oh', 'cubed': 'cube', 'squared': 'square', 'half': 'halve', 'third': 'thirds', 'thirds': 'third', 'power': 'powers', 'ok': 'okay', 'over': 'of a', 'r': 'are', 'q': 'cue', 'u': 'you', 't': 'tea', 'g': 'gee', 'd': 'the', 'not': 'nt', 'six': 'sixth', 'five': 'fifth', 'seven': 'seventh', 'minus': 'minuss negative', 'no': 'know'}
like = lambda a, b: r.same(a) == r.same(b) or b in ALIKE.get(a, '').split() or (a not in WEIGHT and difflib.SequenceMatcher(None, a, b).ratio() > .5)
ear = None
def listen(pcm):
    """→ [[start, end, word]] of 16 kHz sound"""
    global ear
    if ear is None:
        from faster_whisper import WhisperModel
        ear = WhisperModel('small.en', compute_type='int8', cpu_threads=int(os.environ.get('SF_THREADS', 3)))
    seg, _ = ear.transcribe(pcm, word_timestamps=True, condition_on_previous_text=False)
    return [[round(w.start, 2), round(w.end, 2), w.word.strip()] for s in seg for w in s.words]
def pcm16(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', '16000', '-ac', '1', '-f', 's16le', '-'], capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768
heard = r.hears      # (what was heard, the words as written) → (words, their times)
def lost(A, B):
    """the words written that were not heard: [(from, to, where in B from, to, [indices really lost])]"""
    out = []
    for op, i, j, u, v in difflib.SequenceMatcher(None, [r.same(x) for x in A], [r.same(x) for x in B], autojunk=False).get_opcodes():
        if op not in ('delete', 'replace'): continue
        rest = list(range(u, v)); gone = []
        for k in range(i, j):
            q = next((n for n in rest if like(A[k], B[n])), None)
            if q is None and ''.join(A[k:k + 2]) in B[u:v]: continue        # two words heard as one
            if q is None: gone.append(k)
            else: rest = [n for n in rest if n > q]
        if gone and r.norm(''.join(A[i:j])) != r.norm(''.join(B[u:v])): out.append((i, j, u, v, gone))
    return out
grave = lambda A, gone: len(gone) >= 2 or any(A[k] in WEIGHT for k in gone)
def again(A, W, pcm, tell=True):
    """listens closely wherever a word was not heard at first → (the words as heard now, what is still lost)"""
    for _ in range(2):
        B, T = heard(W, A); holes = [h for h in lost(A, B) if grave(A, h[4])]; new = W; still = []
        for i, j, u, v, gone in reversed(holes):
            a = max(0, (T[u - 1][0] if u else 0) - 2.5); b = min(len(pcm) / 16000, (T[v][1] if v < len(T) else len(pcm) / 16000) + 2.5); w = [[x + a, y + a, t] for x, y, t in listen(pcm[int(a * 16000):int(b * 16000)])]
            w = [x for x in w if (a == 0 or (x[0] + x[1]) / 2 > a + .8) and (b >= len(pcm) / 16000 - .01 or (x[0] + x[1]) / 2 < b - .8)]
            if w:
                l, h = w[0][0], w[-1][1]; mix = [x for x in new if (x[0] + x[1]) / 2 < l] + w + [x for x in new if (x[0] + x[1]) / 2 > h]
                if sum(len(x[4]) for x in lost(A, heard(mix, A)[0])) < sum(len(x[4]) for x in lost(A, heard(new, A)[0])): new = mix
        if new is W: break
        W = new
    B, T = heard(W, A); return W, [h for h in lost(A, B) if grave(A, h[4])]
def pairs(A, B): return [(m.a + i, m.b + i) for m in difflib.SequenceMatcher(None, [r.same(x) for x in A], [r.same(x) for x in B], autojunk=False).get_matching_blocks() for i in range(m.size)]
def over(A, W):
    """what was heard over and above the text: words said twice or three times, or words nobody wrote → [(last word before it, first word after it, what, from, to in seconds)]; the same as `twice` in engine/heard.js"""
    B, T = heard(W, A); a, b = [r.same(x) for x in A], [r.same(x) for x in B]; P = [(-1, -1), *pairs(A, B), (len(A), len(B))]; out = []
    for (i, u), (j, v) in zip(P, P[1:]):
        gone, m = j - i - 1, v - u - 1
        if m <= gone or m < 1: continue
        hit = m - gone >= 4
        for n in range(m, 0, -1):
            for s in range(u + 1, v - n + 1):
                if n == 1 and T[s][1] - T[s][0] < .14: continue
                hit = hit or (s == u + 1 and i + 1 - n >= 0 and a[i + 1 - n:i + 1] == b[s:s + n]) or (s + n == v and j + n <= len(a) and a[j:j + n] == b[s:s + n])
        if hit: out.append((i, j, ' '.join(B[u + 1:v]), T[u + 1][0], T[v - 1][1]))
    return out
def twice(A, W, pcm):
    """the same, listened to closely a second time: only what is heard both times counts"""
    sure = []; end = len(pcm) / 16000
    for i, j, what, s, e in over(A, W):
        q = pcm[int(s * 16000):int(e * 16000)]; q = np.sqrt((q[:len(q) // 1600 * 1600].reshape(-1, 1600) ** 2).mean(1)) if len(q) >= 1600 else np.zeros(1)
        if len(what.split()) > 2 and (q > .01).mean() > .5: sure.append((i, j, what, s, e)); continue        # a listener may make up a phrase out of silence, not out of a voice
        a, z = max(0, s - 5), min(end, e + 5); near = [[x + a, y + a, t] for x, y, t in listen(pcm[int(a * 16000):int(z * 16000)])]; B, T = heard(W, A); on = [p for p, q in pairs(A, B) if a + .7 < T[q][0] and T[q][1] < z - .7 or a == 0 and T[q][1] < z - .7 or z == end and T[q][0] > a + .7]
        if not on: continue
        lo, hi = min(on), max(on) + 1; P = A[lo:hi]        # words cut through at the ends of the piece prove nothing
        if any((x >= 0 or lo == 0) and (y < len(P) or hi == len(A)) for x, y, *_ in over(P, near)): sure.append((i, j, what, s, e))
    return sure
def words(turns):
    A, own = [], []
    for k, t in enumerate(turns): A += t['words']; own += [k] * len(t['words'])
    return A, own
def hear(turns, work, n):
    """hears a recording of these turns → the turns that must be said again, with what is wrong"""
    f = f'{work}/{n}.wav'; pcm = pcm16(f); A, own = words(turns); g = f'{work}/{n}.words.json'
    W, still = again(A, r.load(g) if os.path.exists(g) else listen(pcm), pcm); r.save(W, g); bad = {}; B0 = heard(W, A)[0]; near = {}
    for i, j, u, v, gone in still: 
        near.setdefault(own[gone[0]], []).append(' '.join(B0[max(0, u - 3):v + 3]))
        for k in gone: bad.setdefault(own[k], []).append(A[k])
    bad = {k: 'not heard: ' + ' '.join(v) + (f' (heard there: "{" / ".join(near[k])}")' if k in near else '') for k, v in bad.items()}
    for i, j, what, s, e in twice(A, W, pcm):       # which of the two sentences beside it holds it cannot be told: both are said again
        for k in {own[x] for x in (i, j) if 0 <= x < len(own)}: bad.setdefault(k, f'said twice, or not in the text: "{what}" at {s:.0f} s')
    # her voice stops in the middle of a sentence: two words of it far apart, with nothing between them
    B, T = heard(W, A); at = {}
    for m in difflib.SequenceMatcher(None, [r.same(x) for x in A], [r.same(x) for x in B], autojunk=False).get_matching_blocks():
        for i in range(m.size): at[m.a + i] = T[m.b + i]
    for i in range(1, len(A)):
        if i in at and i - 1 in at and own[i] == own[i - 1]:
            e = pcm[int((at[i - 1][1] + .1) * 16000):int((at[i][1] - .1) * 16000)]; h = 1600; q = np.sqrt((e[:len(e) // h * h].reshape(-1, h) ** 2).mean(1)) if len(e) >= h else np.zeros(0); run = most = 0
            for x in q: run = run + 1 if x < .004 else 0; most = max(most, run)
            if most >= 18: bad.setdefault(own[i], f'her voice stops for {most / 10:.1f} s before "{A[i]}"')
    return bad

def report(d, p, marks):
    """listens to the finished sound knowing nothing of how it was made → (is it good, the steps of the part in which words are missing)"""
    bad = set(); own = [k for k, w in enumerate(w for b in marks for w in b['w']) for _ in w]
    f = f'{d}/{p}.ogg'; J = r.load(f'{d}/{p}.take.json'); pcm = pcm16(f); A, M, fix, look = [], [], [], []
    for n, b in enumerate(marks):
        base = [len(A)]
        for w in b['w']: A += w; base.append(len(A))
        M += [(base[q['step']] + q['i'], J['boards'][n]['a'][k][0], n + 1) for k, q in enumerate(b['m'])]
    W, still = again(A, listen(pcm), pcm); B, T = heard(W, A); share = 1 - sum(len(h[4]) for h in lost(A, B)) / len(A)
    for i, j, u, v, gone in still:
        t = f'{T[min(u, len(T) - 1)][0]:.0f} s: "{" ".join(A[max(0, i - 4):j + 3])}" was heard as "{" ".join(B[max(0, u - 4):v + 3])}"'
        hard = len(gone) >= 3 or v == u; (fix if hard else look).append(t); bad |= {own[k] for k in gone} if hard else set()
    for i, j, what, s, e in twice(A, W, pcm): fix.append(f'{s:.0f} s: "{what}" is said twice, or is not in the text'); bad |= {own[x] for x in (i, j) if 0 <= x < len(own)}
    if share < .95: fix.append(f'only {share * 100:.0f}% of the words were heard')
    at = {}
    for g in difflib.SequenceMatcher(None, [r.same(x) for x in A], [r.same(x) for x in B], autojunk=False).get_matching_blocks():
        for i in range(g.size): at[g.a + i] = T[g.b + i]
    # a listener puts the silence before a word into the word: the pen is on time when it begins between the word's start and its end
    off = [(t - at[i][0], at[i][1] - at[i][0], A[i], n, t) for i, t, n in M if i in at]; late = 0
    how = lambda o, long: 0 if -.15 <= o <= long else o - long if o > 0 else o
    for o, long, w, n, t in off:
        x = how(o, long)
        if abs(x) > .45:        # listened to closely, for a listener's times drift
            a = max(0, t - 4); near = [(y + a, z + a) for b, (y, z) in zip(*heard(listen(pcm[int(a * 16000):int((t + 4) * 16000)]), A)) if like(w, b)]; x = min([x] + [how(t - y, z - y) for y, z in near], key=abs)
        late = max(late, x)
        if x > .6: fix.append(f'board {n}: the pen is {x:.1f} s behind "{w}" at {t:.0f} s')
        elif abs(x) > .45: look.append(f'board {n}: the pen is {abs(x):.1f} s {"behind" if x > 0 else "before"} "{w}" at {t:.0f} s')
    if len(off) < len(M) * .85: fix.append(f'only {len(off)} of {len(M)} marks could be held against her words')
    q = np.sqrt((pcm[:len(pcm) // 1600 * 1600].reshape(-1, 1600) ** 2).mean(1)); run = most = where = 0
    for i, x in enumerate(q[:-14]):
        run = run + 1 if x < .003 else 0
        if run > most: most, where = run, i
    if most > 60: fix.append(f'{most / 10:.1f} s of silence at {(where - most) / 10:.0f} s')
    elif most > 35: look.append(f'{most / 10:.1f} s of silence at {(where - most) / 10:.0f} s')
    o = {'sign': J['sign'], 'bytes': os.path.getsize(f), 'secs': round(J['end']), 'heard': round(share, 3), 'marks': len(M), 'late': round(late, 2), 'fix': fix, 'look': look}; json.dump(o, open(f'{d}/{p}.report.json', 'w'), indent=1, ensure_ascii=False)
    print(f'{p}: {o["secs"]} s, {share * 100:.1f}% of the words heard, the pen at most {late:.2f} s behind: {"PASSED" if not fix else "NOT YET"}', *['   FIX   ' + x for x in fix], *['   LOOK  ' + x for x in look], sep='\n', flush=True); return not fix, bad

def silences(d, p):
    """where she is silent and watches what moves (shows.mjs): [[word of the class, seconds]]"""
    if not os.path.exists(f'{d}/{p}.show.json'): return []
    o = subprocess.run(['node', f'{r.ROOT}/tools/voice/shows.mjs', 'holds', d, p], capture_output=True, text=True)
    if o.returncode: sys.exit(f'{p}.show.json: {o.stderr}')
    return json.loads(o.stdout)
def finished(d, p, sign):
    f = lambda x: f'{d}/{p}.{x}'
    if not all(os.path.exists(f(x)) for x in ('ogg', 'take.json', 'report.json')): return False
    o = r.load(f('report.json')); return o['sign'] == sign and r.load(f('take.json')).get('hold', []) == silences(d, p) and o['bytes'] == os.path.getsize(f('ogg')) and not o['fix'] and r.load(f('take.json'))['sign'] == sign
talk = lambda T, p: hash_(json.dumps([[t['style'], t['text']] for t in T[p]['turns']]))      # what is drawn may change without a new recording, what is said may not
def said(les, work, parts, T):
    """says these parts in one request, but for what is said already"""
    n = '+'.join(parts); q = f'{work}/{n}.req.json'
    if os.path.exists(q) and os.path.exists(f'{work}/{n}.wav') and r.load(q).get('said') == {p: talk(T, p) for p in parts}: return n
    for x in ('words.json',): os.path.exists(f'{work}/{n}.{x}') and os.remove(f'{work}/{n}.{x}')
    try: r.say(les, work, parts)
    except SystemExit as e:
        t = str(e); print('The voice said no:', t[:400]); sys.exit(3 if t.startswith('429') else 1)
    r.save({**r.load(q), 'said': {p: talk(T, p) for p in parts}}, q); return n
def check(les, parts): return subprocess.run(['node', f'{r.ROOT}/tools/check_class.mjs', les, *parts], capture_output=True, text=True).stdout

def record(les, work, parts, only_words=False):
    les = os.path.abspath(les); os.makedirs(work, exist_ok=True); T = r.node('say', les); parts = parts or list(T); parts = [p for p in parts if only_words or not finished(les, p, T[p]['sign'])]
    if not parts: print('all of it is finished'); return 0
    o = subprocess.run(['node', '--input-type=module', '-e', f"import {{checkWords}} from '{r.ROOT}/tools/check_class.mjs';import {{lessonOf}} from '{r.ROOT}/tools/voice/from.mjs';const L=await lessonOf(process.argv[1]);console.log(JSON.stringify(process.argv.slice(2).map(p=>[p,checkWords(L[p])])))", les, *parts], capture_output=True, text=True, check=True).stdout; bad = 0
    for p, c in json.loads(o):
        print(f'{p}: {c["n"]}'); [print('   FIX   ' + x) for x in c['fix']]; [print('   LOOK  ' + x) for x in c['look']]; bad += len(c['fix'])
    if bad: return 1
    for p in parts:
        if os.path.exists(f'{les}/{p}.show.json'):
            o = subprocess.run(['node', f'{r.ROOT}/tools/voice/shows.mjs', 'told', les, p], capture_output=True, text=True); print(o.stdout); 
            if o.returncode: return 1
    import needs; b = needs.needs(les, work); b = [x for x in b if x.split(':')[0].split(' ')[0] in parts]
    if b: print('\n'.join('   FIX   ' + x for x in b)); return 1
    if only_words: print('the words are fit to be recorded'); return 0
    # parts together in one request, as many as it takes well
    G, size = [], 0
    for p in parts:
        n = sum(len(t['words']) for t in T[p]['turns'])
        if not G or size + n > MOST: G.append([]); size = 0
        G[-1].append(p); size += n
    old = [q for q in (r.load(f) for f in sorted(glob.glob(f'{work}/*.req.json'))) if len(q['parts']) and all(p in T and q.get('said', {}).get(p) == talk(T, p) for p in q['parts'])]; have = {p: q['parts'] for q in old for p in q['parts']}
    G = [list(x) for x in dict.fromkeys(tuple(have.get(p, g)) for g in G for p in g)]; G = [[p for p in g if p not in have or have[p] == g] for g in G]; G = [g for g in G if g]
    names, fixes = [], []; W = f'{work}/w'; os.makedirs(W, exist_ok=True); r.save(r.load(f'{work}/needs.json'), f'{W}/needs.json'); missing = {}
    for g in G:
        n = said(les, work, g, T); names.append(n); turns = [t for p in g for t in T[p]['turns']]; bad = hear(turns, work, n); print(f'{n}: {len(bad)} of {len(turns)} sentences must be said again', flush=True)
        for k, why in bad.items(): print(f'   {why}  |  {turns[k]["text"][:90]}'); missing[turns[k]['text']] = turns[k]
    def mend(missing, most):
        """what was not heard is said again, all of it in one request → what is still wrong"""
        for i in range(most):
            if not missing: break
            turns = list(missing.values()); key = 'fix' + str(hash_(''.join(t['text'] for t in turns)) % 10**8) + 'abcdef'[len(fixes)]; r.save({key: {'sign': key, 'turns': turns}}, f'{W}/{key}.json')
            said(f'{W}/{key}.json', W, [key], {key: {'turns': turns}}); bad = hear(turns, W, key); print(f'said again: {len(turns)} sentences, {len(bad)} still not right', flush=True)
            for k, why in bad.items(): print(f'   {why}  |  {turns[k]["text"][:90]}')
            fixes.append((key, {t['text'] for k, t in enumerate(turns) if k not in bad})); missing = {turns[k]['text']: turns[k] for k in bad}
        return missing
    def finish(p):
        weave(les, work, W, names, fixes, p, T); r.cut(les, W, [p]); J = r.load(f'{les}/{p}.take.json'); J['hold'] = silences(les, p); r.save(J, f'{les}/{p}.take.json'); return report(les, p, r.node('marks', les)[p])
    missing = mend(missing, 3); ok = True; late = {}; todo = [p for g in G for p in g if p in parts]
    for p in todo:
        if any(t['text'] in missing for t in T[p]['turns']): print(f'{p}: a sentence was wrong three times. Say it in other words, then record again'); ok = False; continue
        good, bad = finish(p)
        if bad: late[p] = {T[p]['turns'][k]['text']: T[p]['turns'][k] for k in bad}
        elif not good: ok = False
    # a word that is only missed in the finished sound: said again once more, and that part made anew
    if late:
        still = mend({k: t for l in late.values() for k, t in l.items()}, 2)
        for p in late: ok = (not any(k in still for k in late[p]) and finish(p)[0]) and ok
    return 0 if ok else 1
def hash_(t):
    h = 7
    for c in t: h = (h * 31 + ord(c)) & 0xffffffff
    return h
def weave(les, work, W, names, fixes, p, T):
    """one part out of the recordings: every sentence from where it was said well"""
    P, out, x, sr = [], [], 0, 24000; lay = {}; hold = dict(map(tuple, silences(les, p))); said = 0
    def group(w, n, src): 
        if n not in lay:
            A, own, at, onset, _, a, s, e, quiet = r.lay(src, w, n.split('+')); S = r.node('say', src); level = np.sqrt((a[np.abs(a) > 300] ** 2).mean()) or 1; at0 = [i for i, o in enumerate(own) if not i or own[i - 1] != o]; on = [max(0, onset(i) - .06) for i in at0]; lay[n] = {}
            for k, i in enumerate(at0): j = at0[k + 1] if k + 1 < len(at0) else len(A); u, v = on[k], on[k + 1] if k + 1 < len(on) else len(a) / s; lay[n].setdefault((own[i][0], S[own[i][0]]['turns'][own[i][1]]['text']), (a[int(u * s):int(v * s)] * (2900 / level), [[max(0, at[q][0] - u), max(0, at[q][1] - u), A[q]] for q in range(i, j)], s))
        return lay[n]
    for t in T[p]['turns']:
        k = next((k for k, good in reversed(fixes) if t['text'] in good), None); n = next(n for n in names if p in n.split('+'))
        z, ws, sr = group(W, k, f'{W}/{k}.json')[(k, t['text'])] if k else group(work, n, les)[(p, t['text'])]
        z = z.copy(); f = int(sr * .012); z[:f] *= np.linspace(0, 1, f); z[-f:] *= np.linspace(1, 0, f)
        for i in range(len(ws)):        # the silence goes in at the quietest moment before the word
            g = hold.get(said + i)
            if not g: continue
            lo, hi = max(0, ws[i - 1][1] - .06) if i else 0, ws[i][0] + .04; q = int(lo * sr); e = z[q:max(q + sr // 50, int(hi * sr))]; w = sr // 100; k = q + (int(np.argmin([np.abs(e[u:u + w]).mean() for u in range(0, max(1, len(e) - w), w // 2)])) * (w // 2) if i else 0); z = np.concatenate([z[:k], np.zeros(int(g * sr), z.dtype), z[k:]]); ws = [[b + g, c + g, t2] if n >= i else [b, min(c, k / sr), t2] for n, (b, c, t2) in enumerate(ws)]
        said += len(ws); P.append(z); out += [[round(b + x, 3), round(c + x, 3), w] for b, c, w in ws]; x += len(z) / sr
    r.write(np.concatenate(P), sr, f'{W}/{p}.wav'); r.save(out, f'{W}/{p}.words.json'); r.save({'parts': [p], 'sign': {p: T[p]['sign']}}, f'{W}/{p}.req.json')

def status(classes, topics):
    n = [0, 0, 0]
    for f in sorted(glob.glob(f'{topics}/*/plan.json')):
        d = os.path.dirname(f); t = os.path.basename(d); parts = [os.path.basename(x)[:-5] for x in sorted(glob.glob(f'{d}/parts/*.json'))] or [p['id'] for p in r.load(f).get('parts', [])]; c = f'{classes}/{t}'; T = r.node('say', c) if glob.glob(f'{c}/*.json') else {}
        S = ['finished' if p in T and finished(c, p, T[p]['sign']) else 'written' if p in T else 'to write' for p in parts]; n = [n[0] + len(parts), n[1] + sum(s != 'to write' for s in S), n[2] + S.count('finished')]; print(f'{t}: {S.count("finished")} of {len(parts)} finished' + ''.join(f'; {k}: ' + ' '.join(p for p, s in zip(parts, S) if s == k) for k in ('written', 'to write') if k in S))
    print(f'{n[0]} parts, {n[1]} written, {n[2]} finished')

if __name__ == '__main__':
    cmd, a, *rest = sys.argv[1:]
    if cmd == 'status': status(a, *rest)
    elif cmd == 'listen': T = r.node('marks', a); sys.exit(0 if all([report(a, p, T[p])[0] for p in rest or [p for p in T if os.path.exists(f'{a}/{p}.ogg')]]) else 1)
    else: sys.exit(record(a, rest[0], rest[1:], cmd == 'words'))
