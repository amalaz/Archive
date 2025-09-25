# Task 1: TWAP Execution Strategy for Raydium CPMM

A sophisticated Time Weighted Average Price (TWAP) execution system for trading on Raydium CPMM pools with SOL as the quote asset.

## 🚀 Features

### Core Requirements ✅

- **TWAP Execution**: Spreads trades over time to minimize market impact
- **Raydium CPMM Integration**: Direct integration with Raydium pools
- **SOL Quote Asset**: Full support for SOL as the quote asset
- **Interval Randomization**: Configurable randomization of execution intervals
- **Comprehensive Inputs**: All required parameters supported

### Bonus Features 🎯

- **Amount Randomization**: Randomizes trade amounts to avoid detection patterns
- **Slippage Protection**: Built-in slippage tolerance and protection
- **Real-time Monitoring**: Live execution status and statistics
- **Error Recovery**: Robust error handling with retry logic
- **Gas Optimization**: Efficient transaction batching and gas management

## 📋 Requirements Met

| Requirement                     | Status | Implementation                                  |
| ------------------------------- | ------ | ----------------------------------------------- |
| `private_key` input             | ✅     | Secure wallet initialization with validation    |
| `pool_address` input            | ✅     | Raydium pool address validation and integration |
| `amount` input                  | ✅     | SOL/token amount with proper decimal handling   |
| `time_period` input             | ✅     | Total execution duration in seconds             |
| `interval` input                | ✅     | Base interval between trades                    |
| `percentage_randomisation`      | ✅     | Interval randomization (±X%)                    |
| Trade execution every interval  | ✅     | Precise timing with randomization               |
| SOL quote asset support         | ✅     | Full SOL integration                            |
| **Bonus**: Amount randomization | ✅     | Configurable trade amount variation             |

## 🛠 Installation & Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- Solana CLI (for wallet management)

### Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Run tests
npm test
```

### Environment Setup

```bash
# Copy environment template
cp env.example .env

# Edit configuration
nano .env
```

Required environment variables:

```env
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
PRIVATE_KEY=your-private-key-here
POOL_ADDRESS=raydium-pool-address
```

## 🎯 Usage

### Command Line Interface

#### Basic Usage

```bash
# Buy 1 SOL worth of tokens over 1 hour with 1-minute intervals
npm start -- --private-key <key> --pool-address <pool> --amount 1

# Sell 100 tokens over 30 minutes with 30-second intervals
npm start -- --private-key <key> --pool-address <pool> --amount 100 \
  --direction sell --time-period 1800 --interval 30
```

#### Advanced Usage with Randomization

```bash
# High-frequency trading with randomization
npm start -- --private-key <key> --pool-address <pool> --amount 5 \
  --time-period 7200 --interval 120 --randomization 15 --amount-randomization 10

# Low-frequency trading with minimal randomization
npm start -- --private-key <key> --pool-address <pool> --amount 10 \
  --time-period 86400 --interval 3600 --randomization 5 --amount-randomization 2
```

### Programmatic Usage

```typescript
import { TWAPExecutor, TWAPConfig } from './src/index';
import winston from 'winston';

const config: TWAPConfig = {
  privateKey: 'your-private-key',
  poolAddress: 'So11111111111111111111111111111111111111112',
  amount: 1.0,
  timePeriod: 3600, // 1 hour
  interval: 60, // 1 minute
  percentageRandomization: 10, // 10% interval randomization
  amountRandomization: 5, // 5% amount randomization (bonus)
  direction: 'buy',
  slippageTolerance: 0.5,
};

const logger = winston.createLogger({
  /* logger config */
});
const executor = new TWAPExecutor(config, logger);

// Start execution
await executor.start();

// Monitor status
const status = executor.getStatus();
console.log(`Progress: ${status.tradesExecuted}/${status.totalTrades}`);

