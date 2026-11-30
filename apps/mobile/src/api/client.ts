/**
 * Client HTTP typé. Les erreurs sont classées pour que l'interface explique précisément ce qui
 * se passe (règle produit : distinguer réseau, backend, fournisseur, données en retard).
 */
import type { ApiEnvelope, ApiErrorBody } from '@pf/domain';
import { API_URL } from '@/lib/config';

export type ApiErrorKind =
  | 'offline'
  | 'backend_unreachable'
  | 'provider_unavailable'
  | 'not_in_plan'
  | 'not_found'
  | 'bad_request'
  | 'rate_limited'
  | 'server';

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status: number | null = null,
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let offline = false;
export function setOfflineHint(v: boolean): void {
  offline = v;
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 12_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(
      offline ? 'offline' : 'backend_unreachable',
      offline ? 'Hors connexion' : 'Serveur injoignable',
    );
  }
  if (res.status === 204) return undefined as T;
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // corps vide ou non JSON
  }
  if (!res.ok) {
    const err = (body as ApiErrorBody | null)?.error;
    const kind: ApiErrorKind =
      res.status === 404
        ? 'not_found'
        : res.status === 429
          ? 'rate_limited'
          : err?.code === 'not_in_plan'
            ? 'not_in_plan'
            : res.status === 503 && err?.code === 'provider_unavailable'
              ? 'provider_unavailable'
              : res.status >= 500
                ? 'server'
                : 'bad_request';
    throw new ApiError(
      kind,
      err?.message ?? `HTTP ${res.status}`,
      res.status,
      err?.requestId ?? null,
    );
  }
  return body as T;
}

export const api = {
  get: <T>(path: string) => request<ApiEnvelope<T>>(path),
  raw: request,
};
