import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MorphoMarket, NetworkId } from '../types';
import { getMorphoMarketsForNetwork } from '../constants/morphoMarkets';
import { Shield, ChevronDown, Search, X, Check, Sparkles } from 'lucide-react';

interface MorphoMarketSelectorProps {
  selectedMarketId: string;
  selectedNetwork: NetworkId;
  onSelectMarket: (market: MorphoMarket) => void;
  markets?: MorphoMarket[];
}

export const MorphoMarketSelector: React.FC<MorphoMarketSelectorProps> = ({
  selectedMarketId,
  selectedNetwork,
  onSelectMarket,
  markets,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableMarkets =
    markets && markets.length ? markets : getMorphoMarketsForNetwork(selectedNetwork);

  // Find active market or fallback to first
  const activeMarket =
    availableMarkets.find((m) => m.id === selectedMarketId) || availableMarkets[0];

  const networkNames: Record<NetworkId, string> = {
    ethereum: 'Ethereum',
    arbitrum: 'Arbitrum',
    base: 'Base',
    optimism: 'Optimism',
    polygon: 'Polygon',
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter markets by search query and category
  const filteredMarkets = useMemo(() => {
    return availableMarkets.filter((market) => {
      const colSymbol = market.collateralAsset.symbol.toLowerCase();
      const colName = market.collateralAsset.name.toLowerCase();
      const borSymbol = market.borrowAsset.symbol.toLowerCase();
      const borName = market.borrowAsset.name.toLowerCase();
      const marketName = market.name.toLowerCase();
      const query = searchQuery.trim().toLowerCase();

      const matchesSearch =
        !query ||
        colSymbol.includes(query) ||
        colName.includes(query) ||
        borSymbol.includes(query) ||
        borName.includes(query) ||
        marketName.includes(query);

      if (!matchesSearch) return false;

      if (activeCategory === 'btc') {
        return colSymbol.includes('btc') || borSymbol.includes('btc');
      }
      if (activeCategory === 'eth') {
        return (
          colSymbol.includes('eth') ||
          borSymbol.includes('eth') ||
          colName.includes('ether')
        );
      }
      if (activeCategory === 'stables') {
        return (
          ['usdc', 'usdt', 'dai', 'usde', 'usdbc', 'susde', 'eurc'].includes(colSymbol) ||
          ['usdc', 'usdt', 'dai', 'usde', 'usdbc', 'susde', 'eurc'].includes(borSymbol)
        );
      }

      return true;
    });
  }, [availableMarkets, searchQuery, activeCategory]);

  const handleMarketClick = (market: MorphoMarket) => {
    onSelectMarket(market);
    setIsOpen(false);
  };

  if (!activeMarket) return null;

  return (
    <div className="bg-[var(--bg-card)] border border-indigo-500/30 rounded-2xl p-5 shadow-lg mb-6 relative overflow-visible">
      {/* Subtle Background Glow */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-indigo-600/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Title & Architecture Tag */}
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className="text-lg font-bold text-gray-100 flex items-center gap-2">
              <span>Morpho Blue Engine</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                Isolated Markets
              </span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-blue-500/10 text-blue-300 border border-blue-500/30">
              ⚡ {networkNames[selectedNetwork]} ({availableMarkets.length} Markets)
            </span>
          </div>
          <p className="text-xs text-gray-400">
            Morpho Blue uses isolated collateral/borrow markets with market-specific LLTV risk parameters.
          </p>
        </div>

        {/* Custom Dropdown Trigger */}
        <div className="relative min-w-[320px] sm:min-w-[370px]" ref={dropdownRef}>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            Active Morpho Market ({networkNames[selectedNetwork]}):
          </label>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-full bg-[#0B0E11] text-gray-100 border border-indigo-500/50 hover:border-indigo-400 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between shadow-inner transition group"
          >
            <div className="flex items-center gap-2 truncate pr-2">
              <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px]">
                #{activeMarket.marketNumber}
              </span>
              <span className="truncate text-gray-100 font-semibold">
                {activeMarket.collateralAsset.symbol} / {activeMarket.borrowAsset.symbol}
              </span>
              <span className="text-[10px] font-mono text-cyan-300 font-bold bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-500/30">
                LLTV: {activeMarket.lltvPercent}%
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-indigo-400 transition-transform duration-200 shrink-0 ${
                isOpen ? 'rotate-180 text-indigo-300' : ''
              }`}
            />
          </button>

          {/* Custom Popover Dropdown with Search & Scrollable Market List */}
          {isOpen && (
            <div className="absolute right-0 top-full mt-2 w-full sm:w-[420px] bg-[#12161C] border border-indigo-500/40 rounded-2xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              {/* Search Bar */}
              <div className="relative mb-2.5">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search market or token (e.g. wstETH, USDC, cbBTC)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full bg-[#0B0E11] text-xs text-gray-100 placeholder-gray-500 border border-gray-800 focus:border-indigo-500/60 rounded-xl pl-9 pr-8 py-2 outline-none font-mono"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-gray-500 hover:text-gray-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Category Filter Pills */}
              <div className="flex items-center gap-1.5 mb-2.5 overflow-x-auto pb-1 no-scrollbar text-[11px]">
                {[
                  { id: 'all', label: 'All Markets' },
                  { id: 'eth', label: 'ETH / LSTs' },
                  { id: 'btc', label: 'BTC Pairs' },
                  { id: 'stables', label: 'Stables' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                      activeCategory === cat.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-[#181D24] text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Scrollable Market List Container (max-height: 300px, overflow-y: auto) */}
              <div className="max-h-[300px] overflow-y-auto pr-1 space-y-1.5 scrollbar-thin scrollbar-thumb-indigo-900/50 scrollbar-track-transparent">
                {filteredMarkets.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-500">
                    No Morpho Blue markets found matching "{searchQuery}"
                  </div>
                ) : (
                  filteredMarkets.map((market) => {
                    const isSelected = market.id === activeMarket.id;
                    return (
                      <button
                        key={market.id}
                        onClick={() => handleMarketClick(market)}
                        className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between group ${
                          isSelected
                             ? 'bg-indigo-950/50 border-indigo-500/70 text-[var(--text-primary)]'
                            : 'bg-[#161B22]/70 hover:bg-[#1C232D] border-gray-800/80 hover:border-indigo-500/30 text-gray-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <span
                            className={`w-6 h-6 rounded-lg font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-indigo-500 text-white'
                                : 'bg-gray-800 text-gray-400 group-hover:bg-indigo-500/20 group-hover:text-indigo-300'
                            }`}
                          >
                            #{market.marketNumber}
                          </span>
                          <div className="truncate">
                            <div className="font-bold text-xs flex items-center gap-1.5">
                              <span className="text-emerald-400 font-mono">
                                {market.collateralAsset.symbol}
                              </span>
                              <span className="text-gray-500">/</span>
                              <span className="text-indigo-300 font-mono">
                                {market.borrowAsset.symbol}
                              </span>
                            </div>
                            <div className="text-[10px] text-gray-400 truncate">
                              {market.collateralAsset.name} ➔ {market.borrowAsset.name}
                            </div>
                          </div>
                        </div>

                        {/* Badges Right */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <span className="inline-block px-2 py-0.5 rounded bg-cyan-950/70 text-cyan-300 font-mono text-[11px] font-bold border border-cyan-500/30">
                              LLTV: {market.lltvPercent}%
                            </span>
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Bottom Footer count */}
              <div className="mt-2.5 pt-2 border-t border-gray-800/60 flex items-center justify-between text-[10px] text-gray-500 font-mono">
                <span>Showing {filteredMarkets.length} of {availableMarkets.length} markets</span>
                <span className="text-indigo-400 font-semibold">Morpho Blue Protocol</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Market Metadata Bar */}
      <div className="mt-4 pt-3 border-t border-[var(--border-color)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Collateral Token</span>
          <span className="font-bold text-emerald-400 flex items-center gap-1 mt-0.5 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
            <span className="truncate">
              {activeMarket.collateralAsset.symbol} ({activeMarket.collateralAsset.name})
            </span>
          </span>
        </div>

        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Borrowed Debt Token</span>
          <span className="font-bold text-indigo-300 flex items-center gap-1 mt-0.5 truncate">
            <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0"></span>
            <span className="truncate">
              {activeMarket.borrowAsset.symbol} ({activeMarket.borrowAsset.name})
            </span>
          </span>
        </div>

        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Market LLTV</span>
          <span className="font-bold text-cyan-300 mt-0.5 block">
            LLTV: {activeMarket.lltvPercent}% (Liquidation LTV)
          </span>
        </div>

        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Market Architecture</span>
          <span className="font-bold text-indigo-300 mt-0.5 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            Morpho Blue Isolated Market
          </span>
        </div>
      </div>
    </div>
  );
};
