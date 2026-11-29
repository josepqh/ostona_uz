import { Heart, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { usePresence } from '../motion'
import { cartKey } from '../cart'
import { variantPrice, type Product } from '../catalog'
import { formatPrice, useLangPath, useT } from '../i18n'
import { useUi } from '../store'

export function ProductCard({ p, i = 0 }: { p: Product; i?: number }) {
  const t = useT()
  const lp = useLangPath()
  const { lang, addToCart, toggleWish, wishlist, showToast } = useUi()
  const wished = wishlist.includes(p.slug)
  const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0]
  const name = p.name[lang]

  return (
    <li className="hero-rise-item group relative flex flex-col" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
      <div className="relative aspect-[4/5] overflow-hidden bg-surface-muted">
        <Link to={lp(`product/${p.slug}`)} tabIndex={-1} aria-hidden="true">
          {p.images[0] ? (
            <img
              src={p.images[0]}
              alt=""
              loading="lazy"
              width={700}
              height={875}
              className="size-full object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
            />
          ) : null}
        </Link>
        {discount ? (
          <span className="price absolute top-3 left-3 bg-sale px-2 py-1 text-[11px] font-semibold tracking-wide text-white dark:text-[#141412]">−{discount}%</span>
        ) : null}
        <button
          type="button"
          onClick={() => toggleWish(p.slug)}
          aria-pressed={wished}
          aria-label={`${wished ? t('removeWish') : t('addWish')}: ${name}`}
          className="press absolute top-2 right-2 inline-flex size-11 items-center justify-center text-[#1a1a17] hover:text-sale"
        >
          <Heart className={`size-5 transition-transform duration-300 ${wished ? 'scale-110 fill-sale text-sale' : ''}`} strokeWidth={1.5} aria-hidden="true" />
        </button>
        {firstInStock ? (
          <button
            type="button"
            onClick={() => {
              addToCart(cartKey(p.slug, firstInStock.sku))
              showToast(`${t('added')}: ${name}`)
            }}
            className="absolute right-2 bottom-2 inline-flex size-11 items-center justify-center gap-2 bg-[#1a1a17] text-sm font-medium text-[#f7f5ef] transition-all duration-300 lg:inset-x-3 lg:right-3 lg:bottom-3 lg:size-auto lg:min-h-11 lg:translate-y-2 lg:opacity-0 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 active:scale-[0.97]"
          >
            <Plus className="size-5 lg:size-4" strokeWidth={1.5} aria-hidden="true" />
            <span className="sr-only lg:not-sr-only">{p.total_stock > 0 ? t('addToCart') : t('orderToMake')}</span>
            <span className="sr-only">: {name}</span>
          </button>
        ) : null}
      </div>
      <h3 className="mt-4 text-center text-[15px] font-medium">
        <Link to={lp(`product/${p.slug}`)} className="hover:underline">{name}</Link>
      </h3>
      <p className="price mt-1 text-center text-sm text-fg-muted">
        {p.old_price ? (
          <>
            <span className="sr-only">{t('oldPrice')}: </span>
            <s className="mr-2">{formatPrice(p.old_price, lang)}</s>
          </>
        ) : null}
        <span className={p.old_price ? 'text-sale' : ''}>{formatPrice(variantPrice(p), lang)}</span>
      </p>
    </li>
  )
}

/** Same footprint as ProductCard so the grid doesn't jump when data arrives. */
export function ProductCardSkeleton() {
  return (
    <li aria-hidden="true" className="flex flex-col">
      <div className="aspect-[4/5] skeleton" />
      <div className="mx-auto mt-4 h-4 w-2/3 skeleton" />
      <div className="mx-auto mt-2 h-3.5 w-1/3 skeleton" />
    </li>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <div role="alert" className="flex flex-col items-center py-16 text-center">
      <p className="font-display text-3xl">{t('loadErrTitle')}</p>
      <p className="mt-2 max-w-sm text-fg-muted">{t('loadErrText')}</p>
      <button type="button" onClick={onRetry} className="btn-outline mt-6">{t('retry')}</button>
    </div>
  )
}

export function Toaster() {
  const { toast, toastAction, showToast } = useUi()
  // Keep the last message on screen while it animates out.
  const [shown, setShown] = useState(toast)
  if (toast && toast !== shown) setShown(toast)
  const presence = usePresence(!!toast, 180)
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      {presence.mounted ? (
        <div key={shown} data-leaving={presence.leaving || undefined} className="anim-sheet pointer-events-auto flex items-center gap-4 bg-primary py-2 pr-2 pl-5 text-sm text-on-primary shadow-lg">
          <p className="py-1">{shown}</p>
          {toastAction ? (
            <button
              type="button"
              onClick={() => {
                toastAction.run()
                showToast('')
              }}
              className="press min-h-10 px-3 font-medium underline underline-offset-4"
            >
              {toastAction.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
