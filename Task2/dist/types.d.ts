/**
 * Core types for the Concentrated Liquidity Market Maker (CLMM) prototype
 */
import Decimal from 'decimal.js';
/**
 * Token representation
 */
export interface Token {
    /** Token symbol */
    symbol: string;
    /** Token name */
    name: string;
    /** Token decimals */
    decimals: number;
    /** Token address/identifier */
    address: string;
}
/**
 * Price range for concentrated liquidity
 */
export interface PriceRange {
    /** Lower price bound */
    lower: Decimal;
    /** Upper price bound */
    upper: Decimal;
}
/**
 * Liquidity position
 */
export interface LiquidityPosition {
    /** Unique position ID */
    id: string;
    /** Token A */
    tokenA: Token;
    /** Token B */
    tokenB: Token;
    /** Amount of token A in position */
    amountA: Decimal;
    /** Amount of token B in position */
    amountB: Decimal;
    /** Price range for this position */
    priceRange: PriceRange;
    /** LP token amount (shares) */
    lpTokens: Decimal;
    /** Fees earned from this position */
    feesEarned: {
        tokenA: Decimal;
        tokenB: Decimal;
    };
    /** Creation timestamp */
    createdAt: number;
    /** Last update timestamp */
    updatedAt: number;
}
/**
 * Swap parameters
 */
export interface SwapParams {
    /** Input token */
    tokenIn: Token;
    /** Output token */
    tokenOut: Token;
    /** Amount to swap */
    amountIn: Decimal;
    /** Minimum amount out (slippage protection) */
    minAmountOut: Decimal;
    /** Price limit (optional) */
    priceLimit?: Decimal;
    /** Recipient address */
    recipient: string;
}
/**
 * Swap result
 */
export interface SwapResult {
    /** Amount of token out received */
    amountOut: Decimal;
    /** Price impact of the swap */
    priceImpact: Decimal;
    /** Fees paid */
    fees: Decimal;
    /** Effective price of the swap */
    effectivePrice: Decimal;
    /** Positions affected by the swap */
    affectedPositions: string[];
    /** Transaction hash/signature */
    txHash?: string;
}
/**
 * Add liquidity parameters
 */
export interface AddLiquidityParams {
    /** Token A */
    tokenA: Token;
    /** Token B */
    tokenB: Token;
    /** Amount of token A to add */
    amountA: Decimal;
    /** Amount of token B to add */
    amountB: Decimal;
    /** Price range for liquidity */
    priceRange: PriceRange;
    /** Provider address */
    provider: string;
    /** Slippage tolerance */
    slippageTolerance?: Decimal;
}
/**
 * Add liquidity result
 */
export interface AddLiquidityResult {
    /** Position ID */
    positionId: string;
    /** Actual amounts added */
    actualAmountA: Decimal;
    /** Actual amounts added */
    actualAmountB: Decimal;
    /** LP tokens minted */
    lpTokens: Decimal;
    /** Price range used */
    priceRange: PriceRange;
    /** Transaction hash/signature */
    txHash?: string;
}
/**
 * Remove liquidity parameters
 */
export interface RemoveLiquidityParams {
    /** Position ID to remove liquidity from */
    positionId: string;
    /** LP tokens to burn */
    lpTokens: Decimal;
    /** Minimum amounts to receive */
    minAmountA: Decimal;
    /** Minimum amounts to receive */
    minAmountB: Decimal;
    /** Recipient address */
    recipient: string;
}
/**
 * Remove liquidity result
 */
export interface RemoveLiquidityResult {
    /** Amount of token A received */
    amountA: Decimal;
    /** Amount of token B received */
    amountB: Decimal;
    /** LP tokens burned */
    lpTokensBurned: Decimal;
    /** Fees collected */
    feesCollected: {
        tokenA: Decimal;
        tokenB: Decimal;
    };
    /** Transaction hash/signature */
    txHash?: string;
}
/**
 * Pool state
 */
