import { fetchJson } from './http';
import { COINGECKO_IDS } from '../constants/tokens';

const LLAMA_PRICES = '/api/llama/prices';

interface LlamaPriceResponse {
  coins: Record<string, { price: number; symbol: string; timestamp: number; confidence: number }>;
}

/**
 * Live spot prices for a list of symbols.
 * One HTTP call for the whole basket, cached for 30s.
 */
export async function getPrices(symbols: string[]): Promise<Record<string, number>> {
  const wanted = Array.from(new Set(symbols.map((s) => s.toUpperCase()))).filter(
    (s) => COINGECKO_IDS[s]
  );
  if (!wanted.length) return {};

  const keys = wanted.map((s) => 'coingecko:' + COINGECKO_IDS[s]);
  const url = LLAMA_PRICES + '?coins=' + encodeURIComponent(keys.join(',')) + '&searchWidth=6h';

  const res = await fetchJson<LlamaPriceResponse>(url, { ttlMs: 30_000 });

  const out: Record<string, number> = {};
  wanted.forEach((sym) => {
    const entry = res.coins['coingecko:' + COINGECKO_IDS[sym]];
    if (entry && Number.isFinite(entry.price)) out[sym] = entry.price;
  });
  return out;
}

/** Everything the dashboard can render today. */
export const TRACKED_SYMBOLS = Object.keys(COINGECKO_IDS);
