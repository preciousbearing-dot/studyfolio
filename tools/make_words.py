#!/usr/bin/env python3
"""The words the ABC tab offers (engine/words.js): those our own lessons use (topics/*.json), the most used first, and a list of words of school that they
lack (tools/words_extra.txt). Run again after new topics are given out: python3 tools/make_words.py"""
import collections, glob, json, pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent; c = collections.Counter(); proper = collections.Counter()
def walk(x):
    if isinstance(x, dict):
        for k, v in x.items():
            if k not in ('source', 'url', 'id', 'part', 'kind'): walk(v)
    elif isinstance(x, list):
        for v in x: walk(v)
    elif isinstance(x, str) and x.count(' ') >= 3:
        for m in re.finditer(r"(?<![\w^/=+\-’'.])[A-Za-z]{3,}(?![\w^=+/])", x):
            w = m[0]; first = m.start() == 0 or x[max(0, m.start() - 2):m.start()].strip()[-1:] in ('.', ':', '?', '!', '')
            if w.isupper(): continue
            if w[0].isupper() and not first: proper[w] += 1
            else: c[w.lower()] += 1
for f in glob.glob(str(R / 'topics/*.json')):
    if not f.endswith('index.json'): walk(json.load(open(f)))
names = {w for w in proper if proper[w] > 2 * c[w.lower()]}; out = [w for w, n in c.most_common() if n >= 4 and w.capitalize() not in names]
extra = (R / 'tools/words_extra.txt').read_text().split(); have = set(out); out += [w for w in dict.fromkeys(extra) if w not in have]
(R / 'engine/words.js').write_text("/* The words the ABC tab offers, the most used first. Made by tools/make_words.py from our own lessons and tools/words_extra.txt; do not edit by hand. */\nexport const WORDS = '" + ' '.join(out) + "'.split(' ');\n")
print(len(out), 'words;', 'left out as names:', sorted(names)[:40])