export interface PoolState {
    /** Token A */
    tokenA: Token;
    /** Token B */
    tokenB: Token;
    /** Current price */
    currentPrice: Decimal;
    /** Total liquidity across all positions */
    totalLiquidity: Decimal;
    /** Total fees collected */
    totalFees: {
        tokenA: Decimal;
        tokenB: Decimal;
    };
    /** Active positions */
    positions: Map<string, LiquidityPosition>;
    /** Fee tier (e.g., 0.3% = 3000) */
    feeTier: number;
    /** Pool creation timestamp */
    createdAt: number;
}
/**
 * Price tick
 */
export interface Tick {
    /** Price value */
    price: Decimal;
    /** Liquidity at this tick */
    liquidity: Decimal;
    /** Cumulative fees */
    cumulativeFees: Decimal;
}
/**
 * CLMM configuration
 */
export interface CLMMConfig {
    /** Default fee tier (basis points) */
    defaultFeeTier: number;
    /** Maximum price range (as multiple of current price) */
    maxPriceRange: Decimal;
    /** Minimum liquidity amount */
    minLiquidity: Decimal;
    /** Maximum slippage tolerance */
    maxSlippage: Decimal;
    /** Fee collection interval (seconds) */
    feeCollectionInterval: number;
}
/**
 * Pool statistics
 */
export interface PoolStats {
    /** Total volume (24h) */
    volume24h: Decimal;
    /** Total fees (24h) */
    fees24h: Decimal;
    /** Number of active positions */
    activePositions: number;
    /** Liquidity distribution */
    liquidityDistribution: Array<{
        priceRange: PriceRange;
        liquidity: Decimal;
        percentage: Decimal;
    }>;
    /** Average position size */
    averagePositionSize: Decimal;
}
/**
 * Price impact calculation result
 */
export interface PriceImpact {
    /** Price impact percentage */
    impact: Decimal;
    /** Price before swap */
    priceBefore: Decimal;
    /** Price after swap */
    priceAfter: Decimal;
    /** Liquidity consumed */
    liquidityConsumed: Decimal;
}
/**
 * Fee calculation result
 */
export interface FeeCalculation {
    /** Fee amount */
    fee: Decimal;
    /** Fee percentage */
    feePercentage: Decimal;
    /** Fee tier used */
    feeTier: number;
    /** Distribution to LPs */
    lpFee: Decimal;
    /** Protocol fee */
    protocolFee: Decimal;
}
/**
 * Liquidity calculation result
 */
export interface LiquidityCalculation {
    /** Required amount A */
    amountA: Decimal;
    /** Required amount B */
    amountB: Decimal;
    /** LP tokens to mint */
    lpTokens: Decimal;
    /** Price range utilization */
    rangeUtilization: Decimal;
}
/**
 * Error types
 */
export declare enum CLMMError {
    INSUFFICIENT_LIQUIDITY = "INSUFFICIENT_LIQUIDITY",
    INVALID_PRICE_RANGE = "INVALID_PRICE_RANGE",
    POSITION_NOT_FOUND = "POSITION_NOT_FOUND",
    INSUFFICIENT_FUNDS = "INSUFFICIENT_FUNDS",
    SLIPPAGE_EXCEEDED = "SLIPPAGE_EXCEEDED",
    INVALID_AMOUNT = "INVALID_AMOUNT",
    POOL_NOT_FOUND = "POOL_NOT_FOUND",
    UNAUTHORIZED = "UNAUTHORIZED"
}
/**
 * Custom error class for CLMM operations
 */
export declare class CLMMException extends Error {
    readonly type: CLMMError;
    readonly code: number;
    constructor(type: CLMMError, message: string, code?: number);
}
/**
 * Event types for CLMM operations
 */
export interface CLMMEvent {
    /** Event type */
    type: 'SWAP' | 'ADD_LIQUIDITY' | 'REMOVE_LIQUIDITY' | 'FEE_COLLECTION';
    /** Event timestamp */
    timestamp: number;
    /** Event data */
    data: any;
}
/**
 * Utility function to generate unique IDs
 */
export declare function generateId(): string;
/**
 * Utility function to create price range
 */
export declare function createPriceRange(lower: number | string, upper: number | string): PriceRange;
/**
 * Utility function to create token
 */
export declare function createToken(symbol: string, name: string, decimals: number, address: string): Token;
//# sourceMappingURL=types.d.ts.map