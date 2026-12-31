#!/bin/sh
# Contract tests on local X Layer forks, split over four nodes so they finish quickly.
run() { PORT=$1 node --no-warnings --experimental-strip-types --test-name-pattern="$2" tests/fork/launchpad.test.ts > "$3" 2>&1; }
dir=$(mktemp -d)
run 8601 'opening price|first buy lands|native coin|minimum output' "$dir/1" & a=$!
run 8602 'quoted amount|listing|first buy pays' "$dir/2" & b=$!
run 8603 'never leaves|outsiders|invalid|metadata' "$dir/3" & c=$!
run 8604 'exact output|nobody else' "$dir/4" & d=$!
status=0
for p in $a $b $c $d; do wait $p || status=1; done
grep -hE '^(ok|not ok)|gas|error:|vs' "$dir"/* | grep -v '# SKIP'
exit $status
