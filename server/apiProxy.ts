import type { IncomingMessage, ServerResponse } from 'node:http';
import { normalizeMorphoMarkets, normalizeMorphoPositions } from './morphoNormalize';

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const COIN_KEY_RE = /^[a-z0-9-]+:[a-zA-Z0-9._-]+$/;

const MORPHO_MARKETS_QUERY = `
  query Markets($chainId: Int!) {
    markets(
      first: 60
      where: { chainId_in: [$chainId] }
      orderBy: SupplyAssetsUsd
      orderDirection: Desc
    ) {
      items {
        marketId
        lltv
        loanAsset {
          address
          symbol
          name
          decimals
          price(maxLag: 12) { usd }
        }
        collateralAsset {
          address
          symbol
          name
          decimals
          price(maxLag: 12) { usd }
        }
        state { supplyApy borrowApy utilization supplyAssetsUsd borrowAssetsUsd }
      }
    }
  }
`;

const MORPHO_POSITIONS_QUERY = `
  query UserPositions($address: String!, $chainId: Int!) {
    userByAddress(address: $address, chainId: $chainId) {
      marketPositions {
        market {
          marketId
          lltv
          loanAsset { address symbol name decimals price(maxLag: 12) { usd } }
          collateralAsset { address symbol name decimals price(maxLag: 12) { usd } }
          state { borrowApy supplyApy }
        }
        state { collateral collateralUsd borrowAssets borrowAssetsUsd }
      }
    }
  }
`;

interface CacheEntry {
  storedAt: number;
  data: unknown;
}

interface FetchPolicy {
  ttlMs: number;
  staleMs: number;
  timeoutMs?: number;
  retries?: number;
}

interface ApiProxyOptions {
  fetchImpl?: typeof fetch;
  morphoApiUrl?: string;
  morphoApiKey?: string;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const sendJson = (res: ServerResponse, status: number, data: unknown, headers: Record<string, string> = {}) => {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
};

const upstreamError = async (response: Response, name: string): Promise<Error> => {
  const text = (await response.text()).slice(0, 1000).trim();
  if (response.status === 403 && /block access from your country/i.test(text)) {
    return new Error(
      `${name} is blocked by the upstream provider in this server region. ` +
      'Deploy the API server in a supported region or configure MORPHO_API_URL/MORPHO_API_KEY.'
    );
  }
  const contentType = response.headers.get('content-type') || '';
  const detail = contentType.includes('application/json') ? text : '';
  return new Error(
    `${name} returned HTTP ${response.status}${detail ? `: ${detail}` : ''}`
  );
};

async function fetchWithPolicy(
  key: string,
  request: () => Promise<Response>,
  policy: FetchPolicy,
  transform: (data: unknown) => unknown = (data) => data
): Promise<{ data: unknown; source: 'live' | 'cache' | 'stale'; ageMs: number }> {
  const now = Date.now();
  const hit = cache.get(key);
  const ageMs = hit ? now - hit.storedAt : 0;
  if (hit && ageMs < policy.ttlMs) return { data: hit.data, source: 'cache', ageMs };

  let running = inflight.get(key);
  if (!running) {
    running = (async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt <= (policy.retries ?? 1); attempt++) {
        try {
          const response = await request();
          if (!response.ok) throw await upstreamError(response, key);
          const data = transform(await response.json());
          cache.set(key, { storedAt: Date.now(), data });
          return data;
        } catch (error) {
          lastError = error;
          if (attempt < (policy.retries ?? 1)) await sleep(300 * 2 ** attempt);
        }
      }
      throw lastError instanceof Error ? lastError : new Error(`${key} request failed`);
    })().finally(() => inflight.delete(key));
    inflight.set(key, running);
  }

  try {
    const data = await running;
    return { data, source: 'live', ageMs: 0 };
  } catch (error) {
    if (hit && ageMs < policy.staleMs) return { data: hit.data, source: 'stale', ageMs };
    throw error;
  }
}

