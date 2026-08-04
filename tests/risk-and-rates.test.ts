import assert from 'node:assert/strict';
import test from 'node:test';
import { AssetItem, FluidVault, MorphoMarket, ProtocolConfig } from '../src/types';
import { calculateMetrics } from '../src/utils/aaveMath';
import { getCrossProtocolRates } from '../src/utils/rateFinder';

const protocol: ProtocolConfig = {
  id: 'morpho',
  name: 'Morpho',
  tagline: 'Test',
  logo: 'M',
  defaultLtvMultiplier: 1,
  defaultLtMultiplier: 1,
  description: 'Test protocol',
  eModeAvailable: false,
  liquidationPenalty: 0,
};

const asset = (overrides: Partial<AssetItem>): AssetItem => ({
  id: 'asset',
  symbol: 'WETH',
  name: 'Wrapped Ether',
  icon: 'eth',
  quantity: 1,
  maxQuantity: 10,
  marketPrice: 2_000,
  simulatedPrice: 2_000,
  useAsCollateral: true,
  apy: 0,
  ltv: 0.75,
  liquidationThreshold: 0.8,
  ...overrides,
});

test('calculates health factor from exact market thresholds', () => {
  const collateral = [asset({ quantity: 1, simulatedPrice: 2_000 })];
  const debt = [
    asset({
      id: 'debt',
      symbol: 'USDC',
      quantity: 1_000,
      marketPrice: 1,
      simulatedPrice: 1,
      useAsCollateral: false,
      ltv: 0,
      liquidationThreshold: 0,
      isPegged: true,
    }),
  ];

  const metrics = calculateMetrics(collateral, debt, protocol);
  assert.equal(metrics.healthFactor, 1.6);
  assert.equal(metrics.maxBorrowUsd, 1_500);
  assert.equal(metrics.liquidationPriceMainAsset, 1_250);
});

test('applies stress only to non-pegged collateral', () => {
  const collateral = [
    asset({ id: 'eth', quantity: 1, simulatedPrice: 2_000 }),
    asset({
      id: 'usdc',
      symbol: 'USDC',
      quantity: 1_000,
      marketPrice: 1,
      simulatedPrice: 1,
      isPegged: true,
    }),
  ];

  const metrics = calculateMetrics(collateral, [], protocol, -50);
  assert.equal(metrics.totalCollateralUsd, 2_000);
});

test('returns only exact Fluid and Morpho isolated pairs', () => {
  const fluidExact: FluidVault = {
    id: 'fluid-exact',
    networkId: 'ethereum',
    name: 'WETH / USDC',
    vaultNumber: 1,
    liquidationThresholdPercent: 80,
    ltvPercent: 75,
    collateralAsset: asset({ id: 'fluid-col' }),
    borrowAsset: asset({
      id: 'fluid-debt',
      symbol: 'USDC',
      marketPrice: 1,
      simulatedPrice: 1,
      useAsCollateral: false,
      apy: 4,
    }),
    description: 'Exact pair',
  };
  const fluidWrong = {
    ...fluidExact,
    id: 'fluid-wrong',
    borrowAsset: { ...fluidExact.borrowAsset, symbol: 'USDT' },
  };
  const morphoWrong: MorphoMarket = {
    id: 'morpho-wrong',
    networkId: 'ethereum',
    name: 'WBTC / USDC',
    marketNumber: 1,
    lltvPercent: 80,
    collateralAsset: asset({ id: 'morpho-col', symbol: 'WBTC' }),
    borrowAsset: { ...fluidExact.borrowAsset, id: 'morpho-debt' },
    description: 'Different collateral',
  };

  const results = getCrossProtocolRates(
    'WETH',
    'USDC',
    [],
    { WETH: 2_000, USDC: 1 },
    [fluidExact, fluidWrong],
    [morphoWrong]
  );

  assert.deepEqual(results.map((result) => result.id), ['fluid-exact']);
  assert.equal(results[0].vaultOrMarketId, 'fluid-exact');
});
