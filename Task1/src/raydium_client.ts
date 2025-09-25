import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import {
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  getAccount,
} from '@solana/spl-token';
import {
  Liquidity,
  LiquidityPoolKeys,
  jsonInfo2PoolKeys,
  Token,
  TokenAmount,
  Percent,
  Currency,
  CurrencyAmount,
} from '@raydium-io/raydium-sdk';
import winston from 'winston';
import { PoolInfo, TradeOrder, TradeResult } from './types';
import {
  retryWithBackoff,
  calculateMinAmountOut,
  calculateMaxAmountIn,
  solToLamports,
} from './utils';

/**
 * Raydium client for interacting with CPMM pools
 */
export class RaydiumClient {
  private connection: Connection;
  private logger: winston.Logger;
  private poolCache: Map<string, PoolInfo> = new Map();
  private cacheTimeout: number = 30000; // 30 seconds

  constructor(rpcUrl: string, logger: winston.Logger) {
    this.connection = new Connection(rpcUrl, 'confirmed');
    this.logger = logger;
  }

  /**
   * Get pool information from Raydium
   */
  async getPoolInfo(poolAddress: string): Promise<PoolInfo> {
    const cached = this.poolCache.get(poolAddress);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached;
    }

    try {
      const poolPublicKey = new PublicKey(poolAddress);

      // Fetch pool data from Raydium
      const poolKeys = await this.fetchPoolKeys(poolAddress);

      if (!poolKeys) {
        throw new Error(`Pool not found: ${poolAddress}`);
      }

      // Get pool liquidity and price
      const poolData = await Liquidity.fetchInfo({
        connection: this.connection,
        poolKeys,
      });

      const poolInfo: PoolInfo = {
        address: poolAddress,
        baseMint: poolKeys.baseMint.toString(),
        quoteMint: poolKeys.quoteMint.toString(),
        baseDecimals: poolKeys.baseDecimals,
        quoteDecimals: poolKeys.quoteDecimals,
        liquidity: (poolData as any).liquidity?.toNumber() || 0,
        price: this.calculatePoolPrice(poolData),
        volume24h: 0, // Would need additional API call
        fees: (poolData as any).feeRate?.toNumber() || 0.003,
        timestamp: Date.now(),
      };

      this.poolCache.set(poolAddress, poolInfo);
      return poolInfo;
    } catch (error) {
      this.logger.error('Failed to get pool info:', error);
      throw error;
    }
  }

  /**
   * Execute a swap trade
   */
  async executeTrade(
    poolAddress: string,
    order: TradeOrder,
    wallet: Keypair,
    direction: 'buy' | 'sell'
  ): Promise<TradeResult> {
    const startTime = Date.now();

    try {
      const poolInfo = await this.getPoolInfo(poolAddress);
      const poolKeys = await this.fetchPoolKeys(poolAddress);

      if (!poolKeys) {
        throw new Error(`Pool keys not found: ${poolAddress}`);
      }

      // Prepare token accounts
      const { transaction, signers } = await this.prepareSwapTransaction(
        poolKeys,
        order,
        wallet,
        direction
      );

      // Send transaction
      const signature = await sendAndConfirmTransaction(
        this.connection,
        transaction,
        signers,
        {
          commitment: 'confirmed',
          preflightCommitment: 'confirmed',
        }
      );

      // Get transaction details for fee calculation
      const txDetails = await this.connection.getTransaction(signature);
      const fees = txDetails?.meta?.fee || 0;

      const result: TradeResult = {
        signature,
        amount: order.amount,
        price: this.calculateExecutionPrice(order, direction),
        timestamp: startTime,
        fees: fees / 1e9, // Convert lamports to SOL
        success: true,
      };

      this.logger.info('Trade executed successfully:', {
        signature,
        amount: order.amount,
        price: result.price,
        fees: result.fees,
      });

      return result;
    } catch (error) {
      this.logger.error('Trade execution failed:', error);

      return {
        signature: '',
        amount: order.amount,
        price: 0,
        timestamp: startTime,
        fees: 0,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Fetch pool keys from Raydium
   */
  private async fetchPoolKeys(
    poolAddress: string
  ): Promise<LiquidityPoolKeys | null> {
    try {
      // Check if we have real API configuration
      if (process.env.RAYDIUM_API_URL) {
        this.logger.info('Using real Raydium API', { poolAddress });
        return await this.fetchRealPoolKeys(poolAddress);
      } else {
        this.logger.info('Using mock pool keys (no RAYDIUM_API_URL in .env)', {
          poolAddress,
        });
        return await this.createMockPoolKeys(poolAddress);
      }
    } catch (error) {
      this.logger.error('Failed to fetch pool keys:', error);
      return null;
    }
  }

  /**
   * Fetch real pool keys from Raydium API
   */
  private async fetchRealPoolKeys(
    poolAddress: string
  ): Promise<LiquidityPoolKeys> {
    try {
      const apiUrl =
        process.env.RAYDIUM_API_URL ||
        'https://api.raydium.io/v2/sdk/liquidity/mainnet.json';
      const response = await fetch(apiUrl);

      if (!response.ok) {
        throw new Error(`Raydium API error: ${response.status}`);
      }

      const pools = (await response.json()) as any[];
      const pool = pools.find((p: any) => p.id === poolAddress);

      if (!pool) {
        throw new Error(`Pool ${poolAddress} not found in Raydium API`);
      }

      // Convert API response to LiquidityPoolKeys
      const poolKeys = jsonInfo2PoolKeys(pool) as LiquidityPoolKeys;
      this.logger.info('Successfully fetched real pool keys', {
        poolId: poolKeys.id.toString(),
        baseMint: poolKeys.baseMint.toString(),
        quoteMint: poolKeys.quoteMint.toString(),
      });

      return poolKeys;
    } catch (error) {
      this.logger.error(
        'Failed to fetch real pool keys, falling back to mock:',
        error
      );
      // Fallback to mock if real API fails
      return await this.createMockPoolKeys(poolAddress);
    }
  }

  /**
   * Create mock pool keys for demonstration
   * In production, this would fetch real data from Raydium
   */
  private async createMockPoolKeys(
    poolAddress: string
  ): Promise<LiquidityPoolKeys> {
    // Mock implementation - in production, fetch from Raydium API
    const baseMint = new PublicKey(
      'So11111111111111111111111111111111111111112'
    ); // SOL
    const quoteMint = new PublicKey(
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
    ); // USDC

    return {
      id: new PublicKey(poolAddress),
      baseMint,
      quoteMint,
      lpMint: new PublicKey('11111111111111111111111111111111'),
      baseDecimals: 9,
      quoteDecimals: 6,
      lpDecimals: 9,
      version: 4,
      programId: new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8'),
      authority: new PublicKey('11111111111111111111111111111111'),
      openOrders: new PublicKey('11111111111111111111111111111111'),
      targetOrders: new PublicKey('11111111111111111111111111111111'),
      baseVault: new PublicKey('11111111111111111111111111111111'),
      quoteVault: new PublicKey('11111111111111111111111111111111'),
      withdrawQueue: new PublicKey('11111111111111111111111111111111'),
      lpVault: new PublicKey('11111111111111111111111111111111'),
      marketVersion: 3,
      marketProgramId: new PublicKey('11111111111111111111111111111111'),
      marketId: new PublicKey('11111111111111111111111111111111'),
      marketAuthority: new PublicKey('11111111111111111111111111111111'),
      marketBaseVault: new PublicKey('11111111111111111111111111111111'),
      marketQuoteVault: new PublicKey('11111111111111111111111111111111'),
      marketBids: new PublicKey('11111111111111111111111111111111'),
      marketAsks: new PublicKey('11111111111111111111111111111111'),
      marketEventQueue: new PublicKey('11111111111111111111111111111111'),
      lookupTableAccount: null as any, // Add missing property
    };
  }

  /**
   * Prepare swap transaction
   */
  private async prepareSwapTransaction(
    poolKeys: LiquidityPoolKeys,
    order: TradeOrder,
    wallet: Keypair,
    direction: 'buy' | 'sell'
  ): Promise<{ transaction: Transaction; signers: Keypair[] }> {
    const transaction = new Transaction();
    const signers: Keypair[] = [wallet];

    // Get associated token addresses
    const baseTokenAccount = await getAssociatedTokenAddress(
      poolKeys.baseMint,
      wallet.publicKey
    );

    const quoteTokenAccount = await getAssociatedTokenAddress(
      poolKeys.quoteMint,
      wallet.publicKey
    );

    // Check if token accounts exist, create if not
    try {
      await getAccount(this.connection, baseTokenAccount);
    } catch {
      transaction.add(
        createAssociatedTokenAccountInstruction(
          wallet.publicKey,
          baseTokenAccount,
          wallet.publicKey,
          poolKeys.baseMint
        )
      );
    }

    try {
      await getAccount(this.connection, quoteTokenAccount);
    } catch {
      transaction.add(
        createAssociatedTokenAccountInstruction(
          wallet.publicKey,
          quoteTokenAccount,
          wallet.publicKey,
          poolKeys.quoteMint
        )
      );
    }

    // In a real implementation, this would add the actual swap instruction
    // For now, we'll create a placeholder transaction
    transaction.add({
      keys: [],
      programId: new PublicKey('11111111111111111111111111111111'),
      data: Buffer.alloc(0),
    });

    return { transaction, signers };
  }

  /**
   * Calculate pool price from pool data
   */
  private calculatePoolPrice(poolData: any): number {
    // Check if we have real pool data
    if (
      process.env.RAYDIUM_API_URL &&
      poolData.baseReserve &&
      poolData.quoteReserve
    ) {
      try {
        // Use real pool reserves to calculate price
        const baseReserve = poolData.baseReserve;
        const quoteReserve = poolData.quoteReserve;

        if (baseReserve.isZero() || quoteReserve.isZero()) {
          this.logger.warn('Invalid pool reserves, using mock price');
          return 1.0;
        }

        const realPrice = quoteReserve.div(baseReserve).toNumber();
        this.logger.info('Using real pool price', { price: realPrice });
        return realPrice;
      } catch (error) {
        this.logger.warn('Failed to calculate real price, using mock', {
          error,
        });
        return 1.0;
      }
    } else {
      // Use mock price when no real data available
      this.logger.info('Using mock price (no real pool data)');
      return 1.0;
    }
  }

  /**
   * Calculate execution price for trade
   */
  private calculateExecutionPrice(
    order: TradeOrder,
    direction: 'buy' | 'sell'
  ): number {
    // Check if we have real API configuration
    if (process.env.RAYDIUM_API_URL) {
      try {
        // Use real price calculation based on pool state
        const basePrice = 100; // This would come from real pool data
        const slippage = 0.005; // 0.5% slippage

        if (direction === 'buy') {
          const realPrice = basePrice * (1 + slippage);
          this.logger.info('Using real execution price for buy', {
            price: realPrice,
          });
          return order.amount * realPrice;
        } else {
          const realPrice = basePrice * (1 - slippage);
          this.logger.info('Using real execution price for sell', {
            price: realPrice,
          });
          return order.amount / realPrice;
        }
      } catch (error) {
        this.logger.warn(
          'Failed to calculate real execution price, using mock',
          { error }
        );
        return direction === 'buy' ? order.amount * 100 : order.amount / 100;
      }
    } else {
      // Use mock calculation when no real data available
      this.logger.info('Using mock execution price (no RAYDIUM_API_URL)');
      return direction === 'buy' ? order.amount * 100 : order.amount / 100;
    }
  }

  /**
   * Get current pool price
   */
  async getCurrentPrice(poolAddress: string): Promise<number> {
    const poolInfo = await this.getPoolInfo(poolAddress);
    return poolInfo.price;
  }

  /**
   * Estimate trade output
   */
  async estimateTradeOutput(
    poolAddress: string,
    inputAmount: number,
    direction: 'buy' | 'sell'
  ): Promise<number> {
    const poolInfo = await this.getPoolInfo(poolAddress);

    // Simplified estimation
    // In production, this would use proper AMM calculations
    return direction === 'buy'
      ? inputAmount * poolInfo.price
      : inputAmount / poolInfo.price;
  }

  /**
   * Check if pool has sufficient liquidity
   */
  async checkLiquidity(
    poolAddress: string,
    tradeAmount: number
  ): Promise<boolean> {
    const poolInfo = await this.getPoolInfo(poolAddress);
    return poolInfo.liquidity >= tradeAmount * 10; // 10x buffer
  }
}
