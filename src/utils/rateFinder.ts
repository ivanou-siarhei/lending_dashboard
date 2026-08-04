import { FluidVault, MorphoMarket, NetworkId, ProtocolId } from '../types';
import { LiveRate } from '../services/llamaYields';

export interface RateComparisonItem {
  id: string;
  protocolId: ProtocolId;
  protocolName: string;
  networkId: NetworkId;
  networkName: string;
  collateralSymbol: string;
  borrowSymbol: string;
  borrowApy: number;
  ltvPercent: number;
  ltvType: 'LTV' | 'LLTV' | 'Max LTV';
  collateralPriceUsd: number;
  borrowPriceUsd: number;
  vaultOrMarketId?: string;
  protocolBadgeColor: string;
  isBestRate?: boolean;
  tvlUsd?: number;
}

const PROTOCOL_META: Record<ProtocolId, { name: string; badge: string; ltvType: RateComparisonItem['ltvType'] }> = {
  aave: {
    name: 'Aave v3',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    ltvType: 'LTV',
  },
  fluid: {
    name: 'Fluid Protocol',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    ltvType: 'Max LTV',
  },
  morpho: {
    name: 'Morpho Blue',
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
    ltvType: 'LLTV',
  },
};

const NETWORK_NAMES: Record<NetworkId, string> = {
  ethereum: 'Ethereum',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  polygon: 'Polygon',
  base: 'Base',
};

const matches = (rateSymbol: string, wanted: string): boolean => {
  const r = rateSymbol.toUpperCase();
  const w = wanted.toUpperCase();
  if (r === w) return true;
  if (r.split('-').includes(w)) return true;
  // WETH and ETH are interchangeable for comparison purposes
  if ((w === 'ETH' && r === 'WETH') || (w === 'WETH' && r === 'ETH')) return true;
  return false;
};

/**
 * Cross-protocol rate comparison built from live market data.
 *
 * Collateral side pins the max LTV, borrow side pins the borrow APY, both from the
 * same chain + protocol so the pairing is real rather than synthesised.
 * Sorted by borrow APY ascending (cheapest debt first).
 */
export function getCrossProtocolRates(
  collateralSymbol: string,
  borrowSymbol: string,
  rates: LiveRate[],
  prices: Record<string, number> = {},
  fluidVaults: FluidVault[] = [],
  morphoMarkets: MorphoMarket[] = []
): RateComparisonItem[] {
  const col = collateralSymbol.toUpperCase();
  const bor = borrowSymbol.toUpperCase();
  const out: RateComparisonItem[] = [];

  const networks = Object.keys(NETWORK_NAMES) as NetworkId[];

  networks.forEach((networkId) => {
    const scoped = rates.filter((r) => r.protocolId === 'aave' && r.networkId === networkId);
    if (!scoped.length) return;

    const colRate = scoped.find((r) => matches(r.symbol, col) && r.ltv > 0);
    const borRate = scoped.find((r) => matches(r.symbol, bor) && r.borrowable && r.borrowApy > 0);
    if (!colRate || !borRate) return;

    const meta = PROTOCOL_META.aave;
    out.push({
      id: 'aave-' + networkId + '-' + col + '-' + bor,
      protocolId: 'aave',
      protocolName: meta.name,
      networkId,
      networkName: NETWORK_NAMES[networkId],
      collateralSymbol: col,
      borrowSymbol: bor,
      borrowApy: Number(borRate.borrowApy.toFixed(2)),
      ltvPercent: Number((colRate.ltv * 100).toFixed(1)),
      ltvType: meta.ltvType,
      collateralPriceUsd: prices[col] || 0,
      borrowPriceUsd: prices[bor] || 0,
      protocolBadgeColor: meta.badge,
      tvlUsd: colRate.tvlUsd,
    });
  });

  fluidVaults
    .filter(
      (vault) =>
        matches(vault.collateralAsset.symbol, col) && matches(vault.borrowAsset.symbol, bor)
    )
    .forEach((vault) => {
      const meta = PROTOCOL_META.fluid;
      out.push({
        id: vault.id,
        protocolId: 'fluid',
        protocolName: meta.name,
        networkId: vault.networkId,
        networkName: NETWORK_NAMES[vault.networkId],
        collateralSymbol: vault.collateralAsset.symbol,
        borrowSymbol: vault.borrowAsset.symbol,
        borrowApy: vault.borrowAsset.apy,
        ltvPercent: vault.ltvPercent,
        ltvType: meta.ltvType,
        collateralPriceUsd: prices[col] || vault.collateralAsset.marketPrice,
        borrowPriceUsd: prices[bor] || vault.borrowAsset.marketPrice,
        vaultOrMarketId: vault.id,
        protocolBadgeColor: meta.badge,
      });
    });

  morphoMarkets
    .filter(
      (market) =>
        matches(market.collateralAsset.symbol, col) && matches(market.borrowAsset.symbol, bor)
    )
    .forEach((market) => {
      const meta = PROTOCOL_META.morpho;
      out.push({
        id: market.id,
        protocolId: 'morpho',
        protocolName: meta.name,
        networkId: market.networkId,
        networkName: NETWORK_NAMES[market.networkId],
        collateralSymbol: market.collateralAsset.symbol,
        borrowSymbol: market.borrowAsset.symbol,
        borrowApy: market.borrowAsset.apy,
        ltvPercent: market.lltvPercent,
        ltvType: meta.ltvType,
        collateralPriceUsd: prices[col] || market.collateralAsset.marketPrice,
        borrowPriceUsd: prices[bor] || market.borrowAsset.marketPrice,
        vaultOrMarketId: market.id,
        protocolBadgeColor: meta.badge,
      });
    });

  const sorted = out.sort((a, b) => a.borrowApy - b.borrowApy);
  if (sorted.length) sorted[0].isBestRate = true;
  return sorted;
}
