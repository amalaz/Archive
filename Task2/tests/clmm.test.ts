import { CLMM } from '../src/clmm';
import { LiquidityManager, LiquidityStrategy } from '../src/liquidity_manager';
import {
  Token,
  createToken,
  createPriceRange,
  CLMMError,
  CLMMException,
} from '../src/types';
import { parseDecimal } from '../src/math_utils';
import winston from 'winston';

// Mock winston logger
const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
} as unknown as winston.Logger;

describe('CLMM', () => {
  let clmm: CLMM;
  let SOL: Token;
  let USDC: Token;

  beforeEach(() => {
    clmm = new CLMM(mockLogger);
    SOL = createToken(
      'SOL',
      'Solana',
      9,
      'So11111111111111111111111111111111111111112'
    );
    USDC = createToken(
      'USDC',
      'USD Coin',
      6,
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
    );
  });

  describe('Pool Creation', () => {
    it('should create a new pool', () => {
      const poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

      expect(poolId).toBe('SOL-USDC');

      const pool = clmm.getPool(poolId);
      expect(pool.tokenA.symbol).toBe('SOL');
      expect(pool.tokenB.symbol).toBe('USDC');
      expect(pool.currentPrice.toNumber()).toBe(100);
      expect(pool.feeTier).toBe(3000);
    });

    it('should throw error when creating duplicate pool', () => {
      clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

      expect(() => {
        clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
      }).toThrow(CLMMException);
    });

    it('should get all pools', () => {
      const poolId1 = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
      const ETH = createToken(
        'ETH',
        'Ethereum',
        18,
        '0x1234567890123456789012345678901234567890'
      );
      const poolId2 = clmm.createPool(SOL, ETH, parseDecimal(0.01), 500);

      const pools = clmm.getAllPools();
      expect(pools).toHaveLength(2);
    });

    it('should throw error when getting non-existent pool', () => {
      expect(() => {
        clmm.getPool('NON-EXISTENT');
      }).toThrow(CLMMException);
    });
  });

  describe('Add Liquidity', () => {
    let poolId: string;

    beforeEach(() => {
      poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should add liquidity successfully', () => {
      const result = clmm.addLiquidity({
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(10),
        amountB: parseDecimal(1000),
        priceRange: createPriceRange(50, 200),
        provider: 'user1',
      });

      expect(result.positionId).toBeDefined();
      expect(result.actualAmountA.toNumber()).toBe(10);
      expect(result.actualAmountB.toNumber()).toBe(1000);
      expect(result.lpTokens.gt(0)).toBe(true);

      const position = clmm.getPosition(result.positionId);
      expect(position).toBeDefined();
      expect(position?.amountA.toNumber()).toBe(10);
      expect(position?.amountB.toNumber()).toBe(1000);
    });

    it('should throw error for invalid amounts', () => {
      expect(() => {
        clmm.addLiquidity({
          tokenA: SOL,
          tokenB: USDC,
          amountA: parseDecimal(-1),
          amountB: parseDecimal(1000),
          priceRange: createPriceRange(50, 200),
          provider: 'user1',
        });
      }).toThrow(CLMMException);
    });

    it('should throw error for invalid price range', () => {
      expect(() => {
        clmm.addLiquidity({
          tokenA: SOL,
          tokenB: USDC,
          amountA: parseDecimal(10),
          amountB: parseDecimal(1000),
          priceRange: createPriceRange(200, 50), // Invalid: lower > upper
          provider: 'user1',
        });
      }).toThrow(CLMMException);
    });

    it('should throw error when current price is outside range', () => {
      expect(() => {
        clmm.addLiquidity({
          tokenA: SOL,
          tokenB: USDC,
          amountA: parseDecimal(10),
          amountB: parseDecimal(1000),
          priceRange: createPriceRange(10, 20), // Current price is 100
          provider: 'user1',
        });
      }).toThrow(CLMMException);
    });
  });

  describe('Remove Liquidity', () => {
    let poolId: string;
    let positionId: string;

    beforeEach(() => {
      poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

      const result = clmm.addLiquidity({
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(10),
        amountB: parseDecimal(1000),
        priceRange: createPriceRange(50, 200),
        provider: 'user1',
      });
      positionId = result.positionId;
    });

    it('should remove liquidity successfully', () => {
      const position = clmm.getPosition(positionId);
      const initialLpTokens = position?.lpTokens || parseDecimal(0);

      const result = clmm.removeLiquidity({
        positionId,
        lpTokens: initialLpTokens.mul(parseDecimal(0.5)), // Remove 50%
        minAmountA: parseDecimal(4.5),
        minAmountB: parseDecimal(450),
        recipient: 'user1',
      });

      expect(result.amountA.gt(0)).toBe(true);
      expect(result.amountB.gt(0)).toBe(true);
      expect(result.lpTokensBurned.toNumber()).toBeGreaterThan(0);
    });

    it('should throw error for insufficient LP tokens', () => {
      const position = clmm.getPosition(positionId);
      const initialLpTokens = position?.lpTokens || parseDecimal(0);

      expect(() => {
        clmm.removeLiquidity({
          positionId,
          lpTokens: initialLpTokens.add(parseDecimal(1)), // More than available
          minAmountA: parseDecimal(0),
          minAmountB: parseDecimal(0),
          recipient: 'user1',
        });
      }).toThrow(CLMMException);
    });

    it('should throw error for non-existent position', () => {
      expect(() => {
        clmm.removeLiquidity({
          positionId: 'non-existent',
          lpTokens: parseDecimal(1),
          minAmountA: parseDecimal(0),
          minAmountB: parseDecimal(0),
          recipient: 'user1',
        });
      }).toThrow(CLMMException);
    });
  });

  describe('Swap', () => {
    let poolId: string;

    beforeEach(() => {
      poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

      // Add initial liquidity
      clmm.addLiquidity({
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(100),
        amountB: parseDecimal(10000),
        priceRange: createPriceRange(50, 200),
        provider: 'liquidityProvider',
      });
    });

    it('should execute swap successfully', () => {
      const result = clmm.swap({
        tokenIn: SOL,
        tokenOut: USDC,
        amountIn: parseDecimal(1),
        minAmountOut: parseDecimal(95),
        recipient: 'swapper',
      });

      expect(result.amountOut.gt(0)).toBe(true);
      expect(result.fees.gt(0)).toBe(true);
      expect(result.priceImpact.gte(0)).toBe(true);
      expect(result.affectedPositions.length).toBeGreaterThan(0);
    });

    it('should throw error for invalid input amount', () => {
      expect(() => {
        clmm.swap({
          tokenIn: SOL,
          tokenOut: USDC,
          amountIn: parseDecimal(-1),
          minAmountOut: parseDecimal(0),
          recipient: 'swapper',
        });
      }).toThrow(CLMMException);
    });

    it('should throw error for slippage exceeded', () => {
      expect(() => {
        clmm.swap({
          tokenIn: SOL,
          tokenOut: USDC,
          amountIn: parseDecimal(1),
          minAmountOut: parseDecimal(1000), // Unrealistic minimum
          recipient: 'swapper',
        });
      }).toThrow(CLMMException);
    });
  });

  describe('Pool Statistics', () => {
    let poolId: string;

    beforeEach(() => {
      poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should return pool statistics', () => {
      const stats = clmm.getPoolStats(poolId);

      expect(stats.volume24h).toBeDefined();
      expect(stats.fees24h).toBeDefined();
      expect(stats.activePositions).toBe(0);
      expect(stats.liquidityDistribution).toBeDefined();
      expect(stats.averagePositionSize).toBeDefined();
    });

    it('should update statistics after adding liquidity', () => {
      clmm.addLiquidity({
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(10),
        amountB: parseDecimal(1000),
        priceRange: createPriceRange(50, 200),
        provider: 'user1',
      });

      const stats = clmm.getPoolStats(poolId);
      expect(stats.activePositions).toBe(1);
    });
  });

  describe('Fee Collection', () => {
    let poolId: string;
    let positionId: string;

    beforeEach(() => {
      poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);

      const result = clmm.addLiquidity({
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(10),
        amountB: parseDecimal(1000),
        priceRange: createPriceRange(50, 200),
        provider: 'user1',
      });
      positionId = result.positionId;
    });

    it('should collect fees from position', () => {
      const fees = clmm.collectFees(positionId);

      expect(fees.tokenA).toBeDefined();
      expect(fees.tokenB).toBeDefined();
    });

    it('should throw error for non-existent position', () => {
      expect(() => {
        clmm.collectFees('non-existent');
      }).toThrow(CLMMException);
    });
  });

  describe('Events', () => {
    let poolId: string;

    beforeEach(() => {
      poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should track events', () => {
      const initialEvents = clmm.getEvents();

      clmm.addLiquidity({
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(10),
        amountB: parseDecimal(1000),
        priceRange: createPriceRange(50, 200),
        provider: 'user1',
      });

      const events = clmm.getEvents();
      expect(events.length).toBeGreaterThan(initialEvents.length);

      const addLiquidityEvents = clmm.getEvents('ADD_LIQUIDITY');
      expect(addLiquidityEvents.length).toBeGreaterThan(0);
    });
  });
});

