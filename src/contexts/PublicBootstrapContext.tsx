import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  PublicAdConfigResponse,
  PublicBootstrapResponse,
  SeoMetadataResponse,
  WebsiteSettingsResponse,
} from '@/types/api';
import { platformApi } from '@/services/platformApi';
import { sanitizePublicWebsiteSettings } from '@/services/platformPolicy';
import { ApiError } from '@/services/apiClient';
import { useTheme } from '@/contexts/ThemeContext';

export type BootstrapStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface PublicBootstrapContextValue {
  status: BootstrapStatus;
  settings: WebsiteSettingsResponse | null;
  adConfig: PublicAdConfigResponse | null;
  seoMetadata: SeoMetadataResponse[];
  error: ApiError | null;
  retry: () => void;
  refreshBootstrap: () => Promise<void>;
}

const PublicBootstrapContext = createContext<PublicBootstrapContextValue | null>(null);

export function PublicBootstrapProvider({ children }: { children: React.ReactNode }) {
  const { applyDefaultPreference } = useTheme();
  const [status, setStatus] = useState<BootstrapStatus>('loading');
  const [data, setData] = useState<PublicBootstrapResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);

  const loadBootstrap = useCallback(async () => {
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setStatus('loading');
    setError(null);

    try {
      const response = await platformApi.getPublicBootstrap(controller.signal);
      if (controller.signal.aborted) return;
      setData(response);
      setStatus('ready');
      if (response.settings?.defaultTheme) {
        applyDefaultPreference(response.settings.defaultTheme);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.isAborted) return;
      const apiErr =
        err instanceof ApiError
          ? err
          : new ApiError({
              message: 'Failed to load public platform configuration.',
              status: 0,
              isNetworkError: true,
              cause: err,
            });
      // Do NOT silently fall back to mock data when the API fails.
      setData(null);
      setError(apiErr);
      setStatus('error');
    }
  }, [applyDefaultPreference]);

  useEffect(() => {
    void loadBootstrap();
    return () => {
      activeControllerRef.current?.abort();
    };
  }, [loadBootstrap]);

  const value = useMemo<PublicBootstrapContextValue>(
    () => ({
      status,
      settings: data?.settings ? sanitizePublicWebsiteSettings(data.settings) : null,
      adConfig: data?.adConfig ?? null,
      seoMetadata: data?.seoMetadata ?? [],
      error,
      retry: () => {
        void loadBootstrap();
      },
      refreshBootstrap: loadBootstrap,
    }),
    [status, data, error, loadBootstrap]
  );

  return (
    <PublicBootstrapContext.Provider value={value}>
      {children}
    </PublicBootstrapContext.Provider>
  );
}

export function usePublicBootstrap(): PublicBootstrapContextValue {
  const ctx = useContext(PublicBootstrapContext);
  if (!ctx) {
    throw new Error('usePublicBootstrap must be used within PublicBootstrapProvider');
  }
  return ctx;
}
