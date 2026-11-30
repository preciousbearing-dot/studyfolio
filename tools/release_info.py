"""Writes the version.json that installed apps read. Usage: release_info.py <build number> <apk> <out>"""
import json, os, pathlib, sys
info = json.load(open('version.json'))
info.update(code=int(sys.argv[1]), bytes=os.path.getsize(sys.argv[2]))
out = pathlib.Path(sys.argv[3]); out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(info))
