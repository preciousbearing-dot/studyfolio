#!/usr/bin/env bash
# Everything the classes need (docs/classes/kit/CLASS.md), at the start of a session. Run from anywhere; does nothing twice.
set -u; cd "$(dirname "$0")/../.."; bad=0; say() { echo "MISSING: $1"; bad=1; }
command -v ffmpeg >/dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg) >/dev/null 2>&1
python3 -c 'import numpy, faster_whisper, playwright' 2>/dev/null || pip install -q numpy faster-whisper playwright==1.66.0 pillow 2>&1 | tail -2
. tools/pw_env.sh >/dev/null 2>&1
now=$(git log -1 --format=%H -- src engine shell conduit); [ "$(cat build/www.at 2>/dev/null)" = "$now" ] && [ -f build/www/js/board.js ] || { bash tools/ci_web.sh > /tmp/klass_web.txt 2>&1 && echo "$now" > build/www.at; } || { tail -5 /tmp/klass_web.txt; say 'the page could not be built'; }
command -v ffmpeg >/dev/null || say 'ffmpeg'
python3 -c 'import numpy, faster_whisper, playwright' 2>/dev/null || say 'numpy, faster-whisper or playwright'
python3 -c "from faster_whisper import WhisperModel; WhisperModel('small.en', compute_type='int8')" >/dev/null 2>&1 || say 'the listening model (it is fetched from huggingface.co)'
[ -n "${GEMINI_API_KEY2:-}" ] || say 'the environment variable GEMINI_API_KEY2 (the environment called Default has it)'
python3 tools/voice/test_klass.py > /tmp/klass_test.txt 2>&1 || { grep -v '^ok' /tmp/klass_test.txt; say 'the ear of the kit (tools/voice/test_klass.py): record nothing'; }
if [ $bad = 0 ]; then W=$(mktemp -d); python3 tools/voice/needs.py basic "$W" || bad=1; rm -rf "$W"; fi
[ $bad = 0 ] && echo READY || { echo 'NOT READY'; exit 1; }
