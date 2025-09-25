"use strict";
/**
 * Core Concentrated Liquidity Market Maker (CLMM) implementation
 * Inspired by Uniswap V3 and Raydium CLMM mechanics
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLMM = void 0;
const decimal_js_1 = __importDefault(require("decimal.js"));
const types_1 = require("./types");
const math_utils_1 = require("./math_utils");
/**
 * Concentrated Liquidity Market Maker
 */
class CLMM {
    constructor(logger, config) {
        this.pools = new Map();
        this.events = [];
        this.logger = logger;
        this.config = {
            defaultFeeTier: 3000, // 0.3%
            maxPriceRange: new decimal_js_1.default(10), // 10x current price
            minLiquidity: new decimal_js_1.default(0.001),
            maxSlippage: new decimal_js_1.default(5), // 5%
            feeCollectionInterval: 3600, // 1 hour
            ...config,
        };
    }
    /**
     * Create a new pool
     */
    createPool(tokenA, tokenB, initialPrice, feeTier) {
        const poolId = `${tokenA.symbol}-${tokenB.symbol}`;
        if (this.pools.has(poolId)) {
            throw new types_1.CLMMException(types_1.CLMMError.POOL_NOT_FOUND, `Pool ${poolId} already exists`, 409);
        }
        const pool = {
            tokenA,
            tokenB,
            currentPrice: initialPrice,
            totalLiquidity: new decimal_js_1.default(0),
            totalFees: {
                tokenA: new decimal_js_1.default(0),
                tokenB: new decimal_js_1.default(0),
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
            initialPrice: (0, math_utils_1.formatNumber)(initialPrice),
            feeTier: pool.feeTier,
        });
        return poolId;
    }
    /**
     * Get pool information
     */
    getPool(poolId) {
        const pool = this.pools.get(poolId);
        if (!pool) {
            throw new types_1.CLMMException(types_1.CLMMError.POOL_NOT_FOUND, `Pool ${poolId} not found`, 404);
        }
        return pool;
    }
    /**
     * Get all pools
     */
    getAllPools() {
        return Array.from(this.pools.values());
    }
    /**
     * Add liquidity to a pool
     */
    addLiquidity(params) {
        const { tokenA, tokenB, amountA, amountB, priceRange, provider } = params;
        const poolId = `${tokenA.symbol}-${tokenB.symbol}`;
        const pool = this.getPool(poolId);
        // Validate amounts
        if (amountA.lte(0) || amountB.lte(0)) {
            throw new types_1.CLMMException(types_1.CLMMError.INVALID_AMOUNT, 'Amounts must be positive', 400);
        }
        // Validate price range
        if (priceRange.lower.gte(priceRange.upper)) {
            throw new types_1.CLMMException(types_1.CLMMError.INVALID_PRICE_RANGE, 'Lower price must be less than upper price', 400);
        }
        // Check if current price is within range
        if (!(0, math_utils_1.isPriceInRange)(pool.currentPrice, priceRange)) {
            throw new types_1.CLMMException(types_1.CLMMError.INVALID_PRICE_RANGE, 'Current price must be within the specified range', 400);
        }
        // Calculate liquidity
        const liquidity = (0, math_utils_1.calculateLiquidity)(amountA, amountB, priceRange, pool.currentPrice);
        if (liquidity.lt(this.config.minLiquidity)) {
            throw new types_1.CLMMException(types_1.CLMMError.INVALID_AMOUNT, `Liquidity below minimum: ${(0, math_utils_1.formatNumber)(liquidity)}`, 400);
        }
        // Calculate LP tokens to mint
        const lpTokens = (0, math_utils_1.calculateLPTokens)(amountA, amountB, pool.totalLiquidity, pool.currentPrice);
        // Create position
        const positionId = (0, types_1.generateId)();
        const position = {
            id: positionId,
            tokenA,
            tokenB,
            amountA,
            amountB,
            priceRange,
            lpTokens,
            feesEarned: {
                tokenA: new decimal_js_1.default(0),
                tokenB: new decimal_js_1.default(0),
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
            amountA: (0, math_utils_1.formatNumber)(amountA),
            amountB: (0, math_utils_1.formatNumber)(amountB),
            liquidity: (0, math_utils_1.formatNumber)(liquidity),
            lpTokens: (0, math_utils_1.formatNumber)(lpTokens),
        });
        this.logger.info('Liquidity added', {
            poolId,
            positionId,
            amountA: (0, math_utils_1.formatNumber)(amountA),
            amountB: (0, math_utils_1.formatNumber)(amountB),
            liquidity: (0, math_utils_1.formatNumber)(liquidity),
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
    removeLiquidity(params) {
        const { positionId, lpTokens, minAmountA, minAmountB, recipient } = params;
        // Find position
        const position = this.findPosition(positionId);
        if (!position) {
            throw new types_1.CLMMException(types_1.CLMMError.POSITION_NOT_FOUND, `Position ${positionId} not found`, 404);
        }
        // Validate LP tokens
        if (lpTokens.gt(position.lpTokens)) {
            throw new types_1.CLMMException(types_1.CLMMError.INSUFFICIENT_FUNDS, 'Insufficient LP tokens', 400);
        }
        // Calculate proportional amounts
        const ratio = lpTokens.div(position.lpTokens);
        const amountA = position.amountA.mul(ratio);
        const amountB = position.amountB.mul(ratio);
        // Check slippage
        if (amountA.lt(minAmountA) || amountB.lt(minAmountB)) {
            throw new types_1.CLMMException(types_1.CLMMError.SLIPPAGE_EXCEEDED, 'Slippage tolerance exceeded', 400);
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
        const liquidityRemoved = (0, math_utils_1.calculateLiquidity)(amountA, amountB, position.priceRange, pool.currentPrice);
        pool.totalLiquidity = pool.totalLiquidity.sub(liquidityRemoved);
        // Log event
        this.logEvent('REMOVE_LIQUIDITY', {
            poolId,
            positionId,
            recipient,
            amountA: (0, math_utils_1.formatNumber)(amountA),
            amountB: (0, math_utils_1.formatNumber)(amountB),
            lpTokensBurned: (0, math_utils_1.formatNumber)(lpTokens),
        });
        this.logger.info('Liquidity removed', {
            poolId,
            positionId,
            amountA: (0, math_utils_1.formatNumber)(amountA),
            amountB: (0, math_utils_1.formatNumber)(amountB),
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
    swap(params) {
        const { tokenIn, tokenOut, amountIn, minAmountOut, priceLimit, recipient } = params;
        const poolId = `${tokenIn.symbol}-${tokenOut.symbol}`;
        const pool = this.getPool(poolId);
        // Validate input
        if (amountIn.lte(0)) {
            throw new types_1.CLMMException(types_1.CLMMError.INVALID_AMOUNT, 'Input amount must be positive', 400);
        }
        // Find positions that can fulfill the swap
        const activePositions = this.getActivePositions(pool, pool.currentPrice);
        if (activePositions.length === 0) {
            throw new types_1.CLMMException(types_1.CLMMError.INSUFFICIENT_LIQUIDITY, 'No active liquidity positions', 400);
        }
        let totalAmountOut = new decimal_js_1.default(0);
        let totalFees = new decimal_js_1.default(0);
        let newPrice = pool.currentPrice;
        const affectedPositions = [];
        let remainingAmountIn = amountIn;
        // Execute swap across positions
        for (const position of activePositions) {
            if (remainingAmountIn.lte(0))
                break;
            try {
                const liquidity = (0, math_utils_1.calculateLiquidity)(position.amountA, position.amountB, position.priceRange, newPrice);
                const result = (0, math_utils_1.calculateSwapOutput)(remainingAmountIn, liquidity, newPrice, position.priceRange, new decimal_js_1.default(pool.feeTier).div(10000));
                totalAmountOut = totalAmountOut.add(result.amountOut);
                totalFees = totalFees.add(remainingAmountIn.mul(new decimal_js_1.default(pool.feeTier).div(10000)));
                // Update position amounts
                const amounts = (0, math_utils_1.calculateAmountsFromLiquidity)(liquidity, position.priceRange, result.newPrice);
                position.amountA = amounts.amountA;
                position.amountB = amounts.amountB;
                position.updatedAt = Date.now();
                newPrice = result.newPrice;
                affectedPositions.push(position.id);
                // Reduce remaining input amount
                remainingAmountIn = remainingAmountIn.sub(result.amountOut);
            }
            catch (error) {
                // Skip position if it can't fulfill the swap
                continue;
            }
        }
        // Check slippage
        if (totalAmountOut.lt(minAmountOut)) {
            throw new types_1.CLMMException(types_1.CLMMError.SLIPPAGE_EXCEEDED, `Slippage exceeded: expected ${(0, math_utils_1.formatNumber)(minAmountOut)}, got ${(0, math_utils_1.formatNumber)(totalAmountOut)}`, 400);
        }
        // Check price limit
        if (priceLimit && newPrice.gt(priceLimit)) {
            throw new types_1.CLMMException(types_1.CLMMError.SLIPPAGE_EXCEEDED, 'Price limit exceeded', 400);
        }
        // Update pool price
        pool.currentPrice = newPrice;
        pool.totalFees.tokenA = pool.totalFees.tokenA.add(totalFees);
        // Calculate price impact
        const priceImpact = (0, math_utils_1.calculatePriceImpact)(params.amountIn, pool.totalLiquidity, pool.currentPrice, { lower: new decimal_js_1.default(0), upper: new decimal_js_1.default(Infinity) });
        // Log event
        this.logEvent('SWAP', {
            poolId,
            tokenIn: tokenIn.symbol,
            tokenOut: tokenOut.symbol,
            amountIn: (0, math_utils_1.formatNumber)(params.amountIn),
            amountOut: (0, math_utils_1.formatNumber)(totalAmountOut),
            priceImpact: (0, math_utils_1.formatNumber)(priceImpact.impact),
            recipient,
        });
        this.logger.info('Swap executed', {
            poolId,
            amountIn: (0, math_utils_1.formatNumber)(params.amountIn),
            amountOut: (0, math_utils_1.formatNumber)(totalAmountOut),
            priceImpact: (0, math_utils_1.formatNumber)(priceImpact.impact),
            newPrice: (0, math_utils_1.formatNumber)(newPrice),
        });
        return {
            amountOut: totalAmountOut,
            priceImpact: priceImpact.impact,
            fees: totalFees,
            effectivePrice: params.amountIn.div(totalAmountOut),
            affectedPositions,
            txHash: `tx_${(0, types_1.generateId)()}`,
        };
    }
    /**
     * Get position by ID
     */
    getPosition(positionId) {
        return this.findPosition(positionId);
    }
    /**
     * Get all positions for a user
     */
    getUserPositions(userAddress) {
        const positions = [];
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
    getPoolStats(poolId) {
        const pool = this.getPool(poolId);
        const positions = Array.from(pool.positions.values());
        const activePositions = positions.filter((p) => p.lpTokens.gt(0));
        const totalVolume = pool.totalFees.tokenA.add(pool.totalFees.tokenB);
        const totalFees = totalVolume.mul(new decimal_js_1.default(pool.feeTier).div(10000));
        const liquidityDistribution = positions.map((position) => ({
            priceRange: position.priceRange,
            liquidity: (0, math_utils_1.calculateLiquidity)(position.amountA, position.amountB, position.priceRange, pool.currentPrice),
            percentage: new decimal_js_1.default(0), // Would calculate based on total liquidity
        }));
        const averagePositionSize = activePositions.length > 0
            ? positions
                .reduce((sum, p) => sum.add(p.amountA.add(p.amountB)), new decimal_js_1.default(0))
                .div(activePositions.length)
            : new decimal_js_1.default(0);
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
    collectFees(positionId) {
        const position = this.findPosition(positionId);
        if (!position) {
            throw new types_1.CLMMException(types_1.CLMMError.POSITION_NOT_FOUND, `Position ${positionId} not found`, 404);
        }
        const fees = { ...position.feesEarned };
        position.feesEarned.tokenA = new decimal_js_1.default(0);
        position.feesEarned.tokenB = new decimal_js_1.default(0);
        position.updatedAt = Date.now();
        this.logger.info('Fees collected', {
            positionId,
            tokenA: (0, math_utils_1.formatNumber)(fees.tokenA),
            tokenB: (0, math_utils_1.formatNumber)(fees.tokenB),
        });
        return fees;
    }
    /**
     * Get events
     */
    getEvents(type) {
        if (type) {
            return this.events.filter((event) => event.type === type);
        }
        return [...this.events];
    }
    /**
     * Private helper methods
     */
    findPosition(positionId) {
        for (const pool of this.pools.values()) {
            const position = pool.positions.get(positionId);
            if (position) {
                return position;
            }
        }
        return null;
    }
    getActivePositions(pool, currentPrice) {
        return Array.from(pool.positions.values()).filter((position) => position.lpTokens.gt(0) &&
            (0, math_utils_1.isPriceInRange)(currentPrice, position.priceRange));
    }
    logEvent(type, data) {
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
exports.CLMM = CLMM;
//# sourceMappingURL=clmm.js.map