describe('LiquidityManager', () => {
  let clmm: CLMM;
  let liquidityManager: LiquidityManager;
  let SOL: Token;
  let USDC: Token;

  beforeEach(() => {
    clmm = new CLMM(mockLogger);
    liquidityManager = new LiquidityManager(clmm, mockLogger);
    SOL = createToken(
      'SOL',
      'Solana',
      9,
      'So11111111111111111111111111111111111111112'
    );
    USDC = createToken(
      'USDC',
      'USD Coin',
      6,
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
    );
  });

  describe('Add Liquidity with Strategy', () => {
    beforeEach(() => {
      clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should add liquidity with full range strategy', () => {
      const result = liquidityManager.addLiquidityWithStrategy(
        {
          tokenA: SOL,
          tokenB: USDC,
          amountA: parseDecimal(10),
          amountB: parseDecimal(1000),
          priceRange: createPriceRange(50, 200),
          provider: 'user1',
        },
        {
          strategy: LiquidityStrategy.FULL_RANGE,
        }
      );

      expect(result.positionId).toBeDefined();
      expect(result.result.lpTokens.gt(0)).toBe(true);
    });

    it('should add liquidity with tight range strategy', () => {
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
          rangePercentage: parseDecimal(0.1),
        }
      );

      expect(result.positionId).toBeDefined();
      expect(result.result.lpTokens.gt(0)).toBe(true);
    });
  });

  describe('Portfolio Analysis', () => {
    beforeEach(() => {
      clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should analyze portfolio', () => {
      liquidityManager.addLiquidityWithStrategy(
        {
          tokenA: SOL,
          tokenB: USDC,
          amountA: parseDecimal(10),
          amountB: parseDecimal(1000),
          priceRange: createPriceRange(50, 200),
          provider: 'user1',
        },
        {
          strategy: LiquidityStrategy.FULL_RANGE,
        }
      );

      const analysis = liquidityManager.analyzePortfolio('user1');

      expect(analysis.totalValue).toBeDefined();
      expect(analysis.totalFees).toBeDefined();
      expect(analysis.averageEfficiency).toBeDefined();
      expect(analysis.totalIL).toBeDefined();
      expect(analysis.activePositions).toBeGreaterThanOrEqual(0);
      expect(analysis.riskScore).toBeDefined();
      expect(analysis.diversificationScore).toBeDefined();
    });
  });

  describe('Optimize Allocation', () => {
    beforeEach(() => {
      clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should optimize allocation for full range strategy', () => {
      const allocations = liquidityManager.optimizeAllocation(
        SOL,
        USDC,
        parseDecimal(100),
        parseDecimal(10000),
        LiquidityStrategy.FULL_RANGE
      );

      expect(allocations).toHaveLength(1);
      expect(allocations[0].amountA.toNumber()).toBe(100);
      expect(allocations[0].amountB.toNumber()).toBe(10000);
    });

    it('should optimize allocation for active range strategy', () => {
      const allocations = liquidityManager.optimizeAllocation(
        SOL,
        USDC,
        parseDecimal(100),
        parseDecimal(10000),
        LiquidityStrategy.ACTIVE_RANGE
      );

      expect(allocations.length).toBeGreaterThan(1);
    });
  });

  describe('Auto Rebalance', () => {
    beforeEach(() => {
      clmm.createPool(SOL, USDC, parseDecimal(100), 3000);
    });

    it('should provide rebalancing recommendations', () => {
      liquidityManager.addLiquidityWithStrategy(
        {
          tokenA: SOL,
          tokenB: USDC,
          amountA: parseDecimal(10),
          amountB: parseDecimal(1000),
          priceRange: createPriceRange(50, 200),
          provider: 'user1',
        },
        {
          strategy: LiquidityStrategy.FULL_RANGE,
        }
      );

      const recommendations = liquidityManager.autoRebalance('user1');

      expect(Array.isArray(recommendations)).toBe(true);
      recommendations.forEach((rec) => {
        expect(rec.recommended).toBeDefined();
        expect(rec.currentEfficiency).toBeDefined();
        expect(rec.potentialEfficiency).toBeDefined();
        expect(rec.action).toBeDefined();
      });
    });
  });
});
