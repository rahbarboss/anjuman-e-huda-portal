import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type SupabaseConfigSource = 'env' | 'runtime' | 'localStorage' | 'none';

const isValidSupabaseUrl = (url: string): boolean => {
  if (!url) return false;
  if (url === 'https://your-project-id.supabase.co' || url.includes('your-project-id')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

// Read Vite environment variables or localStorage credentials
const getStoredUrl = () => {
  try {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('anjuman_supabase_url') || '').trim();
    }
  } catch {}
  return '';
};

const getStoredKey = () => {
  try {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('anjuman_supabase_key') || '').trim();
    }
  } catch {}
  return '';
};

const envUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim();
const envKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();
const storedUrl = getStoredUrl();
const storedKey = getStoredKey();

const useEnv = isValidSupabaseUrl(envUrl) && Boolean(envKey);
const useStored = !useEnv && isValidSupabaseUrl(storedUrl) && Boolean(storedKey);

let activeUrl = useEnv ? envUrl : useStored ? storedUrl : '';
let activeKey = useEnv ? envKey : useStored ? storedKey : '';
let configSource: SupabaseConfigSource = useEnv ? 'env' : useStored ? 'localStorage' : 'none';

const createSupabaseClient = (url: string, key: string): SupabaseClient | null => {
  try {
    if (!isValidSupabaseUrl(url) || !key) return null;
    return createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  } catch (err) {
    console.warn('[Supabase] Client initialization failed:', err);
    return null;
  }
};

// Initialize Supabase client safely if configured, otherwise provide null (live binding updated by runtime init)
export let supabase: SupabaseClient | null =
  activeUrl && activeKey ? createSupabaseClient(activeUrl, activeKey) : null;

export let isSupabaseConfigured = Boolean(supabase);

const configuredListeners = new Set<() => void>();
let runtimeInitPromise: Promise<boolean> | null = null;

/**
 * Subscribe to runtime Supabase activation (fires when /api/public-config provides credentials).
 */
export function onSupabaseConfigured(listener: () => void): () => void {
  configuredListeners.add(listener);
  return () => {
    configuredListeners.delete(listener);
  };
}

/**
 * Expose transparent connection diagnostics (no keys leaked).
 */
export function getSupabaseStatus(): {
  configured: boolean;
  source: SupabaseConfigSource;
  urlPreview: string;
} {
  let urlPreview = '';
  try {
    if (activeUrl) {
      urlPreview = new URL(activeUrl).host;
    }
  } catch {
    urlPreview = activeUrl.slice(0, 32);
  }
  return {
    configured: isSupabaseConfigured,
    source: configSource,
    urlPreview,
  };
}

/**
 * Fallback runtime initialization for deployed environments where Supabase URL/anon key
 * are provided as server environment variables instead of Vite build-time env vars.
 */
export async function initSupabaseFromRuntimeConfig(): Promise<boolean> {
  if (isSupabaseConfigured && supabase) return true;
  if (typeof window === 'undefined') return false;

  if (!runtimeInitPromise) {
    runtimeInitPromise = (async () => {
      try {
        const res = await fetch('/api/public-config', { cache: 'no-store' });
        if (!res.ok) return false;
        const cfg = await res.json();
        const runtimeUrl = typeof cfg?.supabaseUrl === 'string' ? cfg.supabaseUrl.trim() : '';
        const runtimeKey = typeof cfg?.supabaseAnonKey === 'string' ? cfg.supabaseAnonKey.trim() : '';

        if (isValidSupabaseUrl(runtimeUrl) && runtimeKey) {
          const client = createSupabaseClient(runtimeUrl, runtimeKey);
          if (client) {
            activeUrl = runtimeUrl;
            activeKey = runtimeKey;
            configSource = 'runtime';
            supabase = client;
            isSupabaseConfigured = true;
            configuredListeners.forEach((cb) => {
              try {
                cb();
              } catch {}
            });
            return true;
          }
        }
      } catch (err) {
        console.warn('[Supabase] Runtime public config fetch skipped:', err);
      }
      return false;
    })();
  }

  return runtimeInitPromise;
}