const fetchWithTimeout = (
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetchImpl(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

export function createApiProxy(options: ApiProxyOptions = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const morphoApiKey = options.morphoApiKey || process.env.MORPHO_API_KEY;
  const morphoApiUrl = options.morphoApiUrl || process.env.MORPHO_API_URL ||
    (morphoApiKey ? 'https://private.api.morpho.org/graphql' : 'https://api.morpho.org/graphql');

  return async (req: IncomingMessage, res: ServerResponse, next?: () => void) => {
    if (!req.url?.startsWith('/api/')) {
      next?.();
      return;
    }

    const url = new URL(req.url, 'http://localhost');

    try {
      let key = '';
      let upstreamUrl = '';
      let init: RequestInit = { headers: { Accept: 'application/json' } };
      let policy: FetchPolicy = { ttlMs: 60_000, staleMs: 60 * 60_000 };
      let transform: (data: unknown) => unknown = (data) => data;
      let includeMeta = false;

      if (req.method === 'GET' && url.pathname === '/api/llama/pools') {
        key = 'DefiLlama pools';
        upstreamUrl = 'https://yields.llama.fi/pools';
        policy = { ttlMs: 15 * 60_000, staleMs: 24 * 60 * 60_000, timeoutMs: 30_000 };
      } else if (req.method === 'GET' && url.pathname === '/api/llama/lend-borrow') {
        key = 'DefiLlama lendBorrow';
        upstreamUrl = 'https://yields.llama.fi/lendBorrow';
        policy = { ttlMs: 5 * 60_000, staleMs: 24 * 60 * 60_000, timeoutMs: 20_000 };
      } else if (req.method === 'GET' && url.pathname === '/api/llama/prices') {
        const coins = (url.searchParams.get('coins') || '').split(',').filter(Boolean);
        if (!coins.length || coins.length > 50 || coins.some((coin) => !COIN_KEY_RE.test(coin))) {
          sendJson(res, 400, { code: 'INVALID_COINS', message: 'Invalid DefiLlama coin identifiers' });
          return;
        }
        const width = url.searchParams.get('searchWidth') || '6h';
        key = `DefiLlama prices ${coins.join(',')} ${width}`;
        upstreamUrl = `https://coins.llama.fi/prices/current/${coins.join(',')}?searchWidth=${encodeURIComponent(width)}`;
        policy = { ttlMs: 30_000, staleMs: 10 * 60_000, timeoutMs: 15_000 };
      } else if (req.method === 'GET' && url.pathname.startsWith('/api/fluid/v2/')) {
        if (!/^\/api\/fluid\/v2\/\d+\/(vaults(?:\/positions\/0x[a-fA-F0-9]{40})?|positions\/0x[a-fA-F0-9]{40})$/.test(url.pathname)) {
          sendJson(res, 400, { code: 'INVALID_FLUID_ROUTE', message: 'Invalid Fluid API route' });
          return;
        }
        key = `Fluid ${url.pathname}`;
        upstreamUrl = `https://api.fluid.instadapp.io${url.pathname.replace('/api/fluid', '')}`;
        policy = url.pathname.includes('/positions/')
          ? { ttlMs: 20_000, staleMs: 5 * 60_000, timeoutMs: 20_000 }
          : { ttlMs: 2 * 60_000, staleMs: 6 * 60 * 60_000, timeoutMs: 20_000 };
      } else if (req.method === 'GET' && url.pathname === '/api/morpho/markets') {
        const chainId = Number(url.searchParams.get('chainId'));
        if (!Number.isInteger(chainId) || chainId <= 0) {
          sendJson(res, 400, { code: 'INVALID_CHAIN', message: 'chainId must be a positive integer' });
          return;
        }
        key = `Morpho markets ${chainId}`;
        upstreamUrl = morphoApiUrl;
        init = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(morphoApiKey ? { 'x-api-key': morphoApiKey } : {}),
          },
          body: JSON.stringify({ query: MORPHO_MARKETS_QUERY, variables: { chainId } }),
        };
        policy = { ttlMs: 2 * 60_000, staleMs: 6 * 60 * 60_000, timeoutMs: 20_000 };
        transform = (data) => normalizeMorphoMarkets(data, chainId);
        includeMeta = true;
      } else if (req.method === 'GET' && url.pathname === '/api/morpho/positions') {
        const chainId = Number(url.searchParams.get('chainId'));
        const address = url.searchParams.get('address') || '';
        if (!Number.isInteger(chainId) || chainId <= 0 || !ADDRESS_RE.test(address)) {
          sendJson(res, 400, { code: 'INVALID_POSITION_QUERY', message: 'Valid chainId and wallet address are required' });
          return;
        }
        key = `Morpho positions ${chainId} ${address.toLowerCase()}`;
        upstreamUrl = morphoApiUrl;
        init = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(morphoApiKey ? { 'x-api-key': morphoApiKey } : {}),
          },
          body: JSON.stringify({
            query: MORPHO_POSITIONS_QUERY,
            variables: { chainId, address: address.toLowerCase() },
          }),
        };
        policy = { ttlMs: 20_000, staleMs: 5 * 60_000, timeoutMs: 20_000 };
        transform = (data) => normalizeMorphoPositions(data, chainId);
        includeMeta = true;
      } else {
        sendJson(res, 404, { code: 'API_ROUTE_NOT_FOUND', message: 'Unknown API route' });
        return;
      }

      const result = await fetchWithPolicy(
        key,
        () => fetchWithTimeout(fetchImpl, upstreamUrl, init, policy.timeoutMs || 20_000),
        policy,
        transform
      );

      const body = includeMeta
        ? {
            ...(result.data as object),
            meta: {
              source: result.source,
              ageSeconds: Math.round(result.ageMs / 1000),
              fetchedAt: Date.now() - result.ageMs,
            },
          }
        : result.data;
      sendJson(res, 200, body, {
        'X-Data-Source': result.source,
        'X-Data-Age': String(Math.round(result.ageMs / 1000)),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 502, {
        code: 'UPSTREAM_UNAVAILABLE',
        message,
        retryable: true,
      });
    }
  };
}

export function clearApiProxyCache(): void {
  cache.clear();
  inflight.clear();
}
