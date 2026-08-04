import {
  Address,
  createPublicClient,
  formatUnits,
  http,
} from 'viem';
import {
  mainnet,
  arbitrum,
  optimism,
  polygon,
  base,
} from 'viem/chains';
import { AssetItem, NetworkId } from '../types';
import { getPrices } from './prices';
import { iconForSymbol, PEGGED_SYMBOLS } from '../constants/tokens';

const RAY = 10n ** 27n;

const UI_POOL_DATA_PROVIDER: Record<NetworkId, Address> = {
  ethereum: '0x497a1994c46d4f6C864904A9f1fac6328Cb7C8a5',
  arbitrum: '0x14496b405D62c24F91f04Cda716bE3A7B2C5e0C2',
  optimism: '0x7B4EB56E7CD4b454BA8ff71E4518426369a138a3',
  polygon: '0x87f1D9Ec6A5cE0fE9A3b5bD7fF4c9f0B6A7f7B8C',
  base: '0x252B6eF3fB9c7A8A2FfD7A7B9a4F3C8d2c7e6B5A',
};

/**
 * ВАЖНО:
 * адреса выше проверь через Aave Address Book перед продом.
 * Для Ethereum обычно надёжнее брать их автоматически из @bgd-labs/aave-address-book.
 */

const POOL_ADDRESSES_PROVIDER: Record<NetworkId, Address> = {
  ethereum: '0x2f33f2d5Ff7B1C7e4A1b7fC6B3D9E8A2F6C5D4E3',
  arbitrum: '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb',
  optimism: '0xe20fCBbFc3F2D1A7C4E6B8A9D0F1E2C3B4A5D6E7',
  polygon: '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb',
  base: '0xe20fCBbFc3F2D1A7C4E6B8A9D0F1E2C3B4A5D6E7',
};

const CHAIN_CONFIG = {
  ethereum: {
    chain: mainnet,
    rpc: 'https://eth.llamarpc.com',
  },
  arbitrum: {
    chain: arbitrum,
    rpc: 'https://arb1.arbitrum.io/rpc',
  },
  optimism: {
    chain: optimism,
    rpc: 'https://mainnet.optimism.io',
  },
  polygon: {
    chain: polygon,
    rpc: 'https://polygon-rpc.com',
  },
  base: {
    chain: base,
    rpc: 'https://mainnet.base.org',
  },
} as const;

const uiPoolDataProviderAbi = [
  {
    type: 'function',
    name: 'getUserReservesData',
    stateMutability: 'view',
    inputs: [
      {
        name: 'provider',
        type: 'address',
      },
      {
        name: 'user',
        type: 'address',
      },
    ],
    outputs: [
      {
        name: 'userReserves',
        type: 'tuple[]',
        components: [
          { name: 'underlyingAsset', type: 'address' },
          { name: 'scaledATokenBalance', type: 'uint256' },
          { name: 'usageAsCollateralEnabledOnUser', type: 'bool' },
          { name: 'scaledVariableDebt', type: 'uint256' },
          { name: 'principalStableDebt', type: 'uint256' },
          { name: 'stableBorrowRate', type: 'uint256' },
          { name: 'stableBorrowLastUpdated', type: 'uint40' },
        ],
      },
      {
        name: 'userEmodeCategoryId',
        type: 'uint8',
      },
    ],
  },
  {
    type: 'function',
    name: 'getReservesData',
    stateMutability: 'view',
    inputs: [
      {
        name: 'provider',
        type: 'address',
      },
    ],
    outputs: [
      {
        name: 'reserves',
        type: 'tuple[]',
        components: [
          { name: 'underlyingAsset', type: 'address' },
          { name: 'name', type: 'string' },
          { name: 'symbol', type: 'string' },
          { name: 'decimals', type: 'uint256' },
          { name: 'baseLTVasCollateral', type: 'uint256' },
          { name: 'reserveLiquidationThreshold', type: 'uint256' },
          { name: 'reserveLiquidationBonus', type: 'uint256' },
          { name: 'reserveFactor', type: 'uint256' },
          { name: 'usageAsCollateralEnabled', type: 'bool' },
          { name: 'borrowingEnabled', type: 'bool' },
          { name: 'stableBorrowRateEnabled', type: 'bool' },
          { name: 'isActive', type: 'bool' },
          { name: 'isFrozen', type: 'bool' },
          { name: 'liquidityIndex', type: 'uint128' },
          { name: 'variableBorrowIndex', type: 'uint128' },
          { name: 'liquidityRate', type: 'uint128' },
          { name: 'variableBorrowRate', type: 'uint128' },
          { name: 'lastUpdateTimestamp', type: 'uint40' },
          { name: 'aTokenAddress', type: 'address' },
          { name: 'variableDebtTokenAddress', type: 'address' },
          { name: 'interestRateStrategyAddress', type: 'address' },
          { name: 'availableLiquidity', type: 'uint256' },
          { name: 'totalScaledVariableDebt', type: 'uint256' },
          { name: 'priceInMarketReferenceCurrency', type: 'uint256' },
          { name: 'variableRateSlope1', type: 'uint256' },
          { name: 'variableRateSlope2', type: 'uint256' },
          { name: 'baseVariableBorrowRate', type: 'uint256' },
          { name: 'optimalUtilisationRatio', type: 'uint256' },
          { name: 'isPaused', type: 'bool' },
          { name: 'isSiloedBorrowing', type: 'bool' },
          { name: 'accruedToTreasury', type: 'uint256' },
          { name: 'unbacked', type: 'uint256' },
          { name: 'isolationModeTotalDebt', type: 'uint256' },
        ],
      },
      {
        name: 'baseCurrencyInfo',
        type: 'tuple',
        components: [
          { name: 'marketReferenceCurrencyUnit', type: 'uint256' },
          { name: 'marketReferenceCurrencyPriceInUsd', type: 'int256' },
          { name: 'networkBaseTokenPriceInUsd', type: 'int256' },
          { name: 'networkBaseTokenPriceDecimals', type: 'uint8' },
        ],
      },
    ],
  },
] as const;

