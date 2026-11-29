import { Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { FREE_DELIVERY_FROM, MAX_QTY, type CartLine, type Totals } from '../cart'
import { useCart } from '../hooks'
import { useMeta } from '../catalog'
import { formatPrice, useLangPath, useT } from '../i18n'
import { usePresence } from '../motion'
import { useUi } from '../store'

export function QtyStepper({ value, onChange, label, max = MAX_QTY, size = 'md' }: { value: number; onChange: (v: number) => void; label: string; max?: number; size?: 'sm' | 'md' }) {
  const t = useT()
  const box = size === 'sm' ? 'h-10' : 'h-12'
  return (
    <div role="group" aria-label={label} className={`inline-flex items-center border border-border ${box}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={t('decrease')} className="press inline-flex size-10 items-center justify-center hover:bg-surface-muted disabled:opacity-35">
        <Minus className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
      </button>
      <output className="price w-7 text-center text-sm" aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={t('increase')} className="press inline-flex size-10 items-center justify-center hover:bg-surface-muted disabled:opacity-35">
        <Plus className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  )
}

export function CartLineItem({ line, compact = false }: { line: CartLine; compact?: boolean }) {
  const t = useT()
  const lp = useLangPath()
  const { lang, setQty, removeLine, showToast, addToCart, setCartOpen } = useUi()
  const { color } = useMeta()
  const name = line.product.name[lang]
  const max = line.variant.stock > 0 ? Math.min(line.variant.stock, MAX_QTY) : MAX_QTY

  const remove = () => {
    const qty = removeLine(line.key)
    showToast(`${t('removed')}: ${name}`, { label: t('undo'), run: () => addToCart(line.key, qty) })
  }

  return (
    <li className="anim-item flex gap-4 py-5">
      <Link to={lp(`product/${line.product.slug}?variant=${line.variant.sku}`)} onClick={() => setCartOpen(false)} tabIndex={-1} aria-hidden="true" className="shrink-0">
        <img src={line.product.images[0]} alt="" width={96} height={120} loading="lazy" className={`${compact ? 'h-24 w-20' : 'h-32 w-26 sm:h-36 sm:w-28'} bg-surface-muted object-cover`} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={lp(`product/${line.product.slug}?variant=${line.variant.sku}`)} onClick={() => setCartOpen(false)} className="font-medium hover:underline">
              {name}
            </Link>
            <p className="mt-0.5 flex items-center gap-2 text-sm text-fg-muted">
              <span aria-hidden="true" className="size-3 rounded-full border border-border" style={{ backgroundColor: color(line.variant.color)?.hex }} />
              {color(line.variant.color)?.name[lang]}
            </p>
            {line.variant.stock === 0 ? (
              <p className="mt-0.5 text-xs text-wood">{t('madeToOrder')} · {line.product.lead_days} {t('days')}</p>
            ) : null}
          </div>
          <p className="price shrink-0 text-right text-[15px]">{formatPrice(line.lineTotal, lang)}</p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <QtyStepper size="sm" value={line.qty} max={max} label={`${t('quantity')}: ${name}`} onChange={(v) => (v < 1 ? remove() : setQty(line.key, v))} />
          <button type="button" onClick={remove} className="min-h-10 px-1 text-sm text-fg-muted underline underline-offset-4 hover:text-fg">
            {t('remove')}<span className="sr-only">: {name}</span>
          </button>
        </div>
      </div>
    </li>
  )
}

export function FreeDeliveryBar({ subtotal }: { subtotal: number }) {
  const t = useT()
  const lang = useUi((s) => s.lang)
  const left = FREE_DELIVERY_FROM - subtotal
  const pct = Math.min(100, (subtotal / FREE_DELIVERY_FROM) * 100)
  return (
    <div className="text-sm">
      <p>{left > 0 ? <>{t('freeLeft')} <strong className="price font-medium">{formatPrice(left, lang)}</strong></> : t('freeReached')}</p>
      <div className="mt-2 h-1 bg-border" aria-hidden="true">
        <div className="h-1 bg-olive transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function TotalsList({ totals, showShipping = true }: { totals: Totals; showShipping?: boolean }) {
  const t = useT()
  const lang = useUi((s) => s.lang)
  const money = (v: number) => (v === 0 ? t('free') : formatPrice(v, lang))
  return (
    <dl className="price space-y-2.5 text-[15px]">
      <div className="flex justify-between">
        <dt className="text-fg-muted">{t('subtotal')} · {totals.itemCount} {t('items')}</dt>
        <dd>{formatPrice(totals.subtotal, lang)}</dd>
      </div>
      {totals.discount ? (
        <div className="flex justify-between text-olive">
          <dt>{t('discount')}</dt>
          <dd>−{formatPrice(totals.discount, lang)}</dd>
        </div>
      ) : null}
      {showShipping ? (
        <>
          <div className="flex justify-between">
            <dt className="text-fg-muted">{t('deliveryCost')}</dt>
            <dd>{money(totals.delivery)}</dd>
          </div>
          {totals.assembly ? (
            <div className="flex justify-between">
              <dt className="text-fg-muted">{t('assemblyCost')}</dt>
              <dd>{formatPrice(totals.assembly, lang)}</dd>
            </div>
          ) : null}
        </>
      ) : null}
      <div className="flex justify-between border-t border-border pt-3 text-lg">
        <dt>{t('total')}</dt>
        <dd className="font-medium">{formatPrice(totals.total, lang)}</dd>
      </div>
    </dl>
  )
}

export function CartDrawer() {
  const t = useT()
  const lp = useLangPath()
  const { cartOpen, setCartOpen, lang } = useUi()
  const presence = usePresence(cartOpen, 260)
  const { lines, totals } = useCart()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!cartOpen) return
    const prev = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCartOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [cartOpen, setCartOpen])

  if (!presence.mounted) return null

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="cart-title" data-leaving={presence.leaving || undefined}>
      <div className="anim-fade absolute inset-0 bg-black/50" onClick={() => setCartOpen(false)} />
      <div className="anim-slide-right absolute inset-y-0 right-0 flex w-[min(100vw,440px)] flex-col bg-bg shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-2">
          <h2 id="cart-title" className="font-display text-2xl">
            {t('cartTitle')} {totals.itemCount ? <span className="price text-base text-fg-muted">({totals.itemCount})</span> : null}
          </h2>
          <button ref={closeRef} type="button" onClick={() => setCartOpen(false)} aria-label={t('close')} className="press group inline-flex size-11 items-center justify-center">
            <X className="size-5 transition-transform duration-300 group-hover:rotate-90" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {lines.length ? (
          <>
            <div className="border-b border-border px-5 py-4">
              <FreeDeliveryBar subtotal={totals.subtotal} />
            </div>
            <ul className="flex-1 divide-y divide-border overflow-y-auto overscroll-contain px-5">
              {lines.map((l) => (
                <CartLineItem key={l.key} line={l} compact />
              ))}
            </ul>
            <div className="space-y-3 border-t border-border p-5">
              <div className="price flex justify-between text-lg">
                <span>{t('subtotal')}</span>
                <span>{formatPrice(totals.subtotal, lang)}</span>
              </div>
              <Link to={lp('checkout')} onClick={() => setCartOpen(false)} className="btn-primary w-full">{t('checkout')}</Link>
              <Link to={lp('cart')} onClick={() => setCartOpen(false)} className="btn-outline w-full">{t('viewCart')}</Link>
            </div>
          </>
        ) : (
          <EmptyCart onNavigate={() => setCartOpen(false)} />
        )}
      </div>
    </div>
  )
}

export function EmptyCart({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT()
  const lp = useLangPath()
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <ShoppingBag className="size-10 text-wood" strokeWidth={1} aria-hidden="true" />
      <p className="font-display mt-5 text-3xl">{t('cartEmpty')}</p>
      <p className="mt-2 max-w-xs text-fg-muted">{t('cartEmptyText')}</p>
      <Link to={lp('catalog')} onClick={onNavigate} className="btn-primary mt-8">{t('toCatalog')}</Link>
    </div>
  )
}
