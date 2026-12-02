import type { L, Product, Variant } from './catalog'

export interface CartLine {
  key: string
  product: Product
  variant: Variant
  qty: number
  unitPrice: number
  lineTotal: number
}

export type DeliveryMethod = 'courier' | 'regional' | 'pickup'
export type PaymentMethod = 'cash' | 'card'

export const FREE_DELIVERY_FROM = 5_000_000
export const COURIER_PRICE = 150_000
export const REGIONAL_PRICE = 350_000
export const ASSEMBLY_RATE = 0.03
export const ASSEMBLY_MIN = 100_000
export const MAX_QTY = 20

/** Demo promo codes until the backend (PromoCode model) exists. */
export const PROMOS: Record<string, { type: 'percent' | 'fixed'; value: number; min: number }> = {
  OSTONA10: { type: 'percent', value: 10, min: 3_000_000 },
  YANGIUY: { type: 'fixed', value: 500_000, min: 5_000_000 },
}

export const regions: Array<{ id: string; name: L }> = [
  { id: 'tashkent-city', name: { uz: 'Toshkent shahri', ru: 'г. Ташкент', en: 'Tashkent city' } },
  { id: 'tashkent', name: { uz: 'Toshkent viloyati', ru: 'Ташкентская обл.', en: 'Tashkent region' } },
  { id: 'andijan', name: { uz: 'Andijon', ru: 'Андижан', en: 'Andijan' } },
  { id: 'bukhara', name: { uz: 'Buxoro', ru: 'Бухара', en: 'Bukhara' } },
  { id: 'fergana', name: { uz: 'Farg‘ona', ru: 'Фергана', en: 'Fergana' } },
  { id: 'jizzakh', name: { uz: 'Jizzax', ru: 'Джизак', en: 'Jizzakh' } },
  { id: 'khorezm', name: { uz: 'Xorazm', ru: 'Хорезм', en: 'Khorezm' } },
  { id: 'namangan', name: { uz: 'Namangan', ru: 'Наманган', en: 'Namangan' } },
  { id: 'navoi', name: { uz: 'Navoiy', ru: 'Навои', en: 'Navoi' } },
  { id: 'kashkadarya', name: { uz: 'Qashqadaryo', ru: 'Кашкадарья', en: 'Kashkadarya' } },
  { id: 'karakalpakstan', name: { uz: 'Qoraqalpog‘iston', ru: 'Каракалпакстан', en: 'Karakalpakstan' } },
  { id: 'samarkand', name: { uz: 'Samarqand', ru: 'Самарканд', en: 'Samarkand' } },
  { id: 'syrdarya', name: { uz: 'Sirdaryo', ru: 'Сырдарья', en: 'Syrdarya' } },
  { id: 'surkhandarya', name: { uz: 'Surxondaryo', ru: 'Сурхандарья', en: 'Surkhandarya' } },
]

export const variantPrice = (p: Product, v?: Variant) => v?.price ?? p.price

/** Cart key is `${productSlug}:${variantSku}`. */
export const cartKey = (slug: string, sku: string) => `${slug}:${sku}`
export const cartSlugs = (cart: Record<string, number>) => [...new Set(Object.keys(cart).map((k) => k.split(':')[0]))]

/**
 * Resolves cart keys against product data (from the API). Keys whose product isn't loaded yet are skipped;
 * `bySlug[slug] === null` means the product is gone, and its keys are skipped for good.
 */
export function cartLines(cart: Record<string, number>, bySlug: Record<string, Product | null | undefined>): CartLine[] {
  return Object.entries(cart).flatMap(([key, rawQty]) => {
    const [slug, sku] = key.split(':')
    const product = bySlug[slug]
    const variant = product?.variants.find((v) => v.sku === sku)
    const qty = Math.min(MAX_QTY, Math.max(0, Math.floor(rawQty)))
    if (!product || !variant || qty < 1) return []
    const unitPrice = variantPrice(product, variant)
    return [{ key, product, variant, qty, unitPrice, lineTotal: unitPrice * qty }]
  })
}

export interface TotalsInput {
  delivery?: DeliveryMethod
  assembly?: boolean
  promo?: string
}

export interface Totals {
  subtotal: number
  discount: number
  delivery: number
  assembly: number
  total: number
  itemCount: number
  /** `null` when no code was entered. */
  promoStatus: null | 'ok' | 'unknown' | 'min'
  promoMin?: number
}

export function computeTotals(lines: CartLine[], { delivery = 'courier', assembly = false, promo = '' }: TotalsInput = {}): Totals {
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0)
  const itemCount = lines.reduce((a, l) => a + l.qty, 0)

  const code = promo.trim().toUpperCase()
  const rule = code ? PROMOS[code] : undefined
  let discount = 0
  let promoStatus: Totals['promoStatus'] = null
  if (code) {
    if (!rule) promoStatus = 'unknown'
    else if (subtotal < rule.min) promoStatus = 'min'
    else {
      promoStatus = 'ok'
      discount = rule.type === 'percent' ? Math.round((subtotal * rule.value) / 100) : Math.min(rule.value, subtotal)
    }
  }

  const free = subtotal >= FREE_DELIVERY_FROM
  const deliveryPrice = !lines.length || delivery === 'pickup' ? 0 : delivery === 'courier' ? (free ? 0 : COURIER_PRICE) : REGIONAL_PRICE
  const assemblyPrice =
    !lines.length || !assembly || delivery === 'pickup'
      ? 0
      : delivery === 'courier' && free
        ? 0
        : Math.max(ASSEMBLY_MIN, Math.round(subtotal * ASSEMBLY_RATE))

  return {
    subtotal,
    discount,
    delivery: deliveryPrice,
    assembly: assemblyPrice,
    total: subtotal - discount + deliveryPrice + assemblyPrice,
    itemCount,
    promoStatus,
    promoMin: rule?.min,
  }
}
