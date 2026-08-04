import React, { useState } from 'react';
import { AssetItem, ProtocolConfig, RiskMetrics } from '../types';
import { generateRiskWaterfall, getOptimizationSuggestion } from '../utils/aaveMath';
import { AlertTriangle, Zap, ArrowDownRight, Activity, ShieldAlert, Sparkles, CheckCircle2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface StressTestSidebarProps {
  collateralList: AssetItem[];
  borrowedList: AssetItem[];
  protocolConfig: ProtocolConfig;
  metrics: RiskMetrics;
  stressDropPercent: number;
  onChangeStressDrop: (drop: number) => void;
  onApplyBufferStrategy: (addCollateral: number, repayDebt: number) => void;
  onRecalculateEngine: () => void;
}

export const StressTestSidebar: React.FC<StressTestSidebarProps> = ({
  collateralList,
  borrowedList,
  protocolConfig,
  metrics,
  stressDropPercent,
  onChangeStressDrop,
  onApplyBufferStrategy,
  onRecalculateEngine,
}) => {
  const [appliedBuffer, setAppliedBuffer] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);

  // Waterfall Chart Data
  const waterfallSteps = generateRiskWaterfall(collateralList, borrowedList, protocolConfig);

  // Optimization Suggestion
  const suggestion = getOptimizationSuggestion(collateralList, borrowedList, protocolConfig);

  const handleExecuteBuffer = () => {
    onApplyBufferStrategy(suggestion.suggestedAddCollateral, suggestion.suggestedRepayDebt);
    setAppliedBuffer(true);
    setTimeout(() => setAppliedBuffer(false), 3000);
  };

  const handleRecalculate = () => {
    setIsRecalculating(true);
    onRecalculateEngine();
    setTimeout(() => {
      setIsRecalculating(false);
    }, 800);
  };

  return (
    <aside className="w-full lg:w-96 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-5 shadow-xl flex flex-col justify-between shrink-0">
      <div className="space-y-5">
        {/* Sidebar Header */}
        <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-3">
          <div className="p-2 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30">
            <Zap className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-gray-100 uppercase tracking-wider">
            Liquidation Scenario
          </h2>
        </div>

        {/* 1. Liquidation Price & Percentage Drop */}
        <div className="bg-[#12111d] border border-red-900/30 rounded-xl p-4 relative overflow-hidden">
          <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            LIQUIDATION PRICE ({metrics.mainCollateralSymbol})
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-[var(--text-primary)] font-mono">
              ${metrics.liquidationPriceMainAsset.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={`text-xs font-bold px-2 py-1 rounded-md border flex items-center gap-1 ${
                metrics.liquidationDropRequiredPercent >= -15
                  ? 'bg-red-500/20 text-red-400 border-red-500/40'
                  : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
              }`}
            >
              <ArrowDownRight className="w-3 h-3" />
              {metrics.liquidationDropRequiredPercent.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* 2. Critical Drop Warning Card */}
        <div className="bg-red-950/30 border border-red-800/40 rounded-xl p-3.5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-xs font-bold text-amber-300">
              Critical Drop Warning
            </h4>
            <p className="text-[11px] text-gray-300 mt-0.5 leading-relaxed">
              A {Math.abs(metrics.liquidationDropRequiredPercent).toFixed(1)}% decrease in{' '}
              {metrics.mainCollateralSymbol} price triggers full liquidation.
            </p>
          </div>
        </div>

        {/* 3. Interactive Simulated Price Drop Slider */}
        <div className="bg-[#12111d] border border-[var(--border-color)] rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs font-bold text-gray-300 mb-2">
            <span className="uppercase tracking-wider">SIMULATED PRICE DROP</span>
            <span className="text-red-400 font-mono font-extrabold">
              {stressDropPercent}%
            </span>
          </div>

          <input
            type="range"
            min="-50"
            max="0"
            step="1"
            value={stressDropPercent}
            onChange={(e) => onChangeStressDrop(parseFloat(e.target.value))}
            className="w-full my-2"
          />

          <div className="flex justify-between text-[10px] font-bold text-gray-500 uppercase mt-1">
            <span>CRASH (-50%)</span>
            <span>CURRENT (0%)</span>
          </div>
        </div>

        {/* 4. Risk Waterfall Chart */}
        <div className="bg-[#12111d] border border-[var(--border-color)] rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              RISK WATERFALL (HF)
            </span>
            <span className="text-[10px] text-gray-400">Stress Telemetry</span>
          </div>

          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={waterfallSteps} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 9 }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-secondary)', fontSize: 9 }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                  tickLine={false}
                  domain={[0, 'dataMax + 0.5']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-color)',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: 'var(--text-primary)',
                  }}
                  formatter={(val: any) => [`HF: ${val}`, 'Health Factor']}
                />
                <Bar dataKey="healthFactor" radius={[4, 4, 0, 0]}>
                  {waterfallSteps.map((entry, index) => {
                    let fill = '#22c55e'; // Green
                    if (entry.healthFactor <= 1.0) {
                      fill = '#991b1b'; // Dark Red
                    } else if (entry.healthFactor <= 1.19) {
                      fill = '#ef4444'; // Red
                    } else if (entry.healthFactor <= 1.49) {
                      fill = '#eab308'; // Yellow
                    }
                    return <Cell key={`cell-${index}`} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Optimization Suggestions Card */}
        <div className="bg-purple-950/20 border border-purple-800/30 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-purple-300 font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span>{suggestion.title}</span>
          </div>

          <p className="text-xs text-gray-300 leading-relaxed">
            {suggestion.text}
          </p>

          <button
            onClick={handleExecuteBuffer}
            disabled={appliedBuffer}
            className={`w-full mt-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
              appliedBuffer
                ? 'bg-emerald-600/30 text-emerald-300 border-emerald-500/40'
                : 'bg-purple-600/20 hover:bg-purple-600/30 text-purple-200 border-purple-500/40'
            }`}
          >
            {appliedBuffer ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Buffer Applied!</span>
              </>
            ) : (
              <span>Execute Buffer Strategy</span>
            )}
          </button>
        </div>
      </div>

      {/* 6. Main Call-to-action Button */}
      <div className="mt-6 pt-4 border-t border-[var(--border-color)]">
        <button
          onClick={handleRecalculate}
          disabled={isRecalculating}
          className={`w-full py-4 px-4 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-500 to-purple-600 hover:from-purple-600 hover:to-indigo-600 text-white font-extrabold text-sm uppercase tracking-wider shadow-lg shadow-purple-900/40 transition-all flex items-center justify-center gap-2 ${
            isRecalculating ? 'opacity-80 scale-[0.99]' : 'hover:scale-[1.01]'
          }`}
        >
          <Zap className={`w-5 h-5 ${isRecalculating ? 'animate-spin' : ''}`} />
          <span>
            {isRecalculating ? 'Recalculating...' : 'RECALCULATE RISK ENGINE'}
          </span>
        </button>
      </div>
    </aside>
  );
};
