/**
 * Configuration interface for TWAP execution strategy
 */
export interface TWAPConfig {
    /** Private key for the trading wallet */
    privateKey: string;
    /** Raydium pool address to trade on */
    poolAddress: string;
    /** Amount of SOL to buy or tokens to sell */
    amount: number;
    /** Total duration for TWAP execution in seconds */
    timePeriod: number;
    /** Base interval between trades in seconds */
    interval: number;
    /** Percentage randomization applied to intervals (±X%) */
    percentageRandomization: number;
    /** Optional: randomization of amount per trade (bonus feature) */
    amountRandomization?: number;
    /** Trading direction: 'buy' or 'sell' */
    direction: 'buy' | 'sell';
    /** Maximum slippage tolerance in percentage */
    slippageTolerance?: number;
}
/**
 * Trade execution result
 */
export interface TradeResult {
    /** Transaction signature */
    signature: string;
    /** Amount traded */
    amount: number;
    /** Price at which trade was executed */
    price: number;
    /** Timestamp of execution */
    timestamp: number;
    /** Gas fees paid */
    fees: number;
    /** Success status */
    success: boolean;
    /** Error message if failed */
    error?: string;
}
/**
 * TWAP execution status
 */
export interface ExecutionStatus {
    /** Total trades executed */
    tradesExecuted: number;
    /** Total trades planned */
    totalTrades: number;
    /** Total amount traded so far */
    amountTraded: number;
    /** Remaining amount to trade */
    remainingAmount: number;
    /** Average execution price */
    averagePrice: number;
    /** Start time of execution */
    startTime: number;
    /** Estimated completion time */
    estimatedCompletion: number;
    /** Current status */
    status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
}
/**
 * Pool information from Raydium
 */
export interface PoolInfo {
    /** Pool address */
    address: string;
    /** Base token mint */
    baseMint: string;
    /** Quote token mint (SOL) */
    quoteMint: string;
    /** Base token decimals */
    baseDecimals: number;
    /** Quote token decimals */
    quoteDecimals: number;
    /** Current pool liquidity */
    liquidity: number;
    /** Current price */
    price: number;
    /** Pool volume 24h */
    volume24h: number;
    /** Pool fees */
    fees: number;
    /** Timestamp of last update */
    timestamp: number;
}
/**
 * Trade order parameters
 */
export interface TradeOrder {
    /** Amount to trade */
    amount: number;
    /** Minimum amount out (for slippage protection) */
    minAmountOut: number;
    /** Maximum amount in (for slippage protection) */
    maxAmountIn: number;
    /** Trade deadline */
    deadline: number;
    /** Randomization factor applied */
    randomizationFactor: number;
}
/**
 * Execution statistics
 */
export interface ExecutionStats {
    /** Total execution time in seconds */
    executionTime: number;
    /** Average trade size */
    averageTradeSize: number;
    /** Total fees paid */
    totalFees: number;
    /** Success rate percentage */
    successRate: number;
    /** Price impact percentage */
    priceImpact: number;
    /** Best execution price */
    bestPrice: number;
    /** Worst execution price */
    worstPrice: number;
}
//# sourceMappingURL=types.d.ts.map