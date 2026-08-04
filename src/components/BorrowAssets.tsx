import React from 'react';
import { AssetItem } from '../types';
import { CreditCard, Plus, Trash2, Link } from 'lucide-react';

interface BorrowAssetsProps {
  borrowedList: AssetItem[];
  onUpdateQuantity: (id: string, newQuantity: number) => void;
  onUpdatePrice: (id: string, newPrice: number) => void;
  onRemoveAsset: (id: string) => void;
  onOpenAddModal: () => void;
  maxBorrowLimitUsd: number;
  hideAddButton?: boolean;
  isVaultMode?: boolean;
}

export const BorrowAssets: React.FC<BorrowAssetsProps> = ({
  borrowedList,
  onUpdateQuantity,
  onUpdatePrice,
  onRemoveAsset,
  onOpenAddModal,
  maxBorrowLimitUsd,
  hideAddButton = false,
  isVaultMode = false,
}) => {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-lg mb-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 border-b border-[var(--border-color)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-100 flex items-center gap-2">
              <span>Borrow Assets</span>
              {isVaultMode && (
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                  Vault Debt Asset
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
            <span>Add Debt Asset</span>
          </button>
        )}
      </div>

      {/* Debt Asset Cards */}
      <div className="space-y-4">
        {borrowedList.map((asset) => {
          const totalValueUsd = asset.quantity * asset.simulatedPrice;
          const maxBorrowQuantity = maxBorrowLimitUsd / (asset.simulatedPrice || 1);
          const priceRangeMin = asset.isPegged ? 0.5 : Math.max(0.01, asset.marketPrice * 0.1);
          const priceRangeMax = asset.isPegged ? 1.5 : Math.max(1, asset.marketPrice * 2);

          return (
            <div
              key={asset.id}
              className="bg-[#0B0E11] border border-[var(--border-color)] rounded-xl p-4 transition-all hover:border-purple-500/30"
            >
              {/* Asset Title Bar */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-sm">
                    {asset.symbol === 'USDC' || asset.symbol === 'USDT' ? (
                      '$'
                    ) : asset.symbol === 'DAI' ? (
                      '◈'
                    ) : (
                      '💎'
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base text-gray-100">
                        {asset.symbol}
                      </span>
                      <span className="text-[11px] font-semibold text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20">
                        {asset.apy}% APY (VARIABLE)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Remove option */}
                {!isVaultMode && borrowedList.length > 1 && (
                  <button
                    onClick={() => onRemoveAsset(asset.id)}
                    className="text-gray-500 hover:text-red-400 p-1 transition"
                    title="Remove debt asset"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Sliders & Inputs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Column 1: Quantity */}
                <div className="bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl p-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase mb-2">
                    <span>{asset.symbol} DEBT AMOUNT</span>
                    <span className="text-gray-400 font-mono">
                      SET MAX:{' '}
                      {Math.floor(maxBorrowLimitUsd / (asset.simulatedPrice || 1)).toLocaleString()}
                    </span>
                  </div>

                  <input
                    type="number"
                    step="0.01"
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
                    max={Math.max(asset.maxQuantity, maxBorrowQuantity * 1.2)}
                    step="any"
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
                    <span className="text-blue-400 font-mono flex items-center gap-1">
                      MARKET: ${asset.marketPrice.toFixed(2)}
                    </span>
                  </div>

                  <input
                    type="number"
                    step="0.001"
                    value={asset.simulatedPrice}
                    onChange={(e) =>
                      onUpdatePrice(
                        asset.id,
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-full bg-transparent text-xl font-extrabold text-gray-100 font-mono outline-none mb-1"
                  />

                  <div className="text-xs text-purple-300 font-semibold mb-3 uppercase flex items-center gap-1">
                    {asset.isPegged && <Link className="w-3 h-3 text-purple-400" />}
                    {asset.isPegged ? 'PEGGED ASSET' : 'MARKET ASSET'}
                  </div>

                  <input
                    type="range"
                    min={priceRangeMin}
                    max={priceRangeMax}
                    step="any"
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
