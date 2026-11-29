import { useEffect } from 'react'

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} — Ostona` : 'Ostona — zamonaviy mebel uyi'
  }, [title])
}

/** Normalises Uzbek phone numbers to +998XXXXXXXXX; returns null when incomplete or malformed. */
export function normalizeUzPhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  const local = digits.startsWith('998') ? digits.slice(3) : digits
  return /^\d{9}$/.test(local) ? `+998${local}` : null
}

export const SORTS = ['popular', 'new', 'price-asc', 'price-desc'] as const
export type Sort = (typeof SORTS)[number]

export interface Filters {
  category?: string
  material: string[]
  color: string[]
  min?: number
  max?: number
  stock: boolean
  sale: boolean
}

const SLUG = /^[a-z0-9-]{1,40}$/
export const list = (v: string | null) => (v ? v.split(',').filter((x) => SLUG.test(x)) : [])
export const num = (v: string | null) => (v && /^\d{1,12}$/.test(v) ? Number(v) : undefined)

/** Reads catalogue filters from the page URL. Malformed values are dropped rather than sent to the API. */
export function readFilters(category: string | undefined, sp: URLSearchParams): Filters {
  return {
    category: category && SLUG.test(category) ? category : undefined,
    material: list(sp.get('material')),
    color: list(sp.get('color')),
    min: num(sp.get('min')),
    max: num(sp.get('max')),
    stock: sp.get('stock') === '1',
    sale: sp.get('sale') === '1',
  }
}

export const readSort = (sp: URLSearchParams): Sort => (SORTS as readonly string[]).includes(sp.get('sort') ?? '') ? (sp.get('sort') as Sort) : 'popular'

/** Builds the /api/v1/products/ query string. Keys are sorted so equal filters share one cache entry. */
export function toApiQuery(f: Filters, extra: Record<string, string | number | undefined> = {}) {
  const q = new URLSearchParams()
  if (f.category) q.set('category', f.category)
  if (f.material.length) q.set('material', [...f.material].sort().join(','))
  if (f.color.length) q.set('color', [...f.color].sort().join(','))
  if (f.min !== undefined) q.set('min', String(f.min))
  if (f.max !== undefined) q.set('max', String(f.max))
  if (f.stock) q.set('stock', 'true')
  if (f.sale) q.set('sale', 'true')
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== '') q.set(k, String(v))
  q.sort()
  return q.toString()
}
