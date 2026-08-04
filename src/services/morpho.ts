import { fetchJson } from './http';
import { AssetItem, MorphoMarket, NetworkId } from '../types';
import { CHAIN_IDS, PEGGED_SYMBOLS, iconForSymbol } from '../constants/tokens';

export type ProxyDataSource = 'live' | 'cache' | 'stale';

export interface ProxyDataMeta {
  source: ProxyDataSource;
  ageSeconds: number;
  fetchedAt: number;
}

interface MorphoAssetDto {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  priceUsd: number | null;
}

interface MorphoMarketDto {
  marketId: string;
  chainId: number;
  lltv: number;
  loanAsset: MorphoAssetDto;
  collateralAsset: MorphoAssetDto;
  state: {
    supplyApy: number;
    borrowApy: number;
    utilization: number;
    supplyAssetsUsd: number;
    borrowAssetsUsd: number;
  };
}

interface MorphoPositionDto {
  market: MorphoMarketDto;
  collateral: number;
  collateralUsd: number;
  borrowAssets: number;
  borrowAssetsUsd: number;
}

interface MorphoMarketsResponse {
  markets: MorphoMarketDto[];
  warnings: string[];
  meta: ProxyDataMeta;
}

interface MorphoPositionsResponse {
  positions: MorphoPositionDto[];
  warnings: string[];
  meta: ProxyDataMeta;
}

const pct = (value: number): number =>
  Number.isFinite(value) ? Number((value * 100).toFixed(2)) : 0;

const toAsset = (
  asset: MorphoAssetDto,
  opts: { isCollateral: boolean; lt: number; apy: number; quantity: number; id: string }
): AssetItem => {
  const price = asset.priceUsd || 0;
  const symbol = asset.symbol.toUpperCase();
  return {
    id: opts.id,
    symbol: asset.symbol,
    name: asset.name || asset.symbol,
    icon: iconForSymbol(asset.symbol),
    quantity: opts.quantity,
    maxQuantity: Math.max(opts.quantity * 4, price > 1000 ? 10 : price > 10 ? 1000 : 500_000),
    marketPrice: price,
    simulatedPrice: price,
    useAsCollateral: opts.isCollateral,
    apy: pct(opts.apy),
    ltv: opts.isCollateral ? opts.lt : 0,
    liquidationThreshold: opts.isCollateral ? opts.lt : 0,
    isPegged: PEGGED_SYMBOLS.has(symbol) || undefined,
  };
};

export interface MorphoMarketsResult {
  markets: MorphoMarket[];
  meta: ProxyDataMeta;
  warnings: string[];
}

/** Validated Morpho Blue isolated markets from the same-origin API. */
export async function getMorphoMarkets(networkId: NetworkId): Promise<MorphoMarketsResult> {
  const chainId = CHAIN_IDS[networkId];
  const response = await fetchJson<MorphoMarketsResponse>(
    `/api/morpho/markets?chainId=${chainId}`,
    { ttlMs: 60_000 }
  );

  const markets = response.markets
    .filter((market) => market.collateralAsset.priceUsd && market.loanAsset.priceUsd)
    .map((market, index) => {
      const collateralPrice = market.collateralAsset.priceUsd as number;
      const loanPrice = market.loanAsset.priceUsd as number;
      const collateralQuantity = Number((25_000 / collateralPrice).toFixed(6));
      const loanQuantity = Number(((25_000 * market.lltv * 0.6) / loanPrice).toFixed(2));
      const id = `morpho-${networkId}-${market.marketId.slice(2, 10)}`;

      return {
        id,
        networkId,
        name: `${market.collateralAsset.symbol} / ${market.loanAsset.symbol} (LLTV: ${(market.lltv * 100).toFixed(1)}%)`,
        marketNumber: index + 1,
        lltvPercent: Number((market.lltv * 100).toFixed(1)),
        description: `Morpho Blue Market: ${market.collateralAsset.symbol} / ${market.loanAsset.symbol}`,
        collateralAsset: toAsset(market.collateralAsset, {
          isCollateral: true,
          lt: market.lltv,
          apy: market.state.supplyApy,
          quantity: collateralQuantity,
          id: `${id}-col-${market.collateralAsset.address}`,
        }),
        borrowAsset: toAsset(market.loanAsset, {
          isCollateral: false,
          lt: 0,
          apy: market.state.borrowApy,
          quantity: loanQuantity,
          id: `${id}-bor-${market.loanAsset.address}`,
        }),
      } satisfies MorphoMarket;
    });

  const missingPrices = response.markets.length - markets.length;
  const warnings = [...response.warnings];
  if (missingPrices > 0) {
    warnings.push(`${missingPrices} Morpho market(s) were excluded because token prices are unavailable.`);
  }
  return { markets, meta: response.meta, warnings };
}

export interface WalletPosition {
  collateral: AssetItem[];
  borrowed: AssetItem[];
  label: string;
}

/** Real Morpho position for a wallet. Returns null when the wallet has none. */
export async function getMorphoPosition(
  address: string,
  networkId: NetworkId
): Promise<WalletPosition | null> {
  const chainId = CHAIN_IDS[networkId];
  const response = await fetchJson<MorphoPositionsResponse>(
    `/api/morpho/positions?chainId=${chainId}&address=${encodeURIComponent(address.toLowerCase())}`,
    { ttlMs: 30_000 }
  );

  const collateral: AssetItem[] = [];
  const borrowed: AssetItem[] = [];
  response.positions.forEach((position) => {
    const { market } = position;
    const collateralPrice = market.collateralAsset.priceUsd || 0;
    const loanPrice = market.loanAsset.priceUsd || 0;
    if (position.collateralUsd >= 1 && collateralPrice > 0) {
      collateral.push(
        toAsset(market.collateralAsset, {
          isCollateral: true,
          lt: market.lltv,
          apy: market.state.supplyApy,
          quantity: position.collateralUsd / collateralPrice,
          id: `pos-morpho-${market.marketId}-col-${market.collateralAsset.address}`,
        })
      );
    }
    if (position.borrowAssetsUsd >= 1 && loanPrice > 0) {
      borrowed.push(
        toAsset(market.loanAsset, {
          isCollateral: false,
          lt: 0,
          apy: market.state.borrowApy,
          quantity: position.borrowAssetsUsd / loanPrice,
          id: `pos-morpho-${market.marketId}-bor-${market.loanAsset.address}`,
        })
      );
    }
  });

  if (!collateral.length && !borrowed.length) return null;
  return { collateral, borrowed, label: 'Morpho Blue' };
}
