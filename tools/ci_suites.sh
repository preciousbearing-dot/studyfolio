#!/usr/bin/env bash
# One quarter of the browser suites (1 to 4), so that four machines share them. Every suite must stand in exactly one
# line, or this stops at once; the quarters take about as long as each other (run 134's times).
# Every suite of a quarter runs, so one CI run shows every failure; it fails if any did.
set -u
cd "$(dirname "$0")/.."
all=$(sed -n 's/^  [1-4]) L="\(.*\)" ;;$/\1/p' tools/ci_suites.sh | tr ' ' '\n' | sort)
is=$(ls tests/test_*.py | sed 's#tests/test_\(.*\)\.py#\1#' | grep -vx handoff | sort)   # test_handoff is about pushing, not the app
[ "$all" = "$is" ] || { echo "::error::tools/ci_suites.sh and tests/ do not hold the same suites:"; diff <(echo "$all") <(echo "$is"); exit 2; }
case "${1:?which quarter, 1 to 4}" in
  1) L="again at classes cons ink lesson lines notes num pill safe solid topics wrap write" ;;
  2) L="ai app bear chart exercise files guide land look paper pdf rough save setkit shell spec toolset work" ;;
  3) L="board check circ colours keys names nb2 pages phone question refs shapes skin snap words" ;;
  4) L="amani calc draw exam graph home lab maths nline pagenav select starters stress study tables venn" ;;
  *) echo "1 to 4"; exit 2 ;;
esac
fail=0
run() { echo "::group::tests/test_$1.py ${2:-}"; python3 "tests/test_$1.py" ${2:-} || { echo "::error::tests/test_$1.py ${2:-} failed"; fail=1; }; echo "::endgroup::"; }
for t in $L; do
  run "$t"
  # the notebook as it was must stay as fast as the new look
  [ "$t" = stress ] && run stress old
done
exit $fail
