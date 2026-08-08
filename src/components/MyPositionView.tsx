import React from 'react';
import {
  AssetItem,
  ProtocolConfig,
  RiskMetrics,
  NetworkId,
} from '../types';
import {
  Shield,
  Download,
  CheckCircle2,
  CreditCard,
  Globe2,
  Loader2,
} from 'lucide-react';
import { TopKpiRow } from './TopKpiRow';

export interface AaveCrossChainEntry {
  networkId: NetworkId;
  position: { collateral: AssetItem[]; borrowed: AssetItem[] };
}

interface MyPositionViewProps {
  collateralList: AssetItem[];
  borrowedList: AssetItem[];
  metrics: RiskMetrics;
  protocolConfig: ProtocolConfig;
  walletAddress: string;
  isWalletPosition: boolean;
  selectedNetwork?: NetworkId;
  crossChainAavePositions?: AaveCrossChainEntry[];
  crossChainLoading?: boolean;
}

export const MyPositionView: React.FC<MyPositionViewProps> = ({
  collateralList,
  borrowedList,
  metrics,
  protocolConfig,
  walletAddress,
  isWalletPosition,
  selectedNetwork = 'ethereum',
  crossChainAavePositions = [],
  crossChainLoading = false,
}) => {
  const handleExportReport = () => {
    const reportData = {
      title: 'DeFi Risk & Position Telemetry Audit Report',
      timestamp: new Date().toISOString(),
      walletAddress,
      positionSource: isWalletPosition ? 'wallet' : 'simulation',
      activeProtocol: protocolConfig.name,
      activeNetwork: selectedNetwork,
      metrics,
      collateralList,
      borrowedList,
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Risk_Audit_Report_${walletAddress.slice(0, 6)}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Network Meta Map
  const networkMeta: Record<NetworkId, { name: string; icon: string; bg: string; text: string; border: string }> = {
    ethereum: { name: 'Ethereum v3', icon: '🔷', bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
    arbitrum: { name: 'Arbitrum v3', icon: '💙', bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/30' },
    optimism: { name: 'Optimism v3', icon: '🔴', bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
    polygon: { name: 'Polygon v3', icon: '💜', bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
    base: { name: 'Base v3', icon: '🔵', bg: 'bg-blue-400/10', text: 'text-blue-300', border: 'border-blue-400/30' },
  };

  const currentNet = networkMeta[selectedNetwork] || networkMeta.ethereum;

  // Render Token Avatar Icon
  const renderAssetAvatar = (symbol: string) => {
    const sym = symbol.toUpperCase();
    if (sym.includes('BTC')) {
      return (
        <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold text-xs shrink-0">
          ₿
        </div>
      );
    }
    if (sym.includes('ETH')) {
      return (
        <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center font-bold text-xs shrink-0">
          Ξ
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-xs shrink-0">
        $
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP KPI DASHBOARD */}
      <TopKpiRow metrics={metrics} />

      {/* Header Banner */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-5 h-5 text-purple-400" />
            <h2 className="text-lg font-bold text-gray-100">
              Current Position Breakdown
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/10 text-purple-300 border border-purple-500/30">
              {isWalletPosition ? 'Wallet position' : 'Simulation'} · {protocolConfig.name} · {currentNet.name}
            </span>
          </div>
          <p className="text-xs text-gray-400 font-mono">
            {isWalletPosition ? 'Wallet:' : 'Source:'}{' '}
            <span className="text-purple-300 font-bold">
              {isWalletPosition ? walletAddress : 'Local simulator inputs'}
            </span>
          </p>
        </div>

        <button
          onClick={handleExportReport}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg transition cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Audit Report</span>
        </button>
      </div>

      {/* 2. CENTER SECTION: CURRENT PROTOCOL & NETWORK BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Supplied Collaterals Table */}
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Shield className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-gray-100 uppercase tracking-wider">
                  Supplied Collaterals
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                Total: ${metrics.totalCollateralUsd.toLocaleString()}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-gray-400 border-b border-[var(--border-color)]">
                    <th className="py-2.5 px-2">Asset</th>
                    <th className="py-2.5 px-2">Supplied Amount</th>
                    <th className="py-2.5 px-2">USD Value</th>
                    <th className="py-2.5 px-2">APY</th>
                    <th className="py-2.5 px-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {collateralList.map((asset) => {
                    const valueUsd = asset.quantity * asset.simulatedPrice;
                    return (
                      <tr key={asset.id} className="hover:bg-[#1e2228]/50 transition">
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2.5">
                            {renderAssetAvatar(asset.symbol)}
                            <div>
                              <div className="font-bold text-gray-100">{asset.symbol}</div>
                              <div className="text-[10px] text-gray-400">{asset.name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 font-mono text-gray-200 font-semibold">
                          {asset.quantity.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })}{' '}
                          {asset.symbol}
                        </td>
                        <td className="py-3 px-2 font-mono font-bold text-emerald-400">
                          ${valueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-2 font-mono text-emerald-400 font-semibold">
                          {asset.apy.toFixed(2)}%
                        </td>
                        <td className="py-3 px-2 text-right">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {collateralList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-500 text-xs">
                        No supplied collateral assets found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Borrowed Assets Table */}
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <CreditCard className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-gray-100 uppercase tracking-wider">
                  Borrowed Assets
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">
                Total Debt: ${metrics.totalBorrowedUsd.toLocaleString()}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-gray-400 border-b border-[var(--border-color)]">
                    <th className="py-2.5 px-2">Asset</th>
                    <th className="py-2.5 px-2">Borrowed Amount</th>
                    <th className="py-2.5 px-2">USD Value</th>
                    <th className="py-2.5 px-2">Borrow APY</th>
                    <th className="py-2.5 px-2 text-right">Debt Share %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {borrowedList.map((asset) => {
                    const valueUsd = asset.quantity * asset.simulatedPrice;
                    const debtShare =
                      metrics.totalBorrowedUsd > 0
                        ? ((valueUsd / metrics.totalBorrowedUsd) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <tr key={asset.id} className="hover:bg-[#1e2228]/50 transition">
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2.5">
                            {renderAssetAvatar(asset.symbol)}
                            <div>
                              <div className="font-bold text-gray-100">{asset.symbol}</div>
                              <div className="text-[10px] text-gray-400">{asset.name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 font-mono text-gray-200 font-semibold">
                          {asset.quantity.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          {asset.symbol}
                        </td>
                        <td className="py-3 px-2 font-mono font-bold text-purple-300">
                          ${valueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-2 font-mono text-indigo-300 font-semibold">
                          {asset.apy.toFixed(2)}%
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-bold text-purple-400">
                          {debtShare}%
                        </td>
                      </tr>
                    );
                  })}
                  {borrowedList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-500 text-xs">
                        No active debt positions.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Cross-Chain Aave Positions */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-6 shadow-lg">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
            <Globe2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-gray-100">Cross-Chain Positions</h3>
            <p className="text-xs text-gray-400">
              Aave v3 positions on every other supported network for this wallet.
            </p>
          </div>
        </div>

        {crossChainLoading ? (
          <div className="flex items-center gap-2 text-sm text-purple-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            Scanning other networks…
          </div>
        ) : crossChainAavePositions.length === 0 ? (
          <p className="text-sm text-gray-500">
            {isWalletPosition
              ? 'No Aave positions found on other supported networks.'
              : 'Enter a wallet address to scan other networks.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {crossChainAavePositions.map(({ networkId, position }) => {
              const net = networkMeta[networkId];
              const totalCollateralUsd = position.collateral.reduce(
                (sum, a) => sum + a.quantity * a.simulatedPrice, 0
              );
              const totalDebtUsd = position.borrowed.reduce(
                (sum, a) => sum + a.quantity * a.simulatedPrice, 0
              );
              return (
                <div
                  key={networkId}
                  className={[
                    'rounded-xl border p-4 space-y-3',
                    net?.border ?? 'border-[var(--border-color)]',
                    net?.bg ?? '',
                  ].join(' ')}
                >
                  <div className={`flex items-center gap-2 text-xs font-bold ${net?.text ?? 'text-purple-400'}`}>
                    <span>{net?.icon}</span>
                    <span>{net?.name}</span>
                    <span className="ml-auto text-gray-500 font-normal">Aave v3</span>
                  </div>

                  {position.collateral.length > 0 && (
                    <div>
                      <div className="text-[10px] text-emerald-400 font-semibold uppercase mb-1">Collateral</div>
                      {position.collateral.map((a) => (
                        <div key={a.id} className="flex justify-between text-xs">
                          <span className="text-gray-300">{a.symbol}</span>
                          <span className="font-mono text-emerald-300">
                            {'$'}{(a.quantity * a.simulatedPrice).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {position.borrowed.length > 0 && (
                    <div>
                      <div className="text-[10px] text-indigo-400 font-semibold uppercase mb-1">Debt</div>
                      {position.borrowed.map((a) => (
                        <div key={a.id} className="flex justify-between text-xs">
                          <span className="text-gray-300">{a.symbol}</span>
                          <span className="font-mono text-indigo-300">
                            {'$'}{(a.quantity * a.simulatedPrice).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-[var(--border-color)] pt-2 flex justify-between text-xs text-gray-400">
                    <span>Collateral: <span className="text-emerald-400 font-bold">{'$'}{totalCollateralUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></span>
                    {totalDebtUsd > 0 && (
                      <span>Debt: <span className="text-indigo-400 font-bold">{'$'}{totalDebtUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
