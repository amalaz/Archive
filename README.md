# DeFi Developer Take-Home Assignment

This project implements a TWAP (Time Weighted Average Price) execution strategy for Raydium CPMM and a prototype Concentrated Liquidity Market Maker (CLMM).

## Project Structure

```
amirali_attachment/
├── Task1/                    # TWAP Execution Strategy
│   ├── src/
│   │   ├── twap_executor.ts
│   │   ├── raydium_client.ts
│   │   └── utils.ts
│   ├── tests/
│   ├── package.json
│   └── README.md
├── Task2/                    # CLMM Prototype
│   ├── src/
│   │   ├── clmm.ts
│   │   ├── liquidity_manager.ts
│   │   └── math_utils.ts
│   ├── tests/
│   ├── package.json
│   └── README.md
└── README.md                 # This file
```

## Task 1 - TWAP Execution Strategy

A sophisticated TWAP execution system for Raydium CPMM pools with SOL as quote asset.

### Features

- ✅ Time-weighted average price execution
- ✅ Configurable intervals with randomization
- ✅ Amount randomization (bonus feature)
- ✅ SOL quote asset support
- ✅ Comprehensive error handling
- ✅ Real-time monitoring and logging

### Quick Start

```bash
cd Task1
npm install
npm run build
npm start
```

## Task 2 - CLMM Prototype

A prototype Concentrated Liquidity Market Maker inspired by Uniswap V3 / Raydium CLMM.

### Features

- ✅ Swap functionality (buy/sell)
- ✅ Add liquidity with custom ranges
- ✅ Remove liquidity
- ✅ Multiple position support
- ✅ LP fees calculation (bonus feature)
- ✅ Price impact calculations

### Quick Start

```bash
cd Task2
npm install
npm run build
npm start
```

## Requirements Met

### Task 1 Requirements

- [x] Input validation for all required parameters
- [x] TWAP execution with configurable intervals
- [x] Percentage randomization for intervals
- [x] Bonus: Amount randomization per trade
- [x] SOL quote asset support

### Task 2 Requirements

- [x] Core swap functionality
- [x] Add liquidity with range specification
- [x] Remove liquidity
- [x] Multiple positions handling
- [x] Core AMM mechanics
- [x] Bonus: LP fees implementation

## Technology Stack

- **Task 1**: TypeScript/Node.js with Solana Web3.js
- **Task 2**: TypeScript/Node.js with mathematical precision libraries
- **Testing**: Jest for comprehensive test coverage
- **Documentation**: Markdown with code examples

## Assumptions Made

### Task 1

1. Using Solana mainnet for Raydium integration
2. Assuming standard SPL token format
3. Gas fees calculated dynamically based on network conditions
4. Randomization uses cryptographically secure random generation

### Task 2

1. Simplified fee structure (0.3% standard, 1% for concentrated positions)
2. Price calculations use simplified constant product formula
3. Liquidity positions are discrete (no partial position management)
4. No slippage protection beyond basic price impact warnings

## Installation & Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- Solana CLI (for Task 1)
- Git

### Global Setup

```bash
# Clone the repository
git clone <repository-url>
cd amirali_attachment

# Install dependencies for both tasks
cd Task1 && npm install && cd ..
cd Task2 && npm install && cd ..
```

## Testing

Both tasks include comprehensive test suites:

```bash
# Test Task 1
cd Task1 && npm test

# Test Task 2
cd Task2 && npm test
```

## Performance Considerations

- **Task 1**: Optimized for minimal gas usage and efficient execution
- **Task 2**: Mathematical calculations optimized for precision and speed
- Both implementations include proper error handling and resource management
