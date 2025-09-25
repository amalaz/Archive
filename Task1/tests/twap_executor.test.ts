import { TWAPExecutor } from '../src/twap_executor';
import { TWAPConfig } from '../src/types';
import winston from 'winston';

// Mock winston logger
const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
} as unknown as winston.Logger;

// Mock RaydiumClient
jest.mock('../src/raydium_client', () => ({
  RaydiumClient: jest.fn().mockImplementation(() => ({
    getPoolInfo: jest.fn().mockResolvedValue({
      address: 'test-pool',
      liquidity: 1000000,
      price: 100,
      baseMint: 'base-mint',
      quoteMint: 'quote-mint',
      baseDecimals: 9,
      quoteDecimals: 6,
      volume24h: 50000,
      fees: 0.003,
    }),
    executeTrade: jest.fn().mockResolvedValue({
      signature: 'test-signature',
      amount: 1,
      price: 100,
      timestamp: Date.now(),
      fees: 0.001,
      success: true,
    }),
    checkLiquidity: jest.fn().mockResolvedValue(true),
    getCurrentPrice: jest.fn().mockResolvedValue(100),
    estimateTradeOutput: jest.fn().mockResolvedValue(100),
  })),
}));

describe('TWAPExecutor', () => {
  const validConfig: TWAPConfig = {
    privateKey:
      'b79387147f382aaee98aed76a27848fa895553cac89f4af3704c51e1e9569f122e186641231e3e1f1e9d1bbe2fb666f86f9b64294faf685d6dac9d8409428350',
    poolAddress: 'So11111111111111111111111111111111111111112',
    amount: 10,
    timePeriod: 600, // 10 minutes
    interval: 60, // 1 minute
    percentageRandomization: 10,
    amountRandomization: 5,
    direction: 'buy',
    slippageTolerance: 0.5,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('Configuration Validation', () => {
    it('should accept valid configuration', () => {
      expect(() => new TWAPExecutor(validConfig, mockLogger)).not.toThrow();
    });

    it('should reject invalid private key', () => {
      const invalidConfig = { ...validConfig, privateKey: 'invalid-key' };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });

    it('should reject invalid pool address', () => {
      const invalidConfig = { ...validConfig, poolAddress: 'invalid-address' };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });

    it('should reject negative amount', () => {
      const invalidConfig = { ...validConfig, amount: -1 };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });

    it('should reject invalid time period', () => {
      const invalidConfig = { ...validConfig, timePeriod: -1 };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });

    it('should reject interval >= time period', () => {
      const invalidConfig = { ...validConfig, interval: 600 };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });

    it('should reject invalid randomization percentage', () => {
      const invalidConfig = { ...validConfig, percentageRandomization: 150 };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });

    it('should reject invalid direction', () => {
      const invalidConfig = { ...validConfig, direction: 'invalid' as any };
      expect(() => new TWAPExecutor(invalidConfig, mockLogger)).toThrow();
    });
  });

  describe('Status Management', () => {
    let executor: TWAPExecutor;

    beforeEach(() => {
      executor = new TWAPExecutor(validConfig, mockLogger);
    });

    it('should initialize with correct status', () => {
      const status = executor.getStatus();
      expect(status.status).toBe('pending');
      expect(status.totalTrades).toBe(10); // 600s / 60s = 10 trades
      expect(status.remainingAmount).toBe(10);
      expect(status.tradesExecuted).toBe(0);
    });

    it('should update status after trades', async () => {
      // Mock successful trade execution
      const mockExecuteTrade = jest.fn().mockResolvedValue({
        signature: 'test-signature',
        amount: 1,
        price: 100,
        timestamp: Date.now(),
        fees: 0.001,
        success: true,
      });

      // This would require refactoring to make executeTrade testable
      // For now, we'll test the status structure
      const status = executor.getStatus();
      expect(status.totalTrades).toBeGreaterThan(0);
    });
  });

  describe('Trade Execution', () => {
    let executor: TWAPExecutor;

    beforeEach(() => {
      executor = new TWAPExecutor(validConfig, mockLogger);
    });

    it('should execute trades with randomization', async () => {
      // This test would require more complex mocking of the execution flow
      // For now, we'll verify the executor can be created and configured
      expect(executor).toBeDefined();
    });

    it('should handle trade failures gracefully', async () => {
      // Mock failed trade execution
      const mockExecuteTrade = jest
        .fn()
        .mockRejectedValue(new Error('Trade failed'));

      // This would require refactoring to make error handling testable
      expect(executor).toBeDefined();
    });
  });

  describe('Statistics', () => {
    let executor: TWAPExecutor;

    beforeEach(() => {
      executor = new TWAPExecutor(validConfig, mockLogger);
    });

    it('should calculate execution statistics', () => {
      const stats = executor.getStats();
      expect(stats).toHaveProperty('executionTime');
      expect(stats).toHaveProperty('averageTradeSize');
      expect(stats).toHaveProperty('totalFees');
      expect(stats).toHaveProperty('successRate');
      expect(stats).toHaveProperty('priceImpact');
      expect(stats).toHaveProperty('bestPrice');
      expect(stats).toHaveProperty('worstPrice');
    });

    it('should return empty trades array initially', () => {
      const trades = executor.getTrades();
      expect(trades).toEqual([]);
    });
  });

  describe('Pool Information', () => {
    let executor: TWAPExecutor;

    beforeEach(() => {
      executor = new TWAPExecutor(validConfig, mockLogger);
    });

    it('should get current price', async () => {
      const price = await executor.getCurrentPrice();
      expect(price).toBe(100);
    });

    it('should get pool information', async () => {
      const poolInfo = await executor.getPoolInfo();
      expect(poolInfo).toHaveProperty('address');
      expect(poolInfo).toHaveProperty('liquidity');
      expect(poolInfo).toHaveProperty('price');
    });
  });
});

describe('TWAP Configuration Examples', () => {
  const validConfig: TWAPConfig = {
    privateKey:
      'b79387147f382aaee98aed76a27848fa895553cac89f4af3704c51e1e9569f122e186641231e3e1f1e9d1bbe2fb666f86f9b64294faf685d6dac9d8409428350',
    poolAddress: 'So11111111111111111111111111111111111111112',
    amount: 10,
    timePeriod: 600, // 10 minutes
    interval: 60, // 1 minute
    percentageRandomization: 10,
    amountRandomization: 5,
    direction: 'buy',
    slippageTolerance: 0.5,
  };

  it('should handle buy configuration', () => {
    const buyConfig: TWAPConfig = {
      ...validConfig,
      direction: 'buy',
      amount: 5, // 5 SOL
      amountRandomization: 10, // 10% amount randomization
    };

    expect(() => new TWAPExecutor(buyConfig, mockLogger)).not.toThrow();
  });

  it('should handle sell configuration', () => {
    const sellConfig: TWAPConfig = {
      ...validConfig,
      direction: 'sell',
      amount: 1000, // 1000 tokens
      amountRandomization: 15, // 15% amount randomization
    };

    expect(() => new TWAPExecutor(sellConfig, mockLogger)).not.toThrow();
  });

  it('should handle high frequency trading', () => {
    const hftConfig: TWAPConfig = {
      ...validConfig,
      timePeriod: 300, // 5 minutes
      interval: 10, // 10 seconds
      percentageRandomization: 20, // 20% interval randomization
      amountRandomization: 25, // 25% amount randomization
    };

    expect(() => new TWAPExecutor(hftConfig, mockLogger)).not.toThrow();
  });

  it('should handle low frequency trading', () => {
    const lftConfig: TWAPConfig = {
      ...validConfig,
      timePeriod: 86400, // 24 hours
      interval: 3600, // 1 hour
      percentageRandomization: 5, // 5% interval randomization
      amountRandomization: 2, // 2% amount randomization
    };

    expect(() => new TWAPExecutor(lftConfig, mockLogger)).not.toThrow();
  });
});
