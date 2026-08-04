import { AssetItem, NetworkId, ProtocolId } from '../types';
import { FALLBACK_LIQUIDATION_THRESHOLD, PEGGED_SYMBOLS, iconForSymbol } from '../constants/tokens';
import { LiveRate, filterRates } from './llamaYields';
import { getPrices } from './prices';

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
 * Aave wallet positions.
 *
 * Aave's hosted GraphQL (https://api.v3.aave.com/graphql) is the intended source, but its
 * schema is versioned - open the playground at that URL, confirm the field names, and drop
 * the query in below. Until then this resolves to null and the UI shows "no Aave position",
 * rather than inventing numbers.
 */
export async function getAavePosition(
  _address: string,
  _networkId: NetworkId
): Promise<null> {
  return null;
}
