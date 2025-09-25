"use strict";
/**
 * Advanced Liquidity Management for CLMM
 * Provides higher-level functions for position management and optimization
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LiquidityManager = exports.LiquidityStrategy = void 0;
const decimal_js_1 = __importDefault(require("decimal.js"));
const types_1 = require("./types");
const math_utils_1 = require("./math_utils");
/**
 * Liquidity management strategies
 */
var LiquidityStrategy;
(function (LiquidityStrategy) {
    LiquidityStrategy["FULL_RANGE"] = "FULL_RANGE";
    LiquidityStrategy["TIGHT_RANGE"] = "TIGHT_RANGE";
    LiquidityStrategy["WIDE_RANGE"] = "WIDE_RANGE";
    LiquidityStrategy["ACTIVE_RANGE"] = "ACTIVE_RANGE";
    LiquidityStrategy["PASSIVE_RANGE"] = "PASSIVE_RANGE";
})(LiquidityStrategy || (exports.LiquidityStrategy = LiquidityStrategy = {}));
/**
 * Advanced Liquidity Manager
 */
class LiquidityManager {
    constructor(clmm, logger) {
        this.positions = new Map();
        this.clmm = clmm;
        this.logger = logger;
    }
    /**
     * Add liquidity with strategy
     */
    addLiquidityWithStrategy(params, options) {
        const { strategy, rangePercentage, feeOptimization } = options;
        // Adjust amounts based on strategy
        let { amountA, amountB, priceRange } = params;
        if (strategy === LiquidityStrategy.FULL_RANGE) {
            priceRange = this.calculateFullRange(params.tokenA, params.tokenB);
        }
        else if (strategy === LiquidityStrategy.ACTIVE_RANGE) {
            const poolId = `${params.tokenA.symbol}-${params.tokenB.symbol}`;
            const pool = this.clmm.getPool(poolId);
            priceRange = this.calculateActiveRange(pool.currentPrice, rangePercentage || (0, math_utils_1.parseDecimal)(0.2));
        }
        else if (strategy === LiquidityStrategy.TIGHT_RANGE) {
            const poolId = `${params.tokenA.symbol}-${params.tokenB.symbol}`;
            const pool = this.clmm.getPool(poolId);
            priceRange = this.calculateTightRange(pool.currentPrice, rangePercentage || (0, math_utils_1.parseDecimal)(0.1));
        }
        // Optimize for fees if requested
        if (feeOptimization) {
            const optimizedRange = this.optimizeForFees(priceRange, params.tokenA, params.tokenB);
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
    autoRebalance(userAddress) {
        const positions = this.clmm.getUserPositions(userAddress);
        const recommendations = [];
        for (const position of positions) {
            const options = this.positions.get(position.id);
            if (!options)
                continue;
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
    analyzePortfolio(userAddress) {
        const positions = this.clmm.getUserPositions(userAddress);
        let totalValue = new decimal_js_1.default(0);
        let totalFees = new decimal_js_1.default(0);
        let totalEfficiency = new decimal_js_1.default(0);
        let totalIL = new decimal_js_1.default(0);
        let activePositions = 0;
        for (const position of positions) {
            if (position.lpTokens.gt(0)) {
                activePositions++;
                // Calculate position value (simplified)
                const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
                const pool = this.clmm.getPool(poolId);
                const positionValue = position.amountA.add(position.amountB.mul(pool.currentPrice));
                totalValue = totalValue.add(positionValue);
                // Calculate fees
                const positionFees = position.feesEarned.tokenA.add(position.feesEarned.tokenB.mul(pool.currentPrice));
                totalFees = totalFees.add(positionFees);
                // Calculate efficiency
                const efficiency = (0, math_utils_1.calculateCapitalEfficiency)(this.calculatePositionLiquidity(position), this.calculateFullRangeLiquidity(position));
                totalEfficiency = totalEfficiency.add(efficiency);
                // Calculate impermanent loss
                const il = this.calculatePositionIL(position, pool.currentPrice);
                totalIL = totalIL.add(il);
            }
        }
        const averageEfficiency = activePositions > 0
            ? totalEfficiency.div(activePositions)
            : new decimal_js_1.default(0);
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
    optimizeAllocation(tokenA, tokenB, totalAmountA, totalAmountB, strategy) {
        const allocations = [];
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
                const ranges = this.generateActiveRanges(pool.currentPrice, new decimal_js_1.default(0.2));
                const amountPerRange = new decimal_js_1.default(1).div(ranges.length);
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
                    range: this.calculateTightRange(pool.currentPrice, new decimal_js_1.default(0.1)),
                    amountA: totalAmountA,
                    amountB: totalAmountB,
                });
                break;
            default:
                // Default to active range
                allocations.push({
                    range: this.calculateActiveRange(pool.currentPrice, new decimal_js_1.default(0.2)),
                    amountA: totalAmountA,
                    amountB: totalAmountB,
                });
        }
        return allocations;
    }
    /**
     * Calculate optimal fees for a position
     */
    calculateOptimalFees(position) {
        const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
        const pool = this.clmm.getPool(poolId);
        // Calculate fees based on trading volume and position size
        const positionLiquidity = this.calculatePositionLiquidity(position);
        const totalLiquidity = pool.totalLiquidity;
        if (totalLiquidity.isZero())
            return new decimal_js_1.default(0);
        const liquidityShare = positionLiquidity.div(totalLiquidity);
        const poolStats = this.clmm.getPoolStats(poolId);
        // Estimate daily fees based on volume
        const dailyFees = poolStats.fees24h.mul(liquidityShare);
        return dailyFees;
    }
    /**
     * Private helper methods
     */
    calculateFullRange(tokenA, tokenB) {
        return (0, types_1.createPriceRange)(0.001, 1000000); // Very wide range
    }
    calculateActiveRange(currentPrice, rangePercentage) {
        const range = currentPrice.mul(rangePercentage);
        return (0, types_1.createPriceRange)(currentPrice.sub(range).toNumber(), currentPrice.add(range).toNumber());
    }
    calculateTightRange(currentPrice, rangePercentage) {
        const range = currentPrice.mul(rangePercentage);
        return (0, types_1.createPriceRange)(currentPrice.sub(range).toNumber(), currentPrice.add(range).toNumber());
    }
    optimizeForFees(priceRange, tokenA, tokenB) {
        // Simple fee optimization - tighten range around current price
        const poolId = `${tokenA.symbol}-${tokenB.symbol}`;
        const pool = this.clmm.getPool(poolId);
        const currentPrice = pool.currentPrice;
        const rangeSize = priceRange.upper.sub(priceRange.lower);
        const optimizedRange = rangeSize.mul(0.8); // 80% of original range
        return (0, types_1.createPriceRange)(currentPrice.sub(optimizedRange.div(2)).toNumber(), currentPrice.add(optimizedRange.div(2)).toNumber());
    }
    analyzePosition(position, options) {
        const poolId = `${position.tokenA.symbol}-${position.tokenB.symbol}`;
        const pool = this.clmm.getPool(poolId);
        const currentEfficiency = (0, math_utils_1.calculateCapitalEfficiency)(this.calculatePositionLiquidity(position), this.calculateFullRangeLiquidity(position));
        // Calculate potential efficiency with rebalanced range
        const newRange = this.calculateActiveRange(pool.currentPrice, new decimal_js_1.default(0.15));
        const potentialEfficiency = (0, math_utils_1.calculateCapitalEfficiency)(this.calculatePositionLiquidity(position), this.calculateFullRangeLiquidity(position));
        const efficiencyGain = potentialEfficiency.sub(currentEfficiency);
        const shouldRebalance = efficiencyGain.gt(options.rebalanceThreshold || new decimal_js_1.default(0.1));
        const estimatedIL = (0, math_utils_1.calculateImpermanentLoss)(position.priceRange.lower.add(position.priceRange.upper).div(2), pool.currentPrice);
        return {
            recommended: shouldRebalance,
            currentEfficiency,
            potentialEfficiency,
            action: shouldRebalance ? 'REBALANCE' : 'HOLD',
            newPriceRange: newRange,
            estimatedIL,
        };
    }
    executeRebalance(position, recommendation) {
        if (recommendation.action !== 'REBALANCE')
            return;
        // Remove current liquidity
        const removeParams = {
            positionId: position.id,
            lpTokens: position.lpTokens,
            minAmountA: position.amountA.mul(0.95), // 5% slippage tolerance
            minAmountB: position.amountB.mul(0.95),
            recipient: 'rebalance', // In real implementation, this would be user address
        };
        const removeResult = this.clmm.removeLiquidity(removeParams);
        // Add liquidity with new range
        const addParams = {
            tokenA: position.tokenA,
            tokenB: position.tokenB,
            amountA: removeResult.amountA,
            amountB: removeResult.amountB,
            priceRange: recommendation.newPriceRange,
            provider: 'rebalance',
            slippageTolerance: new decimal_js_1.default(5),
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
    calculatePositionLiquidity(position) {
        // Simplified liquidity calculation
        return position.amountA.add(position.amountB);
    }
    calculateFullRangeLiquidity(position) {
        // Simplified full range liquidity calculation
        return position.amountA.add(position.amountB);
    }
    calculatePositionIL(position, currentPrice) {
        const initialPrice = position.priceRange.lower
            .add(position.priceRange.upper)
            .div(2);
        return (0, math_utils_1.calculateImpermanentLoss)(initialPrice, currentPrice);
    }
    calculateRiskScore(positions) {
        // Simplified risk calculation based on concentration
        const totalPositions = positions.length;
        const maxPositions = 10; // Assume max 10 positions is ideal
        const concentrationRisk = totalPositions > 0
            ? new decimal_js_1.default(100).sub(new decimal_js_1.default(totalPositions).div(maxPositions).mul(100))
            : new decimal_js_1.default(100);
        return concentrationRisk;
    }
    calculateDiversificationScore(positions) {
        // Simplified diversification calculation
        const uniqueTokens = new Set();
        positions.forEach((position) => {
            uniqueTokens.add(position.tokenA.symbol);
            uniqueTokens.add(position.tokenB.symbol);
        });
        return new decimal_js_1.default(uniqueTokens.size).div(10).mul(100); // Assume 10 tokens is max diversification
    }
    generateActiveRanges(currentPrice, rangePercentage) {
        const ranges = [];
        const baseRange = currentPrice.mul(rangePercentage);
        // Generate 3 overlapping ranges
        for (let i = 0; i < 3; i++) {
            const offset = baseRange.mul(i - 1).div(3);
            const rangeSize = baseRange.mul(0.6);
            ranges.push((0, types_1.createPriceRange)(currentPrice.add(offset).sub(rangeSize.div(2)).toNumber(), currentPrice.add(offset).add(rangeSize.div(2)).toNumber()));
        }
        return ranges;
    }
}
exports.LiquidityManager = LiquidityManager;
//# sourceMappingURL=liquidity_manager.js.map