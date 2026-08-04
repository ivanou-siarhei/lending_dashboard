import React from 'react';
import { RiskMetrics } from '../types';
import { AlertTriangle, TrendingUp, DollarSign, CreditCard, ShieldCheck } from 'lucide-react';

interface TopKpiRowProps {
  metrics: RiskMetrics;
}

export const TopKpiRow: React.FC<TopKpiRowProps> = ({ metrics }) => {
  const {
    healthFactor,
    totalCollateralUsd,
    totalBorrowedUsd,
    maxBorrowUsd,
    availableToBorrowUsd,
    netWorthUsd,
    debtRatioPercent,
  } = metrics;

  // Health Factor Color & Badge Logic (Strictly discrete solid colors for risk zones)
  let hfColor = '#22c55e'; // Solid Green for HF >= 1.50
  let hfTextColor = 'text-emerald-400';
  let hfBgPill = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';

  if (healthFactor <= 1.19) {
    hfColor = '#ef4444'; // Solid Red for HF <= 1.19
    hfTextColor = 'text-red-400';
    hfBgPill = 'bg-red-500/20 text-red-400 border-red-500/40';
  } else if (healthFactor <= 1.49) {
    hfColor = '#eab308'; // Solid Yellow for 1.20 <= HF <= 1.49
    hfTextColor = 'text-amber-400';
    hfBgPill = 'bg-amber-500/20 text-amber-400 border-amber-500/40';
  }

  const showWarning = healthFactor <= 1.49;

  // SVG Gauge Calculations for Health Factor
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  // Cap normalized ratio at 2.5 for arc visual representation
  const maxHfVisual = 2.5;
  const normalizedHf = Math.max(0, Math.min(healthFactor, maxHfVisual));
  const strokeDashoffset = circumference - (normalizedHf / maxHfVisual) * circumference;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
      {/* 1. HEALTH FACTOR INDICATOR */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex flex-col items-center justify-between shadow-lg relative overflow-hidden">
        <div className="text-[11px] font-bold text-gray-400 tracking-wider uppercase self-start">
          HEALTH FACTOR
        </div>

        <div className="relative flex items-center justify-center my-1">
          {/* SVG rotated -90 degrees so 0deg starts at 12 o'clock (top center) and fills clockwise */}
          <svg className="w-28 h-28" style={{ transform: 'rotate(-90deg)' }}>
            {/* Background Arc */}
            <circle
              cx="56"
              cy="56"
              r={radius}
              stroke="var(--chart-grid)"
              strokeWidth="7"
              fill="transparent"
            />
            {/* Dynamic Value Arc */}
            <circle
              cx="56"
              cy="56"
              r={radius}
              stroke={hfColor}
              strokeWidth="7"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-500 ease-out"
            />
          </svg>

          {/* Center Value */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className={`text-2xl font-extrabold ${hfTextColor}`}>
              {healthFactor >= 99 ? '∞' : healthFactor.toFixed(2)}
            </span>
          </div>
        </div>

        {/* WARNING Badge ONLY if HF <= 1.49 */}
        {showWarning ? (
          <div
            className={`flex items-center gap-1 px-3 py-1 rounded-full border text-[10px] font-bold tracking-wider uppercase animate-pulse ${hfBgPill}`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>WARNING</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 px-3 py-1 rounded-full border text-[10px] font-bold tracking-wider uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>SAFE HF</span>
          </div>
        )}
      </div>

      {/* 2. TOTAL BORROWED */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex flex-col justify-between shadow-lg">
        <div>
          <div className="text-[11px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            TOTAL BORROWED
          </div>
          <div className="text-2xl font-extrabold text-gray-100 font-mono">
            ${totalBorrowedUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs font-semibold text-gray-400 mt-1">
            DEBT RATIO: <span className="text-purple-400">{debtRatioPercent.toFixed(1)}%</span>
          </div>
        </div>

        <div className="mt-4">
          <div className="w-full bg-gray-800/80 h-2 rounded-full overflow-hidden">
            <div
              className="bg-purple-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, debtRatioPercent)}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* 3. COLLATERAL VALUE */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex flex-col justify-between shadow-lg">
        <div>
          <div className="text-[11px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            COLLATERAL VALUE
          </div>
          <div className="text-2xl font-extrabold text-gray-100 font-mono">
            ${totalCollateralUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs font-semibold text-emerald-400 mt-1 uppercase flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            ACTIVE SUPPLY
          </div>
        </div>

        <div className="mt-4">
          <div className="w-full bg-gray-800/80 h-2 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-300"
              style={{ width: totalCollateralUsd > 0 ? '100%' : '0%' }}
            ></div>
          </div>
        </div>
      </div>

      {/* 4. AVAIL. TO BORROW */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex flex-col justify-between shadow-lg">
        <div>
          <div className="text-[11px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            AVAIL. TO BORROW
          </div>
          <div className="text-2xl font-extrabold text-gray-100 font-mono">
            ${availableToBorrowUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs font-semibold text-gray-400 mt-1 uppercase">
            MAX CREDIT REMAINING
          </div>
        </div>

        <div className="mt-4">
          <div className="w-full bg-gray-800/80 h-2 rounded-full overflow-hidden">
            <div
              className="bg-cyan-500 h-full rounded-full transition-all duration-300"
              style={{
                width: `${maxBorrowUsd > 0 ? (availableToBorrowUsd / maxBorrowUsd) * 100 : 0}%`,
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* 5. NET WORTH */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex flex-col justify-between shadow-lg">
        <div>
          <div className="text-[11px] font-bold text-gray-400 tracking-wider uppercase mb-1">
            NET WORTH
          </div>
          <div className="text-2xl font-extrabold text-gray-100 font-mono">
            ${netWorthUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs font-semibold text-purple-400 mt-1 uppercase">
            TOTAL EQUITY
          </div>
        </div>

        <div className="mt-4">
          <div className="w-full bg-gray-800/80 h-2 rounded-full overflow-hidden">
            <div
              className="bg-indigo-500 h-full rounded-full transition-all duration-300"
              style={{
                width: `${totalCollateralUsd > 0 ? Math.max(0, Math.min(100, (netWorthUsd / totalCollateralUsd) * 100)) : 0}%`,
              }}
            ></div>
          </div>
        </div>
      </div>
    </div>
  );
};
