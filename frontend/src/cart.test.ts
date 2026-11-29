import { describe, expect, it } from 'vitest'
import { ASSEMBLY_MIN, cartLines, computeTotals, COURIER_PRICE, REGIONAL_PRICE } from './cart'
import type { Product } from './catalog'

// API-shaped fixtures (same numbers as the seeded demo catalogue).
const mk = (slug: string, price: number, variants: Product['variants']): Product => ({
  slug, price, variants, name: { uz: slug, ru: slug, en: slug }, category: 'chairs', materials: [], old_price: null,
  images: [], tabs: [], total_stock: variants.reduce((a, v) => a + v.stock, 0), lead_days: 14,
})
const catalog = {
  bodom: mk('bodom', 1_890_000, [{ sku: 'OST-BODOM-WH', color: 'white', price: 1_890_000, stock: 24 }]),
  zomin: mk('zomin', 2_650_000, [{ sku: 'OST-ZOMIN-WN', color: 'walnut', price: 2_850_000, stock: 4 }]),
  ipak: mk('ipak', 14_500_000, [{ sku: 'OST-IPAK-GR', color: 'grey', price: 14_500_000, stock: 3 }]),
  gone: null,
}
const lines = (cart: Record<string, number>) => cartLines(cart, catalog)

// bodom-wh 1 890 000 · zomin-wn 2 850 000 (variant override) · ipak-gr 14 500 000
describe('cartLines', () => {
  it('resolves prices from the catalogue, including variant overrides', () => {
    const [l] = lines({ 'zomin:OST-ZOMIN-WN': 2 })
    expect(l.unitPrice).toBe(2_850_000)
    expect(l.lineTotal).toBe(5_700_000)
  })

  it('drops unknown or deleted products, unknown variants and non-positive quantities', () => {
    expect(lines({ 'nope:x': 1, 'gone:OST-GONE': 1, 'bodom:bad': 1, 'bodom:OST-BODOM-WH': 0 })).toEqual([])
  })

  it('caps quantity at 20', () => {
    expect(lines({ 'bodom:OST-BODOM-WH': 99 })[0].qty).toBe(20)
  })
})

describe('computeTotals', () => {
  const small = lines({ 'bodom:OST-BODOM-WH': 1 })
  const big = lines({ 'ipak:OST-IPAK-GR': 1 })

  it('charges courier below the free threshold and is free above it', () => {
    expect(computeTotals(small).delivery).toBe(COURIER_PRICE)
    expect(computeTotals(big).delivery).toBe(0)
  })

  it('always charges regional delivery and never charges pickup', () => {
    expect(computeTotals(big, { delivery: 'regional' }).delivery).toBe(REGIONAL_PRICE)
    expect(computeTotals(small, { delivery: 'pickup' }).delivery).toBe(0)
  })

  it('prices assembly at 3% with a minimum, free for large Tashkent orders, unavailable for pickup', () => {
    expect(computeTotals(small, { assembly: true }).assembly).toBe(ASSEMBLY_MIN)
    expect(computeTotals(big, { assembly: true }).assembly).toBe(0)
    expect(computeTotals(big, { assembly: true, delivery: 'regional' }).assembly).toBe(435_000)
    expect(computeTotals(big, { assembly: true, delivery: 'pickup' }).assembly).toBe(0)
  })

  it('applies a percent promo code case-insensitively', () => {
    const t = computeTotals(big, { promo: ' ostona10 ' })
    expect(t.promoStatus).toBe('ok')
    expect(t.discount).toBe(1_450_000)
    expect(t.total).toBe(14_500_000 - 1_450_000)
  })

  it('rejects unknown codes and codes below their minimum', () => {
    expect(computeTotals(big, { promo: 'FREE' }).promoStatus).toBe('unknown')
    const t = computeTotals(small, { promo: 'OSTONA10' })
    expect(t.promoStatus).toBe('min')
    expect(t.discount).toBe(0)
  })

  it('returns zeros for an empty cart', () => {
    expect(computeTotals([], { assembly: true })).toMatchObject({ total: 0, delivery: 0, assembly: 0, itemCount: 0 })
  })
})


describe('checkout validate', async () => {
  const { validate } = await import('./checkout')
  const base = {
    name: 'Dilnoza', phone: '+998 90 123 45 67', email: '', delivery: 'courier' as const, region: '', city: '', street: 'Amir Temur 15',
    apartment: '', landmark: '', assembly: false, payment: 'cash' as const, comment: '', agree: true,
  }

  it('accepts a complete courier order', () => expect(validate(base)).toEqual({}))

  it('requires region and city only for regional delivery', () => {
    expect(validate({ ...base, delivery: 'regional' })).toEqual({ region: 'errRegion', city: 'errCity' })
  })

  it('does not require an address for pickup', () => {
    expect(validate({ ...base, delivery: 'pickup', street: '' })).toEqual({})
  })

  it('flags bad phone, bad optional email and missing consent', () => {
    expect(validate({ ...base, phone: '+998 90', email: 'x@', agree: false })).toEqual({ phone: 'phoneErr', email: 'errEmail', agree: 'errAgree' })
  })
})
