"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.secureRandom = secureRandom;
exports.applyRandomization = applyRandomization;
exports.calculateNextTradeAmount = calculateNextTradeAmount;
exports.calculateNextInterval = calculateNextInterval;
exports.isValidSolanaAddress = isValidSolanaAddress;
exports.isValidPrivateKey = isValidPrivateKey;
exports.solToLamports = solToLamports;
exports.lamportsToSol = lamportsToSol;
exports.calculatePriceImpact = calculatePriceImpact;
exports.calculateMinAmountOut = calculateMinAmountOut;
exports.calculateMaxAmountIn = calculateMaxAmountIn;
exports.formatNumber = formatNumber;
exports.sleep = sleep;
exports.retryWithBackoff = retryWithBackoff;
exports.validateTWAPConfig = validateTWAPConfig;
exports.calculateExecutionStats = calculateExecutionStats;
const web3_js_1 = require("@solana/web3.js");
const decimal_js_1 = __importDefault(require("decimal.js"));
/**
 * Utility functions for TWAP execution
 */
/**
 * Generate cryptographically secure random number between min and max
 */
function secureRandom(min, max) {
    const range = max - min;
    const randomBuffer = new Uint32Array(1);
    crypto.getRandomValues(randomBuffer);
    return min + (randomBuffer[0] / 0xffffffff) * range;
}
/**
 * Apply randomization to a base value
 * @param baseValue - The base value to randomize
 * @param percentage - Percentage randomization (±X%)
 * @returns Randomized value
 */
function applyRandomization(baseValue, percentage) {
    if (percentage <= 0)
        return baseValue;
    const randomFactor = secureRandom(-percentage / 100, percentage / 100);
    return baseValue * (1 + randomFactor);
}
/**
 * Calculate next trade amount with randomization
 * @param totalAmount - Total amount to trade
 * @param remainingTrades - Number of remaining trades
 * @param randomizationPercentage - Amount randomization percentage
 * @returns Next trade amount
 */
function calculateNextTradeAmount(totalAmount, remainingTrades, randomizationPercentage = 0) {
    if (remainingTrades <= 0)
        return 0;
    const baseAmount = totalAmount / remainingTrades;
    if (randomizationPercentage > 0) {
        return applyRandomization(baseAmount, randomizationPercentage);
    }
    return baseAmount;
}
/**
 * Calculate next execution interval with randomization
 * @param baseInterval - Base interval in seconds
 * @param randomizationPercentage - Interval randomization percentage
 * @returns Next interval in seconds
 */
function calculateNextInterval(baseInterval, randomizationPercentage) {
    return Math.max(1, applyRandomization(baseInterval, randomizationPercentage));
}
/**
 * Validate pool address format
 * @param address - Pool address to validate
 * @returns True if valid Solana address
 */
