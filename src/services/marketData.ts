import { AssetItem, FluidVault, MorphoMarket, NetworkId, ProtocolId } from '../types';
import { LiveRate, getLiveRates } from './llamaYields';
import { buildAssetLibrary, getAavePosition } from './aave';
import { getMorphoMarkets, getMorphoPosition, WalletPosition } from './morpho';
import { getFluidPosition, getFluidVaults } from './fluid';
import { FLUID_VAULTS, getFluidVaultsForNetwork } from '../constants/fluidVaults';
import { getMorphoMarketsForNetwork } from '../constants/morphoMarkets';
import { AVAILABLE_ASSETS_LIBRARY } from '../constants/protocols';

export type SourceStatus = 'live' | 'cache' | 'stale' | 'fallback' | 'error';

export interface SourceInfo {
  status: SourceStatus;
  ageSeconds: number;
  message?: string;
}

export interface LiveSnapshot {
  networkId: NetworkId | null;
  fetchedAt: number;
  rates: LiveRate[];
  aaveAssets: AssetItem[];
  fluidVaults: FluidVault[];
  morphoMarkets: MorphoMarket[];
  sources: Record<'rates' | 'aave' | 'fluid' | 'morpho', SourceStatus>;
  sourceInfo: Record<'rates' | 'aave' | 'fluid' | 'morpho', SourceInfo>;
  errors: string[];
}

const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const staticAaveAssets = (): AssetItem[] =>
  AVAILABLE_ASSETS_LIBRARY.map((a, i) => ({
    ...a,
    id: 'static-' + a.symbol.toLowerCase() + '-' + i,
    quantity: Number((10_000 / a.marketPrice).toFixed(6)),
  }));

/**
 * One call, everything the dashboard needs for a chain.
 * Every source degrades independently - a dead endpoint falls back to the bundled
 * constants and is flagged in `sources` so the UI can say so out loud.
 */
export async function getLiveSnapshot(networkId: NetworkId): Promise<LiveSnapshot> {
  const errors: string[] = [];
  const sources: LiveSnapshot['sources'] = {
    rates: 'live',
    aave: 'live',
    fluid: 'live',
    morpho: 'live',
  };
  const sourceInfo: LiveSnapshot['sourceInfo'] = {
    rates: { status: 'live', ageSeconds: 0 },
    aave: { status: 'live', ageSeconds: 0 },
    fluid: { status: 'live', ageSeconds: 0 },
    morpho: { status: 'live', ageSeconds: 0 },
  };

  let rates: LiveRate[] = [];
  try {
    rates = await getLiveRates();
  } catch (e) {
    sources.rates = 'error';
    sourceInfo.rates = { status: 'error', ageSeconds: 0, message: msg(e) };
    errors.push('rates: ' + msg(e));
  }

  const [aaveRes, fluidRes, morphoRes] = await Promise.allSettled([
    buildAssetLibrary(rates, 'aave', networkId),
    getFluidVaults(networkId),
    getMorphoMarkets(networkId),
  ]);

  let aaveAssets: AssetItem[] = [];
  if (aaveRes.status === 'fulfilled' && aaveRes.value.length) {
    aaveAssets = aaveRes.value;
  } else {
    sources.aave = 'fallback';
    sourceInfo.aave = { status: 'fallback', ageSeconds: 0 };
    aaveAssets = staticAaveAssets();
    if (aaveRes.status === 'rejected') errors.push('aave: ' + msg(aaveRes.reason));
  }

  let fluidVaults: FluidVault[] = [];
  if (fluidRes.status === 'fulfilled' && fluidRes.value.length) {
    fluidVaults = fluidRes.value;
  } else {
    sources.fluid = 'fallback';
    sourceInfo.fluid = { status: 'fallback', ageSeconds: 0 };
    fluidVaults = getFluidVaultsForNetwork(networkId);
    if (fluidRes.status === 'rejected') errors.push('fluid: ' + msg(fluidRes.reason));
  }

  let morphoMarkets: MorphoMarket[] = [];
  if (morphoRes.status === 'fulfilled' && morphoRes.value.markets.length) {
    morphoMarkets = morphoRes.value.markets;
    sources.morpho = morphoRes.value.meta.source;
    sourceInfo.morpho = {
      status: morphoRes.value.meta.source,
      ageSeconds: morphoRes.value.meta.ageSeconds,
      message: morphoRes.value.warnings.length ? morphoRes.value.warnings.join(' ') : undefined,
    };
    errors.push(...morphoRes.value.warnings.map((warning) => `morpho: ${warning}`));
  } else {
    sources.morpho = 'fallback';
    sourceInfo.morpho = {
      status: 'fallback',
      ageSeconds: 0,
      message: morphoRes.status === 'rejected' ? msg(morphoRes.reason) : 'No priced live markets returned.',
    };
    morphoMarkets = getMorphoMarketsForNetwork(networkId);
    if (morphoRes.status === 'rejected') errors.push('morpho: ' + msg(morphoRes.reason));
  }

  return { networkId, fetchedAt: Date.now(), rates, aaveAssets, fluidVaults, morphoMarkets, sources, sourceInfo, errors };
}

export const EMPTY_SNAPSHOT: LiveSnapshot = {
  networkId: null,
  fetchedAt: 0,
  rates: [],
  aaveAssets: staticAaveAssets(),
  fluidVaults: FLUID_VAULTS,
  morphoMarkets: [],
  sources: { rates: 'fallback', aave: 'fallback', fluid: 'fallback', morpho: 'fallback' },
  sourceInfo: {
    rates: { status: 'fallback', ageSeconds: 0 },
    aave: { status: 'fallback', ageSeconds: 0 },
    fluid: { status: 'fallback', ageSeconds: 0 },
    morpho: { status: 'fallback', ageSeconds: 0 },
  },
  errors: [],
};

export interface ResolvedPosition extends WalletPosition {
  protocolId: ProtocolId;
}

export interface WalletPositionResult {
  positions: ResolvedPosition[];
  errors: string[];
}

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
export const isValidAddress = (a: string): boolean => ADDRESS_RE.test(a.trim());

/**
 * Real wallet lookup across all three protocols on a chain.
 * Returns every protocol where the wallet actually has something.
 */
export async function getWalletPositions(
  address: string,
  networkId: NetworkId
): Promise<WalletPositionResult> {
  if (!isValidAddress(address)) return { positions: [], errors: [] };

  const [morpho, fluid, aave] = await Promise.allSettled([
    getMorphoPosition(address, networkId),
    getFluidPosition(address, networkId),
    getAavePosition(address, networkId),
  ]);

  const out: ResolvedPosition[] = [];
  const errors: string[] = [];
  if (morpho.status === 'fulfilled' && morpho.value) out.push({ ...morpho.value, protocolId: 'morpho' });
  if (fluid.status === 'fulfilled' && fluid.value) out.push({ ...fluid.value, protocolId: 'fluid' });
  if (aave.status === 'fulfilled' && aave.value) out.push({ ...(aave.value as WalletPosition), protocolId: 'aave' });
  if (morpho.status === 'rejected') errors.push('Morpho: ' + msg(morpho.reason));
  if (fluid.status === 'rejected') errors.push('Fluid: ' + msg(fluid.reason));
  if (aave.status === 'rejected') errors.push('Aave: ' + msg(aave.reason));

  return { positions: out, errors };
}
