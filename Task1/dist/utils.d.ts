/**
 * Utility functions for TWAP execution
 */
/**
 * Generate cryptographically secure random number between min and max
 */
export declare function secureRandom(min: number, max: number): number;
/**
 * Apply randomization to a base value
 * @param baseValue - The base value to randomize
 * @param percentage - Percentage randomization (±X%)
 * @returns Randomized value
 */
export declare function applyRandomization(baseValue: number, percentage: number): number;
/**
 * Calculate next trade amount with randomization
 * @param totalAmount - Total amount to trade
 * @param remainingTrades - Number of remaining trades
 * @param randomizationPercentage - Amount randomization percentage
 * @returns Next trade amount
 */
export declare function calculateNextTradeAmount(totalAmount: number, remainingTrades: number, randomizationPercentage?: number): number;
/**
 * Calculate next execution interval with randomization
 * @param baseInterval - Base interval in seconds
 * @param randomizationPercentage - Interval randomization percentage
 * @returns Next interval in seconds
 */
export declare function calculateNextInterval(baseInterval: number, randomizationPercentage: number): number;
/**
 * Validate pool address format
 * @param address - Pool address to validate
 * @returns True if valid Solana address
 */
export declare function isValidSolanaAddress(address: string): boolean;
/**
 * Validate private key format
 * @param privateKey - Private key to validate
 * @returns True if valid format
 */
export declare function isValidPrivateKey(privateKey: string): boolean;
/**
 * Convert SOL to lamports
 * @param sol - Amount in SOL
 * @returns Amount in lamports
 */
export declare function solToLamports(sol: number): number;
/**
 * Convert lamports to SOL
 * @param lamports - Amount in lamports
 * @returns Amount in SOL
 */
export declare function lamportsToSol(lamports: number): number;
/**
 * Calculate price impact
 * @param inputAmount - Input amount
 * @param outputAmount - Output amount
 * @param poolLiquidity - Pool liquidity
 * @returns Price impact percentage
 */
export declare function calculatePriceImpact(inputAmount: number, outputAmount: number, poolLiquidity: number): number;
/**
 * Calculate minimum amount out for slippage protection
 * @param expectedAmount - Expected output amount
 * @param slippageTolerance - Slippage tolerance percentage
 * @returns Minimum amount out
 */
export declare function calculateMinAmountOut(expectedAmount: number, slippageTolerance: number): number;
/**
 * Calculate maximum amount in for slippage protection
 * @param expectedAmount - Expected input amount
 * @param slippageTolerance - Slippage tolerance percentage
 * @returns Maximum amount in
 */
export declare function calculateMaxAmountIn(expectedAmount: number, slippageTolerance: number): number;
/**
 * Format number with appropriate decimal places
 * @param value - Number to format
 * @param decimals - Number of decimal places
 * @returns Formatted string
 */
export declare function formatNumber(value: number, decimals?: number): string;
/**
 * Sleep for specified milliseconds
 * @param ms - Milliseconds to sleep
 */
export declare function sleep(ms: number): Promise<void>;
/**
 * Retry function with exponential backoff
 * @param fn - Function to retry
 * @param maxRetries - Maximum number of retries
 * @param baseDelay - Base delay in milliseconds
 * @returns Promise with function result
 */
export declare function retryWithBackoff<T>(fn: () => Promise<T>, maxRetries?: number, baseDelay?: number): Promise<T>;
/**
 * Validate TWAP configuration
 * @param config - TWAP configuration to validate
 * @returns Validation result with errors
 */
export declare function validateTWAPConfig(config: any): {
    valid: boolean;
    errors: string[];
};
/**
 * Calculate execution statistics
 * @param trades - Array of trade results
 * @param startTime - Execution start time
 * @returns Execution statistics
 */
export declare function calculateExecutionStats(trades: any[], startTime: number): any;
//# sourceMappingURL=utils.d.ts.map