import React, { useEffect, useState } from 'react';
import { AssetItem } from '../types';
import { AVAILABLE_ASSETS_LIBRARY } from '../constants/protocols';
import { X } from 'lucide-react';

interface AddAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'collateral' | 'debt';
  onAddAsset: (asset: AssetItem) => void;
  assets?: AssetItem[];
}

export const AddAssetModal: React.FC<AddAssetModalProps> = ({
  isOpen,
  onClose,
  type,
  onAddAsset,
  assets,
}) => {
  const [quantityInput, setQuantityInput] = useState<number>(1);

  useEffect(() => {
    if (isOpen) setQuantityInput(1);
  }, [isOpen, type]);

  const source = assets && assets.length ? assets : AVAILABLE_ASSETS_LIBRARY;
  const filteredAssets = source.filter((asset) =>
    type === 'collateral' ? asset.useAsCollateral : true
  );

  const handleSelect = (rawAsset: Omit<AssetItem, 'id' | 'quantity'> & { id?: string }) => {
    const newAsset: AssetItem = {
      ...rawAsset,
      id: rawAsset.id || `${rawAsset.symbol.toLowerCase()}-${Date.now()}`,
      quantity: quantityInput > 0 ? quantityInput : 1,
      useAsCollateral: type === 'collateral',
      ltv: type === 'collateral' ? rawAsset.ltv : 0,
      liquidationThreshold: type === 'collateral' ? rawAsset.liquidationThreshold : 0,
    };

    onAddAsset(newAsset);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-asset-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          aria-label="Close add asset dialog"
          className="absolute top-4 right-4 text-gray-400 hover:text-[var(--text-primary)] p-1"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 id="add-asset-title" className="text-lg font-bold text-gray-100 mb-1">
          Add {type === 'collateral' ? 'Collateral' : 'Debt'} Asset
        </h3>
        <p className="text-xs text-gray-400 mb-5">
          Select an asset from the Aave v3 supported markets.
        </p>

        {/* Quantity Input */}
        <div className="mb-5">
          <label className="block text-xs font-bold text-gray-400 uppercase mb-2">
            Initial Quantity
          </label>
          <input
            type="number"
            step="0.01"
            value={quantityInput}
            onChange={(e) => setQuantityInput(parseFloat(e.target.value) || 0)}
            className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl px-4 py-2.5 text-sm font-mono text-gray-100 outline-none focus:border-purple-500"
          />
        </div>

        {/* Assets List */}
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {filteredAssets.map((asset) => (
            <button
              key={asset.id || asset.symbol}
              onClick={() => handleSelect(asset)}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-[#12111d] hover:bg-purple-900/20 border border-[var(--border-color)] hover:border-purple-500/40 transition group text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-purple-600/20 text-purple-300 flex items-center justify-center font-bold text-xs">
                  {asset.symbol.slice(0, 3)}
                </div>
                <div>
                  <span className="font-bold text-xs text-gray-200 group-hover:text-purple-300 block">
                    {asset.symbol}
                  </span>
                  <span className="text-[10px] text-gray-400">
                    {asset.name}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-mono font-bold text-gray-200 block">
                  ${asset.marketPrice.toLocaleString()}
                </span>
                <span className="text-[10px] text-emerald-400">
                  {asset.apy}% APY
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
