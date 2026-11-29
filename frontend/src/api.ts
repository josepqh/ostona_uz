/** Thin JSON client for the Django API (proxied at /api in dev, same origin in production). */
import { useUi } from './store'

export interface ApiError {
  code: string
  detail: string
  fields: Record<string, unknown>
}

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: ApiError }

export async function apiPost<T>(path: string, body: unknown, opts: { idempotencyKey?: string; timeoutMs?: number } = {}): Promise<ApiResult<T>> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 15000)
  try {
    const res = await fetch(`/api/v1/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': useUi.getState().lang,
        ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      credentials: 'same-origin',
    })
    const json = await res.json().catch(() => null)
    if (res.ok) return { ok: true, status: res.status, data: json as T }
    return { ok: false, status: res.status, error: json ?? { code: 'server_error', detail: res.statusText, fields: {} } }
  } catch {
    return { ok: false, status: 0, error: { code: 'network', detail: 'Network error', fields: {} } }
  } finally {
    window.clearTimeout(timer)
  }
}

export class HttpError extends Error {
  status: number
  body: ApiError
  constructor(status: number, body: ApiError) {
    super(body.detail || `HTTP ${status}`)
    this.status = status
    this.body = body
  }
}

/** GET for TanStack Query: resolves with data or throws HttpError (status 0 = network). */
export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/v1/${path}`, { headers: { Accept: 'application/json' }, signal })
  } catch {
    throw new HttpError(0, { code: 'network', detail: 'Network error', fields: {} })
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new HttpError(res.status, json ?? { code: 'server_error', detail: res.statusText, fields: {} })
  return json as T
}

/** Idempotency keys let a retried checkout return the original order instead of a duplicate. */
export const newIdempotencyKey = () => crypto.randomUUID()

export interface OrderOut {
  number: string
  total: number
  address: Record<string, string>
  delivery_method: 'courier' | 'regional' | 'pickup'
  payment_method: 'cash' | 'card'
}