function isValidSolanaAddress(address) {
    try {
        new web3_js_1.PublicKey(address);
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Validate private key format
 * @param privateKey - Private key to validate
 * @returns True if valid format
 */
function isValidPrivateKey(privateKey) {
    try {
        // Check if it's a valid hex string of appropriate length
        // Solana private keys can be 64 bytes (128 hex chars) or 32 bytes (64 hex chars)
        return privateKey.length === 64 || privateKey.length === 128;
    }
    catch {
        return false;
    }
}
/**
 * Convert SOL to lamports
 * @param sol - Amount in SOL
 * @returns Amount in lamports
 */
function solToLamports(sol) {
    return Math.floor(sol * 1e9);
}
/**
 * Convert lamports to SOL
 * @param lamports - Amount in lamports
 * @returns Amount in SOL
 */
function lamportsToSol(lamports) {
    return lamports / 1e9;
}
/**
 * Calculate price impact
 * @param inputAmount - Input amount
 * @param outputAmount - Output amount
 * @param poolLiquidity - Pool liquidity
 * @returns Price impact percentage
 */
function calculatePriceImpact(inputAmount, outputAmount, poolLiquidity) {
    const impact = (inputAmount / poolLiquidity) * 100;
    return Math.min(impact, 100); // Cap at 100%
}
/**
 * Calculate minimum amount out for slippage protection
 * @param expectedAmount - Expected output amount
 * @param slippageTolerance - Slippage tolerance percentage
 * @returns Minimum amount out
 */
function calculateMinAmountOut(expectedAmount, slippageTolerance) {
    const slippageFactor = 1 - slippageTolerance / 100;
    return expectedAmount * slippageFactor;
}
/**
 * Calculate maximum amount in for slippage protection
 * @param expectedAmount - Expected input amount
 * @param slippageTolerance - Slippage tolerance percentage
 * @returns Maximum amount in
 */
function calculateMaxAmountIn(expectedAmount, slippageTolerance) {
    const slippageFactor = 1 + slippageTolerance / 100;
    return expectedAmount * slippageFactor;
}
/**
 * Format number with appropriate decimal places
 * @param value - Number to format
 * @param decimals - Number of decimal places
 * @returns Formatted string
 */
function formatNumber(value, decimals = 6) {
    return new decimal_js_1.default(value).toFixed(decimals);
}
/**
 * Sleep for specified milliseconds
 * @param ms - Milliseconds to sleep
 */
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
/**
 * Retry function with exponential backoff
 * @param fn - Function to retry
 * @param maxRetries - Maximum number of retries
 * @param baseDelay - Base delay in milliseconds
 * @returns Promise with function result
 */
async function retryWithBackoff(fn, maxRetries = 3, baseDelay = 1000) {
    let lastError;
    for (let i = 0; i <= maxRetries; i++) {
        try {
            return await fn();
        }
        catch (error) {
            lastError = error;
            if (i === maxRetries) {
                throw lastError;
            }
            const delay = baseDelay * Math.pow(2, i);
            await sleep(delay);
        }
    }
    throw lastError;
}
/**
 * Validate TWAP configuration
 * @param config - TWAP configuration to validate
 * @returns Validation result with errors
 */
function validateTWAPConfig(config) {
    const errors = [];
    if (!config.privateKey || !isValidPrivateKey(config.privateKey)) {
        errors.push('Invalid private key format');
    }
    if (!config.poolAddress || !isValidSolanaAddress(config.poolAddress)) {
        errors.push('Invalid pool address format');
    }
    if (!config.amount || config.amount <= 0) {
        errors.push('Amount must be greater than 0');
    }
    if (!config.timePeriod || config.timePeriod <= 0) {
        errors.push('Time period must be greater than 0');
    }
    if (!config.interval || config.interval <= 0) {
        errors.push('Interval must be greater than 0');
    }
    if (config.interval >= config.timePeriod) {
        errors.push('Interval must be less than time period');
    }
    if (config.percentageRandomization < 0 ||
        config.percentageRandomization > 100) {
        errors.push('Randomization percentage must be between 0 and 100');
    }
    if (config.amountRandomization &&
        (config.amountRandomization < 0 || config.amountRandomization > 50)) {
        errors.push('Amount randomization must be between 0 and 50 percent');
    }
    if (!['buy', 'sell'].includes(config.direction)) {
        errors.push('Direction must be either "buy" or "sell"');
    }
    return {
        valid: errors.length === 0,
        errors,
    };
}
/**
 * Calculate execution statistics
 * @param trades - Array of trade results
 * @param startTime - Execution start time
 * @returns Execution statistics
 */
function calculateExecutionStats(trades, startTime) {
    const successfulTrades = trades.filter((t) => t.success);
    const totalExecutionTime = Date.now() - startTime;
    if (successfulTrades.length === 0) {
        return {
            executionTime: totalExecutionTime / 1000,
            averageTradeSize: 0,
            totalFees: 0,
            successRate: 0,
            priceImpact: 0,
            bestPrice: 0,
            worstPrice: 0,
        };
    }
    const totalAmount = successfulTrades.reduce((sum, trade) => sum + trade.amount, 0);
    const totalFees = successfulTrades.reduce((sum, trade) => sum + trade.fees, 0);
    const prices = successfulTrades.map((trade) => trade.price);
    return {
        executionTime: totalExecutionTime / 1000,
        averageTradeSize: totalAmount / successfulTrades.length,
        totalFees,
        successRate: (successfulTrades.length / trades.length) * 100,
        priceImpact: 0, // Would need pool liquidity data
        bestPrice: Math.min(...prices),
        worstPrice: Math.max(...prices),
    };
}
//# sourceMappingURL=utils.js.map