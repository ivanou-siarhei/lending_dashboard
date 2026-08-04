import React from 'react';
import { ProtocolId } from '../types';
import { PROTOCOLS } from '../constants/protocols';
import { Shield, Layers, Cpu, Layers3 } from 'lucide-react';

interface SidebarProps {
  selectedProtocol: ProtocolId;
  onSelectProtocol: (id: ProtocolId) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  selectedProtocol,
  onSelectProtocol,
}) => {
  return (
    <aside className="w-full md:w-64 bg-[var(--bg-sidebar)] border-r border-[var(--border-color)] p-5 flex flex-col justify-between shrink-0">
      <div>
        <div className="mb-8">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="p-2 rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/30">
              <Cpu className="w-5 h-5" />
            </div>
            <h1 className="font-bold text-lg tracking-wider text-gray-100 uppercase">
              PROTOCOLS
            </h1>
          </div>
          <p className="text-xs text-gray-400 pl-1">Select Engine</p>
        </div>

        <nav className="space-y-2.5">
          {PROTOCOLS.map((proto) => {
            const isActive = selectedProtocol === proto.id;
            return (
              <button
                key={proto.id}
                onClick={() => onSelectProtocol(proto.id)}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl transition-all text-left group ${
                  isActive
                    ? 'bg-[#1f242d] border border-purple-500/40 text-[var(--text-primary)] shadow-lg shadow-purple-900/20'
                    : 'bg-transparent hover:bg-[var(--bg-card)] text-gray-400 hover:text-gray-200 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                      isActive
                        ? 'bg-purple-600 text-white'
                        : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700'
                    }`}
                  >
                    {proto.logo}
                  </div>
                  <div>
                    <span className="font-semibold block text-sm leading-none">
                      {proto.name}
                    </span>
                    <span className="text-[11px] text-gray-400 mt-1 block">
                      {proto.tagline}
                    </span>
                  </div>
                </div>

                {proto.badge && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      isActive
                        ? 'bg-purple-500/30 text-purple-300 border border-purple-400/30'
                        : 'bg-gray-800 text-gray-400'
                    }`}
                  >
                    {proto.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-8 pt-4 border-t border-[var(--border-color)]">
        <div className="p-3 bg-[var(--bg-card)] rounded-xl border border-[var(--border-color)]">
          <div className="flex items-center gap-2 text-xs text-gray-200 font-semibold mb-1">
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {selectedProtocol === 'aave'
                ? 'Aave v3 Engine Active'
                : selectedProtocol === 'fluid'
                ? 'Fluid Vault Engine Active'
                : 'Morpho Blue Engine Active'}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 leading-tight">
            {selectedProtocol === 'aave'
              ? 'Weighted liquidation thresholds & e-mode risk calculation enabled.'
              : selectedProtocol === 'fluid'
              ? 'Isolated Smart Collateral / Debt pairs with 0% bad debt risk.'
              : 'Isolated Markets with market-specific LLTV risk parameters.'}
          </p>
        </div>
      </div>
    </aside>
  );
};
