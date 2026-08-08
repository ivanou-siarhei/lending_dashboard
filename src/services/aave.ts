import { AssetItem, NetworkId, ProtocolId } from '../types';
import { CHAIN_IDS, FALLBACK_LIQUIDATION_THRESHOLD, PEGGED_SYMBOLS, iconForSymbol } from '../constants/tokens';
import { LiveRate, filterRates } from './llamaYields';
import { getPrices } from './prices';
import { fetchJson } from './http';
import type { WalletPosition } from './morpho';

interface AavePositionAssetDto {
  address: string;
  symbol: string;
  name: string;
  quantity: number;
  usd: number;
  apy: number;
  isCollateral: boolean;
  canBeCollateral: boolean;
  ltv: number;
  liquidationThreshold: number;
}

interface AavePositionsResponse {
  collateral: AavePositionAssetDto[];
  borrowed: AavePositionAssetDto[];
  warnings: string[];
  meta: { source: 'live' | 'cache' | 'stale'; ageSeconds: number; fetchedAt: number };
}

const aavePositionAsset = (
  position: AavePositionAssetDto,
  isCollateral: boolean,
  id: string
): AssetItem => {
  const symbol = position.symbol.toUpperCase();
  const price = position.quantity > 0 ? position.usd / position.quantity : 0;

  return {
    id,
    symbol: position.symbol,
    name: position.name,
    icon: iconForSymbol(symbol),
    quantity: position.quantity,
    maxQuantity: Math.max(position.quantity * 4, price > 1000 ? 25 : price > 10 ? 2000 : 1_000_000),
    marketPrice: price,
    simulatedPrice: price,
    useAsCollateral: isCollateral,
    apy: position.apy,
    ltv: isCollateral ? position.ltv : 0,
    liquidationThreshold: isCollateral ? position.liquidationThreshold : 0,
    isPegged: PEGGED_SYMBOLS.has(symbol) || undefined,
  };
};

/**
 * Aave v3 asset library built from live rates + live prices.
 *
 * Supply/borrow APY and max LTV come from the aggregated feed (real, updated hourly).
 * Liquidation thresholds are not published there, so they fall back to the curated
 * table in constants/tokens.ts - override per asset there if you need exact values.
 */
export async function buildAssetLibrary(
  rates: LiveRate[],
  protocolId: ProtocolId,
  networkId: NetworkId
): Promise<AssetItem[]> {
  const scoped = filterRates(rates, protocolId, networkId).filter((r) => !r.symbol.includes('-'));
  const prices = await getPrices(scoped.map((r) => r.symbol));

  return scoped
    .map((r) => {
      const sym = r.symbol.toUpperCase();
      const price = prices[sym];
      if (!price) return null;

      const ltv = r.ltv > 0 ? r.ltv : 0;
      const lt = ltv > 0 ? Math.max(ltv, FALLBACK_LIQUIDATION_THRESHOLD[sym] ?? ltv + 0.025) : 0;

      const asset: AssetItem = {
        id: protocolId + '-' + networkId + '-' + sym.toLowerCase(),
        symbol: r.symbol,
        name: sym,
        icon: iconForSymbol(sym),
        quantity: Number((10_000 / price).toFixed(6)),
        maxQuantity: price > 1000 ? 25 : price > 10 ? 2000 : 1_000_000,
        marketPrice: price,
        simulatedPrice: price,
        useAsCollateral: ltv > 0,
        apy: Number(r.supplyApy.toFixed(2)),
        ltv,
        liquidationThreshold: Math.min(0.99, lt),
        isPegged: PEGGED_SYMBOLS.has(sym) || undefined,
      };
      return asset;
    })
    .filter((a): a is AssetItem => a !== null);
}

/**
 * Real Aave wallet positions from the server-side Aave GraphQL proxy.
 */
export async function getAavePosition(
  address: string,
  networkId: NetworkId
): Promise<WalletPosition | null> {
  const chainId = CHAIN_IDS[networkId];
  const response = await fetchJson<AavePositionsResponse>(
    `/api/aave/positions?chainId=${chainId}&address=${encodeURIComponent(address.toLowerCase())}`,
    { ttlMs: 30_000 }
  );

  const collateral: AssetItem[] = [];
  const borrowed: AssetItem[] = [];

  response.collateral.forEach((position) => {
    if (position.quantity > 0 && position.usd > 0 && position.isCollateral) {
      collateral.push(aavePositionAsset(position, true, `pos-aave-${position.address}-col`));
    }
  });
  response.borrowed.forEach((position) => {
    if (position.quantity > 0 && position.usd > 0) {
      borrowed.push(aavePositionAsset(position, false, `pos-aave-${position.address}-bor`));
    }
  });

  if (!collateral.length && !borrowed.length) return null;
  return { collateral, borrowed, label: 'Aave v3' };
}
