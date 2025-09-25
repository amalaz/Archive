#!/usr/bin/env node

import winston from 'winston';
import dotenv from 'dotenv';
import { CLMM } from './clmm';
import { LiquidityManager, LiquidityStrategy } from './liquidity_manager';
import { Token, createToken, createPriceRange } from './types';
import { parseDecimal } from './math_utils';
import { formatNumber } from './math_utils';

// Load environment variables
dotenv.config();

/**
 * Configure logger
 */
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
    new winston.transports.File({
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
    const clmm = new CLMM(logger, {
      defaultFeeTier: 3000, // 0.3%
      maxPriceRange: parseDecimal(10),
      minLiquidity: parseDecimal(0.001),
      maxSlippage: parseDecimal(5),
      feeCollectionInterval: 3600,
    });

    // Create liquidity manager
    const liquidityManager = new LiquidityManager(clmm, logger);

    // Create example tokens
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

    // Create a pool
    const poolId = clmm.createPool(SOL, USDC, parseDecimal(100), 3000); // SOL/USDC at $100
    logger.info('Pool created', { poolId });

    // Demo 1: Add liquidity with different strategies
    logger.info('=== Demo 1: Adding Liquidity ===');

    // Full range liquidity
    const fullRangeResult = liquidityManager.addLiquidityWithStrategy(
      {
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(10), // 10 SOL
        amountB: parseDecimal(1000), // 1000 USDC
        priceRange: createPriceRange(50, 200),
        provider: 'user1',
      },
      {
        strategy: LiquidityStrategy.FULL_RANGE,
      }
    );

    logger.info('Full range liquidity added', {
      positionId: fullRangeResult.positionId,
      lpTokens: formatNumber(fullRangeResult.result.lpTokens),
    });

    // Tight range liquidity
    const tightRangeResult = liquidityManager.addLiquidityWithStrategy(
      {
        tokenA: SOL,
        tokenB: USDC,
        amountA: parseDecimal(5), // 5 SOL
        amountB: parseDecimal(500), // 500 USDC
        priceRange: createPriceRange(95, 105),
        provider: 'user2',
      },
      {
        strategy: LiquidityStrategy.TIGHT_RANGE,
        rangePercentage: parseDecimal(0.1), // 10% range
      }
    );

    logger.info('Tight range liquidity added', {
      positionId: tightRangeResult.positionId,
      lpTokens: formatNumber(tightRangeResult.result.lpTokens),
    });

    // Demo 2: Execute swaps
    logger.info('=== Demo 2: Executing Swaps ===');

    // Swap SOL for USDC
    const swapResult1 = clmm.swap({
      tokenIn: SOL,
      tokenOut: USDC,
      amountIn: parseDecimal(1), // 1 SOL
      minAmountOut: parseDecimal(95), // Min 95 USDC
      recipient: 'swapper1',
    });

    logger.info('Swap 1 executed', {
      amountIn: formatNumber(parseDecimal(1)),
      amountOut: formatNumber(swapResult1.amountOut),
      priceImpact: formatNumber(swapResult1.priceImpact),
      fees: formatNumber(swapResult1.fees),
    });

    // Swap USDC for SOL
    const swapResult2 = clmm.swap({
      tokenIn: USDC,
      tokenOut: SOL,
      amountIn: parseDecimal(100), // 100 USDC
      minAmountOut: parseDecimal(0.95), // Min 0.95 SOL
      recipient: 'swapper2',
    });

    logger.info('Swap 2 executed', {
      amountIn: formatNumber(parseDecimal(100)),
      amountOut: formatNumber(swapResult2.amountOut),
      priceImpact: formatNumber(swapResult2.priceImpact),
      fees: formatNumber(swapResult2.fees),
    });

    // Demo 3: Remove liquidity
    logger.info('=== Demo 3: Removing Liquidity ===');

    const removeResult = clmm.removeLiquidity({
      positionId: fullRangeResult.positionId,
      lpTokens: fullRangeResult.result.lpTokens.mul(parseDecimal(0.5)), // Remove 50%
      minAmountA: parseDecimal(4.5), // Min 4.5 SOL
      minAmountB: parseDecimal(450), // Min 450 USDC
      recipient: 'user1',
    });

    logger.info('Liquidity removed', {
      amountA: formatNumber(removeResult.amountA),
      amountB: formatNumber(removeResult.amountB),
      feesCollected: {
        tokenA: formatNumber(removeResult.feesCollected.tokenA),
        tokenB: formatNumber(removeResult.feesCollected.tokenB),
      },
    });

    // Demo 4: Portfolio analysis
    logger.info('=== Demo 4: Portfolio Analysis ===');

    const portfolioAnalysis = liquidityManager.analyzePortfolio('user1');
    logger.info('Portfolio analysis', {
      totalValue: formatNumber(portfolioAnalysis.totalValue),
      totalFees: formatNumber(portfolioAnalysis.totalFees),
      averageEfficiency: formatNumber(portfolioAnalysis.averageEfficiency),
      totalIL: formatNumber(portfolioAnalysis.totalIL),
      activePositions: portfolioAnalysis.activePositions,
      riskScore: formatNumber(portfolioAnalysis.riskScore),
      diversificationScore: formatNumber(
        portfolioAnalysis.diversificationScore
      ),
    });

    // Demo 5: Pool statistics
    logger.info('=== Demo 5: Pool Statistics ===');

    const poolStats = clmm.getPoolStats(poolId);
    logger.info('Pool statistics', {
      volume24h: formatNumber(poolStats.volume24h),
      fees24h: formatNumber(poolStats.fees24h),
      activePositions: poolStats.activePositions,
      averagePositionSize: formatNumber(poolStats.averagePositionSize),
    });

    // Demo 6: Fee collection
    logger.info('=== Demo 6: Fee Collection ===');

    const feesCollected = clmm.collectFees(tightRangeResult.positionId);
    logger.info('Fees collected', {
      positionId: tightRangeResult.positionId,
      tokenA: formatNumber(feesCollected.tokenA),
      tokenB: formatNumber(feesCollected.tokenB),
    });

    // Demo 7: Rebalancing recommendations
    logger.info('=== Demo 7: Rebalancing Analysis ===');

    const rebalanceRecommendations = liquidityManager.autoRebalance('user1');
    logger.info('Rebalancing recommendations', {
      recommendationsCount: rebalanceRecommendations.length,
      recommendations: rebalanceRecommendations.map((rec) => ({
        recommended: rec.recommended,
        currentEfficiency: formatNumber(rec.currentEfficiency),
        potentialEfficiency: formatNumber(rec.potentialEfficiency),
        action: rec.action,
      })),
    });

    logger.info('CLMM Prototype Demo completed successfully');
  } catch (error) {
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

  const clmm = new CLMM(logger);
  const liquidityManager = new LiquidityManager(clmm, logger);

  console.log('\n=== CLMM Interactive Demo ===');
  console.log('Commands:');
  console.log('  create-pool <tokenA> <tokenB> <price> <fee>');
  console.log(
    '  add-liquidity <tokenA> <tokenB> <amountA> <amountB> <lower> <upper>'
  );
  console.log('  swap <tokenIn> <tokenOut> <amountIn> <minAmountOut>');
  console.log('  remove-liquidity <positionId> <lpTokens>');
  console.log('  pool-stats <poolId>');
  console.log('  portfolio <user>');
  console.log('  quit');

  const prompt = () => {
    rl.question('\n> ', (input: string) => {
      const [command, ...args] = input.trim().split(' ');

      try {
        switch (command) {
          case 'create-pool':
            if (args.length < 4) {
              console.log('Usage: create-pool <tokenA> <tokenB> <price> <fee>');
              break;
            }
            const tokenA = createToken(args[0], args[0], 18, args[0]);
            const tokenB = createToken(args[1], args[1], 18, args[1]);
            const price = parseDecimal(args[2]);
            const fee = parseInt(args[3]);
            const poolId = clmm.createPool(tokenA, tokenB, price, fee);
            console.log(`Pool created: ${poolId}`);
            break;

          case 'add-liquidity':
            if (args.length < 7) {
              console.log(
                'Usage: add-liquidity <tokenA> <tokenB> <amountA> <amountB> <lower> <upper>'
              );
              break;
            }
            const addResult = clmm.addLiquidity({
              tokenA: createToken(args[0], args[0], 18, args[0]),
              tokenB: createToken(args[1], args[1], 18, args[1]),
              amountA: parseDecimal(args[2]),
              amountB: parseDecimal(args[3]),
              priceRange: createPriceRange(args[4], args[5]),
              provider: 'user',
            });
            console.log(`Liquidity added: ${addResult.positionId}`);
            break;

          case 'swap':
            if (args.length < 4) {
              console.log(
                'Usage: swap <tokenIn> <tokenOut> <amountIn> <minAmountOut>'
              );
              break;
            }
            const swapResult = clmm.swap({
              tokenIn: createToken(args[0], args[0], 18, args[0]),
              tokenOut: createToken(args[1], args[1], 18, args[1]),
              amountIn: parseDecimal(args[2]),
              minAmountOut: parseDecimal(args[3]),
              recipient: 'user',
            });
            console.log(
              `Swap result: ${formatNumber(swapResult.amountOut)} ${args[1]}`
            );
            break;

          case 'remove-liquidity':
            if (args.length < 3) {
              console.log('Usage: remove-liquidity <positionId> <lpTokens>');
              break;
            }
            const removeResult = clmm.removeLiquidity({
              positionId: args[0],
              lpTokens: parseDecimal(args[1]),
              minAmountA: parseDecimal(0),
              minAmountB: parseDecimal(0),
              recipient: 'user',
            });
            console.log(
              `Liquidity removed: ${formatNumber(
                removeResult.amountA
              )} + ${formatNumber(removeResult.amountB)}`
            );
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
      } catch (error) {
        console.log('Error:', (error as Error).message);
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
  } else if (args.includes('--help') || args.includes('-h')) {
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
  } else {
    main().catch((error) => {
      console.error('Unhandled error:', error);
      process.exit(1);
    });
  }
}

export { CLMM } from './clmm';
export { LiquidityManager, LiquidityStrategy } from './liquidity_manager';
export * from './types';
export * from './math_utils';
