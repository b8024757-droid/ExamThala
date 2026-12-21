import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/services/apiClient';

export interface AsyncResourceState<T> {
  data: T | null;
  isLoading: boolean;
  error: ApiError | Error | null;
  reload: () => void;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

/**
 * Loads an async resource with AbortController cancellation on dep/route change,
 * ignores aborted/stale responses, and exposes manual reload with cache bypass.
 */
export function useAsyncResource<T>(
  loader: (signal: AbortSignal, bypassCache: boolean) => Promise<T>,
  deps: readonly unknown[],
  options: { enabled?: boolean } = {}
): AsyncResourceState<T> {
  const enabled = options.enabled ?? true;
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const bypassRef = useRef(false);

  const reload = useCallback(() => {
    bypassRef.current = true;
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const bypassCache = bypassRef.current;
    bypassRef.current = false;

    setIsLoading(true);
    setError(null);

    loader(controller.signal, bypassCache)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.isAborted) return;
        setError(err instanceof Error ? err : new Error('Failed to load data.'));
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reloadTick, ...deps]);

  return { data, isLoading, error, reload, setData };
}
