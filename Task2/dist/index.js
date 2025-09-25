#!/usr/bin/env node
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LiquidityStrategy = exports.LiquidityManager = exports.CLMM = void 0;
const winston_1 = __importDefault(require("winston"));
const dotenv_1 = __importDefault(require("dotenv"));
const clmm_1 = require("./clmm");
const liquidity_manager_1 = require("./liquidity_manager");
const types_1 = require("./types");
const math_utils_1 = require("./math_utils");
const math_utils_2 = require("./math_utils");
// Load environment variables
dotenv_1.default.config();
/**
 * Configure logger
 */
const logger = winston_1.default.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json()),
    transports: [
        new winston_1.default.transports.Console({
            format: winston_1.default.format.combine(winston_1.default.format.colorize(), winston_1.default.format.simple()),
        }),
        new winston_1.default.transports.File({
            filename: process.env.LOG_FILE || 'logs/clmm.log',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
        }),
    ],
});
/**
 * Example usage and demonstration
 */
async function main() {
    try {
        logger.info('Starting CLMM Prototype Demo');
        // Create CLMM instance
        const clmm = new clmm_1.CLMM(logger, {
            defaultFeeTier: 3000, // 0.3%
            maxPriceRange: (0, math_utils_1.parseDecimal)(10),
            minLiquidity: (0, math_utils_1.parseDecimal)(0.001),
            maxSlippage: (0, math_utils_1.parseDecimal)(5),
            feeCollectionInterval: 3600,
        });
        // Create liquidity manager
        const liquidityManager = new liquidity_manager_1.LiquidityManager(clmm, logger);
        // Create example tokens
        const SOL = (0, types_1.createToken)('SOL', 'Solana', 9, 'So11111111111111111111111111111111111111112');
        const USDC = (0, types_1.createToken)('USDC', 'USD Coin', 6, 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
        // Create a pool
        const poolId = clmm.createPool(SOL, USDC, (0, math_utils_1.parseDecimal)(100), 3000); // SOL/USDC at $100
        logger.info('Pool created', { poolId });
        // Demo 1: Add liquidity with different strategies
        logger.info('=== Demo 1: Adding Liquidity ===');
        // Full range liquidity
        const fullRangeResult = liquidityManager.addLiquidityWithStrategy({
            tokenA: SOL,
            tokenB: USDC,
            amountA: (0, math_utils_1.parseDecimal)(10), // 10 SOL
            amountB: (0, math_utils_1.parseDecimal)(1000), // 1000 USDC
            priceRange: (0, types_1.createPriceRange)(50, 200),
            provider: 'user1',
        }, {
            strategy: liquidity_manager_1.LiquidityStrategy.FULL_RANGE,
        });
        logger.info('Full range liquidity added', {
            positionId: fullRangeResult.positionId,
            lpTokens: (0, math_utils_2.formatNumber)(fullRangeResult.result.lpTokens),
        });
        // Tight range liquidity
        const tightRangeResult = liquidityManager.addLiquidityWithStrategy({
            tokenA: SOL,
            tokenB: USDC,
            amountA: (0, math_utils_1.parseDecimal)(5), // 5 SOL
            amountB: (0, math_utils_1.parseDecimal)(500), // 500 USDC
            priceRange: (0, types_1.createPriceRange)(95, 105),
            provider: 'user2',
        }, {
            strategy: liquidity_manager_1.LiquidityStrategy.TIGHT_RANGE,
            rangePercentage: (0, math_utils_1.parseDecimal)(0.1), // 10% range
        });
        logger.info('Tight range liquidity added', {
            positionId: tightRangeResult.positionId,
            lpTokens: (0, math_utils_2.formatNumber)(tightRangeResult.result.lpTokens),
        });
        // Demo 2: Execute swaps
        logger.info('=== Demo 2: Executing Swaps ===');
        // Swap SOL for USDC
        const swapResult1 = clmm.swap({
            tokenIn: SOL,
            tokenOut: USDC,
            amountIn: (0, math_utils_1.parseDecimal)(1), // 1 SOL
            minAmountOut: (0, math_utils_1.parseDecimal)(95), // Min 95 USDC
            recipient: 'swapper1',
        });
        logger.info('Swap 1 executed', {
            amountIn: (0, math_utils_2.formatNumber)((0, math_utils_1.parseDecimal)(1)),
            amountOut: (0, math_utils_2.formatNumber)(swapResult1.amountOut),
            priceImpact: (0, math_utils_2.formatNumber)(swapResult1.priceImpact),
            fees: (0, math_utils_2.formatNumber)(swapResult1.fees),
        });
        // Swap USDC for SOL
        const swapResult2 = clmm.swap({
            tokenIn: USDC,
            tokenOut: SOL,
            amountIn: (0, math_utils_1.parseDecimal)(100), // 100 USDC
            minAmountOut: (0, math_utils_1.parseDecimal)(0.95), // Min 0.95 SOL
            recipient: 'swapper2',
        });
        logger.info('Swap 2 executed', {
            amountIn: (0, math_utils_2.formatNumber)((0, math_utils_1.parseDecimal)(100)),
            amountOut: (0, math_utils_2.formatNumber)(swapResult2.amountOut),
            priceImpact: (0, math_utils_2.formatNumber)(swapResult2.priceImpact),
            fees: (0, math_utils_2.formatNumber)(swapResult2.fees),
        });
        // Demo 3: Remove liquidity
        logger.info('=== Demo 3: Removing Liquidity ===');
        const removeResult = clmm.removeLiquidity({
            positionId: fullRangeResult.positionId,
            lpTokens: fullRangeResult.result.lpTokens.mul((0, math_utils_1.parseDecimal)(0.5)), // Remove 50%
            minAmountA: (0, math_utils_1.parseDecimal)(4.5), // Min 4.5 SOL
            minAmountB: (0, math_utils_1.parseDecimal)(450), // Min 450 USDC
            recipient: 'user1',
        });
        logger.info('Liquidity removed', {
            amountA: (0, math_utils_2.formatNumber)(removeResult.amountA),
            amountB: (0, math_utils_2.formatNumber)(removeResult.amountB),
            feesCollected: {
                tokenA: (0, math_utils_2.formatNumber)(removeResult.feesCollected.tokenA),
                tokenB: (0, math_utils_2.formatNumber)(removeResult.feesCollected.tokenB),
            },
        });
        // Demo 4: Portfolio analysis
        logger.info('=== Demo 4: Portfolio Analysis ===');
        const portfolioAnalysis = liquidityManager.analyzePortfolio('user1');
        logger.info('Portfolio analysis', {
            totalValue: (0, math_utils_2.formatNumber)(portfolioAnalysis.totalValue),
            totalFees: (0, math_utils_2.formatNumber)(portfolioAnalysis.totalFees),
            averageEfficiency: (0, math_utils_2.formatNumber)(portfolioAnalysis.averageEfficiency),
            totalIL: (0, math_utils_2.formatNumber)(portfolioAnalysis.totalIL),
            activePositions: portfolioAnalysis.activePositions,
            riskScore: (0, math_utils_2.formatNumber)(portfolioAnalysis.riskScore),
            diversificationScore: (0, math_utils_2.formatNumber)(portfolioAnalysis.diversificationScore),
        });
        // Demo 5: Pool statistics
        logger.info('=== Demo 5: Pool Statistics ===');
        const poolStats = clmm.getPoolStats(poolId);
        logger.info('Pool statistics', {
            volume24h: (0, math_utils_2.formatNumber)(poolStats.volume24h),
            fees24h: (0, math_utils_2.formatNumber)(poolStats.fees24h),
            activePositions: poolStats.activePositions,
            averagePositionSize: (0, math_utils_2.formatNumber)(poolStats.averagePositionSize),
        });
        // Demo 6: Fee collection
        logger.info('=== Demo 6: Fee Collection ===');
        const feesCollected = clmm.collectFees(tightRangeResult.positionId);
        logger.info('Fees collected', {
            positionId: tightRangeResult.positionId,
            tokenA: (0, math_utils_2.formatNumber)(feesCollected.tokenA),
            tokenB: (0, math_utils_2.formatNumber)(feesCollected.tokenB),
        });
        // Demo 7: Rebalancing recommendations
        logger.info('=== Demo 7: Rebalancing Analysis ===');
        const rebalanceRecommendations = liquidityManager.autoRebalance('user1');
        logger.info('Rebalancing recommendations', {
            recommendationsCount: rebalanceRecommendations.length,
            recommendations: rebalanceRecommendations.map((rec) => ({
                recommended: rec.recommended,
                currentEfficiency: (0, math_utils_2.formatNumber)(rec.currentEfficiency),
                potentialEfficiency: (0, math_utils_2.formatNumber)(rec.potentialEfficiency),
                action: rec.action,
            })),
        });
        logger.info('CLMM Prototype Demo completed successfully');
    }
    catch (error) {
        logger.error('Demo failed:', error);
        process.exit(1);
    }
}
/**
 * CLI interface for interactive testing
 */
function runInteractiveDemo() {
    const readline = require('readline');
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const clmm = new clmm_1.CLMM(logger);
    const liquidityManager = new liquidity_manager_1.LiquidityManager(clmm, logger);
    console.log('\n=== CLMM Interactive Demo ===');
    console.log('Commands:');
    console.log('  create-pool <tokenA> <tokenB> <price> <fee>');
    console.log('  add-liquidity <tokenA> <tokenB> <amountA> <amountB> <lower> <upper>');
    console.log('  swap <tokenIn> <tokenOut> <amountIn> <minAmountOut>');
    console.log('  remove-liquidity <positionId> <lpTokens>');
    console.log('  pool-stats <poolId>');
    console.log('  portfolio <user>');
    console.log('  quit');
    const prompt = () => {
        rl.question('\n> ', (input) => {
            const [command, ...args] = input.trim().split(' ');
            try {
                switch (command) {
                    case 'create-pool':
                        if (args.length < 4) {
                            console.log('Usage: create-pool <tokenA> <tokenB> <price> <fee>');
                            break;
                        }
                        const tokenA = (0, types_1.createToken)(args[0], args[0], 18, args[0]);
                        const tokenB = (0, types_1.createToken)(args[1], args[1], 18, args[1]);
                        const price = (0, math_utils_1.parseDecimal)(args[2]);
                        const fee = parseInt(args[3]);
                        const poolId = clmm.createPool(tokenA, tokenB, price, fee);
                        console.log(`Pool created: ${poolId}`);
                        break;
                    case 'add-liquidity':
                        if (args.length < 7) {
                            console.log('Usage: add-liquidity <tokenA> <tokenB> <amountA> <amountB> <lower> <upper>');
                            break;
                        }
                        const addResult = clmm.addLiquidity({
                            tokenA: (0, types_1.createToken)(args[0], args[0], 18, args[0]),
                            tokenB: (0, types_1.createToken)(args[1], args[1], 18, args[1]),
                            amountA: (0, math_utils_1.parseDecimal)(args[2]),
                            amountB: (0, math_utils_1.parseDecimal)(args[3]),
                            priceRange: (0, types_1.createPriceRange)(args[4], args[5]),
                            provider: 'user',
                        });
                        console.log(`Liquidity added: ${addResult.positionId}`);
                        break;
                    case 'swap':
                        if (args.length < 4) {
                            console.log('Usage: swap <tokenIn> <tokenOut> <amountIn> <minAmountOut>');
                            break;
                        }
                        const swapResult = clmm.swap({
                            tokenIn: (0, types_1.createToken)(args[0], args[0], 18, args[0]),
                            tokenOut: (0, types_1.createToken)(args[1], args[1], 18, args[1]),
                            amountIn: (0, math_utils_1.parseDecimal)(args[2]),
                            minAmountOut: (0, math_utils_1.parseDecimal)(args[3]),
                            recipient: 'user',
                        });
                        console.log(`Swap result: ${(0, math_utils_2.formatNumber)(swapResult.amountOut)} ${args[1]}`);
                        break;
                    case 'remove-liquidity':
                        if (args.length < 3) {
                            console.log('Usage: remove-liquidity <positionId> <lpTokens>');
                            break;
                        }
                        const removeResult = clmm.removeLiquidity({
                            positionId: args[0],
                            lpTokens: (0, math_utils_1.parseDecimal)(args[1]),
                            minAmountA: (0, math_utils_1.parseDecimal)(0),
                            minAmountB: (0, math_utils_1.parseDecimal)(0),
                            recipient: 'user',
                        });
                        console.log(`Liquidity removed: ${(0, math_utils_2.formatNumber)(removeResult.amountA)} + ${(0, math_utils_2.formatNumber)(removeResult.amountB)}`);
                        break;
                    case 'pool-stats':
                        if (args.length < 1) {
                            console.log('Usage: pool-stats <poolId>');
                            break;
                        }
                        const stats = clmm.getPoolStats(args[0]);
                        console.log('Pool stats:', stats);
                        break;
                    case 'portfolio':
                        if (args.length < 1) {
                            console.log('Usage: portfolio <user>');
                            break;
                        }
                        const analysis = liquidityManager.analyzePortfolio(args[0]);
                        console.log('Portfolio analysis:', analysis);
                        break;
                    case 'quit':
                        rl.close();
                        return;
                    default:
                        console.log('Unknown command');
                }
            }
            catch (error) {
                console.log('Error:', error.message);
            }
            prompt();
        });
    };
    prompt();
}
/**
 * Run the application
 */
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.includes('--interactive') || args.includes('-i')) {
        runInteractiveDemo();
    }
    else if (args.includes('--help') || args.includes('-h')) {
        console.log(`
CLMM Prototype

Usage:
  npm start                    # Run demonstration
  npm start --interactive     # Run interactive demo
  npm start --help           # Show this help

Examples:
  # Run full demonstration
  npm start

  # Run interactive CLI
  npm start --interactive

  # Show help
  npm start --help
`);
    }
    else {
        main().catch((error) => {
            console.error('Unhandled error:', error);
            process.exit(1);
        });
    }
}
var clmm_2 = require("./clmm");
Object.defineProperty(exports, "CLMM", { enumerable: true, get: function () { return clmm_2.CLMM; } });
var liquidity_manager_2 = require("./liquidity_manager");
Object.defineProperty(exports, "LiquidityManager", { enumerable: true, get: function () { return liquidity_manager_2.LiquidityManager; } });
Object.defineProperty(exports, "LiquidityStrategy", { enumerable: true, get: function () { return liquidity_manager_2.LiquidityStrategy; } });
__exportStar(require("./types"), exports);
__exportStar(require("./math_utils"), exports);
//# sourceMappingURL=index.js.map