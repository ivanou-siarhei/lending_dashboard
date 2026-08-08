import React, { useEffect, useMemo, useState } from 'react';
import {
  ProtocolId,
  ActiveTab,
  NetworkId,
  AssetItem,
  FluidVault,
  MorphoMarket,
} from './types';
import {
  PROTOCOLS,
  INITIAL_COLLATERAL,
  INITIAL_BORROWED,
} from './constants/protocols';
import { calculateMetrics } from './utils/aaveMath';
import { useLiveData } from './hooks/useLiveData';
import { useWalletPositions } from './hooks/useWalletPositions';
import { getPrices } from './services/prices';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { TopKpiRow } from './components/TopKpiRow';
import { LiveDataBadge } from './components/LiveDataBadge';
import { CollateralAssets } from './components/CollateralAssets';
import { BorrowAssets } from './components/BorrowAssets';
import { FluidVaultSelector } from './components/FluidVaultSelector';
import { MorphoMarketSelector } from './components/MorphoMarketSelector';
import { StressTestSidebar } from './components/StressTestSidebar';
import { MyPositionView } from './components/MyPositionView';
import { CompareView } from './components/CompareView';
import { AddAssetModal } from './components/AddAssetModal';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [selectedProtocol, setSelectedProtocol] = useState<ProtocolId>('aave');
  const [activeTab, setActiveTab] = useState<ActiveTab>('simulate');
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkId>('ethereum');
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(true);

  // ---------------------------------------------------------------------------
  // LIVE DATA: real markets, vaults, rates and prices for the selected chain
  // ---------------------------------------------------------------------------
  const {
    snapshot,
    isLoading: isLoadingMarkets,
    isRefreshing,
    error: marketError,
    lastUpdated,
    refresh,
  } = useLiveData(selectedNetwork);

  const liveFluidVaults = snapshot.fluidVaults;
  const liveMorphoMarkets = snapshot.morphoMarkets;

  const {
    positions,
    isLoading: isLoadingAddress,
    isEmpty: walletHasNoPosition,
    error: positionError,
    crossChainAavePositions,
    crossChainLoading,
  } = useWalletPositions(walletAddress, selectedNetwork);

  const [selectedFluidVaultId, setSelectedFluidVaultId] = useState<string>('');
  const [selectedMorphoMarketId, setSelectedMorphoMarketId] = useState<string>('');

  const [savedMultiCollateral, setSavedMultiCollateral] = useState<AssetItem[]>(INITIAL_COLLATERAL);
  const [savedMultiBorrowed, setSavedMultiBorrowed] = useState<AssetItem[]>(INITIAL_BORROWED);

  const [collateralList, setCollateralList] = useState<AssetItem[]>(INITIAL_COLLATERAL);
  const [borrowedList, setBorrowedList] = useState<AssetItem[]>(INITIAL_BORROWED);

  const [stressDropPercent, setStressDropPercent] = useState<number>(0);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [addAssetType, setAddAssetType] = useState<'collateral' | 'debt'>('collateral');
  const [pendingComparison, setPendingComparison] = useState<{
    protocolId: ProtocolId;
    networkId: NetworkId;
    collateralSymbol: string;
    borrowSymbol: string;
    collateralAmount: number;
    vaultOrMarketId?: string;
  } | null>(null);

  // Keep the selected vault/market valid whenever live data lands or the chain changes
  useEffect(() => {
    if (
      selectedProtocol !== 'fluid' ||
      snapshot.networkId !== selectedNetwork ||
      !liveFluidVaults.length
    ) return;
    const stillThere = liveFluidVaults.some((v) => v.id === selectedFluidVaultId);
    if (stillThere) return;
    const first = liveFluidVaults[0];
    setSelectedFluidVaultId(first.id);
    setCollateralList([{ ...first.collateralAsset }]);
    setBorrowedList([{ ...first.borrowAsset }]);
  }, [liveFluidVaults, selectedProtocol, selectedFluidVaultId, selectedNetwork, snapshot.networkId]);

  useEffect(() => {
    if (
      selectedProtocol !== 'morpho' ||
      snapshot.networkId !== selectedNetwork ||
      !liveMorphoMarkets.length
    ) return;
    const stillThere = liveMorphoMarkets.some((m) => m.id === selectedMorphoMarketId);
    if (stillThere) return;
    const first = liveMorphoMarkets[0];
    setSelectedMorphoMarketId(first.id);
    setCollateralList([{ ...first.collateralAsset }]);
    setBorrowedList([{ ...first.borrowAsset }]);
  }, [liveMorphoMarkets, selectedProtocol, selectedMorphoMarketId, selectedNetwork, snapshot.networkId]);

  // Push fresh spot prices into whatever the user is currently simulating.
  // A price the user typed over by hand is left alone.
  useEffect(() => {
    if (!snapshot.fetchedAt) return;
    const symbols = [...collateralList, ...borrowedList].map((a) => a.symbol);
    if (!symbols.length) return;

    let cancelled = false;
    getPrices(symbols)
      .then((prices) => {
        if (cancelled || !Object.keys(prices).length) return;
        const apply = (list: AssetItem[]): AssetItem[] =>
          list.map((a) => {
            const next = prices[a.symbol.toUpperCase()];
            if (!next) return a;
            const untouched = Math.abs(a.simulatedPrice - a.marketPrice) < 1e-9;
            return { ...a, marketPrice: next, simulatedPrice: untouched ? next : a.simulatedPrice };
          });
        setCollateralList((prev) => apply(prev));
        setBorrowedList((prev) => apply(prev));
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.fetchedAt]);

  // A real wallet position replaces the simulated one as soon as it resolves
  useEffect(() => {
    if (!positions.length) return;
    const preferred = positions.find((p) => p.protocolId === selectedProtocol) || positions[0];
    setCollateralList(preferred.collateral);
    setBorrowedList(preferred.borrowed);
    if (preferred.protocolId !== selectedProtocol) setSelectedProtocol(preferred.protocolId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positions]);

  const handleSelectNetwork = (network: NetworkId) => {
    setSelectedNetwork(network);
    // vault/market re-selection is handled by the effects above once live data lands
  };

  const handleSelectProtocol = (id: ProtocolId) => {
    if (id === selectedProtocol) return;

    if (selectedProtocol !== 'fluid' && selectedProtocol !== 'morpho') {
      setSavedMultiCollateral(collateralList);
      setSavedMultiBorrowed(borrowedList);
    }

    if (id === 'fluid') {
      const active = liveFluidVaults.find((v) => v.id === selectedFluidVaultId) || liveFluidVaults[0];
      if (active) {
        setSelectedFluidVaultId(active.id);
        setCollateralList([{ ...active.collateralAsset }]);
        setBorrowedList([{ ...active.borrowAsset }]);
      }
    } else if (id === 'morpho') {
      const active = liveMorphoMarkets.find((m) => m.id === selectedMorphoMarketId) || liveMorphoMarkets[0];
      if (active) {
        setSelectedMorphoMarketId(active.id);
        setCollateralList([{ ...active.collateralAsset }]);
        setBorrowedList([{ ...active.borrowAsset }]);
      }
    } else {
      setCollateralList(savedMultiCollateral);
      setBorrowedList(savedMultiBorrowed);
    }

    setSelectedProtocol(id);
  };

  const handleSelectFluidVault = (vault: FluidVault) => {
    setSelectedFluidVaultId(vault.id);
    if (selectedProtocol === 'fluid') {
      setCollateralList([{ ...vault.collateralAsset }]);
      setBorrowedList([{ ...vault.borrowAsset }]);
    }
  };

  const handleSelectMorphoMarket = (market: MorphoMarket) => {
    setSelectedMorphoMarketId(market.id);
    if (selectedProtocol === 'morpho') {
      setCollateralList([{ ...market.collateralAsset }]);
      setBorrowedList([{ ...market.borrowAsset }]);
    }
  };

  const currentProtocolConfig = useMemo(
    () => PROTOCOLS.find((p) => p.id === selectedProtocol) || PROTOCOLS[0],
    [selectedProtocol]
  );

  const metrics = useMemo(
    () => calculateMetrics(collateralList, borrowedList, currentProtocolConfig, stressDropPercent),
    [collateralList, borrowedList, currentProtocolConfig, stressDropPercent]
  );

  // The lookup itself is debounced inside useWalletPositions - this only stores the input
  const handleAddressChange = (address: string) => setWalletAddress(address);

  const handleUpdateCollateralQuantity = (id: string, qty: number) =>
    setCollateralList((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: qty } : i)));

  const handleUpdateCollateralPrice = (id: string, price: number) =>
    setCollateralList((prev) => prev.map((i) => (i.id === id ? { ...i, simulatedPrice: price } : i)));

  const handleToggleCollateral = (id: string, useAsCollateral: boolean) =>
    setCollateralList((prev) => prev.map((i) => (i.id === id ? { ...i, useAsCollateral } : i)));

  const handleRemoveCollateral = (id: string) =>
    setCollateralList((prev) => prev.filter((i) => i.id !== id));

  const handleUpdateBorrowedQuantity = (id: string, qty: number) =>
    setBorrowedList((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: qty } : i)));

  const handleUpdateBorrowedPrice = (id: string, price: number) =>
    setBorrowedList((prev) => prev.map((i) => (i.id === id ? { ...i, simulatedPrice: price } : i)));

  const handleRemoveBorrowed = (id: string) =>
    setBorrowedList((prev) => prev.filter((i) => i.id !== id));

  const handleApplyBufferStrategy = (addCollateral: number, repayDebt: number) => {
    if (addCollateral > 0 && collateralList.length > 0) {
      setCollateralList((prev) =>
        prev.map((item, idx) =>
          idx === 0 ? { ...item, quantity: Number((item.quantity + addCollateral).toFixed(4)) } : item
        )
      );
    } else if (repayDebt > 0 && borrowedList.length > 0) {
      setBorrowedList((prev) =>
        prev.map((item, idx) =>
          idx === 0
            ? {
                ...item,
                quantity: Math.max(
                  0,
                  Number((item.quantity - repayDebt / (item.simulatedPrice || 1)).toFixed(2))
                ),
              }
            : item
        )
      );
    }
  };

  const handleAddAsset = (newAsset: AssetItem) => {
    const appendUnique = (prev: AssetItem[]) =>
      prev.some((asset) => asset.symbol.toUpperCase() === newAsset.symbol.toUpperCase())
        ? prev
        : [...prev, newAsset];
    if (addAssetType === 'collateral') setCollateralList(appendUnique);
    else setBorrowedList(appendUnique);
  };

  const handleSimulatePositionFromCompare = (
    protocolId: ProtocolId,
    networkId: NetworkId,
    collateralSymbol: string,
    borrowSymbol: string,
    collateralAmount: number,
    vaultOrMarketId?: string
  ) => {
    if (networkId !== selectedNetwork || snapshot.networkId !== networkId) {
      setPendingComparison({
        protocolId,
        networkId,
        collateralSymbol,
        borrowSymbol,
        collateralAmount,
        vaultOrMarketId,
      });
      setSelectedNetwork(networkId);
      setSelectedProtocol(protocolId);
      setActiveTab('simulate');
      return;
    }

    if (protocolId !== selectedProtocol) handleSelectProtocol(protocolId);

    if (protocolId === 'fluid') {
      const target =
        liveFluidVaults.find((v) => v.id === vaultOrMarketId) ||
        liveFluidVaults.find(
          (v) => v.collateralAsset.symbol.toUpperCase() === collateralSymbol.toUpperCase()
        ) ||
        liveFluidVaults[0];
      if (target) {
        setSelectedFluidVaultId(target.id);
        setCollateralList([{ ...target.collateralAsset, quantity: collateralAmount }]);
        setBorrowedList([{ ...target.borrowAsset }]);
      }
    } else if (protocolId === 'morpho') {
      const target =
        liveMorphoMarkets.find((m) => m.id === vaultOrMarketId) ||
        liveMorphoMarkets.find(
          (m) => m.collateralAsset.symbol.toUpperCase() === collateralSymbol.toUpperCase()
        ) ||
        liveMorphoMarkets[0];
      if (target) {
        setSelectedMorphoMarketId(target.id);
        setCollateralList([{ ...target.collateralAsset, quantity: collateralAmount }]);
        setBorrowedList([{ ...target.borrowAsset }]);
      }
    } else {
      // Aave: build the pair out of the live asset library for this chain
      const col = snapshot.aaveAssets.find(
        (a) => a.symbol.toUpperCase() === collateralSymbol.toUpperCase()
      );
      const bor = snapshot.aaveAssets.find(
        (a) => a.symbol.toUpperCase() === borrowSymbol.toUpperCase()
      );
      if (col && bor) {
        const debtUsd = collateralAmount * col.marketPrice * col.ltv * 0.7;
        setCollateralList([
          { ...col, id: 'aave-col-live', quantity: collateralAmount, useAsCollateral: true },
        ]);
        setBorrowedList([
          {
            ...bor,
            id: 'aave-bor-live',
            quantity: Number((debtUsd / (bor.marketPrice || 1)).toFixed(2)),
            useAsCollateral: false,
            ltv: 0,
            liquidationThreshold: 0,
          },
        ]);
      }
    }

    setActiveTab('simulate');
  };

  useEffect(() => {
    if (!pendingComparison || snapshot.networkId !== pendingComparison.networkId) return;
    const comparison = pendingComparison;
    setPendingComparison(null);
    handleSimulatePositionFromCompare(
      comparison.protocolId,
      comparison.networkId,
      comparison.collateralSymbol,
      comparison.borrowSymbol,
      comparison.collateralAmount,
      comparison.vaultOrMarketId
    );
  }, [pendingComparison, snapshot.networkId]);

  const showOverlay = isLoadingAddress || (isLoadingMarkets && !snapshot.fetchedAt);

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors ${
        isDarkTheme ? 'dark-theme' : 'light-theme'
      }`}
    >
      <Header
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        walletAddress={walletAddress}
        onAddressChange={handleAddressChange}
        onSelectPreset={() => undefined}
        selectedNetwork={selectedNetwork}
        onSelectNetwork={handleSelectNetwork}
        isDarkTheme={isDarkTheme}
        onToggleTheme={() => setIsDarkTheme(!isDarkTheme)}
      />

      <div className="flex-1 flex flex-col md:flex-row">
        <Sidebar selectedProtocol={selectedProtocol} onSelectProtocol={handleSelectProtocol} />

        <main className="flex-1 p-4 md:p-6 overflow-y-auto relative">
          {showOverlay && (
            <div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-xs z-30 flex items-center justify-center">
              <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-6 flex items-center gap-3 shadow-2xl">
                <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
                <span className="text-sm font-semibold text-gray-200">
                  {isLoadingAddress ? 'Reading on-chain position...' : 'Loading live protocol data...'}
                </span>
              </div>
            </div>
          )}

          <LiveDataBadge
            snapshot={snapshot}
            isLoading={isLoadingMarkets}
            isRefreshing={isRefreshing}
            lastUpdated={lastUpdated}
            error={marketError || positionError}
            onRefresh={refresh}
          />

          {walletHasNoPosition && !isLoadingAddress && (
            <div className="mb-4 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
              No open position found for this wallet on {selectedNetwork}. Showing a simulated one.
            </div>
          )}

          {activeTab === 'simulate' && (
            <div>
              <TopKpiRow metrics={metrics} />

              {selectedProtocol === 'fluid' && (
                <FluidVaultSelector
                  selectedVaultId={selectedFluidVaultId}
                  selectedNetwork={selectedNetwork}
                  onSelectVault={handleSelectFluidVault}
                  vaults={liveFluidVaults}
                />
              )}

              {selectedProtocol === 'morpho' && (
                <MorphoMarketSelector
                  selectedMarketId={selectedMorphoMarketId}
                  selectedNetwork={selectedNetwork}
                  onSelectMarket={handleSelectMorphoMarket}
                  markets={liveMorphoMarkets}
                />
              )}

              <div className="flex flex-col lg:flex-row gap-6">
                <div className="flex-1 space-y-6">
                  <CollateralAssets
                    collateralList={collateralList}
                    onUpdateQuantity={handleUpdateCollateralQuantity}
                    onUpdatePrice={handleUpdateCollateralPrice}
                    onToggleCollateral={handleToggleCollateral}
                    onRemoveAsset={handleRemoveCollateral}
                    onOpenAddModal={() => {
                      setAddAssetType('collateral');
                      setIsAddModalOpen(true);
                    }}
                    hideAddButton={selectedProtocol === 'fluid' || selectedProtocol === 'morpho'}
                    isVaultMode={selectedProtocol === 'fluid' || selectedProtocol === 'morpho'}
                  />

                  <BorrowAssets
                    borrowedList={borrowedList}
                    onUpdateQuantity={handleUpdateBorrowedQuantity}
                    onUpdatePrice={handleUpdateBorrowedPrice}
                    onRemoveAsset={handleRemoveBorrowed}
                    onOpenAddModal={() => {
                      setAddAssetType('debt');
                      setIsAddModalOpen(true);
                    }}
                    maxBorrowLimitUsd={metrics.maxBorrowUsd}
                    hideAddButton={selectedProtocol === 'fluid' || selectedProtocol === 'morpho'}
                    isVaultMode={selectedProtocol === 'fluid' || selectedProtocol === 'morpho'}
                  />
                </div>

                <StressTestSidebar
                  collateralList={collateralList}
                  borrowedList={borrowedList}
                  protocolConfig={currentProtocolConfig}
                  metrics={metrics}
                  stressDropPercent={stressDropPercent}
                  onChangeStressDrop={setStressDropPercent}
                  onApplyBufferStrategy={handleApplyBufferStrategy}
                  onRecalculateEngine={refresh}
                />
              </div>
            </div>
          )}

          {activeTab === 'position' && (
            <MyPositionView
              collateralList={collateralList}
              borrowedList={borrowedList}
              metrics={metrics}
              protocolConfig={currentProtocolConfig}
              walletAddress={walletAddress}
              isWalletPosition={positions.length > 0}
              selectedNetwork={selectedNetwork}
              crossChainAavePositions={crossChainAavePositions}
              crossChainLoading={crossChainLoading}
            />
          )}

          {activeTab === 'compare' && (
            <CompareView
              rates={snapshot.rates}
              fluidVaults={liveFluidVaults}
              morphoMarkets={liveMorphoMarkets}
              onSimulatePosition={handleSimulatePositionFromCompare}
            />
          )}
        </main>
      </div>

      <AddAssetModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        type={addAssetType}
        onAddAsset={handleAddAsset}
        assets={snapshot.aaveAssets}
      />
    </div>
  );
}
