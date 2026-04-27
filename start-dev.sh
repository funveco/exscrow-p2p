#!/bin/bash
set -e

cd /home/jav/apps/codecrypto/exscrow-p2p/SC

echo "Starting anvil..."
anvil --host 0.0.0.0 --port 8545 &
ANVIL_PID=$!

cleanup() {
  echo "Stopping anvil..."
  kill $ANVIL_PID 2>/dev/null
}
trap cleanup EXIT

sleep 3

echo "Deploying contracts..."
npx hardhat run scripts/deploy-all.js

echo ""
echo "=== Verifying deployment ==="
P2P="0x5FC8d32690cc91D4c39d9d3abcBD16989F875707"
CODE_LEN=$(cast code $P2P --rpc-url http://127.0.0.1:8545 | wc -c)
echo "P2PExchange bytecode length: $CODE_LEN"

if [ "$CODE_LEN" -lt 100 ]; then
  echo "ERROR: P2PExchange not deployed correctly!"
  exit 1
fi

echo ""
echo "Setup tokens..."
npx hardhat run scripts/setup-p2p.js

echo ""
echo "=== DONE ==="
echo "Next.js: http://localhost:3000/exchange"

wait