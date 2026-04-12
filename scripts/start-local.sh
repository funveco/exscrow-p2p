#!/usr/bin/env bash
# Start local dev environment for exscrow-p2p
# Usage: ./scripts/start-local.sh
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOGDIR=/tmp
HH_LOG="$LOGDIR/hhnode.log"
DEPLOY_OUT="$LOGDIR/deploy_out.txt"
MINT_OUT="$LOGDIR/mint_admin_out.txt"
NEXT_LOG="$LOGDIR/next-admin.log"

echo "Repo root: $REPO_ROOT"

# 1) Start Hardhat node if not listening on 8545
if ss -ltnp 2>/dev/null | grep -q ':8545'; then
  echo "Hardhat RPC already listening on 127.0.0.1:8545"
else
  echo "Starting Hardhat node... (logs: $HH_LOG)"
  cd "$REPO_ROOT/SC"
  nohup npx hardhat node --hostname 127.0.0.1 --port 8545 > "$HH_LOG" 2>&1 &
  sleep 1
  # wait until RPC responds
  echo -n "Waiting for RPC..."
  for i in {1..30}; do
    if curl -s -X POST --data '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}' http://127.0.0.1:8545 >/dev/null 2>&1; then
      echo " ok"
      break
    fi
    echo -n "."
    sleep 1
  done
  echo
fi

# 2) Deploy contracts
echo "Deploying contracts (Hardhat)..."
cd "$REPO_ROOT/SC"
npx hardhat run scripts/deploy-clean.js --network localhost | tee "$DEPLOY_OUT"

# Extract addresses for frontend
TSDT_ADDR=$(grep NEXT_PUBLIC_TSDT_ADDRESS "$DEPLOY_OUT" | head -n1 | cut -d'=' -f2 || true)
TEUR_ADDR=$(grep NEXT_PUBLIC_TEUR_ADDRESS "$DEPLOY_OUT" | head -n1 | cut -d'=' -f2 || true)
ESCROW_ADDR=$(grep NEXT_PUBLIC_ESCROW_ADDRESS "$DEPLOY_OUT" | head -n1 | cut -d'=' -f2 || true)

echo "Deployed addresses:\n TSDT=$TSDT_ADDR\n TEUR=$TEUR_ADDR\n ESCROW=$ESCROW_ADDR"

# 3) Update frontend .env.local
ENVFILE="$REPO_ROOT/APP-web-exscrow-p2p/.env.local"
if [ -f "$ENVFILE" ]; then
  echo "Updating frontend env: $ENVFILE"
  sed -i "s|^NEXT_PUBLIC_TSDT_ADDRESS=.*|NEXT_PUBLIC_TSDT_ADDRESS=$TSDT_ADDR|" "$ENVFILE" || true
  sed -i "s|^NEXT_PUBLIC_TEUR_ADDRESS=.*|NEXT_PUBLIC_TEUR_ADDRESS=$TEUR_ADDR|" "$ENVFILE" || true
  sed -i "s|^NEXT_PUBLIC_ESCROW_ADDRESS=.*|NEXT_PUBLIC_ESCROW_ADDRESS=$ESCROW_ADDR|" "$ENVFILE" || true
  sed -i "s|^NEXT_PUBLIC_ANVIL_RPC=.*|NEXT_PUBLIC_ANVIL_RPC=http://127.0.0.1:8545|" "$ENVFILE" || true
  sed -i "s|^NEXT_PUBLIC_CHAIN_ID=.*|NEXT_PUBLIC_CHAIN_ID=31337|" "$ENVFILE" || true
else
  echo "Warning: frontend env file not found at $ENVFILE"
fi

# 4) Start Admin UI (Next) on port 6001 if not running
cd "$REPO_ROOT/APP-web-exscrow-p2p"
if pgrep -f "next dev -p 6001" >/dev/null 2>&1; then
  echo "Admin UI already running (port 6001)."
else
  echo "Starting Admin UI (port 6001). Logs: $NEXT_LOG"
  nohup NEXT_PUBLIC_APP=admin PORT=6001 NEXT_PUBLIC_TSDT_ADDRESS=$TSDT_ADDR NEXT_PUBLIC_TEUR_ADDRESS=$TEUR_ADDR NEXT_PUBLIC_ESCROW_ADDRESS=$ESCROW_ADDR npm run dev:admin > "$NEXT_LOG" 2>&1 &
  sleep 2
fi

# 5) Mint to admin (idempotent: owner-only mint)
echo "Minting tokens to admin (1000 each)..."
cd "$REPO_ROOT/SC"
npx hardhat run scripts/mint-to-admin.js --network localhost | tee "$MINT_OUT" || true

# 6) Quick verification: check token contract code and admin balance via RPC
RPC=http://127.0.0.1:8545
ADMIN=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
function show_balance(){
  local token_addr="$1"
  local label="$2"
  echo "\nChecking $label at $token_addr"
  code=$(curl -s -X POST --data '{"jsonrpc":"2.0","method":"eth_getCode","params":["'"$token_addr"'","latest"],"id":1}' $RPC | jq -r .result || true)
  [ -z "$code" ] && code="0x"
  if [ "$code" = "0x" ]; then
    echo " No contract code at $token_addr"
    return
  fi
  pad_admin=$(printf "%064s" "${ADMIN#0x}" | sed 's/ /0/g')
  res_admin=$(curl -s -X POST --data '{"jsonrpc":"2.0","method":"eth_call","params":[{"to":"'"$token_addr"'","data":"0x70a08231'$pad_admin'"},"latest"],"id":1}' $RPC | jq -r .result || true)
  if [ -z "$res_admin" ] || [ "$res_admin" = "0x" ]; then
    echo " admin balance raw: 0"
  else
    n=$((16#${res_admin#0x}))
    # print human readable dividing by 1e18
    python3 - <<PY
n = $n
from decimal import Decimal
print(Decimal(n) / (Decimal(10) ** 18))
PY
  fi
}

[ -n "$TSDT_ADDR" ] && show_balance "$TSDT_ADDR" "TSDT"
[ -n "$TEUR_ADDR" ] && show_balance "$TEUR_ADDR" "TEUR"

echo "\nAll done. Logs:\n - Hardhat: $HH_LOG\n - Deploy output: $DEPLOY_OUT\n - Mint output: $MINT_OUT\n - Next admin log: $NEXT_LOG"

exit 0
