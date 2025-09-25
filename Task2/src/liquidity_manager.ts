/**
 * Advanced Liquidity Management for CLMM
 * Provides higher-level functions for position management and optimization
 */

import Decimal from 'decimal.js';
import winston from 'winston';
import { CLMM } from './clmm';
import {
  Token,
  PriceRange,
  LiquidityPosition,
  AddLiquidityParams,
  RemoveLiquidityParams,
  CLMMConfig,
  generateId,
  createPriceRange,
  createToken,
} from './types';
import {
  calculateOptimalPriceRange,
  calculateCapitalEfficiency,
  calculateImpermanentLoss,
  calculateTickSpacing,
  roundToNearestTick,
  formatNumber,
  parseDecimal,
} from './math_utils';

/**
 * Liquidity management strategies
 */
export enum LiquidityStrategy {
  FULL_RANGE = 'FULL_RANGE',
  TIGHT_RANGE = 'TIGHT_RANGE',
  WIDE_RANGE = 'WIDE_RANGE',
  ACTIVE_RANGE = 'ACTIVE_RANGE',
  PASSIVE_RANGE = 'PASSIVE_RANGE',
}

/**
 * Position management options
 */
export interface PositionOptions {
  /** Strategy for liquidity provision */
  strategy: LiquidityStrategy;
  /** Target price range (as percentage of current price) */
  rangePercentage?: Decimal;
  /** Rebalance threshold (percentage) */
  rebalanceThreshold?: Decimal;
  /** Maximum number of positions */
  maxPositions?: number;
  /** Fee optimization enabled */
  feeOptimization?: boolean;
}

/**
 * Rebalance recommendation
 */
export interface RebalanceRecommendation {
  /** Whether rebalancing is recommended */
  recommended: boolean;
  /** Current capital efficiency */
  currentEfficiency: Decimal;
  /** Potential capital efficiency after rebalance */
  potentialEfficiency: Decimal;
  /** Recommended action */
  action: 'ADD' | 'REMOVE' | 'REBALANCE' | 'HOLD';
  /** New price range if rebalancing */
  newPriceRange?: PriceRange;
  /** Estimated impermanent loss */
  estimatedIL?: Decimal;
}

/**
 * Portfolio analysis
 */
export interface PortfolioAnalysis {
  /** Total value in USD */
  totalValue: Decimal;
  /** Total fees earned */
  totalFees: Decimal;
  /** Average capital efficiency */
  averageEfficiency: Decimal;
  /** Total impermanent loss */
  totalIL: Decimal;
  /** Number of active positions */
  activePositions: number;
  /** Risk score (0-100) */
  riskScore: Decimal;
  /** Diversification score (0-100) */
  diversificationScore: Decimal;
}

/**
 * Advanced Liquidity Manager
 */
export class LiquidityManager {
  private clmm: CLMM;
  private logger: winston.Logger;
  private positions: Map<string, PositionOptions> = new Map();

  constructor(clmm: CLMM, logger: winston.Logger) {
    this.clmm = clmm;
    this.logger = logger;
  }

  /**
   * Add liquidity with strategy
   */
  addLiquidityWithStrategy(
    params: AddLiquidityParams,
    options: PositionOptions
  ): { result: any; positionId: string } {
    const { strategy, rangePercentage, feeOptimization } = options;

    // Adjust amounts based on strategy
    let { amountA, amountB, priceRange } = params;

    if (strategy === LiquidityStrategy.FULL_RANGE) {
      priceRange = this.calculateFullRange(params.tokenA, params.tokenB);
    } else if (strategy === LiquidityStrategy.ACTIVE_RANGE) {
      const poolId = `${params.tokenA.symbol}-${params.tokenB.symbol}`;
      const pool = this.clmm.getPool(poolId);
      priceRange = this.calculateActiveRange(
        pool.currentPrice,
        rangePercentage || parseDecimal(0.2)
      );
    } else if (strategy === LiquidityStrategy.TIGHT_RANGE) {
      const poolId = `${params.tokenA.symbol}-${params.tokenB.symbol}`;
      const pool = this.clmm.getPool(poolId);
      priceRange = this.calculateTightRange(
        pool.currentPrice,
        rangePercentage || parseDecimal(0.1)
      );
    }

    // Optimize for fees if requested
    if (feeOptimization) {
      const optimizedRange = this.optimizeForFees(
        priceRange,
        params.tokenA,
        params.tokenB
      );
      if (optimizedRange) {
        priceRange = optimizedRange;
      }
    }

    // Execute add liquidity
    const result = this.clmm.addLiquidity({
      ...params,
      priceRange,
    });

    // Store position options
    this.positions.set(result.positionId, options);

    this.logger.info('Liquidity added with strategy', {
      positionId: result.positionId,
      strategy,
      priceRange: {
        lower: priceRange.lower.toNumber(),
        upper: priceRange.upper.toNumber(),
      },
    });

    return { result, positionId: result.positionId };
  }

