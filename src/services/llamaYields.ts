import { fetchJson } from './http';
import { NetworkId, ProtocolId } from '../types';
import { LLAMA_CHAIN_TO_NETWORK, LLAMA_PROJECT_TO_PROTOCOL } from '../constants/tokens';

const POOLS_URL = '/api/llama/pools';
const LEND_BORROW_URL = '/api/llama/lend-borrow';

interface LlamaPool {
  pool: string;
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number | null;
  apyBase: number | null;
  apyReward: number | null;
  underlyingTokens?: string[] | null;
}

interface LlamaLendBorrow {
  pool: string;
  apyBaseBorrow: number | null;
  apyRewardBorrow: number | null;
  totalSupplyUsd: number | null;
  totalBorrowUsd: number | null;
  ltv: number | null; // 0..1
  borrowable: boolean | null;
}

/** One lending market as the dashboard understands it. */
export interface LiveRate {
  poolId: string;
  protocolId: ProtocolId;
  networkId: NetworkId;
  symbol: string;
  supplyApy: number;
  borrowApy: number;
  ltv: number; // 0..1, 0 when the asset cannot be used as collateral
  tvlUsd: number;
  totalBorrowUsd: number;
  borrowable: boolean;
}

const num = (v: number | null | undefined): number => (Number.isFinite(v as number) ? (v as number) : 0);

/**
 * Live supply/borrow APY + max LTV for Aave v3, Fluid and Morpho Blue
 * across all supported chains. Two HTTP calls total, cached 60s.
 */
export async function getLiveRates(): Promise<LiveRate[]> {
  const [poolsResult, borrowResult] = await Promise.allSettled([
    fetchJson<{ status: string; data: LlamaPool[] }>(POOLS_URL, { ttlMs: 60_000 }),
    fetchJson<LlamaLendBorrow[]>(LEND_BORROW_URL, { ttlMs: 60_000 }),
  ]);

  if (poolsResult.status === 'rejected') throw poolsResult.reason;
  const poolsRes = poolsResult.value;
  const lendBorrow = borrowResult.status === 'fulfilled' ? borrowResult.value : [];

  const borrowByPool = new Map<string, LlamaLendBorrow>();
  (Array.isArray(lendBorrow) ? lendBorrow : []).forEach((b) => borrowByPool.set(b.pool, b));

  const out: LiveRate[] = [];

  (poolsRes?.data || []).forEach((p) => {
    const protocolId = LLAMA_PROJECT_TO_PROTOCOL[p.project];
    const networkId = LLAMA_CHAIN_TO_NETWORK[p.chain];
    if (!protocolId || !networkId) return;

    const b = borrowByPool.get(p.pool);

    out.push({
      poolId: p.pool,
      protocolId,
      networkId,
      symbol: p.symbol.toUpperCase(),
      supplyApy: num(p.apyBase) + num(p.apyReward),
      borrowApy: Math.max(0, num(b?.apyBaseBorrow) - num(b?.apyRewardBorrow)),
      ltv: num(b?.ltv),
      tvlUsd: num(p.tvlUsd),
      totalBorrowUsd: num(b?.totalBorrowUsd),
      borrowable: b?.borrowable !== false,
    });
  });

  return out;
}

export const filterRates = (
  rates: LiveRate[],
  protocolId: ProtocolId,
  networkId: NetworkId
): LiveRate[] =>
  rates
    .filter((r) => r.protocolId === protocolId && r.networkId === networkId)
    .sort((a, b) => b.tvlUsd - a.tvlUsd);

export const findRate = (
  rates: LiveRate[],
  protocolId: ProtocolId,
  networkId: NetworkId,
  symbol: string
): LiveRate | undefined => {
  const s = symbol.toUpperCase();
  const scoped = filterRates(rates, protocolId, networkId);
  return scoped.find((r) => r.symbol === s) || scoped.find((r) => r.symbol.split('-').includes(s));
};
