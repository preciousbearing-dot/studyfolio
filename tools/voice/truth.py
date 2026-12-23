"""Listens to the finished sound again, knowing nothing of how it was made, and compares when a word is heard with when its mark begins.
  python3 tools/voice/truth.py <lesson> part ..."""
import difflib, json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import record as r
from faster_whisper import WhisperModel
les, *parts = sys.argv[1:]; m = WhisperModel('small.en', compute_type='int8', cpu_threads=int(os.environ.get('SF_THREADS', 2)))
B = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import {{boardsFor,bind,parse}} from '{r.ROOT}/engine/boards.js';const A=await boardsFor('{les}');console.log(JSON.stringify(Object.fromEntries(Object.entries(A).map(([k,b])=>[k,b.map(x=>({{w:x.s.map(s=>parse(s[0]).words),m:bind(x).marks}}))]))))"], capture_output=True, text=True, check=True).stdout)
for p in parts:
    f = f'{r.ROOT}/src/voice/{les}/{p}'; J = json.load(open(f + '.json')); pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f + '.ogg', '-ar', '16000', '-ac', '1', '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768
    seg, _ = m.transcribe(pcm, word_timestamps=True, condition_on_previous_text=False); H, T = [], []
    for s in seg:
        for w in s.words:
            q = r.norm(w.word)
            for i, x in enumerate(q): H.append(x); T.append((w.start + (w.end - w.start) * i / len(q), w.start + (w.end - w.start) * (i + 1) / len(q)))
    A, M = [], []
    for n, b in enumerate(B[p]):
        base = [len(A)]
        for w in b['w']: A += w; base.append(len(A))
        M += [(base[q['step']] + q['i'], J['boards'][n]['a'][k][0], n + 1) for k, q in enumerate(b['m'])]
    at = {}
    for g in difflib.SequenceMatcher(None, [r.same(x) for x in A], [r.same(x) for x in H], autojunk=False).get_matching_blocks():
        for i in range(g.size): at[g.a + i] = T[g.b + i]
    # a listener puts the silence before a word into the word: it is on time when the mark begins between its start and its end
    off = [(0 if at[i][0] - .15 <= t <= at[i][1] else t - at[i][0], A[i], n, t) for i, t, n in M if i in at]; far = [o for o in off if abs(o[0]) > 0.35]
    print(f'{p}: {len(off)} of {len(M)} marks heard, {sum(o[0] == 0 for o in off)} on their word, {len(far)} more than 0.35 s off; loudest {np.abs(pcm).max():.2f}', [(round(o[0], 2), o[1], o[2], o[3]) for o in far], flush=True)
