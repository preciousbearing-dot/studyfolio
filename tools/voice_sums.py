#!/usr/bin/env python3
"""How long each of her recordings is, and what it adds up to (src/js/voices.js holds a fetched one against it).
Usage: tools/voice_sums.py <www/voice> [--lean]: --lean takes the sound itself out of the folder, for the app on the phone, which fetches it."""
import hashlib, json, pathlib, sys
d = pathlib.Path(sys.argv[1]); lean = '--lean' in sys.argv; f = {}
if lean:
    s = json.loads((d / 'sums.json').read_text()); assert len(s['files']) > 20, 'no sums'
    for p in d.glob('*/*.ogg'): p.unlink()
    s['here'] = False
else:
    for p in sorted(d.glob('*/*.ogg')): b = p.read_bytes(); f[f'{p.parent.name}/{p.stem}'] = [len(b), hashlib.sha256(b).hexdigest()]
    s = {'here': True, 'files': f}
(d / 'sums.json').write_text(json.dumps(s))
