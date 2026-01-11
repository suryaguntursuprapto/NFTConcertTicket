# 🎵 ConcertTix - Blockchain NFT Ticketing System

A decentralized concert ticketing platform built on Ethereum Sepolia with NFT-based tickets and secondary marketplace.

## Features

- **Vendor Concert Creation**: Create concerts with multiple ticket categories, prices, and capacities
- **NFT Ticket Minting**: Each ticket is an ERC721 NFT with unique QR code and ownership proof
- **Secondary Marketplace**: Peer-to-peer ticket resale with 2.5% platform fee
- **Dynamic NFT Images**: QR codes update automatically when ownership changes
- **Blockchain Verification**: All transactions verified on Sepolia testnet

## Tech Stack

| Layer | Technology |
|-------|------------|
| Blockchain | Ethereum Sepolia Testnet |
| Smart Contracts | Solidity 0.8.20 with OpenZeppelin |
| Contract Framework | Truffle |
| Frontend | React.js + Vite |
| Web3 Library | ethers.js v6 |
| Backend | Express.js |
| IPFS Storage | Pinata |
| QR Generation | qrcode + canvas |

## Project Structure

```
SistemTicketBlockchain/
├── contracts/
│   ├── ConcertFactory.sol     # Factory for creating concerts
│   ├── ConcertTicket.sol      # ERC721 NFT ticket contract
│   └── TicketMarketplace.sol  # Secondary market trading
├── migrations/
│   └── 2_deploy_contracts.js  # Deployment script
├── backend/
│   ├── server.js              # Express API server
│   ├── routes/
│   │   └── metadata.js        # NFT metadata endpoints
│   └── services/
│       ├── pinata.js          # IPFS upload service
│       └── imageGen.js        # NFT image generator
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Main app with Web3 context
│   │   ├── pages/             # React pages
│   │   └── components/        # Reusable components
│   └── vite.config.js
├── truffle-config.js
└── .env
```

## Quick Start

### Prerequisites

- Node.js v18+
- MetaMask browser extension
- Sepolia ETH (from faucet)

### 1. Install Dependencies

```bash
# Root dependencies
npm install

# Backend dependencies
cd backend && npm install && cd ..

# Frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Configure Environment

Update `.env` file with your credentials:

```env
MNEMONIC="your wallet mnemonic"
INFURA_PROJECT_ID="your infura id"
PINATA_JWT="your pinata jwt token"
```

### 3. Deploy Contracts to Sepolia

```bash
npx truffle migrate --network sepolia
```

Save the deployed addresses and update `frontend/.env`:

```env
VITE_FACTORY_ADDRESS=0x...your_factory_address
VITE_MARKETPLACE_ADDRESS=0x...your_marketplace_address
```

### 4. Start Backend Server

```bash
cd backend
npm start
```

Server runs on http://localhost:3001

### 5. Start Frontend Development Server

```bash
cd frontend
npm run dev
```

App runs on http://localhost:3000

## Smart Contract Functions

### ConcertFactory

| Function | Description |
|----------|-------------|
| `createConcert(...)` | Deploy new concert contract |
| `getAllConcerts()` | Get all created concerts |
| `getVendorConcerts(address)` | Get concerts by vendor |

### ConcertTicket (ERC721)

| Function | Description |
|----------|-------------|
| `mintTicket(categoryId, buyer, tokenURI)` | Mint new ticket NFT |
| `getTicketInfo(tokenId)` | Get ticket details |
| `getCategoryInfo(categoryId)` | Get category details |
| `useTicket(tokenId)` | Mark ticket as used (vendor only) |
| `withdraw()` | Withdraw funds (vendor only) |

### TicketMarketplace

| Function | Description |
|----------|-------------|
| `listTicket(concert, tokenId, price)` | List ticket for sale |
| `cancelListing(listingId)` | Cancel listing |
| `buyTicket(listingId)` | Purchase listed ticket |
| `getActiveListings()` | Get all active listings |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/metadata/generate` | POST | Generate NFT metadata & image |
| `/api/metadata/update-owner` | POST | Update metadata on transfer |
| `/api/metadata/preview` | POST | Preview ticket image |

## User Flows

### For Vendors
1. Connect MetaMask wallet
2. Go to Vendor Dashboard
3. Create new concert with categories
4. Monitor sales and withdraw funds

### For Users
1. Connect MetaMask wallet
2. Browse concerts
3. Select category and buy ticket
4. View owned tickets in My Tickets
5. Optionally list for resale on Marketplace

### For Buyers (Secondary Market)
1. Browse Marketplace
2. Find desired ticket
3. Purchase (NFT transfers to your wallet)
4. Attend concert with your NFT ticket

## Getting Sepolia ETH

Use a faucet to get free Sepolia ETH:
- https://sepoliafaucet.com/
- https://www.alchemy.com/faucets/ethereum-sepolia

## License

MIT
