const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const MARKET_ID_RE = /^0x[a-fA-F0-9]{64}$/;

export interface NormalizedMorphoAsset {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  priceUsd: number | null;
}

export interface NormalizedMorphoMarket {
  marketId: string;
  chainId: number;
  lltv: number;
  loanAsset: NormalizedMorphoAsset;
  collateralAsset: NormalizedMorphoAsset;
  state: {
    supplyApy: number;
    borrowApy: number;
    utilization: number;
    supplyAssetsUsd: number;
    borrowAssetsUsd: number;
  };
}

export interface NormalizedMorphoPosition {
  market: NormalizedMorphoMarket;
  collateral: number;
  collateralUsd: number;
  borrowAssets: number;
  borrowAssetsUsd: number;
}

interface GraphqlResponse {
  data?: unknown;
  errors?: Array<{ message?: unknown }>;
  extensions?: { warnings?: Array<{ message?: unknown }> };
}

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const finite = (value: unknown, fallback = 0): number => {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : fallback;
};

const normalizeLltv = (value: unknown): number => {
  const number = finite(value, -1);
  const normalized = number > 1 ? number / 1e18 : number;
  return normalized > 0 && normalized < 1 ? normalized : 0;
};

const normalizeAsset = (value: unknown): NormalizedMorphoAsset | null => {
  const asset = record(value);
  if (!asset || typeof asset.address !== 'string' || !ADDRESS_RE.test(asset.address)) return null;
  if (typeof asset.symbol !== 'string' || !asset.symbol.trim()) return null;

  const price = record(asset.price);
  const priceUsd = finite(price?.usd, 0);
  return {
    address: asset.address.toLowerCase(),
    symbol: asset.symbol.trim(),
    name: typeof asset.name === 'string' && asset.name.trim() ? asset.name.trim() : asset.symbol.trim(),
    decimals: Math.max(0, Math.trunc(finite(asset.decimals, 18))),
    priceUsd: priceUsd > 0 ? priceUsd : null,
  };
};

const normalizeMarket = (
  value: unknown,
  chainId: number,
  warnings: string[]
): NormalizedMorphoMarket | null => {
  const market = record(value);
  if (!market || typeof market.marketId !== 'string' || !MARKET_ID_RE.test(market.marketId)) {
    warnings.push('Dropped a Morpho market with an invalid marketId.');
    return null;
  }

  const lltv = normalizeLltv(market.lltv);
  const loanAsset = normalizeAsset(market.loanAsset);
  const collateralAsset = normalizeAsset(market.collateralAsset);
  if (!lltv || !loanAsset || !collateralAsset) {
    warnings.push(`Dropped Morpho market ${market.marketId.slice(0, 10)} with incomplete risk or token data.`);
    return null;
  }

  const state = record(market.state);
  return {
    marketId: market.marketId.toLowerCase(),
    chainId,
    lltv,
    loanAsset,
    collateralAsset,
    state: {
      supplyApy: finite(state?.supplyApy),
      borrowApy: finite(state?.borrowApy),
      utilization: finite(state?.utilization),
      supplyAssetsUsd: Math.max(0, finite(state?.supplyAssetsUsd)),
      borrowAssetsUsd: Math.max(0, finite(state?.borrowAssetsUsd)),
    },
  };
};

const graphqlWarnings = (response: GraphqlResponse): string[] =>
  (response.extensions?.warnings || [])
    .map((warning) => warning.message)
    .filter((message): message is string => typeof message === 'string' && Boolean(message.trim()));

const assertGraphql = (value: unknown): GraphqlResponse => {
  const response = record(value) as GraphqlResponse | null;
  if (!response) throw new Error('Morpho returned an invalid JSON payload.');
  if (response.errors?.length) {
    const messages = response.errors
      .map((error) => error.message)
      .filter((message): message is string => typeof message === 'string');
    throw new Error(`Morpho GraphQL: ${messages.join('; ') || 'unknown query error'}`);
  }
  if (!response.data) throw new Error('Morpho GraphQL returned no data.');
  return response;
};

export function normalizeMorphoMarkets(value: unknown, chainId: number) {
  const response = assertGraphql(value);
  const data = record(response.data);
  const markets = record(data?.markets);
  const items = Array.isArray(markets?.items) ? markets.items : null;
  if (!items) throw new Error('Morpho markets response has an invalid shape.');

  const warnings = graphqlWarnings(response);
  const normalized = items
    .map((item) => normalizeMarket(item, chainId, warnings))
    .filter((market): market is NormalizedMorphoMarket => market !== null);

  return { markets: normalized, warnings };
}

export function normalizeMorphoPositions(value: unknown, chainId: number) {
  const response = assertGraphql(value);
  const data = record(response.data);
  const user = record(data?.userByAddress);
  if (!user) return { positions: [] as NormalizedMorphoPosition[], warnings: graphqlWarnings(response) };
  if (!Array.isArray(user.marketPositions)) {
    throw new Error('Morpho positions response has an invalid shape.');
  }

  const warnings = graphqlWarnings(response);
  const positions: NormalizedMorphoPosition[] = [];
  user.marketPositions.forEach((value, index) => {
    const position = record(value);
    const market = normalizeMarket(position?.market, chainId, warnings);
    const state = record(position?.state);
    if (!market || !state) {
      warnings.push(`Dropped invalid Morpho position at index ${index}.`);
      return;
    }

    const collateralUsd = Math.max(0, finite(state.collateralUsd));
    const borrowAssetsUsd = Math.max(0, finite(state.borrowAssetsUsd));
    if (collateralUsd < 1 && borrowAssetsUsd < 1) return;
    positions.push({
      market,
      collateral: Math.max(0, finite(state.collateral)),
      collateralUsd,
      borrowAssets: Math.max(0, finite(state.borrowAssets)),
      borrowAssetsUsd,
    });
  });

  return { positions, warnings };
}
