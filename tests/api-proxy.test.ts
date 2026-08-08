import assert from 'node:assert/strict';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import { createApiProxy, clearApiProxyCache } from '../server/apiProxy';

class MockResponse extends EventEmitter {
  statusCode = 0;
  headers: Record<string, string> = {};
  body = '';

  writeHead(status: number, headers: Record<string, string>) {
    this.statusCode = status;
    this.headers = headers;
  }

  end(body = '') {
    this.body = body;
    this.emit('finish');
  }
}

const invoke = async (url: string, fetchImpl: typeof fetch) => {
  const handler = createApiProxy({ fetchImpl });
  const req = { method: 'GET', url } as never;
  const res = new MockResponse();
  await handler(req, res as never);
  return res;
};

test('proxies and caches a fixed DefiLlama route', async () => {
  clearApiProxyCache();
  let calls = 0;
  const fetchImpl = (async () => {
    calls++;
    return new Response(JSON.stringify([{ pool: 'one' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const first = await invoke('/api/llama/lend-borrow', fetchImpl);
  const second = await invoke('/api/llama/lend-borrow', fetchImpl);

  assert.equal(first.statusCode, 200);
  assert.equal(first.headers['X-Data-Source'], 'live');
  assert.equal(second.headers['X-Data-Source'], 'cache');
  assert.equal(calls, 1);
});

test('rejects arbitrary proxy routes', async () => {
  clearApiProxyCache();
  const fetchImpl = (async () => new Response('{}')) as typeof fetch;
  const response = await invoke('/api/morpho/anything', fetchImpl);

  assert.equal(response.statusCode, 404);
  assert.equal(JSON.parse(response.body).code, 'API_ROUTE_NOT_FOUND');
});

test('returns a safe regional-block error without upstream HTML', async () => {
  clearApiProxyCache();
  const fetchImpl = (async () =>
    new Response('<html>The distribution is configured to block access from your country.</html>', {
      status: 403,
      headers: { 'Content-Type': 'text/html' },
    })) as typeof fetch;

  const response = await invoke('/api/morpho/markets?chainId=1', fetchImpl);
  const body = JSON.parse(response.body);

  assert.equal(response.statusCode, 502);
  assert.match(body.message, /blocked by the upstream provider/i);
  assert.doesNotMatch(body.message, /<html>/i);
});

test('normalizes Morpho markets and drops invalid records', async () => {
  clearApiProxyCache();
  const validId = `0x${'a'.repeat(64)}`;
  const validAsset = (address: string, symbol: string) => ({
    address,
    symbol,
    name: symbol,
    decimals: 18,
    price: { usd: symbol === 'USDC' ? 1 : 2000 },
  });
  const fetchImpl = (async () =>
    new Response(
      JSON.stringify({
        data: {
          markets: {
            items: [
              {
                marketId: validId,
                lltv: '800000000000000000',
                loanAsset: validAsset(`0x${'1'.repeat(40)}`, 'USDC'),
                collateralAsset: validAsset(`0x${'2'.repeat(40)}`, 'WETH'),
                state: { supplyApy: 0.02, borrowApy: 0.04, utilization: 0.7 },
              },
              { marketId: 'invalid' },
            ],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  const response = await invoke('/api/morpho/markets?chainId=1', fetchImpl);
  const body = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.equal(body.markets.length, 1);
  assert.equal(body.markets[0].marketId, validId);
  assert.equal(body.markets[0].lltv, 0.8);
  assert.equal(body.markets[0].chainId, 1);
  assert.equal(body.meta.source, 'live');
  assert.match(body.warnings.join(' '), /invalid marketId/i);
});

test('does not cache Morpho GraphQL errors', async () => {
  clearApiProxyCache();
  let calls = 0;
  const fetchImpl = (async () => {
    calls++;
    return new Response(JSON.stringify({ errors: [{ message: 'Removed field' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const first = await invoke('/api/morpho/markets?chainId=1', fetchImpl);
  const second = await invoke('/api/morpho/markets?chainId=1', fetchImpl);

  assert.equal(first.statusCode, 502);
  assert.equal(second.statusCode, 502);
  assert.equal(calls, 4);
});

test('proxies live Aave positions through the documented GraphQL queries', async () => {
  clearApiProxyCache();
  let calls = 0;
  const marketAddress = `0x${'1'.repeat(40)}`;
  const userAddress = `0x${'2'.repeat(40)}`;
  const tokenAddress = `0x${'3'.repeat(40)}`;
  const debtTokenAddress = `0x${'4'.repeat(40)}`;
  const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    calls++;
    const body = JSON.parse(String(init?.body || '{}')) as { query?: string };
    if (body.query?.includes('query Markets')) {
      return new Response(JSON.stringify({
        data: {
          markets: [{
            name: 'Aave v3 Ethereum',
            chain: { chainId: 1 },
            address: marketAddress,
            reserves: [{
              underlyingToken: { address: tokenAddress, symbol: 'WETH', name: 'Wrapped Ether' },
              supplyInfo: {
                maxLTV: { value: '0.8', formatted: '80' },
                liquidationThreshold: { value: '0.825', formatted: '82.5' },
              },
            }],
          }],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      data: {
        userSupplies: [{
          currency: { address: tokenAddress, symbol: 'WETH', name: 'Wrapped Ether' },
          balance: { amount: { value: '2' }, usd: '5000' },
          apy: { value: '0.0185', formatted: '1.85' },
          isCollateral: true,
          canBeCollateral: true,
        }],
        userBorrows: [{
          currency: { address: debtTokenAddress, symbol: 'USDC', name: 'USD Coin' },
          debt: { amount: { value: '1000' }, usd: '1000' },
          apy: { value: '0.052', formatted: '5.2' },
        }],
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  const response = await invoke(
    `/api/aave/positions?chainId=1&address=${userAddress}`,
    fetchImpl
  );
  const body = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['X-Data-Source'], 'live');
  assert.equal(calls, 2);
  assert.equal(body.collateral.length, 1);
  assert.equal(body.borrowed.length, 1);
  assert.equal(body.collateral[0].symbol, 'WETH');
  assert.equal(body.collateral[0].ltv, 0.8);
  assert.equal(body.collateral[0].liquidationThreshold, 0.825);
  assert.equal(body.collateral[0].apy, 1.85);
  assert.equal(body.borrowed[0].symbol, 'USDC');
});
