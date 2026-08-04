import React from 'react';
import { AssetItem } from '../types';
import { Shield, Plus, Trash2, Coins } from 'lucide-react';

interface CollateralAssetsProps {
  collateralList: AssetItem[];
  onUpdateQuantity: (id: string, newQuantity: number) => void;
  onUpdatePrice: (id: string, newPrice: number) => void;
  onToggleCollateral: (id: string, useAsCollateral: boolean) => void;
  onRemoveAsset: (id: string) => void;
  onOpenAddModal: () => void;
  hideAddButton?: boolean;
  isVaultMode?: boolean;
}

export const CollateralAssets: React.FC<CollateralAssetsProps> = ({
  collateralList,
  onUpdateQuantity,
  onUpdatePrice,
  onToggleCollateral,
  onRemoveAsset,
  onOpenAddModal,
  hideAddButton = false,
  isVaultMode = false,
}) => {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-lg mb-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 border-b border-[var(--border-color)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-100 flex items-center gap-2">
              <span>Collateral Assets</span>
              {isVaultMode && (
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                  Vault Locked Pair
                </span>
              )}
            </h2>
          </div>
        </div>

        {!hideAddButton && (
          <button
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-800/80 hover:bg-gray-700 text-xs font-semibold text-gray-200 border border-gray-700 transition"
          >
            <Plus className="w-4 h-4 text-purple-400" />
            <span>Add Collateral</span>
          </button>
        )}
      </div>

      {/* Asset Cards */}
      <div className="space-y-4">
        {collateralList.map((asset) => {
          const totalValueUsd = asset.quantity * asset.simulatedPrice;

          return (
            <div
              key={asset.id}
              className="bg-[#0B0E11] border border-[var(--border-color)] rounded-xl p-4 transition-all hover:border-purple-500/30"
            >
              {/* Asset Title Bar */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold text-sm">
                    {asset.symbol === 'cbBTC' || asset.symbol === 'WBTC' ? (
                      '₿'
                    ) : asset.symbol.includes('ETH') ? (
                      'Ξ'
                    ) : (
                      '🪙'
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base text-gray-100">
                        {asset.symbol}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                        {asset.apy}% APY
                      </span>
                    </div>
                  </div>
                </div>

                {/* Collateral Toggle & Remove */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 font-medium">
                      Use as Collateral
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCollateral(asset.id, !asset.useAsCollateral)
                      }
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        asset.useAsCollateral ? 'bg-emerald-500' : 'bg-gray-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          asset.useAsCollateral ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {!isVaultMode && collateralList.length > 1 && (
                    <button
                      onClick={() => onRemoveAsset(asset.id)}
                      className="text-gray-500 hover:text-red-400 p-1 transition"
                      title="Remove asset"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sliders & Inputs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Column 1: Quantity */}
                <div className="bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl p-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase mb-2">
                    <span>{asset.symbol} QUANTITY</span>
                    <span className="text-gray-400 font-mono">
                      MAX: {asset.maxQuantity}
                    </span>
                  </div>

                  <input
                    type="number"
                    step="0.00000001"
                    value={asset.quantity}
                    onChange={(e) =>
                      onUpdateQuantity(
                        asset.id,
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full bg-transparent text-xl font-extrabold text-gray-100 font-mono outline-none mb-1"
                  />

                  <div className="text-xs text-gray-400 font-mono mb-3">
                    ${totalValueUsd.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    (USD)
                  </div>

                  <input
                    type="range"
                    min="0"
                    max={asset.maxQuantity}
                    step="0.01"
                    value={asset.quantity}
                    onChange={(e) =>
                      onUpdateQuantity(asset.id, parseFloat(e.target.value))
                    }
                    className="w-full"
                  />
                </div>

                {/* Column 2: Simulated Price */}
                <div className="bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl p-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase mb-2">
                    <span>SIMULATED PRICE (USD)</span>
                    <span className="text-emerald-400 font-mono flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      MARKET: ${asset.marketPrice.toLocaleString()}
                    </span>
                  </div>

                  <input
                    type="number"
                    step="0.01"
                    value={asset.simulatedPrice}
                    onChange={(e) =>
                      onUpdatePrice(
                        asset.id,
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full bg-transparent text-xl font-extrabold text-gray-100 font-mono outline-none mb-1"
                  />

                  <div className="text-xs text-emerald-400 font-semibold mb-3 uppercase">
                    REAL-TIME FEED
                  </div>

                  <input
                    type="range"
                    min={Math.max(1, asset.marketPrice * 0.2)}
                    max={asset.marketPrice * 1.8}
                    step="1"
                    value={asset.simulatedPrice}
                    onChange={(e) =>
                      onUpdatePrice(asset.id, parseFloat(e.target.value))
                    }
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
