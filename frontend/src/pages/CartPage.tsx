import { X } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { computeTotals } from '../cart'
import { CartLineItem, EmptyCart, FreeDeliveryBar, TotalsList } from '../components/Cart'
import { useCart } from '../hooks'
import { formatPrice, useLangPath, useT } from '../i18n'
import { useTitle } from '../lib'
import { useUi } from '../store'

export default function CartPage() {
  const t = useT()
  const lp = useLangPath()
  const { lines, loading } = useCart()
  const promo = useUi((s) => s.promo)
  const totals = computeTotals(lines, { promo })
  useTitle(t('cartTitle'))

  return (
    <div className="container-page pt-8 pb-24 md:pt-12">
      <h1 className="font-display text-[clamp(2.75rem,5vw,4.5rem)] leading-none">
        {t('cartTitle')} {lines.length ? <span className="price align-middle font-sans text-lg text-fg-muted">({totals.itemCount})</span> : null}
      </h1>

      {loading && !lines.length ? (
        <p role="status" className="mt-10 text-fg-muted">{t('loading')}</p>
      ) : lines.length ? (
        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-label={t('cartTitle')}>
            <ul className="divide-y divide-border border-y border-border">
              {lines.map((l) => (
                <CartLineItem key={l.key} line={l} />
              ))}
            </ul>
            <Link to={lp('catalog')} className="link-underline mt-6">{t('continueShopping')}</Link>
          </section>

          <aside aria-labelledby="summary-title" className="h-fit space-y-6 bg-surface-muted p-6 lg:sticky lg:top-24">
            <h2 id="summary-title" className="font-display text-2xl">{t('orderSummary')}</h2>
            <FreeDeliveryBar subtotal={totals.subtotal} />
            <PromoField />
            <TotalsList totals={totals} />
            <Link to={lp('checkout')} className="btn-primary w-full">{t('checkout')}</Link>
          </aside>
        </div>
      ) : (
        <EmptyCart />
      )}
    </div>
  )
}

export function PromoField() {
  const t = useT()
  const id = useId()
  const { lang, promo, setPromo } = useUi()
  const { lines } = useCart()
  const [draft, setDraft] = useState(promo)
  const status = computeTotals(lines, { promo }).promoStatus
  const min = computeTotals(lines, { promo }).promoMin

  if (promo && status === 'ok') {
    return (
      <div className="flex items-center justify-between border border-olive/40 bg-bg px-3 py-2 text-sm">
        <span>
          {t('promoOk')}: <strong className="font-medium">{promo}</strong>
        </span>
        <button type="button" onClick={() => { setPromo(''); setDraft('') }} aria-label={t('promoRemove')} className="inline-flex size-9 items-center justify-center">
          <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    )
  }

  const error = promo ? (status === 'unknown' ? t('promoUnknown') : status === 'min' && min ? `${t('promoMin')} ${formatPrice(min, lang)}` : '') : ''

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setPromo(draft)
      }}
    >
      <label htmlFor={id} className="text-sm font-medium">{t('promoCode')}</label>
      <div className="mt-2 flex">
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={!!error}
          aria-describedby={`${id}-help`}
          className="min-h-11 min-w-0 flex-1 border border-border bg-bg px-3 text-base uppercase focus:border-fg focus:outline-none aria-[invalid=true]:border-sale"
        />
        <button type="submit" className="min-h-11 border border-l-0 border-fg bg-fg px-4 text-sm font-medium text-bg">{t('apply')}</button>
      </div>
      <p id={`${id}-help`} className={`mt-1.5 text-xs ${error ? 'text-sale' : 'text-fg-muted'}`} role={error ? 'alert' : undefined}>
        {error || t('promoHint')}
      </p>
    </form>
  )
}