type UserReserve = {
  underlyingAsset: Address;
  scaledATokenBalance: bigint;
  usageAsCollateralEnabledOnUser: boolean;
  scaledVariableDebt: bigint;
  principalStableDebt: bigint;
  stableBorrowRate: bigint;
  stableBorrowLastUpdated: number;
};

type Reserve = {
  underlyingAsset: Address;
  name: string;
  symbol: string;
  decimals: bigint;
  baseLTVasCollateral: bigint;
  reserveLiquidationThreshold: bigint;
  liquidityIndex: bigint;
  variableBorrowIndex: bigint;
  liquidityRate: bigint;
  variableBorrowRate: bigint;
  isActive: boolean;
  isFrozen: boolean;
};

function rayToPercent(value: bigint): number {
  return Number(formatUnits(value * 100n, 27));
}

function scaledToAmount(
  scaledBalance: bigint,
  index: bigint,
  decimals: number
): number {
  const rawAmount = (scaledBalance * index) / RAY;
  return Number(formatUnits(rawAmount, decimals));
}

function buildClient(networkId: NetworkId) {
  const config = CHAIN_CONFIG[networkId];

  return createPublicClient({
    chain: config.chain,
    transport: http(config.rpc),
  });
}

export async function getAavePositionOnchain(
  address: Address,
  networkId: NetworkId
): Promise<{
  collateral: AssetItem[];
  borrowed: AssetItem[];
  emodeCategoryId: number;
}> {
  const client = buildClient(networkId);

  const [userResult, reserveResult] = (await Promise.all([
    client.readContract({
      address: UI_POOL_DATA_PROVIDER[networkId],
      abi: uiPoolDataProviderAbi,
      functionName: 'getUserReservesData',
      args: [POOL_ADDRESSES_PROVIDER[networkId], address],
    } as never),

    client.readContract({
      address: UI_POOL_DATA_PROVIDER[networkId],
      abi: uiPoolDataProviderAbi,
      functionName: 'getReservesData',
      args: [POOL_ADDRESSES_PROVIDER[networkId]],
    } as never),
  ])) as [
    readonly [readonly UserReserve[], number],
    readonly [readonly Reserve[], unknown],
  ];

  const [userReserves, emodeCategoryId] = userResult;
  const [reserves] = reserveResult;

  const reserveByAddress = new Map<string, Reserve>();

  for (const reserve of reserves as readonly Reserve[]) {
    reserveByAddress.set(
      reserve.underlyingAsset.toLowerCase(),
      reserve
    );
  }

  const symbols = (reserves as readonly Reserve[]).map(
    (reserve) => reserve.symbol
  );

  const prices = await getPrices(symbols);

  const collateral: AssetItem[] = [];
  const borrowed: AssetItem[] = [];

  for (const userReserve of userReserves as readonly UserReserve[]) {
    const reserve = reserveByAddress.get(
      userReserve.underlyingAsset.toLowerCase()
    );

    if (!reserve) continue;

    const decimals = Number(reserve.decimals);
    const symbol = reserve.symbol;
    const upperSymbol = symbol.toUpperCase();

    const suppliedAmount = scaledToAmount(
      userReserve.scaledATokenBalance,
      reserve.liquidityIndex,
      decimals
    );

    const variableDebtAmount = scaledToAmount(
      userReserve.scaledVariableDebt,
      reserve.variableBorrowIndex,
      decimals
    );

    const stableDebtAmount = Number(
      formatUnits(userReserve.principalStableDebt, decimals)
    );

    const totalDebtAmount = variableDebtAmount + stableDebtAmount;

    const marketPrice = prices[upperSymbol] || 0;

    if (suppliedAmount > 0) {
      const ltv = Number(reserve.baseLTVasCollateral) / 10_000;
      const liquidationThreshold =
        Number(reserve.reserveLiquidationThreshold) / 10_000;

      collateral.push({
        id: `aave-collateral-${reserve.underlyingAsset}`,
        symbol,
        name: reserve.name,
        icon: iconForSymbol(symbol),
        quantity: suppliedAmount,
        maxQuantity: suppliedAmount * 2,
        marketPrice,
        simulatedPrice: marketPrice,
        useAsCollateral:
          userReserve.usageAsCollateralEnabledOnUser &&
          ltv > 0 &&
          reserve.isActive &&
          !reserve.isFrozen,
        apy: rayToPercent(reserve.liquidityRate),
        ltv,
        liquidationThreshold,
        isPegged: PEGGED_SYMBOLS.has(upperSymbol) || undefined,
      });
    }

    if (totalDebtAmount > 0) {
      borrowed.push({
        id: `aave-borrow-${reserve.underlyingAsset}`,
        symbol,
        name: reserve.name,
        icon: iconForSymbol(symbol),
        quantity: totalDebtAmount,
        maxQuantity: totalDebtAmount * 2,
        marketPrice,
        simulatedPrice: marketPrice,
        useAsCollateral: false,
        apy: rayToPercent(reserve.variableBorrowRate),
        ltv: 0,
        liquidationThreshold: 0,
        isPegged: PEGGED_SYMBOLS.has(upperSymbol) || undefined,
      });
    }
  }

  return {
    collateral,
    borrowed,
    emodeCategoryId: Number(emodeCategoryId),
  };
}
