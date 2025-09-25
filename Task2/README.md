# Task 2: CLMM Prototype (Concentrated Liquidity Market Maker)

A sophisticated Concentrated Liquidity Market Maker prototype inspired by Uniswap V3 and Raydium CLMM mechanics. This implementation demonstrates core AMM mechanics with advanced position management and fee optimization.

## 🚀 Features

### Core Requirements ✅

- **Swap Functionality**: Buy/sell tokens with price impact calculations
- **Add Liquidity**: Specify custom price ranges and amounts
- **Remove Liquidity**: Withdraw liquidity and collect accumulated fees
- **Multiple Positions**: Handle multiple liquidity positions per user
- **Core AMM Mechanics**: Constant product formula with concentrated liquidity

### Bonus Features 🎯

- **LP Fees**: Comprehensive fee calculation and collection system
- **Advanced Position Management**: Multiple liquidity strategies
- **Portfolio Analysis**: Risk assessment and capital efficiency metrics
- **Auto-Rebalancing**: Intelligent position optimization
- **Price Impact Calculations**: Real-time slippage and impact analysis

## 📋 Requirements Met

| Requirement                       | Status | Implementation                                       |
| --------------------------------- | ------ | ---------------------------------------------------- |
| Swap (buy/sell)                   | ✅     | Full swap implementation with slippage protection    |
| Add liquidity with range & amount | ✅     | Custom price ranges with amount specification        |
| Remove liquidity                  | ✅     | Position-based liquidity removal with fee collection |
| Multiple positions handling       | ✅     | Position management with unique IDs                  |
| Core AMM mechanics                | ✅     | Constant product formula with concentrated liquidity |
| **Bonus**: LP fees                | ✅     | Fee calculation, distribution, and collection system |

## 🛠 Installation & Setup

### Prerequisites

- Node.js 18+
- npm or yarn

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
# Copy environment template (if needed)
cp .env.example .env

# Edit configuration
nano .env
```

## 🎯 Usage

### Command Line Interface

#### Run Demonstration

```bash
# Run full CLMM demonstration
npm start

# Run interactive CLI demo
npm start --interactive

# Show help
npm start --help
```

#### Interactive Commands

```bash
# Create a new pool
> create-pool SOL USDC 100 3000

# Add liquidity
> add-liquidity SOL USDC 10 1000 50 200

# Execute swap
> swap SOL USDC 1 95

# Remove liquidity
> remove-liquidity <positionId> <lpTokens>

# View pool statistics
> pool-stats SOL-USDC

# Analyze portfolio
> portfolio user1
```

### Programmatic Usage

```typescript
import { CLMM, LiquidityManager, LiquidityStrategy } from './src/index';
import { createToken, createPriceRange, parseDecimal } from './src/types';

// Create CLMM instance
const clmm = new CLMM(logger, {
  defaultFeeTier: 3000, // 0.3%
  maxPriceRange: parseDecimal(10),
  minLiquidity: parseDecimal(0.001),
});

// Create tokens
const SOL = createToken(
  'SOL',
  'Solana',
  9,
  'So11111111111111111111111111111111111111112'
);
const USDC = createToken(
  'USDC',
  'USD Coin',
  6,
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
);

// Create pool
const poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

// Add liquidity
const addResult = clmm.addLiquidity({
  tokenA: SOL,
  tokenB: USDC,
  amountA: parseDecimal(10), // 10 SOL
  amountB: parseDecimal(1000), // 1000 USDC
  priceRange: createPriceRange(50, 200), // $50 - $200 range
  provider: 'user1',
});

// Execute swap
const swapResult = clmm.swap({
  tokenIn: SOL,
  tokenOut: USDC,
  amountIn: parseDecimal(1), // 1 SOL
  minAmountOut: parseDecimal(95), // Min 95 USDC
  recipient: 'swapper',
});

// Advanced liquidity management
const liquidityManager = new LiquidityManager(clmm, logger);

const result = liquidityManager.addLiquidityWithStrategy(
  {
    tokenA: SOL,
    tokenB: USDC,
    amountA: parseDecimal(5),
    amountB: parseDecimal(500),
    priceRange: createPriceRange(95, 105),
    provider: 'user2',
  },
  {
    strategy: LiquidityStrategy.TIGHT_RANGE,
    rangePercentage: parseDecimal(0.1), // 10% range
  }
);
```

## 🔧 Core Components

### CLMM Class

The main Concentrated Liquidity Market Maker implementation:

```typescript
class CLMM {
  // Pool management
  createPool(tokenA, tokenB, initialPrice, feeTier): string;
  getPool(poolId): PoolState;
  getAllPools(): PoolState[];