  /**
   * Auto-rebalance positions
   */
  autoRebalance(userAddress: string): RebalanceRecommendation[] {
    const positions = this.clmm.getUserPositions(userAddress);
    const recommendations: RebalanceRecommendation[] = [];

    for (const position of positions) {
      const options = this.positions.get(position.id);
      if (!options) continue;

      const recommendation = this.analyzePosition(position, options);
      recommendations.push(recommendation);

      if (recommendation.recommended) {
        this.executeRebalance(position, recommendation);
      }
    }

    return recommendations;
  }

  /**
   * Analyze portfolio
   */
  analyzePortfolio(userAddress: string): PortfolioAnalysis {
    const positions = this.clmm.getUserPositions(userAddress);

    let totalValue = new Decimal(0);
    let totalFees = new Decimal(0);
    let totalEfficiency = new Decimal(0);
    let totalIL = new Decimal(0);
    let activePositions = 0;

    for (const position of positions) {
      if (position.lpTokens.gt(0)) {
        activePositions++;

        // Calculate position value (simplified)
        const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
        const pool = this.clmm.getPool(poolId);

        const positionValue = position.amountA.add(
          position.amountB.mul(pool.currentPrice)
        );
        totalValue = totalValue.add(positionValue);

        // Calculate fees
        const positionFees = position.feesEarned.tokenA.add(
          position.feesEarned.tokenB.mul(pool.currentPrice)
        );
        totalFees = totalFees.add(positionFees);

        // Calculate efficiency
        const efficiency = calculateCapitalEfficiency(
          this.calculatePositionLiquidity(position),
          this.calculateFullRangeLiquidity(position)
        );
        totalEfficiency = totalEfficiency.add(efficiency);

        // Calculate impermanent loss
        const il = this.calculatePositionIL(position, pool.currentPrice);
        totalIL = totalIL.add(il);
      }
    }

    const averageEfficiency =
      activePositions > 0
        ? totalEfficiency.div(activePositions)
        : new Decimal(0);

    // Calculate risk and diversification scores (simplified)
    const riskScore = this.calculateRiskScore(positions);
    const diversificationScore = this.calculateDiversificationScore(positions);

    return {
      totalValue,
      totalFees,
      averageEfficiency,
      totalIL,
      activePositions,
      riskScore,
      diversificationScore,
    };
  }

