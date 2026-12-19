# Source this before the browser tests in a cloud session: . tools/pw_env.sh
# The pre-installed Chromium can have another build number than the pinned Playwright expects. This makes a folder of
# links named for the builds Playwright wants, pointing at the ones installed, and sets PLAYWRIGHT_BROWSERS_PATH to it.
_src=${PW_SRC:-/opt/pw-browsers}
_dst=${TMPDIR:-/tmp}/sf-pw-browsers
if [ -d "$_src" ]; then
  mkdir -p "$_dst"
  for f in "$_src"/*; do ln -sfn "$f" "$_dst/$(basename "$f")"; done
  _json=$(python3 -c "import playwright,os;print(os.path.join(os.path.dirname(playwright.__file__),'driver/package/browsers.json'))" 2>/dev/null)
  if [ -f "$_json" ]; then
    for name in chromium chromium-headless-shell; do
      want=$(python3 -c "import json,sys;print(next((b['revision'] for b in json.load(open(sys.argv[1]))['browsers'] if b['name']==sys.argv[2]),''))" "$_json" "$name")
      dir=$(echo "$name" | tr - _)
      have=$(ls -d "$_src/$dir"-[0-9]* 2>/dev/null | sort -V | tail -1)
      [ -n "$want" ] && [ -n "$have" ] && [ ! -e "$_dst/$dir-$want" ] && ln -sfn "$have" "$_dst/$dir-$want"
    done
  fi
  export PLAYWRIGHT_BROWSERS_PATH="$_dst"
fi
unset _src _dst _json
