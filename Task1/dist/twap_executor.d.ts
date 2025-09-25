import winston from 'winston';
import { TWAPConfig, ExecutionStatus, TradeResult, ExecutionStats } from './types';
export { TWAPConfig };
/**
 * TWAP Executor for Raydium CPMM pools
 * Implements Time Weighted Average Price execution strategy
 */
export declare class TWAPExecutor {
    private config;
    private wallet;
    private raydiumClient;
    private logger;
    private status;
    private trades;
    private isRunning;
    private startTime;
    constructor(config: TWAPConfig, logger: winston.Logger);
    /**
     * Start TWAP execution
     */
    start(): Promise<void>;
    /**
     * Stop TWAP execution
     */
    stop(): Promise<void>;
    /**
     * Get current execution status
     */
    getStatus(): ExecutionStatus;
    /**
     * Get execution statistics
     */
    getStats(): ExecutionStats;
    /**
     * Get all executed trades
     */
    getTrades(): TradeResult[];
    /**
     * Initialize wallet from private key
     */
    private initializeWallet;
    /**
     * Initialize execution status
     */
    private initializeStatus;
    /**
     * Validate pool and check liquidity
     */
    private validatePool;
    /**
     * Execute TWAP trades with intervals
     */
    private executeTWAPTrades;
    /**
     * Execute individual trade
     */
    private executeTrade;
    /**
     * Create trade order with slippage protection
     */
    private createTradeOrder;
    /**
     * Update execution status after trade
     */
    private updateStatus;
    /**
     * Get current pool price
     */
    getCurrentPrice(): Promise<number>;
    /**
     * Get pool information
     */
    getPoolInfo(): Promise<any>;
}
//# sourceMappingURL=twap_executor.d.ts.map