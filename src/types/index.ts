export type ProtocolId = 'aave' | 'fluid' | 'morpho';

export type ActiveTab = 'simulate' | 'position' | 'compare';

export type NetworkId = 'ethereum' | 'arbitrum' | 'optimism' | 'polygon' | 'base';

export interface AssetItem {
  id: string;
  symbol: string;
  name: string;
  icon: string; // lucide or SVG representation
  quantity: number;
  maxQuantity: number;
  marketPrice: number;
  simulatedPrice: number;
  useAsCollateral: boolean;
  apy: number;
  ltv: number; // e.g. 0.78 for 78%
  liquidationThreshold: number; // e.g. 0.83 for 83%
  isPegged?: boolean;
}

export interface RiskMetrics {
  healthFactor: number;
  totalCollateralUsd: number;
  totalBorrowedUsd: number;
  maxBorrowUsd: number;
  availableToBorrowUsd: number;
  netWorthUsd: number;
  debtRatioPercent: number;
  weightedLiquidationThreshold: number;
  liquidationPriceMainAsset: number;
  liquidationDropRequiredPercent: number;
  mainCollateralSymbol: string;
  status: 'safe' | 'warning' | 'danger';
}

export interface RiskWaterfallStep {
  label: string;
  dropPercent: number;
  healthFactor: number;
  collateralUsd: number;
  debtUsd: number;
  status: 'safe' | 'warning' | 'danger';
}

export interface ProtocolConfig {
  id: ProtocolId;
  name: string;
  tagline: string;
  logo: string;
  badge?: string;
  defaultLtvMultiplier: number;
  defaultLtMultiplier: number;
  description: string;
  eModeAvailable: boolean;
  liquidationPenalty: number; // %
}

export interface FluidVault {
  id: string;
  networkId: NetworkId;
  name: string;
  vaultNumber: number;
  liquidationThresholdPercent: number;
  ltvPercent: number;
  collateralAsset: AssetItem;
  borrowAsset: AssetItem;
  description: string;
}

export interface MorphoMarket {
  id: string;
  networkId: NetworkId;
  name: string;
  marketNumber: number;
  lltvPercent: number;
  collateralAsset: AssetItem;
  borrowAsset: AssetItem;
  description: string;
}

export interface WalletPreset {
  address: string;
  label: string;
  description: string;
  collateral: AssetItem[];
  borrowed: AssetItem[];
}
