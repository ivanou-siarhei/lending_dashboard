import { useEffect, useRef, useState } from 'react';
import { NetworkId } from '../types';
import { ResolvedPosition, getWalletPositions, isValidAddress } from '../services/marketData';

export interface UseWalletPositions {
  positions: ResolvedPosition[];
  isLoading: boolean;
  error: string | null;
  /** true when the address is well-formed but has no position on this chain */
  isEmpty: boolean;
  /** Aave v3 positions found on networks other than the selected one */
  crossChainAavePositions: AaveCrossChainPosition[];
  crossChainLoading: boolean;
}

export interface AaveCrossChainPosition {
  networkId: NetworkId;
  position: ResolvedPosition;
}

const OTHER_NETWORKS = (networkId: NetworkId): NetworkId[] =>
  (['ethereum', 'arbitrum', 'optimism', 'polygon', 'base'] as NetworkId[]).filter((n) => n !== networkId);

/** Debounced, race-safe wallet lookup. Fires 500ms after typing stops. */
export function useWalletPositions(address: string, networkId: NetworkId): UseWalletPositions {
  const [positions, setPositions] = useState<ResolvedPosition[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const [crossChainAavePositions, setCrossChainAavePositions] = useState<AaveCrossChainPosition[]>([]);
  const [crossChainLoading, setCrossChainLoading] = useState(false);
  const reqId = useRef(0);
  const ccReqId = useRef(0);

  useEffect(() => {
    const trimmed = address.trim();

    if (!isValidAddress(trimmed)) {
      setPositions([]);
      setIsLoading(false);
      setError(null);
      setIsEmpty(false);
      setCrossChainAavePositions([]);
      setCrossChainLoading(false);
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

  // Lightweight Aave-only scan of every other supported network for the
  // cross-chain section. Only runs when a valid address is entered.
  useEffect(() => {
    const trimmed = address.trim();
    if (!isValidAddress(trimmed)) return;

    const id = ++ccReqId.current;
    setCrossChainLoading(true);

    const timer = setTimeout(async () => {
      const found: AaveCrossChainPosition[] = [];
      await Promise.all(
        OTHER_NETWORKS(networkId).map(async (net) => {
          try {
            const result = await getWalletPositions(trimmed, net);
            const aave = result.positions.find((p) => p.protocolId === 'aave');
            if (aave) found.push({ networkId: net, position: aave });
          } catch {
            // a dead chain silently yields no cross-chain card
          }
        })
      );
      if (id !== ccReqId.current) return;
      setCrossChainAavePositions(found);
      setCrossChainLoading(false);
    }, 700);

    return () => {
      clearTimeout(timer);
      setCrossChainAavePositions([]);
      setCrossChainLoading(false);
    };
  }, [address, networkId]);

  return { positions, isLoading, error, isEmpty, crossChainAavePositions, crossChainLoading };
}
