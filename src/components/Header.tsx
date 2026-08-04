import React, { useState } from 'react';
import { ActiveTab, NetworkId } from '../types';
import { WALLET_PRESETS } from '../constants/protocols';
import {
  Search,
  Sliders,
  UserCheck,
  GitCompare,
  Sun,
  Moon,
  Globe2,
  ChevronDown,
  X,
  Sparkles,
} from 'lucide-react';

interface HeaderProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  walletAddress: string;
  onAddressChange: (address: string) => void;
  onSelectPreset: (presetIndex: number) => void;
  selectedNetwork: NetworkId;
  onSelectNetwork: (network: NetworkId) => void;
  isDarkTheme: boolean;
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onChangeTab,
  walletAddress,
  onAddressChange,
  onSelectPreset,
  selectedNetwork,
  onSelectNetwork,
  isDarkTheme,
  onToggleTheme,
}) => {
  const [showNetworkDropdown, setShowNetworkDropdown] = useState(false);
  const [showPresetsDropdown, setShowPresetsDropdown] = useState(false);

  const networkList: { id: NetworkId; name: string; icon: string }[] = [
    { id: 'ethereum', name: 'Ethereum v3', icon: '🔷' },
    { id: 'arbitrum', name: 'Arbitrum v3', icon: '💙' },
    { id: 'optimism', name: 'Optimism v3', icon: '🔴' },
    { id: 'polygon', name: 'Polygon v3', icon: '💜' },
    { id: 'base', name: 'Base v3', icon: '🔵' },
  ];

  const currentNetwork = networkList.find((n) => n.id === selectedNetwork) || networkList[0];

  return (
    <header className="w-full bg-[var(--bg-main)] border-b border-[var(--border-color)] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
      {/* Network & Wallet Search */}
      <div className="flex items-center gap-3 flex-1 min-w-[300px]">
        {/* Network Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowNetworkDropdown(!showNetworkDropdown)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-glow)] text-xs font-medium text-gray-200 transition"
          >
            <span className="text-sm">⚡</span>
            <span>{currentNetwork.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>

          {showNetworkDropdown && (
            <div className="absolute left-0 mt-2 w-44 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xl z-50 py-1">
              {[
                { id: 'ethereum', name: 'Ethereum v3' },
                { id: 'arbitrum', name: 'Arbitrum v3' },
                { id: 'optimism', name: 'Optimism v3' },
                { id: 'polygon', name: 'Polygon v3' },
                { id: 'base', name: 'Base v3' },
              ].map((net) => (
                <button
                  key={net.id}
                  onClick={() => {
                    onSelectNetwork(net.id as NetworkId);
                    setShowNetworkDropdown(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-[var(--bg-card-hover)] ${
                    selectedNetwork === net.id
                      ? 'text-purple-400 font-semibold'
                      : 'text-gray-300'
                  }`}
                >
                  <span>{net.name}</span>
                  {selectedNetwork === net.id && (
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Wallet Address Search Bar with Presets */}
        <div className="relative flex-1 max-w-xl">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={walletAddress}
              onChange={(e) => onAddressChange(e.target.value)}
              placeholder="Search wallet address or simulate custom position (0x...)"
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] focus:border-purple-500/60 rounded-xl pl-10 pr-20 py-2 text-xs text-gray-100 placeholder-gray-500 outline-none transition font-mono"
            />
            {walletAddress ? (
              <button
                onClick={() => onAddressChange('')}
                className="absolute right-12 text-gray-400 hover:text-gray-200 p-1"
                title="Clear address"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}

            <button
              onClick={() => setShowPresetsDropdown(!showPresetsDropdown)}
              className="absolute right-2 px-2 py-1 rounded-lg bg-purple-600/20 text-purple-300 border border-purple-500/30 text-[10px] font-medium hover:bg-purple-600/30 transition flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              <span>Presets</span>
            </button>
          </div>

          {showPresetsDropdown && (
            <div className="absolute left-0 right-0 mt-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-2xl z-50 p-2 space-y-1">
              <div className="text-[10px] uppercase font-bold text-gray-400 px-2 py-1">
                Simulated Address Presets
              </div>
              {WALLET_PRESETS.map((preset, idx) => (
                <button
                  key={preset.address}
                  onClick={() => {
                    onSelectPreset(idx);
                    setShowPresetsDropdown(false);
                  }}
                  className="w-full text-left p-2 rounded-lg hover:bg-[var(--bg-card-hover)] transition block group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-gray-200 group-hover:text-purple-300">
                      {preset.label}
                    </span>
                    <span className="text-[10px] font-mono text-gray-500 truncate max-w-[120px]">
                      {preset.address.slice(0, 6)}...{preset.address.slice(-4)}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {preset.description}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Navigation Tabs & Theme Switcher */}
      <div className="flex items-center gap-4">
        <nav className="flex items-center bg-[var(--bg-card)] p-1 rounded-xl border border-[var(--border-color)]">
          <button
            onClick={() => onChangeTab('simulate')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'simulate'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>SIMULATE</span>
          </button>

          <button
            onClick={() => onChangeTab('position')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'position'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>MY POSITION</span>
          </button>

          <button
            onClick={() => onChangeTab('compare')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'compare'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>COMPARE</span>
          </button>
        </nav>

        {/* Theme Switcher Button */}
        <button
          onClick={onToggleTheme}
          className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-glow)] text-gray-300 hover:text-[var(--text-primary)] transition"
          title={isDarkTheme ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {isDarkTheme ? (
            <Moon className="w-4 h-4 text-purple-300" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400" />
          )}
        </button>
      </div>
    </header>
  );
};
