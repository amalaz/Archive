/**
 * Mathematical utilities for CLMM calculations
 * Implements core AMM mechanics and concentrated liquidity math
 */

import Decimal from 'decimal.js';
import { PriceRange, Tick, PriceImpact } from './types';

/**
 * Set precision for decimal calculations
 */
Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

/**
 * Square root function using Newton's method
 */
export function sqrt(value: Decimal): Decimal {
  if (value.isZero()) return new Decimal(0);
  if (value.isNegative())
    throw new Error('Cannot calculate square root of negative number');

  let x = value;
  let y = value.add(1).div(2);

  while (x.sub(y).abs().gt(new Decimal(1e-10))) {
    x = y;
    y = x.add(value.div(x)).div(2);
  }

  return x;
}

/**
 * Calculate liquidity for a given price range
 * L = sqrt(x * y) where x and y are amounts of tokens in the range
 */
export function calculateLiquidity(
  amountA: Decimal,
  amountB: Decimal,
  priceRange: PriceRange,
  currentPrice: Decimal
): Decimal {
  const { lower, upper } = priceRange;

  // If current price is outside the range, no liquidity is active
  if (currentPrice.lt(lower) || currentPrice.gt(upper)) {
    return new Decimal(0);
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
export function calculateAmountsFromLiquidity(
  liquidity: Decimal,
  priceRange: PriceRange,
  currentPrice: Decimal
): { amountA: Decimal; amountB: Decimal } {
  const { lower, upper } = priceRange;

  if (currentPrice.lte(lower)) {
    // All liquidity is in token A
    return {
      amountA: liquidity.div(sqrt(upper.div(lower))),
      amountB: new Decimal(0),
    };
  } else if (currentPrice.gte(upper)) {
    // All liquidity is in token B
    return {
      amountA: new Decimal(0),
      amountB: liquidity.mul(sqrt(upper.div(lower))),
    };
  } else {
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
export function calculateSwapOutput(
  amountIn: Decimal,
  liquidity: Decimal,
  currentPrice: Decimal,
  priceRange: PriceRange,
  feeRate: Decimal = new Decimal(0.003) // 0.3% default fee
): { amountOut: Decimal; newPrice: Decimal; priceImpact: Decimal } {
  const { lower, upper } = priceRange;

  // Calculate fee
  const fee = amountIn.mul(feeRate);
  const amountInAfterFee = amountIn.sub(fee);

  // Calculate new price using constant product formula
  // For concentrated liquidity, we need to account for the price range
  let newPrice: Decimal;
  let amountOut: Decimal;

  if (currentPrice.lt(lower)) {
    // Price is below range, no swap possible
    throw new Error('Price below active range');
  } else if (currentPrice.gt(upper)) {
    // Price is above range, no swap possible
    throw new Error('Price above active range');
  } else {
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
export function calculatePriceImpact(
  amountIn: Decimal,
  liquidity: Decimal,
  currentPrice: Decimal,
  priceRange: PriceRange
): PriceImpact {
  try {
    const result = calculateSwapOutput(
      amountIn,
      liquidity,
      currentPrice,
      priceRange
    );

    return {
      impact: result.priceImpact,
      priceBefore: currentPrice,
      priceAfter: result.newPrice,
      liquidityConsumed: amountIn,
    };
  } catch (error) {
    return {
      impact: new Decimal(100), // Max impact if swap fails
      priceBefore: currentPrice,
      priceAfter: currentPrice,
      liquidityConsumed: new Decimal(0),
    };
  }
}

/**
 * Calculate fees for a position
 */
export function calculatePositionFees(
  liquidity: Decimal,
  feeRate: Decimal,
  volume: Decimal
): Decimal {
  // Fees are proportional to the liquidity share and trading volume
  return liquidity.mul(feeRate).mul(volume);
}

/**
 * Calculate optimal price range for liquidity provision
 */
export function calculateOptimalPriceRange(
  currentPrice: Decimal,
  volatility: Decimal = new Decimal(0.1), // 10% default volatility
  rangeFactor: Decimal = new Decimal(2) // 2x volatility range
): PriceRange {
  const range = currentPrice.mul(volatility).mul(rangeFactor);

  return {
    lower: currentPrice.sub(range),
    upper: currentPrice.add(range),
  };
}

/**
 * Calculate LP token amount to mint
 */
export function calculateLPTokens(
  amountA: Decimal,
  amountB: Decimal,
  totalLiquidity: Decimal,
  currentPrice: Decimal
): Decimal {
  // LP tokens are proportional to the liquidity provided
  const providedLiquidity = calculateLiquidity(
    amountA,
    amountB,
    {
      lower: currentPrice.mul(0.9),
      upper: currentPrice.mul(1.1),
    },
    currentPrice
  );

  if (totalLiquidity.isZero()) {
    return providedLiquidity;
  }

  return providedLiquidity.div(totalLiquidity).mul(totalLiquidity);
}

/**
 * Calculate slippage
 */
export function calculateSlippage(
  expectedAmount: Decimal,
  actualAmount: Decimal
): Decimal {
  return expectedAmount.sub(actualAmount).div(expectedAmount).mul(100);
}

/**
 * Check if price is within range
 */
export function isPriceInRange(
  price: Decimal,
  priceRange: PriceRange
): boolean {
  return price.gte(priceRange.lower) && price.lte(priceRange.upper);
}

/**
 * Calculate price from token amounts
 */
export function calculatePriceFromAmounts(
  amountA: Decimal,
  amountB: Decimal
): Decimal {
  if (amountA.isZero()) return new Decimal(0);
  return amountB.div(amountA);
}

/**
 * Calculate tick spacing for price ranges
 */
export function calculateTickSpacing(feeTier: number): number {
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
export function roundToNearestTick(
  price: Decimal,
  tickSpacing: number
): Decimal {
  const tick = price.log(1.0001).round();
  const roundedTick = tick.div(tickSpacing).round().mul(tickSpacing);
  return new Decimal(1.0001).pow(roundedTick);
}

/**
 * Calculate geometric mean of prices
 */
export function calculateGeometricMean(prices: Decimal[]): Decimal {
  if (prices.length === 0) return new Decimal(0);

  const product = prices.reduce((acc, price) => acc.mul(price), new Decimal(1));
  return product.pow(new Decimal(1).div(prices.length));
}

/**
 * Calculate TWAP (Time Weighted Average Price)
 */
export function calculateTWAP(
  prices: Array<{ price: Decimal; timestamp: number }>
): Decimal {
  if (prices.length < 2) return prices[0]?.price || new Decimal(0);

  let weightedSum = new Decimal(0);
  let totalWeight = new Decimal(0);

  for (let i = 1; i < prices.length; i++) {
    const weight = new Decimal(prices[i].timestamp - prices[i - 1].timestamp);
    weightedSum = weightedSum.add(prices[i].price.mul(weight));
    totalWeight = totalWeight.add(weight);
  }

  return totalWeight.isZero() ? new Decimal(0) : weightedSum.div(totalWeight);
}

/**
 * Calculate impermanent loss
 */
export function calculateImpermanentLoss(
  initialPrice: Decimal,
  currentPrice: Decimal
): Decimal {
  const ratio = currentPrice.div(initialPrice);
  const sqrtRatio = sqrt(ratio);

  // IL = 2 * sqrt(ratio) / (1 + ratio) - 1
  const impermanentLoss = new Decimal(2)
    .mul(sqrtRatio)
    .div(new Decimal(1).add(ratio))
    .sub(1);

  return impermanentLoss.mul(100); // Return as percentage
}

/**
 * Calculate capital efficiency
 */
export function calculateCapitalEfficiency(
  concentratedLiquidity: Decimal,
  fullRangeLiquidity: Decimal
): Decimal {
  if (fullRangeLiquidity.isZero()) return new Decimal(0);
  return concentratedLiquidity.div(fullRangeLiquidity);
}

/**
 * Utility function to format numbers with appropriate precision
 */
export function formatNumber(value: Decimal, decimals: number = 6): string {
  return value.toFixed(decimals);
}

/**
 * Utility function to parse decimal from string or number
 */
export function parseDecimal(value: string | number): Decimal {
  return new Decimal(value);
}

/**
 * Utility function to check if value is approximately equal
 */
export function isApproximatelyEqual(
  a: Decimal,
  b: Decimal,
  tolerance: Decimal = new Decimal(1e-10)
): boolean {
  return a.sub(b).abs().lte(tolerance);
}

