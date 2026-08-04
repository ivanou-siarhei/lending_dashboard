import React from 'react';
import { AlertTriangle, Database, Loader2, RefreshCw } from 'lucide-react';
import { LiveSnapshot } from '../services/marketData';

interface LiveDataBadgeProps {
  snapshot: LiveSnapshot;
  isLoading: boolean;
  isRefreshing: boolean;
  lastUpdated: Date | null;
  error: string | null;
  onRefresh: () => void;
}

export const LiveDataBadge: React.FC<LiveDataBadgeProps> = ({
  snapshot,
  isLoading,
  isRefreshing,
  lastUpdated,
  error,
  onRefresh,
}) => {
  const entries = Object.entries(snapshot.sourceInfo) as Array<
    [keyof LiveSnapshot['sourceInfo'], LiveSnapshot['sourceInfo'][keyof LiveSnapshot['sourceInfo']]]
  >;
  const degradedCount = entries.filter(([, info]) => info.status === 'fallback' || info.status === 'error').length;
  const staleCount = entries.filter(([, info]) => info.status === 'stale').length;
  const status = degradedCount
    ? 'Partial data'
    : staleCount
      ? 'Cached data'
      : 'Live data';
  const sourceSummary = entries
    .map(([name, info]) => {
      const age = info.ageSeconds > 0 ? ` ${Math.max(1, Math.round(info.ageSeconds / 60))}m` : '';
      return `${name}: ${info.status}${age}`;
    })
    .join(' | ');

  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-xs">
      <div className="flex min-w-0 items-center gap-2">
        {error ? (
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
        ) : (
          <Database className="h-4 w-4 shrink-0 text-emerald-400" />
        )}
        <span className="font-semibold text-gray-200" title={sourceSummary}>
          {isLoading ? 'Loading data' : status}
        </span>
        {lastUpdated && (
          <span className="truncate text-gray-500">
            Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        <span className="hidden truncate text-gray-400 lg:inline" title={sourceSummary}>
          Morpho: {snapshot.sourceInfo.morpho.status}
          {snapshot.sourceInfo.morpho.ageSeconds > 0
            ? ` (${Math.max(1, Math.round(snapshot.sourceInfo.morpho.ageSeconds / 60))}m old)`
            : ''}
        </span>
        {error && <span className="hidden truncate text-amber-300 xl:inline" title={error}>{error}</span>}
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoading || isRefreshing}
        className="flex shrink-0 items-center gap-1.5 rounded-lg border border-purple-500/30 px-2.5 py-1.5 font-semibold text-purple-300 transition hover:bg-purple-500/10 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isRefreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
        Refresh
      </button>
    </div>
  );
};