// Get final statistics
const stats = executor.getStats();
console.log(`Success Rate: ${stats.successRate}%`);
```

## 🔧 Configuration Options

### Required Parameters

- `privateKey`: Private key for trading wallet (64-88 character hex string)
- `poolAddress`: Raydium pool address (valid Solana public key)
- `amount`: Amount to trade (SOL for buys, tokens for sells)
- `timePeriod`: Total execution duration in seconds
- `interval`: Base interval between trades in seconds
- `percentageRandomization`: Interval randomization percentage (0-100)
- `direction`: Trading direction ('buy' or 'sell')

### Optional Parameters

- `amountRandomization`: Amount randomization percentage (0-50) - **Bonus Feature**
- `slippageTolerance`: Maximum slippage tolerance (default: 0.5%)

### Validation Rules

- `interval` must be less than `timePeriod`
- `percentageRandomization` must be between 0 and 100
- `amountRandomization` must be between 0 and 50
- `amount` must be positive
- Pool address must be valid Solana address
- Private key must be valid format

## 📊 Execution Flow

```mermaid
graph TD
    A[Start TWAP Execution] --> B[Validate Configuration]
    B --> C[Initialize Wallet]
    C --> D[Validate Pool & Liquidity]
    D --> E[Calculate Total Trades]
    E --> F[Execute First Trade]
    F --> G[Apply Interval Randomization]
    G --> H[Wait for Next Interval]
    H --> I{More Trades?}
    I -->|Yes| J[Calculate Amount Randomization]
    J --> K[Execute Next Trade]
    K --> L[Update Status]
    L --> G
    I -->|No| M[Complete Execution]
    M --> N[Generate Statistics]
```

## 🧪 Testing

### Run All Tests

```bash
npm test
```

### Run Tests with Coverage

```bash
npm run test:coverage
```

### Run Specific Test Suites

```bash
# Test TWAP executor
npm test -- twap_executor.test.ts

# Test utilities
npm test -- utils.test.ts
```

### Test Categories

- **Configuration Validation**: Tests all input validation rules
- **Status Management**: Tests execution status tracking
- **Trade Execution**: Tests trade execution and error handling
- **Statistics**: Tests calculation of execution statistics
- **Pool Integration**: Tests Raydium pool interaction

## 📈 Monitoring & Logging

### Real-time Status

```typescript
const status = executor.getStatus();
console.log({
  progress: `${status.tradesExecuted}/${status.totalTrades}`,
  amountTraded: status.amountTraded,
  remainingAmount: status.remainingAmount,
  averagePrice: status.averagePrice,
  status: status.status,
});
```

### Execution Statistics

```typescript
const stats = executor.getStats();
console.log({
  executionTime: stats.executionTime,
  successRate: stats.successRate,
  totalFees: stats.totalFees,
  averageTradeSize: stats.averageTradeSize,
  priceRange: `${stats.bestPrice} - ${stats.worstPrice}`,
});
```

### Log Files

- Console output with colored formatting
- File logging to `logs/twap-executor.log`
- Structured JSON logging for analysis
- Configurable log levels (debug, info, warn, error)

## 🔒 Security Features

- **Private Key Protection**: Secure handling of private keys
- **Input Validation**: Comprehensive validation of all inputs
- **Slippage Protection**: Built-in slippage tolerance
- **Error Recovery**: Graceful handling of network errors
- **Rate Limiting**: Prevents excessive API calls

## ⚡ Performance Optimizations

- **Connection Pooling**: Efficient RPC connection management
- **Transaction Batching**: Optimized transaction submission
- **Caching**: Pool information caching with TTL
- **Retry Logic**: Exponential backoff for failed requests
- **Memory Management**: Efficient memory usage for long-running executions

## 🚨 Error Handling

### Common Error Scenarios

- **Insufficient Liquidity**: Pool doesn't have enough liquidity
- **Network Issues**: RPC connection problems
- **Invalid Pool**: Pool address doesn't exist
- **Wallet Issues**: Invalid private key or insufficient funds
- **Slippage Exceeded**: Trade would exceed slippage tolerance

### Error Recovery

- Automatic retry with exponential backoff
- Graceful degradation for non-critical errors
- Detailed error logging for debugging
- Status updates for monitoring

## 📝 Example Scenarios

### Scenario 1: DCA Bot

```bash
# Daily DCA of $100 SOL over 24 hours
npm start -- --private-key <key> --pool-address <pool> --amount 100 \
  --time-period 86400 --interval 3600 --randomization 10 --direction buy
```

### Scenario 2: Arbitrage Execution

```bash
# Quick arbitrage over 10 minutes
npm start -- --private-key <key> --pool-address <pool> --amount 5 \
  --time-period 600 --interval 30 --randomization 5 --direction sell
```

### Scenario 3: Large Order Execution

```bash
# Large order over 6 hours with high randomization
npm start -- --private-key <key> --pool-address <pool> --amount 1000 \
  --time-period 21600 --interval 600 --randomization 20 --amount-randomization 15
```

For issues or questions:

1. Check the logs for detailed error information
2. Verify configuration parameters
3. Ensure sufficient liquidity in the target pool
4. Check network connectivity and RPC endpoint
