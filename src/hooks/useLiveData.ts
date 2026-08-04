import { useCallback, useEffect, useRef, useState } from 'react';
import { NetworkId } from '../types';
import { EMPTY_SNAPSHOT, LiveSnapshot, getLiveSnapshot } from '../services/marketData';
import { clearHttpCache } from '../services/http';

export interface UseLiveData {
  snapshot: LiveSnapshot;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refresh: () => void;
}

/**
 * Loads live protocol data for the selected chain and keeps it fresh.
 * Auto-refreshes every `refreshMs` (default 60s) and pauses while the tab is hidden.
 */
export function useLiveData(networkId: NetworkId, refreshMs = 60_000): UseLiveData {
  const [snapshot, setSnapshot] = useState<LiveSnapshot>(EMPTY_SNAPSHOT);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const requestId = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const id = ++requestId.current;
      if (mode === 'initial') {
        setSnapshot({ ...EMPTY_SNAPSHOT, fluidVaults: [] });
        setError(null);
        setIsRefreshing(false);
        setIsLoading(true);
      }
      else setIsRefreshing(true);

      try {
        const next = await getLiveSnapshot(networkId);
        if (!mounted.current || id !== requestId.current) return;
        setSnapshot(next);
        setError(next.errors.length ? next.errors.join(' | ') : null);
      } catch (e) {
        if (!mounted.current || id !== requestId.current) return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!mounted.current || id !== requestId.current) return;
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [networkId]
  );

  useEffect(() => {
    load('initial');
  }, [load]);

  useEffect(() => {
    if (!refreshMs) return;
    const tick = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      load('refresh');
    };
    const id = setInterval(tick, refreshMs);
    return () => clearInterval(id);
  }, [load, refreshMs]);

  const refresh = useCallback(() => {
    clearHttpCache();
    load('refresh');
  }, [load]);

  return {
    snapshot,
    isLoading,
    isRefreshing,
    error,
    lastUpdated: snapshot.fetchedAt ? new Date(snapshot.fetchedAt) : null,
    refresh,
  };
}
