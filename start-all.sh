#!/bin/bash
set -e

cd /home/jav/apps/codecrypto/exscrow-p2p/SC

# Start anvil in background
pkill -f anvil 2>/dev/null || true
anvil --host 0.0.0.0 --port 8545 &
ANVIL_PID=$!
sleep 3

# Deploy contracts
npx hardhat run scripts/deploy-all.js

# Mint tokens to users
npx hardhat run scripts/setup-p2p.js

# Check P2P contract
npx hardhat run scripts/check-p2p.js

echo "Done! Press Ctrl+C to stop"
wait $ANVIL_PID