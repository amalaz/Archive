"use strict";
/**
 * Mathematical utilities for CLMM calculations
 * Implements core AMM mechanics and concentrated liquidity math
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sqrt = sqrt;
exports.calculateLiquidity = calculateLiquidity;
exports.calculateAmountsFromLiquidity = calculateAmountsFromLiquidity;
exports.calculateSwapOutput = calculateSwapOutput;
exports.calculatePriceImpact = calculatePriceImpact;
exports.calculatePositionFees = calculatePositionFees;
exports.calculateOptimalPriceRange = calculateOptimalPriceRange;
exports.calculateLPTokens = calculateLPTokens;
exports.calculateSlippage = calculateSlippage;
exports.isPriceInRange = isPriceInRange;
exports.calculatePriceFromAmounts = calculatePriceFromAmounts;
exports.calculateTickSpacing = calculateTickSpacing;
exports.roundToNearestTick = roundToNearestTick;
exports.calculateGeometricMean = calculateGeometricMean;
exports.calculateTWAP = calculateTWAP;
exports.calculateImpermanentLoss = calculateImpermanentLoss;
exports.calculateCapitalEfficiency = calculateCapitalEfficiency;
exports.formatNumber = formatNumber;
exports.parseDecimal = parseDecimal;
exports.isApproximatelyEqual = isApproximatelyEqual;
const decimal_js_1 = __importDefault(require("decimal.js"));
/**
 * Set precision for decimal calculations
 */
decimal_js_1.default.set({ precision: 50, rounding: decimal_js_1.default.ROUND_HALF_UP });
/**
 * Square root function using Newton's method
 */
function sqrt(value) {
    if (value.isZero())
        return new decimal_js_1.default(0);
    if (value.isNegative())
        throw new Error('Cannot calculate square root of negative number');
    let x = value;
    let y = value.add(1).div(2);
    while (x.sub(y).abs().gt(new decimal_js_1.default(1e-10))) {
        x = y;
        y = x.add(value.div(x)).div(2);
    }
    return x;
}
/**
 * Calculate liquidity for a given price range
 * L = sqrt(x * y) where x and y are amounts of tokens in the range
 */
function calculateLiquidity(amountA, amountB, priceRange, currentPrice) {
    const { lower, upper } = priceRange;
    // If current price is outside the range, no liquidity is active
    if (currentPrice.lt(lower) || currentPrice.gt(upper)) {
        return new decimal_js_1.default(0);
    }
    // Calculate virtual liquidity using the constant product formula
    // For concentrated liquidity, we use a modified version
    const virtualAmountA = amountA.add(amountB.div(currentPrice));
    const virtualAmountB = amountB.add(amountA.mul(currentPrice));
    return sqrt(virtualAmountA.mul(virtualAmountB));
}
/**
 * Calculate amounts from liquidity and price range
 */
function calculateAmountsFromLiquidity(liquidity, priceRange, currentPrice) {
    const { lower, upper } = priceRange;
    if (currentPrice.lte(lower)) {
        // All liquidity is in token A
        return {
            amountA: liquidity.div(sqrt(upper.div(lower))),
            amountB: new decimal_js_1.default(0),
        };
    }
    else if (currentPrice.gte(upper)) {
        // All liquidity is in token B
        return {
            amountA: new decimal_js_1.default(0),
            amountB: liquidity.mul(sqrt(upper.div(lower))),
        };
    }
    else {
        // Liquidity is split between both tokens
        const amountA = liquidity
            .div(sqrt(currentPrice))
            .sub(liquidity.div(sqrt(upper)));
        const amountB = liquidity
            .mul(sqrt(currentPrice))
            .sub(liquidity.mul(sqrt(lower)));
        return { amountA, amountB };
    }
}
/**
 * Calculate swap output for a given input
 */
function calculateSwapOutput(amountIn, liquidity, currentPrice, priceRange, feeRate = new decimal_js_1.default(0.003) // 0.3% default fee
) {
    const { lower, upper } = priceRange;
    // Calculate fee
    const fee = amountIn.mul(feeRate);
    const amountInAfterFee = amountIn.sub(fee);
    // Calculate new price using constant product formula
    // For concentrated liquidity, we need to account for the price range
    let newPrice;
    let amountOut;
    if (currentPrice.lt(lower)) {
        // Price is below range, no swap possible
        throw new Error('Price below active range');
    }
    else if (currentPrice.gt(upper)) {
        // Price is above range, no swap possible
        throw new Error('Price above active range');
    }
    else {
        // Calculate swap within range
        const liquidityA = liquidity.div(sqrt(currentPrice));
        const liquidityB = liquidity.mul(sqrt(currentPrice));
        // Determine swap direction based on which token is being swapped in
        // For simplicity, assume we're swapping token A for token B
        const newLiquidityA = liquidityA.add(amountInAfterFee);
        newPrice = liquidity.div(newLiquidityA).pow(2);
        // Ensure new price doesn't exceed the upper bound
        if (newPrice.gt(upper)) {
            newPrice = upper;
        }
        amountOut = liquidityB.sub(liquidity.div(sqrt(newPrice)));
    }
    // Calculate price impact
    const priceImpact = newPrice.sub(currentPrice).div(currentPrice).mul(100);
    return {
        amountOut,
        newPrice,
        priceImpact,
    };
}
/**
 * Calculate price impact for a given swap
 */