  /**
   * Optimize position allocation
   */
  optimizeAllocation(
    tokenA: Token,
    tokenB: Token,
    totalAmountA: Decimal,
    totalAmountB: Decimal,
    strategy: LiquidityStrategy
  ): Array<{ range: PriceRange; amountA: Decimal; amountB: Decimal }> {
    const allocations: Array<{
      range: PriceRange;
      amountA: Decimal;
      amountB: Decimal;
    }> = [];

    const poolId = `${tokenA.symbol}-${tokenB.symbol}`;
    const pool = this.clmm.getPool(poolId);

    switch (strategy) {
      case LiquidityStrategy.FULL_RANGE:
        allocations.push({
          range: this.calculateFullRange(tokenA, tokenB),
          amountA: totalAmountA,
          amountB: totalAmountB,
        });
        break;

      case LiquidityStrategy.ACTIVE_RANGE:
        // Split into multiple tight ranges around current price
        const ranges = this.generateActiveRanges(
          pool.currentPrice,
          new Decimal(0.2)
        );
        const amountPerRange = new Decimal(1).div(ranges.length);

        for (const range of ranges) {
          allocations.push({
            range,
            amountA: totalAmountA.mul(amountPerRange),
            amountB: totalAmountB.mul(amountPerRange),
          });
        }
        break;

      case LiquidityStrategy.TIGHT_RANGE:
        // Single tight range
        allocations.push({
          range: this.calculateTightRange(pool.currentPrice, new Decimal(0.1)),
          amountA: totalAmountA,
          amountB: totalAmountB,
        });
        break;

      default:
        // Default to active range
        allocations.push({
          range: this.calculateActiveRange(pool.currentPrice, new Decimal(0.2)),
          amountA: totalAmountA,
          amountB: totalAmountB,
        });
    }

    return allocations;
  }

  /**
   * Calculate optimal fees for a position
   */
  calculateOptimalFees(position: LiquidityPosition): Decimal {
    const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
    const pool = this.clmm.getPool(poolId);

    // Calculate fees based on trading volume and position size
    const positionLiquidity = this.calculatePositionLiquidity(position);
    const totalLiquidity = pool.totalLiquidity;

    if (totalLiquidity.isZero()) return new Decimal(0);

    const liquidityShare = positionLiquidity.div(totalLiquidity);
    const poolStats = this.clmm.getPoolStats(poolId);

    // Estimate daily fees based on volume
    const dailyFees = poolStats.fees24h.mul(liquidityShare);

    return dailyFees;
  }

  /**
   * Private helper methods
   */
  private calculateFullRange(tokenA: Token, tokenB: Token): PriceRange {
    return createPriceRange(0.001, 1000000); // Very wide range
  }

  private calculateActiveRange(
    currentPrice: Decimal,
    rangePercentage: Decimal
  ): PriceRange {
    const range = currentPrice.mul(rangePercentage);
    return createPriceRange(
      currentPrice.sub(range).toNumber(),
      currentPrice.add(range).toNumber()
    );
  }

  private calculateTightRange(
    currentPrice: Decimal,
    rangePercentage: Decimal
  ): PriceRange {
    const range = currentPrice.mul(rangePercentage);
    return createPriceRange(
      currentPrice.sub(range).toNumber(),
      currentPrice.add(range).toNumber()
    );
  }

  private optimizeForFees(
    priceRange: PriceRange,
    tokenA: Token,
    tokenB: Token
  ): PriceRange | null {
    // Simple fee optimization - tighten range around current price
    const poolId = `${tokenA.symbol}-${tokenB.symbol}`;
    const pool = this.clmm.getPool(poolId);

    const currentPrice = pool.currentPrice;
    const rangeSize = priceRange.upper.sub(priceRange.lower);
    const optimizedRange = rangeSize.mul(0.8); // 80% of original range

    return createPriceRange(
      currentPrice.sub(optimizedRange.div(2)).toNumber(),
      currentPrice.add(optimizedRange.div(2)).toNumber()
    );
  }

  private analyzePosition(
    position: LiquidityPosition,
    options: PositionOptions
  ): RebalanceRecommendation {
    const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
    const pool = this.clmm.getPool(poolId);

    const currentEfficiency = calculateCapitalEfficiency(
      this.calculatePositionLiquidity(position),
      this.calculateFullRangeLiquidity(position)
    );

    // Calculate potential efficiency with rebalanced range
    const newRange = this.calculateActiveRange(
      pool.currentPrice,
      new Decimal(0.15)
    );
    const potentialEfficiency = calculateCapitalEfficiency(
      this.calculatePositionLiquidity(position),
      this.calculateFullRangeLiquidity(position)
    );

    const efficiencyGain = potentialEfficiency.sub(currentEfficiency);
    const shouldRebalance = efficiencyGain.gt(
      options.rebalanceThreshold || new Decimal(0.1)
    );

    const estimatedIL = calculateImpermanentLoss(
      position.priceRange.lower.add(position.priceRange.upper).div(2),
      pool.currentPrice
    );

    return {
      recommended: shouldRebalance,
      currentEfficiency,
      potentialEfficiency,
      action: shouldRebalance ? 'REBALANCE' : 'HOLD',
      newPriceRange: newRange,
      estimatedIL,
    };
  }

