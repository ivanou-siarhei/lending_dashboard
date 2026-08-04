import { fetchJson } from './http';
import { AssetItem, FluidVault, NetworkId } from '../types';
import { CHAIN_IDS, PEGGED_SYMBOLS, iconForSymbol } from '../constants/tokens';
import type { WalletPosition } from './morpho';

/**
 * Fluid (Instadapp) public API.
 * The response shape has moved around between versions, so every field is probed
 * defensively and anything unparseable is dropped instead of crashing the UI.
 */
const FLUID_BASE = '/api/fluid/v2';

const pick = (obj: any, ...paths: string[]): any => {
  for (const path of paths) {
    const val = path.split('.').reduce((acc: any, key) => (acc == null ? acc : acc[key]), obj);
    if (val !== undefined && val !== null) return val;
  }
  return undefined;
};

const toNum = (v: any, fallback = 0): number => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? (n as number) : fallback;
};

/** Fluid returns ratios either as 0..1, 0..100 or 1e4-scaled ints. Normalise to 0..1. */
const toRatio = (v: any): number => {
  const n = toNum(v, 0);
  if (n <= 0) return 0;
  if (n <= 1) return n;
  if (n <= 100) return n / 100;
  if (n <= 10_000) return n / 10_000;
  return n / 1e18;
};

const buildAsset = (
  raw: any,
  opts: { isCollateral: boolean; lt: number; ltv: number; apy: number; quantity: number; id: string }
): AssetItem | null => {
  const symbol = pick(raw, 'symbol', 'token.symbol', 'asset.symbol');
  if (!symbol) return null;
  const price = toNum(pick(raw, 'price', 'priceUsd', 'token.price', 'usdPrice'), 0);
  if (!(price > 0)) return null;
  const sym = String(symbol).toUpperCase();

  return {
    id: opts.id,
    symbol: String(symbol),
    name: String(pick(raw, 'name', 'token.name') || symbol),
    icon: iconForSymbol(String(symbol)),
    quantity: opts.quantity,
    maxQuantity: Math.max(opts.quantity * 4, price > 1000 ? 10 : price > 10 ? 1000 : 500_000),
    marketPrice: price,
    simulatedPrice: price,
    useAsCollateral: opts.isCollateral,
    apy: Number(opts.apy.toFixed(2)),
    ltv: opts.isCollateral ? opts.ltv : 0,
    liquidationThreshold: opts.isCollateral ? opts.lt : 0,
    isPegged: PEGGED_SYMBOLS.has(sym) || undefined,
  };
};