function calculatePriceImpact(amountIn, liquidity, currentPrice, priceRange) {
    try {
        const result = calculateSwapOutput(amountIn, liquidity, currentPrice, priceRange);
        return {
            impact: result.priceImpact,
            priceBefore: currentPrice,
            priceAfter: result.newPrice,
            liquidityConsumed: amountIn,
        };
    }
    catch (error) {
        return {
            impact: new decimal_js_1.default(100), // Max impact if swap fails
            priceBefore: currentPrice,
            priceAfter: currentPrice,
            liquidityConsumed: new decimal_js_1.default(0),
        };
    }
}
/**
 * Calculate fees for a position
 */
function calculatePositionFees(liquidity, feeRate, volume) {
    // Fees are proportional to the liquidity share and trading volume
    return liquidity.mul(feeRate).mul(volume);
}
/**
 * Calculate optimal price range for liquidity provision
 */
function calculateOptimalPriceRange(currentPrice, volatility = new decimal_js_1.default(0.1), // 10% default volatility
rangeFactor = new decimal_js_1.default(2) // 2x volatility range
) {
    const range = currentPrice.mul(volatility).mul(rangeFactor);
    return {
        lower: currentPrice.sub(range),
        upper: currentPrice.add(range),
    };
}
/**
 * Calculate LP token amount to mint
 */
function calculateLPTokens(amountA, amountB, totalLiquidity, currentPrice) {
    // LP tokens are proportional to the liquidity provided
    const providedLiquidity = calculateLiquidity(amountA, amountB, {
        lower: currentPrice.mul(0.9),
        upper: currentPrice.mul(1.1),
    }, currentPrice);
    if (totalLiquidity.isZero()) {
        return providedLiquidity;
    }
    return providedLiquidity.div(totalLiquidity).mul(totalLiquidity);
}
/**
 * Calculate slippage
 */
function calculateSlippage(expectedAmount, actualAmount) {
    return expectedAmount.sub(actualAmount).div(expectedAmount).mul(100);
}
/**
 * Check if price is within range
 */
function isPriceInRange(price, priceRange) {
    return price.gte(priceRange.lower) && price.lte(priceRange.upper);
}
/**
 * Calculate price from token amounts
 */
function calculatePriceFromAmounts(amountA, amountB) {
    if (amountA.isZero())
        return new decimal_js_1.default(0);
    return amountB.div(amountA);
}
/**
 * Calculate tick spacing for price ranges
 */
function calculateTickSpacing(feeTier) {
    // Higher fee tiers typically have wider tick spacing
    switch (feeTier) {
        case 100:
            return 1; // 0.01%
        case 500:
            return 10; // 0.05%
        case 3000:
            return 60; // 0.3%
        case 10000:
            return 200; // 1%
        default:
            return 60; // Default to 0.3% spacing
    }
}
/**
 * Round price to nearest tick
 */
function roundToNearestTick(price, tickSpacing) {
    const tick = price.log(1.0001).round();
    const roundedTick = tick.div(tickSpacing).round().mul(tickSpacing);
    return new decimal_js_1.default(1.0001).pow(roundedTick);
}
/**
 * Calculate geometric mean of prices
 */
function calculateGeometricMean(prices) {
    if (prices.length === 0)
        return new decimal_js_1.default(0);
    const product = prices.reduce((acc, price) => acc.mul(price), new decimal_js_1.default(1));
    return product.pow(new decimal_js_1.default(1).div(prices.length));
}
/**
 * Calculate TWAP (Time Weighted Average Price)
 */
function calculateTWAP(prices) {
    if (prices.length < 2)
        return prices[0]?.price || new decimal_js_1.default(0);
    let weightedSum = new decimal_js_1.default(0);
    let totalWeight = new decimal_js_1.default(0);
    for (let i = 1; i < prices.length; i++) {
        const weight = new decimal_js_1.default(prices[i].timestamp - prices[i - 1].timestamp);
        weightedSum = weightedSum.add(prices[i].price.mul(weight));
        totalWeight = totalWeight.add(weight);
    }
    return totalWeight.isZero() ? new decimal_js_1.default(0) : weightedSum.div(totalWeight);
}
/**
 * Calculate impermanent loss
 */
function calculateImpermanentLoss(initialPrice, currentPrice) {
    const ratio = currentPrice.div(initialPrice);
    const sqrtRatio = sqrt(ratio);
    // IL = 2 * sqrt(ratio) / (1 + ratio) - 1
    const impermanentLoss = new decimal_js_1.default(2)
        .mul(sqrtRatio)
        .div(new decimal_js_1.default(1).add(ratio))
        .sub(1);
    return impermanentLoss.mul(100); // Return as percentage
}
/**
 * Calculate capital efficiency
 */
function calculateCapitalEfficiency(concentratedLiquidity, fullRangeLiquidity) {
    if (fullRangeLiquidity.isZero())
        return new decimal_js_1.default(0);
    return concentratedLiquidity.div(fullRangeLiquidity);
}
/**
 * Utility function to format numbers with appropriate precision
 */
function formatNumber(value, decimals = 6) {
    return value.toFixed(decimals);
}
/**
 * Utility function to parse decimal from string or number
 */
function parseDecimal(value) {
    return new decimal_js_1.default(value);
}
/**
 * Utility function to check if value is approximately equal
 */
function isApproximatelyEqual(a, b, tolerance = new decimal_js_1.default(1e-10)) {
    return a.sub(b).abs().lte(tolerance);
}
//# sourceMappingURL=math_utils.js.map