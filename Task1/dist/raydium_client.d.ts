import { Keypair } from '@solana/web3.js';
import winston from 'winston';
import { PoolInfo, TradeOrder, TradeResult } from './types';
/**
 * Raydium client for interacting with CPMM pools
 */
export declare class RaydiumClient {
    private connection;
    private logger;
    private poolCache;
    private cacheTimeout;
    constructor(rpcUrl: string, logger: winston.Logger);
    /**
     * Get pool information from Raydium
     */
    getPoolInfo(poolAddress: string): Promise<PoolInfo>;
    /**
     * Execute a swap trade
     */
    executeTrade(poolAddress: string, order: TradeOrder, wallet: Keypair, direction: 'buy' | 'sell'): Promise<TradeResult>;
    /**
     * Fetch pool keys from Raydium
     */
    private fetchPoolKeys;
    /**
     * Fetch real pool keys from Raydium API
     */
    private fetchRealPoolKeys;
    /**
     * Create mock pool keys for demonstration
     * In production, this would fetch real data from Raydium
     */
    private createMockPoolKeys;
    /**
     * Prepare swap transaction
     */
    private prepareSwapTransaction;
    /**
     * Calculate pool price from pool data
     */
    private calculatePoolPrice;
    /**
     * Calculate execution price for trade
     */
    private calculateExecutionPrice;
    /**
     * Get current pool price
     */
    getCurrentPrice(poolAddress: string): Promise<number>;
    /**
     * Estimate trade output
     */
    estimateTradeOutput(poolAddress: string, inputAmount: number, direction: 'buy' | 'sell'): Promise<number>;
    /**
     * Check if pool has sufficient liquidity
     */
    checkLiquidity(poolAddress: string, tradeAmount: number): Promise<boolean>;
}
//# sourceMappingURL=raydium_client.d.ts.map