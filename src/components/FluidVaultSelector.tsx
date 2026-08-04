import React, { useState, useMemo, useRef, useEffect } from 'react';
import { FluidVault, NetworkId } from '../types';
import { getFluidVaultsForNetwork } from '../constants/fluidVaults';
import { Sparkles, ChevronDown, Search, X, Check } from 'lucide-react';

interface FluidVaultSelectorProps {
  selectedVaultId: string;
  selectedNetwork: NetworkId;
  onSelectVault: (vault: FluidVault) => void;
  vaults?: FluidVault[];
}

export const FluidVaultSelector: React.FC<FluidVaultSelectorProps> = ({
  selectedVaultId,
  selectedNetwork,
  onSelectVault,
  vaults,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableVaults =
    vaults && vaults.length ? vaults : getFluidVaultsForNetwork(selectedNetwork);

  // Find active vault or fallback to first
  const activeVault =
    availableVaults.find((v) => v.id === selectedVaultId) || availableVaults[0];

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

  // Filter vaults by search query and category
  const filteredVaults = useMemo(() => {
    return availableVaults.filter((vault) => {
      const colSymbol = vault.collateralAsset.symbol.toLowerCase();
      const colName = vault.collateralAsset.name.toLowerCase();
      const borSymbol = vault.borrowAsset.symbol.toLowerCase();
      const borName = vault.borrowAsset.name.toLowerCase();
      const vaultName = vault.name.toLowerCase();
      const query = searchQuery.trim().toLowerCase();

      const matchesSearch =
        !query ||
        colSymbol.includes(query) ||
        colName.includes(query) ||
        borSymbol.includes(query) ||
        borName.includes(query) ||
        vaultName.includes(query);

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
          ['usdc', 'usdt', 'dai', 'usde', 'usdbc', 'susde'].includes(colSymbol) ||
          ['usdc', 'usdt', 'dai', 'usde', 'usdbc', 'susde'].includes(borSymbol)
        );
      }

      return true;
    });
  }, [availableVaults, searchQuery, activeCategory]);

  const handleVaultClick = (vault: FluidVault) => {
    onSelectVault(vault);
    setIsOpen(false);
  };

  if (!activeVault) return null;

  return (
    <div className="bg-[var(--bg-card)] border border-purple-500/30 rounded-2xl p-5 shadow-lg mb-6 relative overflow-visible">
      {/* Subtle Background Glow */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-purple-600/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Title & Architecture Tag */}
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center">
              <span className="text-base">💧</span>
            </div>
            <h2 className="text-lg font-bold text-gray-100 flex items-center gap-2">
              <span>Fluid Vault Engine</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                Isolated Pair Vaults
              </span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-purple-500/10 text-purple-300 border border-purple-500/30">
              ⚡ {networkNames[selectedNetwork]} ({availableVaults.length} Vaults)
            </span>
          </div>
          <p className="text-xs text-gray-400">
            Fluid operates on isolated Smart Collateral / Debt Pair Vaults rather than a multi-asset shared pool.
          </p>
        </div>

        {/* Custom Dropdown Trigger */}
        <div className="relative min-w-[320px] sm:min-w-[360px]" ref={dropdownRef}>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            Active Fluid Vault ({networkNames[selectedNetwork]}):
          </label>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-full bg-[#0B0E11] text-gray-100 border border-purple-500/50 hover:border-purple-400 focus:border-purple-500 rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between shadow-inner transition group"
          >
            <div className="flex items-center gap-2 truncate pr-2">
              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px]">
                #{activeVault.vaultNumber}
              </span>
              <span className="truncate text-gray-100 font-semibold">
                {activeVault.collateralAsset.symbol} / {activeVault.borrowAsset.symbol}
              </span>
              <span className="text-[10px] font-mono text-gray-400 hidden sm:inline">
                (Liq: {activeVault.liquidationThresholdPercent}% | LTV: {activeVault.ltvPercent}%)
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-purple-400 transition-transform duration-200 shrink-0 ${
                isOpen ? 'rotate-180 text-purple-300' : ''
              }`}
            />
          </button>

          {/* Custom Popover Dropdown with Search & Scrollable Vault List */}
          {isOpen && (
            <div className="absolute right-0 top-full mt-2 w-full sm:w-[420px] bg-[#12161C] border border-purple-500/40 rounded-2xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              {/* Search Bar */}
              <div className="relative mb-2.5">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search vault or token (e.g. BTC, ETH, USDC)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full bg-[#0B0E11] text-xs text-gray-100 placeholder-gray-500 border border-gray-800 focus:border-purple-500/60 rounded-xl pl-9 pr-8 py-2 outline-none font-mono"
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
                  { id: 'all', label: 'All Vaults' },
                  { id: 'eth', label: 'ETH / LSTs' },
                  { id: 'btc', label: 'BTC Pairs' },
                  { id: 'stables', label: 'Stables' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                      activeCategory === cat.id
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-[#181D24] text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Scrollable Vault List Container (max-height: 300px, overflow-y: auto) */}
              <div className="max-h-[300px] overflow-y-auto pr-1 space-y-1.5 scrollbar-thin scrollbar-thumb-purple-900/50 scrollbar-track-transparent">
                {filteredVaults.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-500">
                    No Fluid vaults found matching "{searchQuery}"
                  </div>
                ) : (
                  filteredVaults.map((vault) => {
                    const isSelected = vault.id === activeVault.id;
                    return (
                      <button
                        key={vault.id}
                        onClick={() => handleVaultClick(vault)}
                        className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between group ${
                          isSelected
                             ? 'bg-purple-950/40 border-purple-500/60 text-[var(--text-primary)]'
                            : 'bg-[#161B22]/70 hover:bg-[#1C232D] border-gray-800/80 hover:border-purple-500/30 text-gray-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <span
                            className={`w-6 h-6 rounded-lg font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-purple-500 text-white'
                                : 'bg-gray-800 text-gray-400 group-hover:bg-purple-500/20 group-hover:text-purple-300'
                            }`}
                          >
                            #{vault.vaultNumber}
                          </span>
                          <div className="truncate">
                            <div className="font-bold text-xs flex items-center gap-1.5">
                              <span className="text-emerald-400 font-mono">
                                {vault.collateralAsset.symbol}
                              </span>
                              <span className="text-gray-500">/</span>
                              <span className="text-indigo-300 font-mono">
                                {vault.borrowAsset.symbol}
                              </span>
                            </div>
                            <div className="text-[10px] text-gray-400 truncate">
                              {vault.collateralAsset.name} ➔ {vault.borrowAsset.name}
                            </div>
                          </div>
                        </div>

                        {/* Badges Right */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="text-[10px] font-mono text-purple-300 font-medium">
                              Liq: {vault.liquidationThresholdPercent}%
                            </div>
                            <div className="text-[9px] font-mono text-gray-400">
                              LTV: {vault.ltvPercent}%
                            </div>
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center">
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
                <span>Showing {filteredVaults.length} of {availableVaults.length} vaults</span>
                <span className="text-purple-400 font-semibold">Fluid Protocol</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Vault Metadata Bar */}
      <div className="mt-4 pt-3 border-t border-[var(--border-color)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Collateral Token</span>
          <span className="font-bold text-emerald-400 flex items-center gap-1 mt-0.5 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
            <span className="truncate">
              {activeVault.collateralAsset.symbol} ({activeVault.collateralAsset.name})
            </span>
          </span>
        </div>

        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Borrowed Debt Token</span>
          <span className="font-bold text-indigo-300 flex items-center gap-1 mt-0.5 truncate">
            <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0"></span>
            <span className="truncate">
              {activeVault.borrowAsset.symbol} ({activeVault.borrowAsset.name})
            </span>
          </span>
        </div>

        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Vault Risk Parameters</span>
          <span className="font-bold text-purple-300 mt-0.5 block">
            Max LTV: {activeVault.ltvPercent}% | Liq: {activeVault.liquidationThresholdPercent}%
          </span>
        </div>

        <div className="bg-[#0B0E11] p-2.5 rounded-xl border border-[var(--border-color)]">
          <span className="text-[10px] text-gray-500 uppercase block">Capital Efficiency</span>
          <span className="font-bold text-amber-300 mt-0.5 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Isolated Pair Vault
          </span>
        </div>
      </div>
    </div>
  );
};
