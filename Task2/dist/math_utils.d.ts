/**
 * Mathematical utilities for CLMM calculations
 * Implements core AMM mechanics and concentrated liquidity math
 */
import Decimal from 'decimal.js';
import { PriceRange, PriceImpact } from './types';
/**
 * Square root function using Newton's method
 */
export declare function sqrt(value: Decimal): Decimal;
/**
 * Calculate liquidity for a given price range
 * L = sqrt(x * y) where x and y are amounts of tokens in the range
 */
export declare function calculateLiquidity(amountA: Decimal, amountB: Decimal, priceRange: PriceRange, currentPrice: Decimal): Decimal;
/**
 * Calculate amounts from liquidity and price range
 */
export declare function calculateAmountsFromLiquidity(liquidity: Decimal, priceRange: PriceRange, currentPrice: Decimal): {
    amountA: Decimal;
    amountB: Decimal;
};
/**
 * Calculate swap output for a given input
 */
export declare function calculateSwapOutput(amountIn: Decimal, liquidity: Decimal, currentPrice: Decimal, priceRange: PriceRange, feeRate?: Decimal): {
    amountOut: Decimal;
    newPrice: Decimal;
    priceImpact: Decimal;
};
/**
 * Calculate price impact for a given swap
 */
export declare function calculatePriceImpact(amountIn: Decimal, liquidity: Decimal, currentPrice: Decimal, priceRange: PriceRange): PriceImpact;
/**
 * Calculate fees for a position
 */
export declare function calculatePositionFees(liquidity: Decimal, feeRate: Decimal, volume: Decimal): Decimal;
/**
 * Calculate optimal price range for liquidity provision
 */
export declare function calculateOptimalPriceRange(currentPrice: Decimal, volatility?: Decimal, // 10% default volatility
rangeFactor?: Decimal): PriceRange;
/**
 * Calculate LP token amount to mint
 */
export declare function calculateLPTokens(amountA: Decimal, amountB: Decimal, totalLiquidity: Decimal, currentPrice: Decimal): Decimal;
/**
 * Calculate slippage
 */
export declare function calculateSlippage(expectedAmount: Decimal, actualAmount: Decimal): Decimal;
/**
 * Check if price is within range
 */
export declare function isPriceInRange(price: Decimal, priceRange: PriceRange): boolean;
/**
 * Calculate price from token amounts
 */
export declare function calculatePriceFromAmounts(amountA: Decimal, amountB: Decimal): Decimal;
/**
 * Calculate tick spacing for price ranges
 */
export declare function calculateTickSpacing(feeTier: number): number;
/**
 * Round price to nearest tick
 */
export declare function roundToNearestTick(price: Decimal, tickSpacing: number): Decimal;
/**
 * Calculate geometric mean of prices
 */
export declare function calculateGeometricMean(prices: Decimal[]): Decimal;
/**
 * Calculate TWAP (Time Weighted Average Price)
 */
export declare function calculateTWAP(prices: Array<{
    price: Decimal;
    timestamp: number;
}>): Decimal;
/**
 * Calculate impermanent loss
 */
export declare function calculateImpermanentLoss(initialPrice: Decimal, currentPrice: Decimal): Decimal;
/**
 * Calculate capital efficiency
 */
export declare function calculateCapitalEfficiency(concentratedLiquidity: Decimal, fullRangeLiquidity: Decimal): Decimal;
/**
 * Utility function to format numbers with appropriate precision
 */
export declare function formatNumber(value: Decimal, decimals?: number): string;
/**
 * Utility function to parse decimal from string or number
 */
export declare function parseDecimal(value: string | number): Decimal;
/**
 * Utility function to check if value is approximately equal
 */
export declare function isApproximatelyEqual(a: Decimal, b: Decimal, tolerance?: Decimal): boolean;
//# sourceMappingURL=math_utils.d.ts.map