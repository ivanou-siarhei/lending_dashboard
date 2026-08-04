/**
 * Tiny fetch wrapper: timeout + retry/backoff + in-memory TTL cache + request dedupe.
 * No extra dependencies.
 */

type CacheEntry = { at: number; data: unknown };

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();
let cacheGeneration = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface FetchOpts {
  /** How long a successful response stays fresh. Default 60s. */
  ttlMs?: number;
  /** Abort after this. Default 12s. */
  timeoutMs?: number;
  /** Extra attempts after the first one. Default 2. */
  retries?: number;
  init?: RequestInit;
}

export function clearHttpCache(): void {
  cache.clear();
  inflight.clear();
  cacheGeneration++;
}

const normaliseHeaders = (headers?: HeadersInit): string => {
  if (!headers) return '';
  return JSON.stringify(Array.from(new Headers(headers).entries()).sort(([a], [b]) => a.localeCompare(b)));
};

export async function fetchJson<T>(url: string, opts: FetchOpts = {}): Promise<T> {
  const { ttlMs = 60_000, timeoutMs = 12_000, retries = 2, init } = opts;
  const method = (init?.method || 'GET').toUpperCase();
  const key = [method, url, normaliseHeaders(init?.headers), init?.body ? String(init.body) : ''].join('::');
  const generation = cacheGeneration;

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;

  const running = inflight.get(key);
  if (running) return running as Promise<T>;

  const run = (async () => {
    let lastErr: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          ...init,
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
        });
        if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + res.statusText + ' @ ' + url);
        const json = (await res.json()) as T;
        if (generation === cacheGeneration) cache.set(key, { at: Date.now(), data: json });
        return json;
      } catch (e) {
        lastErr = e;
        if (attempt < retries) await sleep(400 * Math.pow(2, attempt));
      } finally {
        clearTimeout(timer);
      }
    }

    // Serve stale data rather than blowing up the dashboard.
    if (hit) return hit.data as T;
    throw lastErr instanceof Error ? lastErr : new Error('Request failed: ' + url);
  })().finally(() => {
    if (inflight.get(key) === run) inflight.delete(key);
  });

  inflight.set(key, run);
  return run as Promise<T>;
}

export async function gql<T>(
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
  opts: FetchOpts = {}
): Promise<T> {
  const body = JSON.stringify({ query, variables });
  const res = await fetchJson<{ data?: T; errors?: Array<{ message: string }> }>(endpoint, {
    ...opts,
    init: { ...(opts.init || {}), method: 'POST', body },
  });
  if (res.errors?.length) throw new Error('GraphQL: ' + res.errors.map((e) => e.message).join('; '));
  if (!res.data) throw new Error('GraphQL: empty response from ' + endpoint);
  return res.data;
}
