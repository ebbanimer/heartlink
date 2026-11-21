import type { SpaceState } from './types';
export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function request<T = SpaceState>(
  path: string,
  token: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/' + path, {
      method,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new RequestError(
      'Cannot connect. Check your internet connection and try again.',
      0,
    );
  }
  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new RequestError(
      'The shared service is not set up at this address yet.',
      503,
    );
  }
  if (!response.ok)
    throw new RequestError(data.error ?? 'Please try again.', response.status);
  return data;
}
const AUTH = 'hartlink-live-access-v1',
  CACHE = 'hartlink-live-cache-v1';
export function readToken() {
  try {
    return localStorage.getItem(AUTH) ?? '';
  } catch {
    return '';
  }
}
export function storeToken(token: string) {
  localStorage.setItem(AUTH, token);
}
export function clearToken() {
  localStorage.removeItem(AUTH);
  localStorage.removeItem(CACHE);
  localStorage.removeItem('hartlink-live-invite');
}
export function cacheState(token: string, state: SpaceState) {
  try {
    localStorage.setItem(CACHE, JSON.stringify({ token, state }));
  } catch {}
}
export function readCache(token: string): SpaceState | null {
  try {
    const cache = JSON.parse(localStorage.getItem(CACHE) ?? 'null');
    return cache?.token === token ? cache.state : null;
  } catch {
    return null;
  }
}
