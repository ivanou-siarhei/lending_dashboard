const enabled = process.env.MORPHO_LIVE_TEST === '1';

if (!enabled) {
  console.log('Morpho live smoke test skipped. Set MORPHO_LIVE_TEST=1 to run it.');
  process.exit(0);
}

const endpoint = process.env.MORPHO_API_URL || 'https://api.morpho.org/graphql';
const query = `
  query Smoke($chainId: Int!) {
    markets(first: 1, where: { chainId_in: [$chainId] }) {
      items {
        marketId
        lltv
        loanAsset { address symbol price(maxLag: 12) { usd } }
        collateralAsset { address symbol price(maxLag: 12) { usd } }
      }
    }
  }
`;

const response = await fetch(endpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(process.env.MORPHO_API_KEY ? { 'x-api-key': process.env.MORPHO_API_KEY } : {}),
  },
  body: JSON.stringify({ query, variables: { chainId: 1 } }),
});

const text = await response.text();
if (!response.ok) throw new Error(`Morpho HTTP ${response.status}: ${text.slice(0, 500)}`);
const body = JSON.parse(text);
if (body.errors?.length) throw new Error(body.errors.map((error: { message: string }) => error.message).join('; '));
const market = body.data?.markets?.items?.[0];
if (!market?.marketId || !market.loanAsset?.address || !market.collateralAsset?.address) {
  throw new Error('Morpho smoke response is missing required market fields.');
}

console.log(`Morpho live smoke test passed for market ${market.marketId}.`);
