/**
 * Core Concentrated Liquidity Market Maker (CLMM) implementation
 * Inspired by Uniswap V3 and Raydium CLMM mechanics
 */
import Decimal from 'decimal.js';
import winston from 'winston';
import { Token, LiquidityPosition, PoolState, SwapParams, SwapResult, AddLiquidityParams, AddLiquidityResult, RemoveLiquidityParams, RemoveLiquidityResult, PoolStats, CLMMConfig } from './types';
/**
 * Concentrated Liquidity Market Maker
 */
export declare class CLMM {
    private pools;
    private logger;
    private config;
    private events;
    constructor(logger: winston.Logger, config?: Partial<CLMMConfig>);
    /**
     * Create a new pool
     */
    createPool(tokenA: Token, tokenB: Token, initialPrice: Decimal, feeTier?: number): string;
    /**
     * Get pool information
     */
    getPool(poolId: string): PoolState;
    /**
     * Get all pools
     */
    getAllPools(): PoolState[];
    /**
     * Add liquidity to a pool
     */
    addLiquidity(params: AddLiquidityParams): AddLiquidityResult;
    /**
     * Remove liquidity from a position
     */
    removeLiquidity(params: RemoveLiquidityParams): RemoveLiquidityResult;
    /**
     * Execute a swap
     */
    swap(params: SwapParams): SwapResult;
    /**
     * Get position by ID
     */
    getPosition(positionId: string): LiquidityPosition | null;
    /**
     * Get all positions for a user
     */
    getUserPositions(userAddress: string): LiquidityPosition[];
    /**
     * Get pool statistics
     */
    getPoolStats(poolId: string): PoolStats;
    /**
     * Collect fees from positions
     */
    collectFees(positionId: string): {
        tokenA: Decimal;
        tokenB: Decimal;
    };
    /**
     * Get events
     */
    getEvents(type?: string): Array<{
        type: string;
        data: any;
        timestamp: number;
    }>;
    /**
     * Private helper methods
     */
    private findPosition;
    private getActivePositions;
    private logEvent;
}
//# sourceMappingURL=clmm.d.ts.map