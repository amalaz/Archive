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
exports.RaydiumClient = exports.TWAPExecutor = void 0;
const winston_1 = __importDefault(require("winston"));
const dotenv_1 = __importDefault(require("dotenv"));
const twap_executor_1 = require("./twap_executor");
const utils_1 = require("./utils");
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
            filename: process.env.LOG_FILE || 'logs/twap-executor.log',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
        }),
    ],
});
/**
 * Example usage and CLI interface
 */
async function main() {
    try {
        // Example configuration - in production, this would come from CLI args or config file
        const exampleConfig = {
            privateKey: process.env.PRIVATE_KEY || 'your-private-key-here',
            poolAddress: process.env.POOL_ADDRESS ||
                'So11111111111111111111111111111111111111112',
            amount: parseFloat(process.env.TRADE_AMOUNT || '1.0'),
            timePeriod: parseInt(process.env.TIME_PERIOD || '3600'), // 1 hour
            interval: parseInt(process.env.INTERVAL || '60'), // 1 minute
            percentageRandomization: parseFloat(process.env.RANDOMIZATION || '10'), // 10%
            amountRandomization: parseFloat(process.env.AMOUNT_RANDOMIZATION || '5'), // 5% (bonus)
            direction: process.env.DIRECTION || 'buy',
            slippageTolerance: parseFloat(process.env.SLIPPAGE || '0.5'), // 0.5%
        };
        logger.info('Starting TWAP Executor', { config: exampleConfig });
        // Validate configuration
        const validation = (0, utils_1.validateTWAPConfig)(exampleConfig);
        if (!validation.valid) {
            logger.error('Configuration validation failed:', validation.errors);
            process.exit(1);
        }
        // Create and start TWAP executor
        const executor = new twap_executor_1.TWAPExecutor(exampleConfig, logger);
        // Set up graceful shutdown
        process.on('SIGINT', async () => {
            logger.info('Received SIGINT, stopping TWAP execution...');
            await executor.stop();
            process.exit(0);
        });
        process.on('SIGTERM', async () => {
            logger.info('Received SIGTERM, stopping TWAP execution...');
            await executor.stop();
            process.exit(0);
        });
        // Start execution
        await executor.start();
        // Log final statistics
        const stats = executor.getStats();
        logger.info('TWAP execution completed', stats);
    }
    catch (error) {
        logger.error('Fatal error:', error);
        process.exit(1);
    }
}
/**
 * CLI argument parser
 */
function parseCliArgs() {
    const args = process.argv.slice(2);
    if (args.includes('--help') || args.includes('-h')) {
        printHelp();
        return null;
    }
    // Simple argument parsing
    const config = {};
    for (let i = 0; i < args.length; i += 2) {
        const flag = args[i];
        const value = args[i + 1];
        switch (flag) {
            case '--private-key':
                config.privateKey = value;
                break;
            case '--pool-address':
                config.poolAddress = value;
                break;
            case '--amount':
                config.amount = parseFloat(value);
                break;
            case '--time-period':
                config.timePeriod = parseInt(value);
                break;
            case '--interval':
                config.interval = parseInt(value);
                break;
            case '--randomization':
                config.percentageRandomization = parseFloat(value);
                break;
            case '--amount-randomization':
                config.amountRandomization = parseFloat(value);
                break;
            case '--direction':
                config.direction = value;
                break;
            case '--slippage':
                config.slippageTolerance = parseFloat(value);
                break;
        }
    }
    // Validate required fields
    if (!config.privateKey || !config.poolAddress || !config.amount) {
        logger.error('Missing required arguments. Use --help for usage information.');
        return null;
    }
    return config;
}
/**
 * Print help information
 */
function printHelp() {
    console.log(`
TWAP Executor for Raydium CPMM Pools

Usage: npm start [options]

Required Options:
  --private-key <key>           Private key for trading wallet
  --pool-address <address>      Raydium pool address
  --amount <number>             Amount of SOL to buy or tokens to sell

Optional Options:
  --time-period <seconds>       Total duration for TWAP execution (default: 3600)
  --interval <seconds>          Base interval between trades (default: 60)
  --randomization <percentage>  Interval randomization percentage (default: 10)
  --amount-randomization <pct>  Amount randomization percentage (default: 5)
  --direction <buy|sell>        Trading direction (default: buy)
  --slippage <percentage>       Slippage tolerance (default: 0.5)

Environment Variables:
  SOLANA_RPC_URL               Solana RPC endpoint
  LOG_LEVEL                    Logging level (debug, info, warn, error)
  LOG_FILE                     Log file path

Examples:
  # Buy 1 SOL worth of tokens over 1 hour with 1-minute intervals
  npm start -- --private-key <key> --pool-address <pool> --amount 1

  # Sell 100 tokens over 30 minutes with 30-second intervals and 20% randomization
  npm start -- --private-key <key> --pool-address <pool> --amount 100 \\
    --direction sell --time-period 1800 --interval 30 --randomization 20

  # Advanced example with amount randomization
  npm start -- --private-key <key> --pool-address <pool> --amount 5 \\
    --time-period 7200 --interval 120 --randomization 15 --amount-randomization 10
`);
}
/**
 * Run the application
 */
if (require.main === module) {
    // Check if CLI arguments are provided
    const cliConfig = parseCliArgs();
    if (cliConfig === null) {
        // No CLI args or help requested, run with example config
        main().catch((error) => {
            console.error('Unhandled error:', error);
            process.exit(1);
        });
    }
    else {
        // Run with CLI configuration
        (async () => {
            try {
                logger.info('Starting TWAP Executor with CLI config');
                const executor = new twap_executor_1.TWAPExecutor(cliConfig, logger);
                // Set up graceful shutdown
                process.on('SIGINT', async () => {
                    logger.info('Received SIGINT, stopping TWAP execution...');
                    await executor.stop();
                    process.exit(0);
                });
                await executor.start();
                const stats = executor.getStats();
                logger.info('TWAP execution completed', stats);
            }
            catch (error) {
                logger.error('Fatal error:', error);
                process.exit(1);
            }
        })();
    }
}
var twap_executor_2 = require("./twap_executor");
Object.defineProperty(exports, "TWAPExecutor", { enumerable: true, get: function () { return twap_executor_2.TWAPExecutor; } });
var raydium_client_1 = require("./raydium_client");
Object.defineProperty(exports, "RaydiumClient", { enumerable: true, get: function () { return raydium_client_1.RaydiumClient; } });
__exportStar(require("./types"), exports);
//# sourceMappingURL=index.js.map