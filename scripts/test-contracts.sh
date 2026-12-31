#!/bin/sh
# Contract tests on local forks of X Layer. The public RPC is the slow part, so tests are spread
# over five forks, each with two groups that use their own accounts and launchpad.
dir=$(mktemp -d)
export SHARED_NODE=1
nodes=""
pids=""
trap 'kill $nodes 2>/dev/null' EXIT
group=0
run() {
  GROUP=$group PORT=$port node --no-warnings --experimental-strip-types --test-name-pattern="$1" tests/fork/launchpad.test.ts > "$dir/$group" 2>&1 &
  pids="$pids $!"
  group=$((group + 1))
}
fork() {
  port=$1
  "${ANVIL:-node_modules/@foundry-rs/anvil-linux-amd64/bin/anvil}" --fork-url "${RPC_URL:-https://rpc.xlayer.tech}" --port "$port" --accounts 40 --silent &
  nodes="$nodes $!"
  run "$2"
  run "$3"
}
fork 8601 'opening price|first buy lands|native coin|minimum output' 'USDT pair|WOKB pair'
fork 8602 'fee 1%|fee 2%|fee 3%|first buy pays' 'USDC pair|xBTC pair'
fork 8603 'never leaves|outsiders|invalid|metadata' 'USDG pair|xETH pair'
fork 8604 'exact output|nobody else' 'fee 5%|fee 10%|listing|closing a pair'
fork 8605 'USDe pair' 'xSOL pair'
status=0
for p in $pids; do wait "$p" || status=1; done
grep -hE -A2 '^(ok|not ok)|gas|error:' "$dir"/* | grep -vE '^(--|  ---|  duration|  type|#)'
exit $status