  private executeRebalance(
    position: LiquidityPosition,
    recommendation: RebalanceRecommendation
  ): void {
    if (recommendation.action !== 'REBALANCE') return;

    // Remove current liquidity
    const removeParams: RemoveLiquidityParams = {
      positionId: position.id,
      lpTokens: position.lpTokens,
      minAmountA: position.amountA.mul(0.95), // 5% slippage tolerance
      minAmountB: position.amountB.mul(0.95),
      recipient: 'rebalance', // In real implementation, this would be user address
    };

    const removeResult = this.clmm.removeLiquidity(removeParams);

    // Add liquidity with new range
    const addParams: AddLiquidityParams = {
      tokenA: position.tokenA,
      tokenB: position.tokenB,
      amountA: removeResult.amountA,
      amountB: removeResult.amountB,
      priceRange: recommendation.newPriceRange!,
      provider: 'rebalance',
      slippageTolerance: new Decimal(5),
    };

    const addResult = this.clmm.addLiquidity(addParams);

    // Update position options
    const options = this.positions.get(position.id);
    if (options) {
      this.positions.set(addResult.positionId, options);
      this.positions.delete(position.id);
    }

    this.logger.info('Position rebalanced', {
      oldPositionId: position.id,
      newPositionId: addResult.positionId,
      newEfficiency: recommendation.potentialEfficiency,
    });
  }

  private calculatePositionLiquidity(position: LiquidityPosition): Decimal {
    // Simplified liquidity calculation
    return position.amountA.add(position.amountB);
  }

  private calculateFullRangeLiquidity(position: LiquidityPosition): Decimal {
    // Simplified full range liquidity calculation
    return position.amountA.add(position.amountB);
  }

  private calculatePositionIL(
    position: LiquidityPosition,
    currentPrice: Decimal
  ): Decimal {
    const initialPrice = position.priceRange.lower
      .add(position.priceRange.upper)
      .div(2);
    return calculateImpermanentLoss(initialPrice, currentPrice);
  }

  private calculateRiskScore(positions: LiquidityPosition[]): Decimal {
    // Simplified risk calculation based on concentration
    const totalPositions = positions.length;
    const maxPositions = 10; // Assume max 10 positions is ideal

    const concentrationRisk =
      totalPositions > 0
        ? new Decimal(100).sub(
            new Decimal(totalPositions).div(maxPositions).mul(100)
          )
        : new Decimal(100);

    return concentrationRisk;
  }

  private calculateDiversificationScore(
    positions: LiquidityPosition[]
  ): Decimal {
    // Simplified diversification calculation
    const uniqueTokens = new Set();
    positions.forEach((position) => {
      uniqueTokens.add(position.tokenA.symbol);
      uniqueTokens.add(position.tokenB.symbol);
    });

    return new Decimal(uniqueTokens.size).div(10).mul(100); // Assume 10 tokens is max diversification
  }

  private generateActiveRanges(
    currentPrice: Decimal,
    rangePercentage: Decimal
  ): PriceRange[] {
    const ranges: PriceRange[] = [];
    const baseRange = currentPrice.mul(rangePercentage);

    // Generate 3 overlapping ranges
    for (let i = 0; i < 3; i++) {
      const offset = baseRange.mul(i - 1).div(3);
      const rangeSize = baseRange.mul(0.6);

      ranges.push(
        createPriceRange(
          currentPrice.add(offset).sub(rangeSize.div(2)).toNumber(),
          currentPrice.add(offset).add(rangeSize.div(2)).toNumber()
        )
      );
    }

    return ranges;
  }
}
