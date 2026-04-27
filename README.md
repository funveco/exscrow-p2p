# Exscrow P2P - P2P Token Exchange with Escrow

A decentralized P2P token exchange built on Ethereum with an integrated token request and approval system.

## Features

- **P2P Exchange**: Create and fill token exchange offers directly between users
- **Token Requests**: Request tokens from the admin (who can mint)
- **Admin Dashboard**: Approve token requests
- **Dashboard**: View your token balances across all accounts

## Tech Stack

- **Smart Contracts**: Solidity (Hardhat + Foundry)
- **Frontend**: Next.js 14, React, TailwindCSS, Ethers.js
- **Blockchain**: Anvil (local dev network) / Ethereum

## Project Structure

```
exscrow-p2p/
├── SC/                    # Smart Contracts
│   ├── src/
│   │   ├── Token20.sol   # ERC20 token with minter
│   │   ├── P2PExchange.sol  # P2P exchange
│   │   └── Escrow.sol    # Token requests
│   └── deploy-full.js    # Deployment script
│
├── APP-web-exscrow-p2p/   # Next.js Web App
│   ├── src/app/
│   │   ├── exchange/    # P2P Exchange UI
│   │   ├── dashboard/    # Balance dashboard
│   │   ├── request/     # Token request UI
│   │   └── admin/       # Admin approval UI
│   └── .env.local      # Environment config
│
└── README.md
```

## Quick Start

### Prerequisites

- Node.js 18+
- Foundry (for Anvil)
- MetaMask browser extension

### 1. Start Anvil

```bash
cd SC
anvil --host 0.0.0.0 --port 8545 --chain-id 31337
```

### 2. Deploy Contracts

```bash
cd SC
npx hardhat run deploy-full.js --network localhost
npx hardhat run transfer-users.js --network localhost
```

### 3. Start Web App

```bash
cd APP-web-exscrow-p2p
npm run dev
```

### 4. Configure MetaMask

1. Add Custom Network:
   - Network Name: Local Exscrow
   - RPC URL: http://localhost:8545
   - Chain ID: 31337
   - Currency: ETH

2. Import tokens:
   - TSDT: 0x5FbDB2315678afecb367f032d93F642f64180aa3
   - TEUR: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512

### 5. Use the App

Open http://localhost:3000 and connect your MetaMask wallet.

## User Accounts

| User | Address | Private Key |
|------|---------|-------------|
| User1 | 0x90F79bf6EB2c4f870365E785982E1f101E93b906 | 0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6 |
| User2 | 0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65 | 0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a |

## Contract Addresses

- TSDT Token: 0x5FbDB2315678afecb367f032d93F642f64180aa3
- TEUR Token: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
- P2P Exchange: 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0
- Escrow: 0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9

## How It Works

### P2P Exchange

1. User1 creates an offer (e.g., 100 TSDT for 100 TEUR)
   - MetaMask prompts to approve tokens → Sign
2. User2 sees the offer in Browse tab
3. User2 accepts the offer
   - MetaMask prompts to approve wanted tokens → Sign
4. Tokens are swapped automatically

### Token Requests

1. User requests tokens (e.g., 500 TSDT)
2. Admin approves the request in /admin
3. Tokens are minted directly to user's wallet

## Development

### Smart Contracts

```bash
# Compile
npx hardhat compile

# Deploy
npx hardhat run deploy-full.js --network localhost
```

### Frontend

```bash
cd APP-web-exscrow-p2p
npm run dev
```

## License

MIT