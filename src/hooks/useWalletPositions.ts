import { useEffect, useRef, useState } from 'react';
import { NetworkId } from '../types';
import { ResolvedPosition, getWalletPositions, isValidAddress } from '../services/marketData';

export interface UseWalletPositions {
  positions: ResolvedPosition[];
  isLoading: boolean;
  error: string | null;
  /** true when the address is well-formed but has no position on this chain */
  isEmpty: boolean;
}

/** Debounced, race-safe wallet lookup. Fires 500ms after typing stops. */
export function useWalletPositions(address: string, networkId: NetworkId): UseWalletPositions {
  const [positions, setPositions] = useState<ResolvedPosition[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    const trimmed = address.trim();

    if (!isValidAddress(trimmed)) {
      setPositions([]);
      setIsLoading(false);
      setError(null);
      setIsEmpty(false);
      return;
    }

    const id = ++reqId.current;
    setIsLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const result = await getWalletPositions(trimmed, networkId);
        if (id !== reqId.current) return; // a newer request won
        setPositions(result.positions);
        setError(result.errors.length ? result.errors.join(' | ') : null);
        setIsEmpty(result.positions.length === 0 && result.errors.length === 0);
      } catch (e) {
        if (id !== reqId.current) return;
        setError(e instanceof Error ? e.message : String(e));
        setPositions([]);
        setIsEmpty(false);
      } finally {
        if (id === reqId.current) setIsLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [address, networkId]);

  return { positions, isLoading, error, isEmpty };
}
