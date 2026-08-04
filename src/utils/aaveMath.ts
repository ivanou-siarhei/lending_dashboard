import { AssetItem, ProtocolConfig, RiskMetrics, RiskWaterfallStep } from '../types';

export function calculateMetrics(
  collateral: AssetItem[],
  borrowed: AssetItem[],
  protocol: ProtocolConfig,
  stressDropPercent: number = 0 // 0 to -50
): RiskMetrics {
  let totalCollateralUsd = 0;
  let totalLiquidationThresholdValue = 0;
  let maxBorrowUsd = 0;

  // Primary active collateral asset for liquidation price calculation
  let mainCollateral: AssetItem | null = null;
  let mainCollateralValue = 0;

  collateral.forEach((asset) => {
    if (!asset.useAsCollateral) return;

    // Apply global stress drop to non-pegged collateral
    const dropFactor = asset.isPegged ? 1 : 1 + stressDropPercent / 100;
    const effectivePrice = Math.max(0.001, asset.simulatedPrice * dropFactor);
    const assetUsd = asset.quantity * effectivePrice;

    const adjustedLtv = Math.min(0.98, asset.ltv * protocol.defaultLtvMultiplier);
    const adjustedLt = Math.min(0.99, asset.liquidationThreshold * protocol.defaultLtMultiplier);

    totalCollateralUsd += assetUsd;
    maxBorrowUsd += assetUsd * adjustedLtv;
    totalLiquidationThresholdValue += assetUsd * adjustedLt;

    if (!mainCollateral || assetUsd > mainCollateralValue) {
      mainCollateral = asset;
      mainCollateralValue = assetUsd;
    }
  });

  let totalBorrowedUsd = 0;
  borrowed.forEach((asset) => {
    const assetUsd = asset.quantity * asset.simulatedPrice;
    totalBorrowedUsd += assetUsd;
  });

  const healthFactor =
    totalBorrowedUsd > 0
      ? totalLiquidationThresholdValue / totalBorrowedUsd
      : 999.0;

  const availableToBorrowUsd = Math.max(0, maxBorrowUsd - totalBorrowedUsd);
  const netWorthUsd = totalCollateralUsd - totalBorrowedUsd;
  const debtRatioPercent =
    totalCollateralUsd > 0 ? (totalBorrowedUsd / totalCollateralUsd) * 100 : 0;
  const weightedLiquidationThreshold =
    totalCollateralUsd > 0
      ? totalLiquidationThresholdValue / totalCollateralUsd
      : 0;

  // Calculate liquidation price for the main collateral asset
  let liquidationPriceMainAsset = 0;
  let liquidationDropRequiredPercent = 0;
  let mainCollateralSymbol = mainCollateral?.symbol || 'Collateral';

  if (mainCollateral && totalBorrowedUsd > 0) {
    const asset = mainCollateral as AssetItem;
    const adjustedLt = Math.min(0.99, asset.liquidationThreshold * protocol.defaultLtMultiplier);
    
    // Other collateral LT value
    let otherLtUsd = 0;
    collateral.forEach((other) => {
      if (other.id !== asset.id && other.useAsCollateral) {
        const dropFactor = other.isPegged ? 1 : 1 + stressDropPercent / 100;
        const effPrice = Math.max(0.001, other.simulatedPrice * dropFactor);
        const adjLt = Math.min(0.99, other.liquidationThreshold * protocol.defaultLtMultiplier);
        otherLtUsd += other.quantity * effPrice * adjLt;
      }
    });

    const neededLtFromMain = Math.max(0, totalBorrowedUsd - otherLtUsd);
    if (asset.quantity > 0 && adjustedLt > 0) {
      liquidationPriceMainAsset = neededLtFromMain / (asset.quantity * adjustedLt);
      
      const currentSimPrice = asset.simulatedPrice;
      if (currentSimPrice > 0) {
        liquidationDropRequiredPercent =
          ((liquidationPriceMainAsset - currentSimPrice) / currentSimPrice) * 100;
      }
    }
  }

  let status: 'safe' | 'warning' | 'danger' = 'safe';
  if (healthFactor <= 1.19) {
    status = 'danger';
  } else if (healthFactor <= 1.49) {
    status = 'warning';
  }

  return {
    healthFactor: Number(healthFactor.toFixed(2)),
    totalCollateralUsd: Number(totalCollateralUsd.toFixed(2)),
    totalBorrowedUsd: Number(totalBorrowedUsd.toFixed(2)),
    maxBorrowUsd: Number(maxBorrowUsd.toFixed(2)),
    availableToBorrowUsd: Number(availableToBorrowUsd.toFixed(2)),
    netWorthUsd: Number(netWorthUsd.toFixed(2)),
    debtRatioPercent: Number(debtRatioPercent.toFixed(1)),
    weightedLiquidationThreshold: Number((weightedLiquidationThreshold * 100).toFixed(1)),
    liquidationPriceMainAsset: Number(liquidationPriceMainAsset.toFixed(2)),
    liquidationDropRequiredPercent: Number(liquidationDropRequiredPercent.toFixed(1)),
    mainCollateralSymbol,
    status,
  };
}

