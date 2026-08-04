import { NetworkId } from '../types';

export const CHAIN_IDS: Record<NetworkId, number> = {
  ethereum: 1,
  arbitrum: 42161,
  optimism: 10,
  polygon: 137,
  base: 8453,
};

/** DefiLlama chain label -> our NetworkId */
export const LLAMA_CHAIN_TO_NETWORK: Record<string, NetworkId> = {
  Ethereum: 'ethereum',
  Arbitrum: 'arbitrum',
  Optimism: 'optimism',
  Polygon: 'polygon',
  Base: 'base',
};

/** DefiLlama project slug -> our ProtocolId */
export const LLAMA_PROJECT_TO_PROTOCOL: Record<string, 'aave' | 'fluid' | 'morpho'> = {
  'aave-v3': 'aave',
  'fluid-lending': 'fluid',
  'fluid-vaults': 'fluid',
  'morpho-blue': 'morpho',
};

/** Symbol -> CoinGecko id, used through the DefiLlama price proxy (no API key needed). */
export const COINGECKO_IDS: Record<string, string> = {
  ETH: 'ethereum',
  WETH: 'weth',
  BTC: 'bitcoin',
  WBTC: 'wrapped-bitcoin',
  CBBTC: 'coinbase-wrapped-btc',
  TBTC: 'tbtc',
  STETH: 'staked-ether',
  WSTETH: 'wrapped-steth',
  WEETH: 'wrapped-eeth',
  EZETH: 'renzo-restaked-eth',
  RSETH: 'kelp-dao-restaked-eth',
  RETH: 'rocket-pool-eth',
  OSETH: 'stakewise-v3-oseth',
  CBETH: 'coinbase-wrapped-staked-eth',
  USDC: 'usd-coin',
  USDBC: 'bridged-usd-coin-base',
  USDT: 'tether',
  DAI: 'dai',
  USDS: 'usds',
  USDE: 'ethena-usde',
  SUSDE: 'ethena-staked-usde',
  GHO: 'gho',
  EURC: 'euro-coin',
  ARB: 'arbitrum',
  OP: 'optimism',
  GMX: 'gmx',
  AERO: 'aerodrome-finance',
  MATIC: 'matic-network',
  POL: 'polygon-ecosystem-token',
  LINK: 'chainlink',
};

/**
 * Liquidation thresholds are NOT exposed by the yield aggregators.
 * Protocol-native data overrides these; this is only the safety net.
 * Values are absolute (0.83 = 83%).
 */
export const FALLBACK_LIQUIDATION_THRESHOLD: Record<string, number> = {
  WETH: 0.825,
  ETH: 0.825,
  WSTETH: 0.83,
  WEETH: 0.8,
  EZETH: 0.8,
  RSETH: 0.8,
  RETH: 0.8,
  OSETH: 0.8,
  CBETH: 0.8,
  WBTC: 0.78,
  CBBTC: 0.781,
  USDC: 0.8,
  USDT: 0.8,
  DAI: 0.8,
  SUSDE: 0.75,
  GHO: 0,
  ARB: 0.75,
  GMX: 0.7,
  AERO: 0.76,
};

/** Stablecoins get pinned so the stress slider does not nuke them. */
export const PEGGED_SYMBOLS = new Set([
  'USDC', 'USDT', 'DAI', 'USDS', 'GHO', 'USDBC', 'EURC', 'USDE', 'FRAX', 'LUSD', 'PYUSD',
]);

export const iconForSymbol = (symbol: string): string => {
  const s = symbol.toUpperCase();
  if (s.includes('BTC')) return 'btc';
  if (s.includes('STETH')) return 'steth';
  if (s.includes('ETH')) return 'eth';
  if (s === 'USDT') return 'usdt';
  if (s === 'DAI') return 'dai';
  return 'usdc';
};
