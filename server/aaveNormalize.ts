const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export interface NormalizedAavePositionAsset {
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

interface GraphqlResponse {
  data?: unknown;
  errors?: Array<{ message?: unknown }>;
}

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const finite = (value: unknown, fallback = 0): number => {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : fallback;
};

const percent = (value: unknown): number => {
  const decimal = finite(value);
  return decimal > 1 ? decimal / 100 : decimal;
};

const assertGraphql = (value: unknown, name: string): Record<string, unknown> => {
  const response = record(value) as GraphqlResponse | null;
  if (!response) throw new Error(`${name} returned an invalid JSON payload.`);
  if (response.errors?.length) {
    const messages = response.errors
      .map((error) => error.message)
      .filter((message): message is string => typeof message === 'string');
    throw new Error(`${name} GraphQL: ${messages.join('; ') || 'unknown query error'}`);
  }
  const data = record(response.data);
  if (!data) throw new Error(`${name} GraphQL returned no data.`);
  return data;
};

const amount = (value: unknown): number => {
  const amountObject = record(value);
  return finite(amountObject?.value ?? value);
};

const apy = (value: unknown): number => {
  const apyObject = record(value);
  return finite(apyObject?.formatted ?? apyObject?.value ?? value);
};

const currency = (value: unknown) => {
  const token = record(value);
  if (!token || typeof token.address !== 'string' || !ADDRESS_RE.test(token.address)) return null;
  if (typeof token.symbol !== 'string' || !token.symbol.trim()) return null;
  return {
    address: token.address.toLowerCase(),
    symbol: token.symbol.trim(),
    name: typeof token.name === 'string' && token.name.trim() ? token.name.trim() : token.symbol.trim(),
  };
};

export function normalizeAavePositions(value: unknown, chainId: number) {
  const data = record(value);
  if (!data) throw new Error('Aave combined response has an invalid shape.');

  const markets = Array.isArray(data.markets) ? data.markets : [];
  const supplies = Array.isArray(data.userSupplies) ? data.userSupplies : [];
  const borrows = Array.isArray(data.userBorrows) ? data.userBorrows : [];
  const reserveBySymbol = new Map<string, { ltv: number; liquidationThreshold: number }>();

  markets.forEach((marketValue) => {
    const market = record(marketValue);
    const reserves = Array.isArray(market?.reserves) ? market.reserves : [];
    reserves.forEach((reserveValue) => {
      const reserve = record(reserveValue);
      const token = currency(reserve?.underlyingToken);
      const supplyInfo = record(reserve?.supplyInfo);
      if (token) {
        reserveBySymbol.set(token.symbol.toUpperCase(), {
          ltv: percent(record(supplyInfo?.maxLTV)?.value ?? record(supplyInfo?.maxLTV)?.formatted),
          liquidationThreshold: percent(record(supplyInfo?.liquidationThreshold)?.value ?? record(supplyInfo?.liquidationThreshold)?.formatted),
        });
      }
    });
  });

  const normalizeAsset = (value: unknown, isCollateral: boolean): NormalizedAavePositionAsset | null => {
    const position = record(value);
    const token = currency(position?.currency);
    const balance = record(position?.balance ?? position?.debt);
    if (!token || !balance) return null;
    const risk = reserveBySymbol.get(token.symbol.toUpperCase()) || { ltv: 0, liquidationThreshold: 0 };
    return {
      ...token,
      quantity: amount(balance.amount),
      usd: Math.max(0, finite(balance.usd)),
      apy: apy(position?.apy),
      isCollateral: isCollateral && Boolean(position?.isCollateral),
      canBeCollateral: Boolean(position?.canBeCollateral),
      ltv: isCollateral ? risk.ltv : 0,
      liquidationThreshold: isCollateral ? risk.liquidationThreshold : 0,
    };
  };

  return {
    chainId,
    collateral: supplies.map((item) => normalizeAsset(item, true)).filter(Boolean),
    borrowed: borrows.map((item) => normalizeAsset(item, false)).filter(Boolean),
    warnings: [],
  };
}