  // Liquidity management
  addLiquidity(params): AddLiquidityResult;
  removeLiquidity(params): RemoveLiquidityResult;

  // Trading
  swap(params): SwapResult;

  // Position management
  getPosition(positionId): LiquidityPosition;
  getUserPositions(userAddress): LiquidityPosition[];

  // Analytics
  getPoolStats(poolId): PoolStats;
  collectFees(positionId): { tokenA; tokenB };
}
```

### LiquidityManager Class

Advanced position management and optimization:

```typescript
class LiquidityManager {
  // Strategy-based liquidity provision
  addLiquidityWithStrategy(params, options): { result; positionId };

  // Portfolio management
  analyzePortfolio(userAddress): PortfolioAnalysis;
  autoRebalance(userAddress): RebalanceRecommendation[];

  // Allocation optimization
  optimizeAllocation(tokenA, tokenB, amountA, amountB, strategy): Allocation[];

  // Fee optimization
  calculateOptimalFees(position): Decimal;
}
```

## 📊 Mathematical Foundations

### Constant Product Formula

The core AMM mechanism uses the constant product formula:

```
x * y = k
```

Where `x` and `y` are token reserves and `k` is the invariant.

### Concentrated Liquidity

Liquidity is provided within specific price ranges:

```typescript
// Price range definition
interface PriceRange {
  lower: Decimal;  // Lower price bound
  upper: Decimal;  // Upper price bound
}

// Liquidity calculation
L = sqrt(x * y) for price range [Pa, Pb]
```

### Fee Calculation

Fees are calculated as a percentage of trading volume:

```typescript
fee = amountIn * feeRate;
// Fee tiers: 0.01%, 0.05%, 0.3%, 1%
```

### Price Impact

Price impact measures the effect of a trade on the pool price:

```typescript
priceImpact = ((newPrice - oldPrice) / oldPrice) * 100;
```

## 🎯 Liquidity Strategies

### 1. Full Range Strategy

- **Description**: Provide liquidity across the entire price range
- **Use Case**: Passive income with maximum fee collection
- **Risk**: High impermanent loss potential

### 2. Tight Range Strategy

- **Description**: Concentrate liquidity around current price
- **Use Case**: Active trading with high capital efficiency
- **Risk**: Requires frequent rebalancing

### 3. Active Range Strategy

- **Description**: Multiple overlapping ranges around current price
- **Use Case**: Balanced approach with moderate risk
- **Risk**: Medium impermanent loss

### 4. Wide Range Strategy

- **Description**: Large price ranges for long-term positions
- **Use Case**: Long-term holding with fee generation
- **Risk**: Lower capital efficiency

## 📈 Analytics & Monitoring

### Pool Statistics

```typescript
interface PoolStats {
  volume24h: Decimal; // 24-hour trading volume
  fees24h: Decimal; // 24-hour fees collected
  activePositions: number; // Number of active positions
  liquidityDistribution: Array<{
    priceRange: PriceRange;
    liquidity: Decimal;
    percentage: Decimal;
  }>;
  averagePositionSize: Decimal; // Average position size
}
```

### Portfolio Analysis

```typescript
interface PortfolioAnalysis {
  totalValue: Decimal; // Total portfolio value
  totalFees: Decimal; // Total fees earned
  averageEfficiency: Decimal; // Average capital efficiency
  totalIL: Decimal; // Total impermanent loss
  activePositions: number; // Number of active positions
  riskScore: Decimal; // Risk assessment (0-100)
  diversificationScore: Decimal; // Diversification metric
}
```

### Rebalancing Recommendations

```typescript
interface RebalanceRecommendation {
  recommended: boolean; // Whether rebalancing is recommended
  currentEfficiency: Decimal; // Current capital efficiency
  potentialEfficiency: Decimal; // Potential efficiency after rebalance
  action: 'ADD' | 'REMOVE' | 'REBALANCE' | 'HOLD';
  newPriceRange?: PriceRange; // Suggested new range
  estimatedIL?: Decimal; // Estimated impermanent loss
}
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

### Test Categories

- **Pool Creation**: Tests pool initialization and validation
- **Liquidity Management**: Tests add/remove liquidity functionality
- **Swap Execution**: Tests trading mechanics and price calculations
- **Position Management**: Tests position tracking and updates
- **Fee Collection**: Tests fee calculation and distribution
- **Portfolio Analysis**: Tests analytics and optimization
- **Error Handling**: Tests error conditions and edge cases

### Example Test Scenarios

```typescript
describe('CLMM Core Functionality', () => {
  it('should create pools and manage liquidity');
  it('should execute swaps with proper price impact');
  it('should handle multiple positions correctly');
  it('should calculate and collect fees accurately');
  it('should provide portfolio analytics');
  it('should optimize position allocation');
});
```

