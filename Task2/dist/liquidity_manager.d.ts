/**
 * Advanced Liquidity Management for CLMM
 * Provides higher-level functions for position management and optimization
 */
import Decimal from 'decimal.js';
import winston from 'winston';
import { CLMM } from './clmm';
import { Token, PriceRange, LiquidityPosition, AddLiquidityParams } from './types';
/**
 * Liquidity management strategies
 */
export declare enum LiquidityStrategy {
    FULL_RANGE = "FULL_RANGE",
    TIGHT_RANGE = "TIGHT_RANGE",
    WIDE_RANGE = "WIDE_RANGE",
    ACTIVE_RANGE = "ACTIVE_RANGE",
    PASSIVE_RANGE = "PASSIVE_RANGE"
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
export declare class LiquidityManager {
    private clmm;
    private logger;
    private positions;
    constructor(clmm: CLMM, logger: winston.Logger);
    /**
     * Add liquidity with strategy
     */
    addLiquidityWithStrategy(params: AddLiquidityParams, options: PositionOptions): {
        result: any;
        positionId: string;
    };
    /**
     * Auto-rebalance positions
     */
    autoRebalance(userAddress: string): RebalanceRecommendation[];
    /**
     * Analyze portfolio
     */
    analyzePortfolio(userAddress: string): PortfolioAnalysis;
    /**
     * Optimize position allocation
     */
    optimizeAllocation(tokenA: Token, tokenB: Token, totalAmountA: Decimal, totalAmountB: Decimal, strategy: LiquidityStrategy): Array<{
        range: PriceRange;
        amountA: Decimal;
        amountB: Decimal;
    }>;
    /**
     * Calculate optimal fees for a position
     */
    calculateOptimalFees(position: LiquidityPosition): Decimal;
    /**
     * Private helper methods
     */
    private calculateFullRange;
    private calculateActiveRange;
    private calculateTightRange;
    private optimizeForFees;
    private analyzePosition;
    private executeRebalance;
    private calculatePositionLiquidity;
    private calculateFullRangeLiquidity;
    private calculatePositionIL;
    private calculateRiskScore;
    private calculateDiversificationScore;
    private generateActiveRanges;
}
//# sourceMappingURL=liquidity_manager.d.ts.map