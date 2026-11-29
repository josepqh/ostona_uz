import { useEffect } from 'react'
import { cartLines, cartSlugs, computeTotals } from './cart'
import { useProductsBySlug } from './catalog'
import { useUi } from './store'

export function useCart() {
  const cart = useUi((s) => s.cart)
  const removeLine = useUi((s) => s.removeLine)
  const { bySlug, loading, error } = useProductsBySlug(cartSlugs(cart))
  const lines = cartLines(cart, bySlug)

  // Drop items whose product was removed from the shop (API 404) or whose variant no longer exists,
  // so the header badge and totals never count something that can't be bought.
  const stale = Object.keys(cart).filter((key) => {
    const [slug, sku] = key.split(':')
    const p = bySlug[slug]
    return p === null || (p && !p.variants.some((v) => v.sku === sku))
  })
  const staleKey = stale.join('|')
  useEffect(() => {
    if (staleKey) staleKey.split('|').forEach((k) => removeLine(k))
  }, [staleKey, removeLine])

  return { lines, totals: computeTotals(lines), loading, error }
}