## 🔒 Security & Validation

### Input Validation

- Amount validation (positive values)
- Price range validation (lower < upper)
- Pool existence checks
- Position ownership verification
- Slippage protection

### Error Handling

```typescript
enum CLMMError {
  INSUFFICIENT_LIQUIDITY = 'INSUFFICIENT_LIQUIDITY',
  INVALID_PRICE_RANGE = 'INVALID_PRICE_RANGE',
  POSITION_NOT_FOUND = 'POSITION_NOT_FOUND',
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  SLIPPAGE_EXCEEDED = 'SLIPPAGE_EXCEEDED',
  INVALID_AMOUNT = 'INVALID_AMOUNT',
  POOL_NOT_FOUND = 'POOL_NOT_FOUND',
  UNAUTHORIZED = 'UNAUTHORIZED',
}
```

## ⚡ Performance Optimizations

### Mathematical Precision

- High-precision decimal arithmetic using Decimal.js
- Optimized square root calculations
- Efficient price range calculations

### Memory Management

- Position caching and indexing
- Event log rotation (last 1000 events)
- Efficient data structures for pool management

### Computational Efficiency

- Lazy evaluation of complex calculations
- Caching of frequently accessed data
- Optimized iteration over positions

## 📝 Example Scenarios

### Scenario 1: DEX Pool Setup

```typescript
// Create SOL/USDC pool at $100
const poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

// Add initial liquidity
const result = clmm.addLiquidity({
  tokenA: SOL,
  tokenB: USDC,
  amountA: parseDecimal(1000), // 1000 SOL
  amountB: parseDecimal(100000), // 100,000 USDC
  priceRange: createPriceRange(50, 200),
  provider: 'initialLiquidityProvider',
});
```

### Scenario 2: Active Trading

```typescript
// Execute large swap with slippage protection
const swapResult = clmm.swap({
  tokenIn: SOL,
  tokenOut: USDC,
  amountIn: parseDecimal(50), // 50 SOL
  minAmountOut: parseDecimal(4900), // Min 4900 USDC (2% slippage)
  recipient: 'largeTrader',
});

console.log(`Received ${swapResult.amountOut} USDC`);
console.log(`Price impact: ${swapResult.priceImpact}%`);
```

### Scenario 3: Advanced Position Management

```typescript
// Create optimized position with strategy
const result = liquidityManager.addLiquidityWithStrategy(
  {
    tokenA: SOL,
    tokenB: USDC,
    amountA: parseDecimal(100),
    amountB: parseDecimal(10000),
    priceRange: createPriceRange(90, 110),
    provider: 'advancedTrader',
  },
  {
    strategy: LiquidityStrategy.ACTIVE_RANGE,
    rangePercentage: parseDecimal(0.2), // 20% range
    rebalanceThreshold: parseDecimal(0.15), // 15% threshold
    feeOptimization: true,
  }
);

// Monitor and rebalance
const recommendations = liquidityManager.autoRebalance('advancedTrader');
recommendations.forEach((rec) => {
  if (rec.recommended) {
    console.log(`Rebalance recommended: ${rec.action}`);
  }
});
```

### Planned Features

- [ ] **Multi-hop Swaps**: Route trades through multiple pools
- [ ] **Dynamic Fees**: Adaptive fee tiers based on volatility
- [ ] **Oracle Integration**: Price feeds for external validation
- [ ] **Governance**: Token-based protocol governance
- [ ] **Flash Loans**: Uncollateralized lending functionality
- [ ] **Limit Orders**: Time-based order execution
- [ ] **Cross-chain**: Multi-blockchain liquidity provision

### Advanced Analytics

- [ ] **Machine Learning**: Predictive position optimization
- [ ] **Risk Models**: Advanced risk assessment algorithms
- [ ] **Performance Metrics**: Detailed performance tracking
- [ ] **Backtesting**: Historical strategy validation

### Integration Features

- [ ] **API Endpoints**: RESTful API for external integration
- [ ] **WebSocket**: Real-time data streaming
- [ ] **SDK**: Developer-friendly SDK
- [ ] **Dashboard**: Web-based management interface

## 📞 Support & Documentation

### Getting Help

1. Check the test files for usage examples
2. Review the type definitions for API reference
3. Run the interactive demo to explore features
4. Check logs for detailed error information

### Common Issues

- **Insufficient Liquidity**: Ensure adequate liquidity in price range
- **Slippage Exceeded**: Adjust slippage tolerance or reduce trade size
- **Invalid Price Range**: Ensure current price is within specified range
- **Position Not Found**: Verify position ID and ownership
