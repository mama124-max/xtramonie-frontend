// The one place that talks to the Xtramonie server. Every request goes through api() below.
// Server guide: https://github.com/umarmusisi/xtramonie-api/blob/main/docs/FRONTEND_GUIDE.md

/** Where the server lives. To use another server, create a file `.env.local` with VITE_API_URL=... */
export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) || 'https://xtramonie-api.onrender.com/api/v1').replace(/\/$/, '');
const HEALTH_URL = API_URL.replace(/\/api\/v1$/, '') + '/health';

/** The server counts money in kobo (₦1 = 100 kobo). The app shows naira. */
export const toKobo = (naira: number) => Math.round(naira * 100);
export const fromKobo = (kobo: number) => kobo / 100;

/** The login token, kept in the browser so a page refresh doesn't log you out. */
const TOKEN_KEY = 'xtramonie-token';
export const token = {
  get: (): string | null => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } },
};

/** An error the screens can show as it is: `message` is already written for the user. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Called when the server says the login has expired (401), so the app can send the person to log in. */
let onUnauthorized: (() => void) | null = null;
export const setOnUnauthorized = (fn: () => void) => { onUnauthorized = fn; };

/** One new key per user action. Sent with deposits and withdrawals so a retry can never charge twice. */
export const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Idempotency-Key for deposits and withdrawals. */
  key?: string;
  timeoutMs?: number;
  /** A 401 here means a wrong PIN, not an expired login: don't log the person out. */
  keepSession?: boolean;
}

/**
 * Call the server. Returns the JSON reply, or throws an ApiError with a message for the user.
 * The free server sleeps when nobody uses it, so the first call can take up to a minute: hence the long timeout.
 */
export async function api<T>(path: string, { method = 'GET', body, key, timeoutMs = 90_000, keepSession = false }: Options = {}): Promise<T> {
  const t = token.get();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(t ? { Authorization: `Bearer ${t}` } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, ctrl.signal.aborted
      ? 'The server is taking too long to answer. Please try again.'
      : "Can't reach the server. Check your internet connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return null as T;
  const text = await res.text();
  let data: { error?: string; details?: string[] } | null = null;
  let isJson = true;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; isJson = false; } // the rate-limit 429 reply is plain text

  if (res.status === 401 && t && !keepSession && !path.startsWith('/auth/')) {
    token.clear();
    onUnauthorized?.();
    throw new ApiError(401, 'For your safety you were logged out. Please log in again.');
  }
  if (!res.ok) {
    const message = res.status >= 500
      ? 'Something went wrong on our side. Please try again.'
      : res.status === 429
        ? (isJson && data?.error ? data.error : 'Too many tries. Please wait a few minutes and try again.')
        : data?.details?.[0] ?? data?.error ?? 'Something went wrong. Please try again.';
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/** Wake the server up (it sleeps after 15 minutes without use). Resolves true when it answers. */
export async function wakeServer(timeoutMs = 90_000): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try { return (await fetch(HEALTH_URL, { signal: ctrl.signal })).ok; } catch { return false; } finally { clearTimeout(timer); }
}
