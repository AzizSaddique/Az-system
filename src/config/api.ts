export interface ResolveApiUrlInput {
  isProd: boolean;
  rawViteApiUrl?: string;
  browserHostname?: string;
}

const PRODUCTION_FALLBACK_API_URL = 'https://az-system.onrender.com';

export function isLocalDevHostname(hostname?: string): boolean {
  if (!hostname) return false;
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h.endsWith('.local')
  ) {
    return true;
  }
  // Private RFC1918 LAN addresses used by `vite --host`
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function isLocalTargetUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return isLocalDevHostname(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Resolves the backend API base URL safely across Vite dev, local preview, and
 * Vercel production. Prevents a production VITE_API_URL (e.g. Render) left in a
 * local `.env` file from hijacking localhost requests away from the local server.
 */
export function resolveApiBaseUrl({
  isProd,
  rawViteApiUrl,
  browserHostname,
}: ResolveApiUrlInput): string {
  const cleaned = (rawViteApiUrl || '').trim().replace(/\/$/, '');
  const onLocalHost = isLocalDevHostname(browserHostname);

  if (onLocalHost) {
    // When running locally on Vite dev or `vite preview`, never send API traffic to a
    // remote production host (e.g. onrender.com); route via Vite's `/api` proxy ("")
    // or an explicitly configured local port matching the current hostname.
    if (!cleaned || !isLocalTargetUrl(cleaned)) {
      return '';
    }
    try {
      const targetHost = new URL(cleaned).hostname.toLowerCase();
      if (browserHostname && targetHost !== browserHostname.toLowerCase()) {
        // e.g. viewing via 127.0.0.1:3000 or LAN IP while VITE_API_URL says localhost:5000 -> use Vite `/api` proxy
        return '';
      }
    } catch {
      return '';
    }
    return cleaned;
  }

  const fallback = isProd ? PRODUCTION_FALLBACK_API_URL : '';
  return (cleaned || fallback).replace(/\/$/, '');
}

export const API_URL = resolveApiBaseUrl({
  isProd: Boolean(import.meta.env?.PROD),
  rawViteApiUrl: import.meta.env?.VITE_API_URL,
  browserHostname: typeof window !== 'undefined' ? window.location.hostname : undefined,
});
