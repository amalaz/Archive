/**
 * Core Concentrated Liquidity Market Maker (CLMM) implementation
 * Inspired by Uniswap V3 and Raydium CLMM mechanics
 */

import Decimal from 'decimal.js';
import winston from 'winston';
import {
  Token,
  PriceRange,
  LiquidityPosition,
  PoolState,
  SwapParams,
  SwapResult,
  AddLiquidityParams,
  AddLiquidityResult,
  RemoveLiquidityParams,
  RemoveLiquidityResult,
  PoolStats,
  CLMMConfig,
  CLMMError,
  CLMMException,
  generateId,
  createPriceRange,
  FeeCalculation,
} from './types';
import {
  calculateLiquidity,
  calculateAmountsFromLiquidity,
  calculateSwapOutput,
  calculatePriceImpact,
  calculateLPTokens,
  calculatePositionFees,
  isPriceInRange,
  calculateTickSpacing,
  roundToNearestTick,
  formatNumber,
  parseDecimal,
} from './math_utils';

/**
 * Concentrated Liquidity Market Maker
 */
export class CLMM {
  private pools: Map<string, PoolState> = new Map();
  private logger: winston.Logger;
  private config: CLMMConfig;
  private events: Array<{ type: string; data: any; timestamp: number }> = [];

  constructor(logger: winston.Logger, config?: Partial<CLMMConfig>) {
    this.logger = logger;
    this.config = {
      defaultFeeTier: 3000, // 0.3%
      maxPriceRange: new Decimal(10), // 10x current price
      minLiquidity: new Decimal(0.001),
      maxSlippage: new Decimal(5), // 5%
      feeCollectionInterval: 3600, // 1 hour
      ...config,
    };
  }

  /**
   * Create a new pool
   */
  createPool(
    tokenA: Token,
    tokenB: Token,
    initialPrice: Decimal,
    feeTier?: number
  ): string {
    const poolId = `${tokenA.symbol}-${tokenB.symbol}`;

    if (this.pools.has(poolId)) {
      throw new CLMMException(
        CLMMError.POOL_NOT_FOUND,
        `Pool ${poolId} already exists`,
        409
      );
    }

    const pool: PoolState = {
      tokenA,
      tokenB,
      currentPrice: initialPrice,
      totalLiquidity: new Decimal(0),
      totalFees: {
        tokenA: new Decimal(0),
        tokenB: new Decimal(0),
      },
      positions: new Map(),
      feeTier: feeTier || this.config.defaultFeeTier,
      createdAt: Date.now(),
    };

    this.pools.set(poolId, pool);

    this.logger.info('Pool created', {
      poolId,
      tokenA: tokenA.symbol,
      tokenB: tokenB.symbol,
      initialPrice: formatNumber(initialPrice),
      feeTier: pool.feeTier,
    });

    return poolId;
  }

  /**
   * Get pool information
   */
  getPool(poolId: string): PoolState {
    const pool = this.pools.get(poolId);
    if (!pool) {
      throw new CLMMException(
        CLMMError.POOL_NOT_FOUND,
        `Pool ${poolId} not found`,
        404
      );
    }
    return pool;
  }

  /**
   * Get all pools
   */
  getAllPools(): PoolState[] {
    return Array.from(this.pools.values());
  }

