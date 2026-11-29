/** Catalogue data from the Django API (/api/v1/), cached with TanStack Query. */
import { keepPreviousData, QueryClient, useQueries, useQuery } from '@tanstack/react-query'
import { apiGet } from './api'
import type { Lang } from './store'

export type L = Record<Lang, string>

export interface Variant {
  sku: string
  color: string
  price: number
  stock: number
}

export interface Product {
  slug: string
  name: L
  category: string
  materials: string[]
  price: number
  old_price: number | null
  images: string[]
  variants: Variant[]
  tabs: Array<'trend' | 'top' | 'new'>
  total_stock: number
  lead_days: number
}

export interface ProductDetail extends Product {
  description: L
  care: L
  dims: [number, number, number]
  weight_kg: string
  warranty_months: number
}

export interface Page<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Meta {
  categories: Array<{ slug: string; name: L }>
  materials: Array<{ slug: string; name: L }>
  colors: Array<{ slug: string; name: L; hex: string }>
}

export interface Facets {
  materials: Record<string, number>
  colors: Record<string, number>
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: (count, err) => count < 2 && !(err instanceof Error && 'status' in err && (err as { status: number }).status < 500),
      refetchOnWindowFocus: false,
    },
  },
})

export function useMeta() {
  const q = useQuery({ queryKey: ['meta'], queryFn: () => apiGet<Meta>('catalog/meta/'), staleTime: 10 * 60_000 })
  const meta = q.data
  const color = (slug: string) => meta?.colors.find((c) => c.slug === slug)
  const category = (slug: string) => meta?.categories.find((c) => c.slug === slug)
  const material = (slug: string) => meta?.materials.find((m) => m.slug === slug)
  return { ...q, meta, color, category, material }
}

/** `query` is a URL query string without the leading `?`, e.g. "category=chairs&sort=new". */
export function useProducts(query: string, opts: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['products', query],
    queryFn: () => apiGet<Page<Product>>(`products/?${query}`),
    placeholderData: keepPreviousData, // keep showing old results while filters change
    enabled: opts.enabled ?? true,
  })
}

export function useFacets(query: string) {
  return useQuery({
    queryKey: ['facets', query],
    queryFn: () => apiGet<Facets>(`products/facets/?${query}`),
    placeholderData: keepPreviousData,
  })
}

export function useProduct(slug: string | undefined) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: () => apiGet<ProductDetail>(`products/${encodeURIComponent(slug!)}/`),
    enabled: !!slug,
  })
}

/** Details for every product in the cart, fetched in parallel and shared with the product page cache. */
export function useProductsBySlug(slugs: string[]) {
  const results = useQueries({
    queries: slugs.map((slug) => ({
      queryKey: ['product', slug],
      queryFn: () => apiGet<ProductDetail>(`products/${encodeURIComponent(slug)}/`),
    })),
  })
  const bySlug: Record<string, ProductDetail | null> = {}
  results.forEach((r, i) => {
    if (r.data) bySlug[slugs[i]] = r.data
    else if (r.isError) bySlug[slugs[i]] = null // gone (404) or unavailable
  })
  return { bySlug, loading: results.some((r) => r.isPending), error: results.some((r) => r.isError && !isNotFound(r.error)) }
}

export const isNotFound = (err: unknown) => err instanceof Error && (err as Error & { status?: number }).status === 404

export const variantPrice = (p: Product, v?: Variant) => v?.price ?? p.price
