"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TWAPExecutor = void 0;
const web3_js_1 = require("@solana/web3.js");
const utils_1 = require("./utils");
const raydium_client_1 = require("./raydium_client");
/**
 * TWAP Executor for Raydium CPMM pools
 * Implements Time Weighted Average Price execution strategy
 */
class TWAPExecutor {
    constructor(config, logger) {
        this.trades = [];
        this.isRunning = false;
        this.startTime = 0;
        // Validate configuration
        const validation = (0, utils_1.validateTWAPConfig)(config);
        if (!validation.valid) {
            throw new Error(`Invalid configuration: ${validation.errors.join(', ')}`);
        }
        this.config = {
            slippageTolerance: 0.5,
            amountRandomization: 0,
            ...config,
        };
        this.logger = logger;
        this.raydiumClient = new raydium_client_1.RaydiumClient(process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com', logger);
        // Initialize wallet from private key
        this.wallet = this.initializeWallet(config.privateKey);
        // Initialize execution status
        this.status = this.initializeStatus();
    }
    /**
     * Start TWAP execution
     */
    async start() {
        if (this.isRunning) {
            throw new Error('TWAP execution is already running');
        }
        this.logger.info('Starting TWAP execution', {
            poolAddress: this.config.poolAddress,
            amount: this.config.amount,
            timePeriod: this.config.timePeriod,
            interval: this.config.interval,
            direction: this.config.direction,
        });
        this.isRunning = true;
        this.startTime = Date.now();
        this.status.status = 'running';
        this.status.startTime = this.startTime;
        try {
            // Validate pool and liquidity
            await this.validatePool();
            // Execute TWAP trades
            await this.executeTWAPTrades();
            this.status.status = 'completed';
            this.logger.info('TWAP execution completed successfully');
        }
        catch (error) {
            this.status.status = 'failed';
            this.logger.error('TWAP execution failed:', error);
            throw error;
        }
        finally {
            this.isRunning = false;
        }
    }
    /**
     * Stop TWAP execution
     */
    async stop() {
        if (!this.isRunning) {
            return;
        }
        this.logger.info('Stopping TWAP execution');
        this.status.status = 'paused';
        this.isRunning = false;
    }
    /**
     * Get current execution status
     */
    getStatus() {
        return { ...this.status };
    }
    /**
     * Get execution statistics
     */
    getStats() {
        return (0, utils_1.calculateExecutionStats)(this.trades, this.startTime);
    }
    /**
     * Get all executed trades
     */
    getTrades() {
        return [...this.trades];
    }
    /**
     * Initialize wallet from private key
     */
    initializeWallet(privateKey) {
        try {
            // Convert private key string to Uint8Array
            const privateKeyBytes = new Uint8Array(privateKey.match(/.{1,2}/g).map((byte) => parseInt(byte, 16)));
            return web3_js_1.Keypair.fromSecretKey(privateKeyBytes);
        }
        catch (error) {
            throw new Error(`Invalid private key format: ${error}`);
        }
    }
    /**
     * Initialize execution status
     */
    initializeStatus() {
        const totalTrades = Math.floor(this.config.timePeriod / this.config.interval);
        return {
            tradesExecuted: 0,
            totalTrades,
            amountTraded: 0,
            remainingAmount: this.config.amount,
            averagePrice: 0,
            startTime: 0,
            estimatedCompletion: 0,
            status: 'pending',
        };
    }
    /**
     * Validate pool and check liquidity
     */
    async validatePool() {
        this.logger.info('Validating pool and liquidity');
        try {
            const poolInfo = await this.raydiumClient.getPoolInfo(this.config.poolAddress);
            // Check if pool has sufficient liquidity
            const hasLiquidity = await this.raydiumClient.checkLiquidity(this.config.poolAddress, this.config.amount);
            if (!hasLiquidity) {
                throw new Error('Insufficient pool liquidity for trade amount');
            }
            this.logger.info('Pool validation successful', {
                poolAddress: poolInfo.address,
                liquidity: poolInfo.liquidity,
                price: poolInfo.price,
            });
        }
        catch (error) {
            this.logger.error('Pool validation failed:', error);
            throw error;
        }
    }
    /**
     * Execute TWAP trades with intervals
     */
    async executeTWAPTrades() {
        const startTime = Date.now();
        const endTime = startTime + this.config.timePeriod * 1000;
        while (Date.now() < endTime &&
            this.isRunning &&
            this.status.remainingAmount > 0) {
            try {
                // Calculate next trade amount
                const remainingTrades = Math.ceil((endTime - Date.now()) / (this.config.interval * 1000));
                const tradeAmount = (0, utils_1.calculateNextTradeAmount)(this.status.remainingAmount, remainingTrades, this.config.amountRandomization);
                if (tradeAmount <= 0) {
                    break;
                }
                // Execute trade
                await this.executeTrade(tradeAmount);
                // Calculate next interval with randomization
                const nextInterval = (0, utils_1.calculateNextInterval)(this.config.interval, this.config.percentageRandomization);
                // Wait for next interval
                await (0, utils_1.sleep)(nextInterval * 1000);
            }
            catch (error) {
                this.logger.error('Trade execution error:', error);
                // Continue with next trade after error
                await (0, utils_1.sleep)(this.config.interval * 1000);
            }
        }
    }
    /**
     * Execute individual trade
     */
    async executeTrade(amount) {
        const tradeStartTime = Date.now();
        try {
            // Create trade order
            const order = await this.createTradeOrder(amount);
            // Execute trade with retry logic
            const result = await (0, utils_1.retryWithBackoff)(() => this.raydiumClient.executeTrade(this.config.poolAddress, order, this.wallet, this.config.direction), 3, 2000);
            // Record trade result
            this.trades.push(result);
            // Update status
            this.updateStatus(result);
            this.logger.info('Trade executed', {
                amount: result.amount,
                price: result.price,
                success: result.success,
                signature: result.signature,
            });
        }
        catch (error) {
            this.logger.error('Trade execution failed:', error);
            // Record failed trade
            const failedResult = {
                signature: '',
                amount,
                price: 0,
                timestamp: tradeStartTime,
                fees: 0,
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
            this.trades.push(failedResult);
        }
    }
    /**
     * Create trade order with slippage protection
     */
    async createTradeOrder(amount) {
        // Estimate output amount
        const estimatedOutput = await this.raydiumClient.estimateTradeOutput(this.config.poolAddress, amount, this.config.direction);
        // Calculate slippage protection
        const minAmountOut = this.config.direction === 'buy'
            ? (0, utils_1.calculateMinAmountOut)(estimatedOutput, this.config.slippageTolerance)
            : amount;
        const maxAmountIn = this.config.direction === 'sell'
            ? (0, utils_1.calculateMaxAmountIn)(amount, this.config.slippageTolerance)
            : estimatedOutput;
        return {
            amount,
            minAmountOut,
            maxAmountIn,
            deadline: Math.floor(Date.now() / 1000) + 300, // 5 minutes
            randomizationFactor: this.config.amountRandomization || 0,
        };
    }
    /**
     * Update execution status after trade
     */
    updateStatus(trade) {
        this.status.tradesExecuted++;
        if (trade.success) {
            this.status.amountTraded += trade.amount;
            this.status.remainingAmount -= trade.amount;
            // Update average price
            const totalValue = this.trades
                .filter((t) => t.success)
                .reduce((sum, t) => sum + t.amount * t.price, 0);
            const totalAmount = this.trades
                .filter((t) => t.success)
                .reduce((sum, t) => sum + t.amount, 0);
            this.status.averagePrice = totalAmount > 0 ? totalValue / totalAmount : 0;
        }
        // Update estimated completion time
        const remainingTime = this.config.timePeriod - (Date.now() - this.startTime) / 1000;
        this.status.estimatedCompletion = Date.now() + remainingTime * 1000;
    }
    /**
     * Get current pool price
     */
    async getCurrentPrice() {
        return await this.raydiumClient.getCurrentPrice(this.config.poolAddress);
    }
    /**
     * Get pool information
     */
    async getPoolInfo() {
        return await this.raydiumClient.getPoolInfo(this.config.poolAddress);
    }
}
exports.TWAPExecutor = TWAPExecutor;
//# sourceMappingURL=twap_executor.js.map