export function generateRiskWaterfall(
  collateral: AssetItem[],
  borrowed: AssetItem[],
  protocol: ProtocolConfig
): RiskWaterfallStep[] {
  const steps = [
    { label: 'Current (0%)', dropPercent: 0 },
    { label: '-10%', dropPercent: -10 },
    { label: '-20%', dropPercent: -20 },
    { label: '-30%', dropPercent: -30 },
    { label: '-40%', dropPercent: -40 },
    { label: '-50% Crash', dropPercent: -50 },
  ];

  return steps.map((step) => {
    const metrics = calculateMetrics(collateral, borrowed, protocol, step.dropPercent);
    return {
      label: step.label,
      dropPercent: step.dropPercent,
      healthFactor: metrics.healthFactor,
      collateralUsd: metrics.totalCollateralUsd,
      debtUsd: metrics.totalBorrowedUsd,
      status: metrics.status,
    };
  });
}

export function getOptimizationSuggestion(
  collateral: AssetItem[],
  borrowed: AssetItem[],
  protocol: ProtocolConfig
) {
  const currentMetrics = calculateMetrics(collateral, borrowed, protocol, 0);

  if (currentMetrics.healthFactor >= 1.6) {
    return {
      title: 'OPTIMAL POSITION BUFFER',
      text: 'Your position holds a healthy risk buffer above 1.60 HF. No immediate rebalancing required.',
      actionType: 'maintain',
      suggestedAddCollateral: 0,
      suggestedRepayDebt: 0,
      targetHf: currentMetrics.healthFactor,
    };
  }

  // Calculate how much to supply or repay to reach HF ~ 1.45 - 1.50
  const mainCol = collateral.find((c) => c.useAsCollateral) || collateral[0];
  const targetHf = 1.42;

  let suggestedAddCollateral = 0;
  let suggestedRepayDebt = 0;

  if (mainCol && mainCol.simulatedPrice > 0) {
    const adjLt = Math.min(0.99, mainCol.liquidationThreshold * protocol.defaultLtMultiplier);
    // Needed LT Value = targetHf * totalBorrowedUsd
    const neededLtValue = targetHf * currentMetrics.totalBorrowedUsd;
    const currentLtValue = currentMetrics.totalCollateralUsd * (currentMetrics.weightedLiquidationThreshold / 100);
    const deficitLtValue = Math.max(0, neededLtValue - currentLtValue);

    suggestedAddCollateral = Number((deficitLtValue / (mainCol.simulatedPrice * adjLt)).toFixed(2));
    suggestedRepayDebt = Number(Math.min(currentMetrics.totalBorrowedUsd, (currentMetrics.totalBorrowedUsd - (currentLtValue / targetHf))).toFixed(0));
  }

  const hasSuggestion = suggestedAddCollateral > 0 || suggestedRepayDebt > 0;

  return {
    title: 'OPTIMIZATION SUGGESTION',
    text: hasSuggestion
      ? `Increasing supply by ${suggestedAddCollateral} ${mainCol?.symbol || 'collateral'} or repaying $${suggestedRepayDebt.toLocaleString()} of debt would increase Health Factor to ${targetHf.toFixed(2)}.`
      : 'A buffer recommendation cannot be calculated from the current position inputs.',
    actionType: hasSuggestion ? 'buffer' : 'maintain',
    suggestedAddCollateral,
    suggestedRepayDebt,
    targetHf,
  };
}
