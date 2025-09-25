/**
 * Real Raydium Integration - Replace Mock Implementations
 *
 * This file contains the real implementations to replace mock functions
 * in raydium_client.ts for production use.
 */
import { Connection, Keypair } from '@solana/web3.js';
import { LiquidityPoolKeys } from '@raydium-io/raydium-sdk';
import winston from 'winston';
import { PoolInfo, TradeOrder, TradeResult } from './types';
/**
 * Real Raydium API Integration
 * Replace the mock implementations in RaydiumClient
 */
export declare class RealRaydiumIntegration {
    private connection;
    private logger;
    private raydiumApiUrl;
    constructor(connection: Connection, logger: winston.Logger);
    /**
     * REAL IMPLEMENTATION: Fetch pool keys from Raydium API
     * Replace: createMockPoolKeys() method
     */
    fetchRealPoolKeys(poolAddress: string): Promise<LiquidityPoolKeys>;
    /**
     * REAL IMPLEMENTATION: Get real pool information
     * Replace: Mock pool data in getPoolInfo()
     */
    getRealPoolInfo(poolAddress: string): Promise<PoolInfo>;
    /**
     * REAL IMPLEMENTATION: Execute real swap transaction
     * Replace: Mock transaction in prepareSwapTransaction()
     */
    executeRealSwap(poolKeys: LiquidityPoolKeys, order: TradeOrder, wallet: Keypair, direction: 'buy' | 'sell'): Promise<TradeResult>;
    /**
     * REAL IMPLEMENTATION: Calculate real pool price
     * Replace: Mock price calculation
     */
    private calculateRealPoolPrice;
    /**
     * REAL IMPLEMENTATION: Calculate real liquidity
     */
    private calculateRealLiquidity;
    /**
     * REAL IMPLEMENTATION: Calculate real execution price
     */
    private calculateRealExecutionPrice;
    /**
     * REAL IMPLEMENTATION: Get real 24h volume
     */
    private getRealVolume24h;
    /**
     * REAL IMPLEMENTATION: Calculate real fees
     */
    private calculateRealFees;
    /**
     * REAL IMPLEMENTATION: Check real liquidity availability
     */
    checkRealLiquidity(poolAddress: string, tradeAmount: number): Promise<boolean>;
}
/**
 * USAGE INSTRUCTIONS:
 *
 * 1. Replace the mock methods in RaydiumClient with these real implementations
 * 2. Update the constructor to use RealRaydiumIntegration
 * 3. Replace method calls:
 *    - createMockPoolKeys() → fetchRealPoolKeys()
 *    - calculatePoolPrice() → calculateRealPoolPrice()
 *    - prepareSwapTransaction() → executeRealSwap()
 *
 * 4. Add environment variables:
 *    - RAYDIUM_API_URL=https://api.raydium.io/v2/sdk/liquidity/mainnet.json
 *    - SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
 *
 * 5. Test on devnet first before mainnet!
 */
//# sourceMappingURL=real_raydium_integration.d.ts.map