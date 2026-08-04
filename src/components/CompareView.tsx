import React, { useEffect, useMemo, useState } from 'react';
import { FluidVault, MorphoMarket, ProtocolId, NetworkId } from '../types';
import { getCrossProtocolRates, RateComparisonItem } from '../utils/rateFinder';
import { LiveRate } from '../services/llamaYields';
import { getPrices } from '../services/prices';
import { Search, ArrowUpRight, TrendingDown, Filter, Loader2 } from 'lucide-react';

interface CompareViewProps {
  /** Live cross-protocol market data from the parent snapshot */
  rates: LiveRate[];
  fluidVaults: FluidVault[];
  morphoMarkets: MorphoMarket[];
  onSimulatePosition: (
    protocolId: ProtocolId,
    networkId: NetworkId,
    collateralSymbol: string,
    borrowSymbol: string,
    collateralAmount: number,
    vaultOrMarketId?: string
  ) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  rates,
  fluidVaults,
  morphoMarkets,
  onSimulatePosition,
}) => {
  const [collateralSymbol, setCollateralSymbol] = useState<string>('WBTC');
  const [collateralAmount, setCollateralAmount] = useState<number>(1.0);
  const [borrowSymbol, setBorrowSymbol] = useState<string>('USDC');
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [isPricing, setIsPricing] = useState(false);

  const collateralOptions = [
    { symbol: 'WBTC', name: 'Wrapped Bitcoin' },
    { symbol: 'cbBTC', name: 'Coinbase Wrapped BTC' },
    { symbol: 'WETH', name: 'Wrapped Ether' },
    { symbol: 'wstETH', name: 'Wrapped Lido Staked ETH' },
    { symbol: 'weETH', name: 'Wrapped ether.fi ETH' },
    { symbol: 'ezETH', name: 'Renzo Restaked ETH' },
    { symbol: 'sUSDe', name: 'Staked USDe' },
    { symbol: 'USDC', name: 'USD Coin' },
  ];

  const borrowOptions = [
    { symbol: 'USDC', name: 'USD Coin' },
    { symbol: 'USDT', name: 'Tether USD' },
    { symbol: 'DAI', name: 'Dai Stablecoin' },
    { symbol: 'WETH', name: 'Wrapped Ether' },
    { symbol: 'GHO', name: 'GHO Stablecoin' },
    { symbol: 'EURC', name: 'Euro Coin' },
  ];

  // Live spot prices for the selected pair so capacity numbers are real
  useEffect(() => {
    let cancelled = false;
    setIsPricing(true);
    getPrices([collateralSymbol, borrowSymbol])
      .then((p) => {
        if (!cancelled) setPrices(p);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setIsPricing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [collateralSymbol, borrowSymbol]);

  const searchResults: RateComparisonItem[] = useMemo(
    () => getCrossProtocolRates(collateralSymbol, borrowSymbol, rates, prices, fluidVaults, morphoMarkets),
    [collateralSymbol, borrowSymbol, rates, prices, fluidVaults, morphoMarkets]
  );

  const networkLogos: Record<NetworkId, string> = {
    ethereum: '🔷',
    arbitrum: '💙',
    base: '🔵',
    optimism: '🔴',
    polygon: '💜',
  };

  const protocolLogos: Record<ProtocolId, string> = {
    aave: '👻',
    fluid: '💧',
    morpho: '🦋',
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-6 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/30">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-gray-100">Cross-Protocol Rate Finder</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Live borrow rates, LTV caps and maximum debt capacity across Aave v3, Fluid and Morpho Blue.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-card)] border border-purple-500/30 rounded-2xl p-5 shadow-xl">
        <div className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3.5 flex items-center gap-2">
          <Filter className="w-4 h-4 text-purple-400" />
          <span>Compare Loan Market Rates</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#0B0E11] border border-[var(--border-color)] rounded-xl p-3.5 focus-within:border-purple-500/60 transition">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
              Collateral Asset
            </label>
            <select
              value={collateralSymbol}
              onChange={(e) => setCollateralSymbol(e.target.value)}
              className="w-full bg-transparent text-gray-100 font-bold text-sm outline-none cursor-pointer"
            >
              {collateralOptions.map((opt) => (
                <option key={opt.symbol} value={opt.symbol} className="bg-[#12161C] text-gray-200">
                  {opt.symbol} - {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#0B0E11] border border-[var(--border-color)] rounded-xl p-3.5 focus-within:border-purple-500/60 transition">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
              Collateral Amount
            </label>
            <input
              type="number"
              min="0.0001"
              step="any"
              value={collateralAmount}
              onChange={(e) => setCollateralAmount(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full bg-transparent text-gray-100 font-mono font-bold text-sm outline-none"
              placeholder="1.0"
            />
            <div className="text-[10px] text-gray-500 font-mono mt-1">
              {prices[collateralSymbol.toUpperCase()]
                ? '≈ $' +
                  (collateralAmount * prices[collateralSymbol.toUpperCase()]).toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })
                : 'fetching price...'}
            </div>
          </div>

          <div className="bg-[#0B0E11] border border-[var(--border-color)] rounded-xl p-3.5 focus-within:border-purple-500/60 transition">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
              Borrow Asset
            </label>
            <select
              value={borrowSymbol}
              onChange={(e) => setBorrowSymbol(e.target.value)}
              className="w-full bg-transparent text-gray-100 font-bold text-sm outline-none cursor-pointer"
            >
              {borrowOptions.map((opt) => (
                <option key={opt.symbol} value={opt.symbol} className="bg-[#12161C] text-gray-200">
                  {opt.symbol} - {opt.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--border-color)] flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm text-gray-200">Sorted by Borrow APY (Lowest to Highest)</h3>
          </div>
          <span className="text-xs text-purple-300 font-mono font-semibold bg-purple-500/10 px-2.5 py-1 rounded-full border border-purple-500/30">
            {searchResults.length} Live Markets
          </span>
        </div>

        {!rates.length ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-gray-400">
            <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
            <span>Loading live market rates...</span>
          </div>
        ) : searchResults.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-500">
            No live market found for {collateralSymbol} / {borrowSymbol}. Try another pair.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="pb-3 pl-3">Rank &amp; Protocol</th>
                  <th className="pb-3">Network</th>
                  <th className="pb-3">Borrow APY</th>
                  <th className="pb-3">Max LTV / LLTV</th>
                  <th className="pb-3">Max Borrow Capacity</th>
                  <th className="pb-3 text-right pr-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] text-xs">
                {searchResults.map((item, index) => {
                  const isBestRate = index === 0;
                  const collateralValueUsd = collateralAmount * item.collateralPriceUsd;
                  const maxBorrowUsd = collateralValueUsd * (item.ltvPercent / 100);
                  const maxBorrowQuantity =
                    item.borrowPriceUsd > 0 ? maxBorrowUsd / item.borrowPriceUsd : maxBorrowUsd;

                  return (
                    <tr
                      key={item.id}
                      className={`transition group hover:bg-[#12161F]/80 ${
                        isBestRate ? 'bg-emerald-950/20' : ''
                      }`}
                    >
                      <td className="py-4 pl-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-lg font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              isBestRate ? 'bg-emerald-500 text-white shadow-sm' : 'bg-gray-800 text-gray-400'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-gray-100 text-sm">
                              <span className="text-base">{protocolLogos[item.protocolId]}</span>
                              <span>{item.protocolName}</span>
                              {isBestRate && (
                                <span className="ml-1 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                  ★ Best Rate
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-gray-400 font-mono">
                              Pair: {item.collateralSymbol} / {item.borrowSymbol}
                              {item.tvlUsd
                                ? ' · TVL $' + (item.tvlUsd / 1e6).toFixed(1) + 'M'
                                : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B0E11] text-gray-200 border border-gray-800 font-medium text-xs">
                          <span>{networkLogos[item.networkId]}</span>
                          <span>{item.networkName}</span>
                        </span>
                      </td>

                      <td className="py-4">
                        <div className="flex items-baseline gap-1">
                          <span
                            className={`text-base font-extrabold font-mono ${
                              isBestRate ? 'text-emerald-400' : 'text-gray-100'
                            }`}
                          >
                            {item.borrowApy.toFixed(2)}%
                          </span>
                          <span className="text-[10px] text-gray-400">APY</span>
                        </div>
                      </td>

                      <td className="py-4">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[#0B0E11] text-purple-300 font-mono text-xs font-bold border border-purple-500/30">
                          {item.ltvType}: {item.ltvPercent.toFixed(1)}%
                        </span>
                      </td>

                      <td className="py-4 font-mono">
                        {isPricing || !item.collateralPriceUsd || !item.borrowPriceUsd ? (
                          <span className="text-[10px] text-gray-500">pricing...</span>
                        ) : (
                          <>
                            <div className="font-bold text-gray-100 text-xs">
                              ~${maxBorrowUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </div>
                            <div className="text-[10px] text-gray-400">
                              ({maxBorrowQuantity.toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
                              {item.borrowSymbol})
                            </div>
                          </>
                        )}
                      </td>

                      <td className="py-4 text-right pr-3">
                        <button
                          onClick={() =>
                            onSimulatePosition(
                              item.protocolId,
                              item.networkId,
                              item.collateralSymbol,
                              item.borrowSymbol,
                              collateralAmount,
                              item.vaultOrMarketId
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition inline-flex items-center gap-1.5 group-hover:scale-105"
                        >
                          <span>Simulate</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