  /**
   * Add liquidity to a pool
   */
  addLiquidity(params: AddLiquidityParams): AddLiquidityResult {
    const { tokenA, tokenB, amountA, amountB, priceRange, provider } = params;
    const poolId = `${tokenA.symbol}-${tokenB.symbol}`;

    const pool = this.getPool(poolId);

    // Validate amounts
    if (amountA.lte(0) || amountB.lte(0)) {
      throw new CLMMException(
        CLMMError.INVALID_AMOUNT,
        'Amounts must be positive',
        400
      );
    }

    // Validate price range
    if (priceRange.lower.gte(priceRange.upper)) {
      throw new CLMMException(
        CLMMError.INVALID_PRICE_RANGE,
        'Lower price must be less than upper price',
        400
      );
    }

    // Check if current price is within range
    if (!isPriceInRange(pool.currentPrice, priceRange)) {
      throw new CLMMException(
        CLMMError.INVALID_PRICE_RANGE,
        'Current price must be within the specified range',
        400
      );
    }

    // Calculate liquidity
    const liquidity = calculateLiquidity(
      amountA,
      amountB,
      priceRange,
      pool.currentPrice
    );

    if (liquidity.lt(this.config.minLiquidity)) {
      throw new CLMMException(
        CLMMError.INVALID_AMOUNT,
        `Liquidity below minimum: ${formatNumber(liquidity)}`,
        400
      );
    }

    // Calculate LP tokens to mint
    const lpTokens = calculateLPTokens(
      amountA,
      amountB,
      pool.totalLiquidity,
      pool.currentPrice
    );

    // Create position
    const positionId = generateId();
    const position: LiquidityPosition = {
      id: positionId,
      tokenA,
      tokenB,
      amountA,
      amountB,
      priceRange,
      lpTokens,
      feesEarned: {
        tokenA: new Decimal(0),
        tokenB: new Decimal(0),
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Update pool
    pool.positions.set(positionId, position);
    pool.totalLiquidity = pool.totalLiquidity.add(liquidity);

    // Log event
    this.logEvent('ADD_LIQUIDITY', {
      poolId,
      positionId,
      provider,
      amountA: formatNumber(amountA),
      amountB: formatNumber(amountB),
      liquidity: formatNumber(liquidity),
      lpTokens: formatNumber(lpTokens),
    });

    this.logger.info('Liquidity added', {
      poolId,
      positionId,
      amountA: formatNumber(amountA),
      amountB: formatNumber(amountB),
      liquidity: formatNumber(liquidity),
    });

    return {
      positionId,
      actualAmountA: amountA,
      actualAmountB: amountB,
      lpTokens,
      priceRange,
      txHash: `tx_${positionId}`,
    };
  }

  /**
   * Remove liquidity from a position
   */
  removeLiquidity(params: RemoveLiquidityParams): RemoveLiquidityResult {
    const { positionId, lpTokens, minAmountA, minAmountB, recipient } = params;

    // Find position
    const position = this.findPosition(positionId);
    if (!position) {
      throw new CLMMException(
        CLMMError.POSITION_NOT_FOUND,
        `Position ${positionId} not found`,
        404
      );
    }

    // Validate LP tokens
    if (lpTokens.gt(position.lpTokens)) {
      throw new CLMMException(
        CLMMError.INSUFFICIENT_FUNDS,
        'Insufficient LP tokens',
        400
      );
    }

    // Calculate proportional amounts
    const ratio = lpTokens.div(position.lpTokens);
    const amountA = position.amountA.mul(ratio);
    const amountB = position.amountB.mul(ratio);

    // Check slippage
    if (amountA.lt(minAmountA) || amountB.lt(minAmountB)) {
      throw new CLMMException(
        CLMMError.SLIPPAGE_EXCEEDED,
        'Slippage tolerance exceeded',
        400
      );
    }

    // Get pool
    const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
    const pool = this.getPool(poolId);

    // Update position
    position.amountA = position.amountA.sub(amountA);
    position.amountB = position.amountB.sub(amountB);
    position.lpTokens = position.lpTokens.sub(lpTokens);
    position.updatedAt = Date.now();

    // If position is empty, remove it
    if (position.lpTokens.lte(0)) {
      pool.positions.delete(positionId);
    }

    // Update pool liquidity
    const liquidityRemoved = calculateLiquidity(
      amountA,
      amountB,
      position.priceRange,
      pool.currentPrice
    );
    pool.totalLiquidity = pool.totalLiquidity.sub(liquidityRemoved);

    // Log event
    this.logEvent('REMOVE_LIQUIDITY', {
      poolId,
      positionId,
      recipient,
      amountA: formatNumber(amountA),
      amountB: formatNumber(amountB),
      lpTokensBurned: formatNumber(lpTokens),
    });

    this.logger.info('Liquidity removed', {
      poolId,
      positionId,
      amountA: formatNumber(amountA),
      amountB: formatNumber(amountB),
    });

    return {
      amountA,
      amountB,
      lpTokensBurned: lpTokens,
      feesCollected: position.feesEarned,
      txHash: `tx_${positionId}_remove`,
    };
  }

  /**
   * Execute a swap
   */
  swap(params: SwapParams): SwapResult {
    const { tokenIn, tokenOut, amountIn, minAmountOut, priceLimit, recipient } =
      params;
    const poolId = `${tokenIn.symbol}-${tokenOut.symbol}`;

    const pool = this.getPool(poolId);

    // Validate input
    if (amountIn.lte(0)) {
      throw new CLMMException(
        CLMMError.INVALID_AMOUNT,
        'Input amount must be positive',
        400
      );
    }

    // Find positions that can fulfill the swap
    const activePositions = this.getActivePositions(pool, pool.currentPrice);

    if (activePositions.length === 0) {
      throw new CLMMException(
        CLMMError.INSUFFICIENT_LIQUIDITY,
        'No active liquidity positions',
        400
      );
    }

    let totalAmountOut = new Decimal(0);
    let totalFees = new Decimal(0);
    let newPrice = pool.currentPrice;
    const affectedPositions: string[] = [];
    let remainingAmountIn = amountIn;

    // Execute swap across positions
    for (const position of activePositions) {
      if (remainingAmountIn.lte(0)) break;

      try {
        const liquidity = calculateLiquidity(
          position.amountA,
          position.amountB,
          position.priceRange,
          newPrice
        );

        const result = calculateSwapOutput(
          remainingAmountIn,
          liquidity,
          newPrice,
          position.priceRange,
          new Decimal(pool.feeTier).div(10000)
        );

        totalAmountOut = totalAmountOut.add(result.amountOut);
        totalFees = totalFees.add(
          remainingAmountIn.mul(new Decimal(pool.feeTier).div(10000))
        );

        // Update position amounts
        const amounts = calculateAmountsFromLiquidity(
          liquidity,
          position.priceRange,
          result.newPrice
        );

        position.amountA = amounts.amountA;
        position.amountB = amounts.amountB;
        position.updatedAt = Date.now();

        newPrice = result.newPrice;
        affectedPositions.push(position.id);

        // Reduce remaining input amount
        remainingAmountIn = remainingAmountIn.sub(result.amountOut);
      } catch (error) {
        // Skip position if it can't fulfill the swap
        continue;
      }
    }

    // Check slippage
    if (totalAmountOut.lt(minAmountOut)) {
      throw new CLMMException(
        CLMMError.SLIPPAGE_EXCEEDED,
        `Slippage exceeded: expected ${formatNumber(
          minAmountOut
        )}, got ${formatNumber(totalAmountOut)}`,
        400
      );
    }

    // Check price limit
    if (priceLimit && newPrice.gt(priceLimit)) {
      throw new CLMMException(
        CLMMError.SLIPPAGE_EXCEEDED,
        'Price limit exceeded',
        400
      );
    }

    // Update pool price
    pool.currentPrice = newPrice;
    pool.totalFees.tokenA = pool.totalFees.tokenA.add(totalFees);

    // Calculate price impact
    const priceImpact = calculatePriceImpact(
      params.amountIn,
      pool.totalLiquidity,
      pool.currentPrice,
      { lower: new Decimal(0), upper: new Decimal(Infinity) }
    );

    // Log event
    this.logEvent('SWAP', {
      poolId,
      tokenIn: tokenIn.symbol,
      tokenOut: tokenOut.symbol,
      amountIn: formatNumber(params.amountIn),
      amountOut: formatNumber(totalAmountOut),
      priceImpact: formatNumber(priceImpact.impact),
      recipient,
    });

    this.logger.info('Swap executed', {
      poolId,
      amountIn: formatNumber(params.amountIn),
      amountOut: formatNumber(totalAmountOut),
      priceImpact: formatNumber(priceImpact.impact),
      newPrice: formatNumber(newPrice),
    });

    return {
      amountOut: totalAmountOut,
      priceImpact: priceImpact.impact,
      fees: totalFees,
      effectivePrice: params.amountIn.div(totalAmountOut),
      affectedPositions,
      txHash: `tx_${generateId()}`,
    };
  }

  /**
   * Get position by ID
   */
  getPosition(positionId: string): LiquidityPosition | null {
    return this.findPosition(positionId);
  }

  /**
   * Get all positions for a user
   */
  getUserPositions(userAddress: string): LiquidityPosition[] {
    const positions: LiquidityPosition[] = [];

    for (const pool of this.pools.values()) {
      for (const position of pool.positions.values()) {
        // In a real implementation, positions would be associated with users
        // For now, we'll return all positions
        positions.push(position);
      }
    }

    return positions;
  }

  /**
   * Get pool statistics
   */
  getPoolStats(poolId: string): PoolStats {
    const pool = this.getPool(poolId);

    const positions = Array.from(pool.positions.values());
    const activePositions = positions.filter((p) => p.lpTokens.gt(0));

    const totalVolume = pool.totalFees.tokenA.add(pool.totalFees.tokenB);
    const totalFees = totalVolume.mul(new Decimal(pool.feeTier).div(10000));

    const liquidityDistribution = positions.map((position) => ({
      priceRange: position.priceRange,
      liquidity: calculateLiquidity(
        position.amountA,
        position.amountB,
        position.priceRange,
        pool.currentPrice
      ),
      percentage: new Decimal(0), // Would calculate based on total liquidity
    }));

    const averagePositionSize =
      activePositions.length > 0
        ? positions
            .reduce(
              (sum, p) => sum.add(p.amountA.add(p.amountB)),
              new Decimal(0)
            )
            .div(activePositions.length)
        : new Decimal(0);

    return {
      volume24h: totalVolume,
      fees24h: totalFees,
      activePositions: activePositions.length,
      liquidityDistribution,
      averagePositionSize,
    };
  }

  /**
   * Collect fees from positions
   */
  collectFees(positionId: string): { tokenA: Decimal; tokenB: Decimal } {
    const position = this.findPosition(positionId);
    if (!position) {
      throw new CLMMException(
        CLMMError.POSITION_NOT_FOUND,
        `Position ${positionId} not found`,
        404
      );
    }

    const fees = { ...position.feesEarned };
    position.feesEarned.tokenA = new Decimal(0);
    position.feesEarned.tokenB = new Decimal(0);
    position.updatedAt = Date.now();

    this.logger.info('Fees collected', {
      positionId,
      tokenA: formatNumber(fees.tokenA),
      tokenB: formatNumber(fees.tokenB),
    });

    return fees;
  }

  /**
   * Get events
   */
  getEvents(
    type?: string
  ): Array<{ type: string; data: any; timestamp: number }> {
    if (type) {
      return this.events.filter((event) => event.type === type);
    }
    return [...this.events];
  }

  /**
   * Private helper methods
   */
  private findPosition(positionId: string): LiquidityPosition | null {
    for (const pool of this.pools.values()) {
      const position = pool.positions.get(positionId);
      if (position) {
        return position;
      }
    }
    return null;
  }

  private getActivePositions(
    pool: PoolState,
    currentPrice: Decimal
  ): LiquidityPosition[] {
    return Array.from(pool.positions.values()).filter(
      (position) =>
        position.lpTokens.gt(0) &&
        isPriceInRange(currentPrice, position.priceRange)
    );
  }

  private logEvent(type: string, data: any): void {
    this.events.push({
      type,
      data,
      timestamp: Date.now(),
    });

    // Keep only last 1000 events
    if (this.events.length > 1000) {
      this.events = this.events.slice(-1000);
    }
  }
}