/** Live Fluid isolated pair vaults for a chain. */
export async function getFluidVaults(networkId: NetworkId): Promise<FluidVault[]> {
  const chainId = CHAIN_IDS[networkId];
  const res = await fetchJson<any>(FLUID_BASE + '/' + chainId + '/vaults', { ttlMs: 60_000 });
  const list: any[] = Array.isArray(res) ? res : res?.data || res?.vaults || [];

  const vaults: FluidVault[] = [];

  list.forEach((v, idx) => {
    const colRaw = pick(v, 'supplyToken', 'collateralToken', 'supplyToken0', 'tokens.supply');
    const borRaw = pick(v, 'borrowToken', 'debtToken', 'borrowToken0', 'tokens.borrow');
    if (!colRaw || !borRaw) return;

    const lt = toRatio(pick(v, 'liquidationThreshold', 'config.liquidationThreshold', 'liquidationThresholdPercent'));
    const ltv = toRatio(pick(v, 'collateralFactor', 'config.collateralFactor', 'maxLtv', 'ltv', 'ltvPercent'));
    if (!lt && !ltv) return;

    const supplyApy = toNum(pick(v, 'supplyRate', 'supplyToken.supplyRate', 'rates.supply'), 0);
    const borrowApy = toNum(pick(v, 'borrowRate', 'borrowToken.borrowRate', 'rates.borrow'), 0);

    const colPrice = toNum(pick(colRaw, 'price', 'priceUsd'), 0);
    const borPrice = toNum(pick(borRaw, 'price', 'priceUsd'), 0);
    if (!(colPrice > 0) || !(borPrice > 0)) return;
    const effLtv = ltv || Math.max(0, lt - 0.05);

    const collateralAsset = buildAsset(colRaw, {
      isCollateral: true,
      lt: lt || effLtv + 0.05,
      ltv: effLtv,
      apy: supplyApy > 1 ? supplyApy : supplyApy * 100,
      quantity: Number((25_000 / colPrice).toFixed(6)),
      id: 'fluid-' + networkId + '-col-' + idx,
    });
    const borrowAsset = buildAsset(borRaw, {
      isCollateral: false,
      lt: 0,
      ltv: 0,
      apy: borrowApy > 1 ? borrowApy : borrowApy * 100,
      quantity: Number(((25_000 * effLtv * 0.6) / borPrice).toFixed(2)),
      id: 'fluid-' + networkId + '-bor-' + idx,
    });
    if (!collateralAsset || !borrowAsset) return;

    const ltPct = Number(((lt || effLtv + 0.05) * 100).toFixed(1));
    const ltvPct = Number((effLtv * 100).toFixed(1));
    const vaultNumber = toNum(pick(v, 'id', 'vaultId', 'nftId'), idx + 1);

    vaults.push({
      id: 'fluid-vault-' + networkId + '-' + vaultNumber,
      networkId,
      name:
        'Vault #' + vaultNumber + ': ' + collateralAsset.symbol + ' / ' + borrowAsset.symbol +
        ' (Liq. Threshold: ' + ltPct + '%, LTV: ' + ltvPct + '%)',
      vaultNumber,
      liquidationThresholdPercent: ltPct,
      ltvPercent: ltvPct,
      description: 'Smart Collateral / Debt Pair (' + collateralAsset.symbol + ' / ' + borrowAsset.symbol + ')',
      collateralAsset,
      borrowAsset,
    });
  });

  return vaults;
}

/** Best-effort wallet lookup on Fluid. Returns null when nothing is found. */
export async function getFluidPosition(
  address: string,
  networkId: NetworkId
): Promise<WalletPosition | null> {
  const chainId = CHAIN_IDS[networkId];
  const urls = [
    FLUID_BASE + '/' + chainId + '/vaults/positions/' + address,
    FLUID_BASE + '/' + chainId + '/positions/' + address,
  ];

  const errors: string[] = [];
  let successfulResponse = false;

  for (const url of urls) {
    try {
      const res = await fetchJson<any>(url, { ttlMs: 30_000, retries: 0 });
      successfulResponse = true;
      const list: any[] = Array.isArray(res) ? res : res?.data || res?.positions || [];
      if (!list.length) continue;

      const collateral: AssetItem[] = [];
      const borrowed: AssetItem[] = [];

      list.forEach((p, idx) => {
        const colRaw = pick(p, 'supplyToken', 'vault.supplyToken', 'collateralToken');
        const borRaw = pick(p, 'borrowToken', 'vault.borrowToken', 'debtToken');
        const colAmt = toNum(pick(p, 'supply', 'supplyAmount', 'collateral'), 0);
        const borAmt = toNum(pick(p, 'borrow', 'borrowAmount', 'debt'), 0);
        const lt = toRatio(pick(p, 'vault.liquidationThreshold', 'liquidationThreshold'));
        const ltv = toRatio(pick(p, 'vault.collateralFactor', 'collateralFactor')) || Math.max(0, lt - 0.05);

        if (colRaw && colAmt > 0) {
          const a = buildAsset(colRaw, {
            isCollateral: true, lt, ltv, apy: 0, quantity: colAmt, id: 'pos-fluid-col-' + idx,
          });
          if (a) collateral.push(a);
        }
        if (borRaw && borAmt > 0) {
          const a = buildAsset(borRaw, {
            isCollateral: false, lt: 0, ltv: 0, apy: 0, quantity: borAmt, id: 'pos-fluid-bor-' + idx,
          });
          if (a) borrowed.push(a);
        }
      });

      if (collateral.length || borrowed.length) return { collateral, borrowed, label: 'Fluid' };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (!successfulResponse && errors.length === urls.length) {
    throw new Error('Fluid position lookup failed: ' + errors.join(' | '));
  }
  return null;
}
