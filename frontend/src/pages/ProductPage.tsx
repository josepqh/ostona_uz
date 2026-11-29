import { ChevronLeft, ChevronRight, Heart, Minus, Plus, Ruler, Truck, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { LoadError, ProductCard, ProductCardSkeleton } from '../components/ProductCard'
import { isNotFound, useMeta, useProduct, useProducts, variantPrice, type ProductDetail } from '../catalog'
import { cartKey } from '../cart'
import { apiPost } from '../api'
import { formatPrice, useLangPath, useT, type Key } from '../i18n'
import { normalizeUzPhone, useTitle } from '../lib'
import { usePresence } from '../motion'
import { useUi } from '../store'
import NotFound from './NotFound'

export default function ProductPage() {
  const { id } = useParams()
  const q = useProduct(id)
  if (q.isPending) return <ProductSkeleton />
  if (q.isError) return isNotFound(q.error) ? <NotFound /> : <div className="container-page"><LoadError onRetry={() => void q.refetch()} /></div>
  // Remount on product change so gallery/qty state resets.
  return <ProductView key={q.data.slug} p={q.data} />
}

function ProductSkeleton() {
  const t = useT()
  return (
    <div className="container-page grid gap-10 pt-14 pb-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16" aria-busy="true">
      <span className="sr-only" role="status">{t('loading')}</span>
      <div className="aspect-[4/5] skeleton" />
      <div className="space-y-5 pt-4">
        <div className="h-3 w-24 skeleton" />
        <div className="h-12 w-3/4 skeleton" />
        <div className="h-7 w-40 skeleton" />
        <div className="h-20 w-full skeleton" />
        <div className="h-12 w-full skeleton" />
      </div>
    </div>
  )
}

function ProductView({ p }: { p: ProductDetail }) {
  const t = useT()
  const lp = useLangPath()
  const { lang, addToCart, toggleWish, wishlist, showToast } = useUi()
  const { color, category, material } = useMeta()
  const colorName = (slug: string) => color(slug)?.name[lang] ?? slug
  const categoryName = category(p.category)?.name[lang] ?? ''
  const [sp, setSp] = useSearchParams()
  const variant = p.variants.find((v) => v.sku === sp.get('variant')) ?? p.variants.find((v) => v.stock > 0) ?? p.variants[0]
  const [qty, setQty] = useState(1)
  const [quick, setQuick] = useState(false)
  const quickModal = usePresence(quick, 200)
  const closeQuick = useCallback(() => setQuick(false), [])
  const name = p.name[lang]
  const price = variantPrice(p, variant)
  const wished = wishlist.includes(p.slug)
  const maxQty = variant.stock > 0 ? Math.min(variant.stock, 20) : 20
  useTitle(name)

  const sameCategory = useProducts(`category=${encodeURIComponent(p.category)}&page_size=5`)
  const top = useProducts('page_size=8&tab=top')
  const related = (sameCategory.data?.results ?? []).filter((x) => x.slug !== p.slug).slice(0, 4)
  const fill = (top.data?.results ?? []).filter((x) => x.category !== p.category).slice(0, 4 - related.length)
  const relatedLoading = sameCategory.isPending

  const add = () => {
    addToCart(cartKey(p.slug, variant.sku), qty)
    showToast(`${t('added')}: ${name} × ${qty}`)
  }

  return (
    <>
      <div className="container-page pt-6 pb-20 md:pt-8">
        <nav aria-label={t('breadcrumb')} className="text-sm text-fg-muted">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link to={lp()} className="hover:text-fg hover:underline">{t('home')}</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to={lp('catalog')} className="hover:text-fg hover:underline">{t('catTitle')}</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to={lp(`catalog/${p.category}`)} className="hover:text-fg hover:underline">{categoryName}</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-fg">{name}</li>
          </ol>
        </nav>

        <div className="mt-6 grid gap-10 lg:mt-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
          <Gallery images={p.images} name={name} />

          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="eyebrow text-olive">{categoryName}</p>
            <h1 className="font-display mt-3 text-[clamp(2.5rem,4vw,3.5rem)] leading-[1.02]">{name}</h1>

            <p className="price mt-5 flex flex-wrap items-baseline gap-3">
              <span className={`text-2xl ${p.old_price ? 'text-sale' : ''}`}>{formatPrice(price, lang)}</span>
              {p.old_price ? (
                <>
                  <span className="sr-only">{t('oldPrice')}:</span>
                  <s className="text-fg-muted">{formatPrice(p.old_price, lang)}</s>
                  <span className="bg-sale px-2 py-0.5 text-xs font-semibold text-white dark:text-[#141412]">
                    −{Math.round((1 - p.price / p.old_price) * 100)}%
                  </span>
                </>
              ) : null}
            </p>

            <p className="mt-6 max-w-prose text-fg-muted">{p.description[lang]}</p>

            <fieldset className="mt-8">
              <legend className="text-sm">
                <span className="text-fg-muted">{t('color')}:</span> <span className="font-medium">{colorName(variant.color)}</span>
              </legend>
              <div role="radiogroup" aria-label={t('color')} className="mt-3 flex flex-wrap gap-3">
                {p.variants.map((v) => {
                  const selected = v.sku === variant.sku
                  return (
                    <label key={v.sku} className="relative cursor-pointer" title={colorName(v.color)}>
                      <input
                        type="radio"
                        name="variant"
                        value={v.sku}
                        checked={selected}
                        onChange={() => {
                          setSp({ variant: v.sku }, { replace: true, preventScrollReset: true })
                          setQty(1)
                        }}
                        className="peer sr-only"
                      />
                      <span className="sr-only">{colorName(v.color)}{v.stock === 0 ? ` — ${t('madeToOrder')}` : ''}</span>
                      <span
                        aria-hidden="true"
                        className="block size-11 rounded-full border border-border ring-offset-2 ring-offset-bg transition-shadow peer-checked:ring-2 peer-checked:ring-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-focus"
                        style={{ backgroundColor: color(v.color)?.hex ?? '#ccc' }}
                      />
                      {v.stock === 0 ? (
                        <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
                          <span className="h-px w-9 rotate-45 bg-fg/50" />
                        </span>
                      ) : null}
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <p className="mt-6 flex items-center gap-2 text-sm" aria-live="polite">
              <span aria-hidden="true" className={`size-2 rounded-full ${variant.stock > 3 ? 'bg-olive' : variant.stock > 0 ? 'bg-wood' : 'bg-fg-muted'}`} />
              {variant.stock > 3
                ? `${t('inStock')} · ${variant.stock} ${t('pcs')}`
                : variant.stock > 0
                  ? `${t('lowStock')} · ${variant.stock} ${t('pcs')}`
                  : `${t('madeToOrder')} · ${p.lead_days} ${t('days')}`}
              <span className="text-fg-muted">· {t('sku')}: {variant.sku}</span>
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <div role="group" aria-label={t('quantity')} className="flex h-12 items-center border border-border">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label={t('decrease')} className="inline-flex size-11 items-center justify-center disabled:opacity-40">
                  <Minus className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
                <output className="price w-8 text-center" aria-live="polite">{qty}</output>
                <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label={t('increase')} className="inline-flex size-11 items-center justify-center disabled:opacity-40">
                  <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <button type="button" onClick={add} className="btn-primary h-12 flex-1 basis-48">
                {variant.stock > 0 ? t('addToCart') : t('orderToMake')}
              </button>
              <button
                type="button"
                onClick={() => toggleWish(p.slug)}
                aria-pressed={wished}
                aria-label={wished ? t('removeWish') : t('addWish')}
                className="inline-flex size-12 items-center justify-center border border-border transition-colors hover:border-fg"
              >
                <Heart className={`size-5 ${wished ? 'fill-sale text-sale' : ''}`} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <button type="button" onClick={() => setQuick(true)} aria-haspopup="dialog" className="mt-3 min-h-11 text-sm font-medium underline underline-offset-4 hover:text-fg-muted">
              {t('quickOrder')}
            </button>

            <ul className="mt-8 grid gap-3 border-y border-border py-5 text-sm sm:grid-cols-2">
              <li className="flex gap-3">
                <Truck className="size-5 shrink-0 text-wood" strokeWidth={1.25} aria-hidden="true" />
                <span>{t('b1t')}<span className="block text-fg-muted">{t('b1d')}</span></span>
              </li>
              <li className="flex gap-3">
                <Ruler className="size-5 shrink-0 text-wood" strokeWidth={1.25} aria-hidden="true" />
                <span className="price">
                  {p.dims.join(' × ')} {t('cm')}
                  <span className="block text-fg-muted">{t('width')} × {t('depth')} × {t('height')}</span>
                </span>
              </li>
            </ul>

            <div className="divide-y divide-border border-b border-border">
              <Details title={t('specs')} open>
                <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
                  {([
                    [t('width'), `${p.dims[0]} ${t('cm')}`],
                    [t('depth'), `${p.dims[1]} ${t('cm')}`],
                    [t('height'), `${p.dims[2]} ${t('cm')}`],
                    [t('weight'), `${Number(p.weight_kg)} ${t('kg')}`],
                    [t('material'), p.materials.map((m) => material(m)?.name[lang] ?? m).join(', ')],
                    [t('warranty'), `${p.warranty_months} ${t('months')}`],
                    [t('sku'), variant.sku],
                  ] as const).map(([k, val]) => (
                    <div key={k} className="contents">
                      <dt className="text-fg-muted">{k}</dt>
                      <dd className="price">{val}</dd>
                    </div>
                  ))}
                </dl>
              </Details>
              <Details title={t('delivery')}>
                <p className="text-sm text-fg-muted">{t('deliveryText')}</p>
              </Details>
              <Details title={t('care')}>
                <p className="text-sm text-fg-muted">{p.care[lang]}</p>
              </Details>
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="related-title" className="border-t border-border bg-surface-muted/50">
        <div className="container-page py-16 md:py-24">
          <h2 id="related-title" className="font-display text-center text-[clamp(2rem,3vw,2.75rem)]">{t('related')}</h2>
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-8 lg:grid-cols-4">
            {relatedLoading
              ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
              : [...related, ...fill].map((x, i) => <ProductCard key={x.slug} p={x} i={i} />)}
          </ul>
        </div>
      </section>

      {quickModal.mounted ? <QuickOrder product={name} sku={variant.sku} qty={qty} onClose={closeQuick} leaving={quickModal.leaving} /> : null}
    </>
  )
}

function Details({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <Plus className="size-4 transition-transform duration-300 group-open:rotate-45" strokeWidth={1.5} aria-hidden="true" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  )
}

function Gallery({ images, name }: { images: string[]; name: string }) {
  const t = useT()
  const [i, setI] = useState(0)
  const go = (d: number) => setI((x) => (x + d + images.length) % images.length)
  const alt = (k: number) => (k === 0 ? name : `${name} — ${t('inInterior')}`)

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row" aria-roledescription="carousel" aria-label={name}>
      <ul className="flex gap-3 md:flex-col" aria-label={t('photo')}>
        {images.map((src, k) => (
          <li key={src}>
            <button
              type="button"
              onClick={() => setI(k)}
              aria-label={`${t('photo')} ${k + 1} / ${images.length}`}
              aria-current={k === i}
              className={`block size-16 overflow-hidden border-2 transition-colors md:size-20 ${k === i ? 'border-fg' : 'border-transparent opacity-70 hover:opacity-100'}`}
            >
              <img src={src} alt="" width={80} height={80} loading="lazy" className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <div
        className="relative aspect-[4/5] flex-1 overflow-hidden bg-surface-muted"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(1)
          if (e.key === 'ArrowLeft') go(-1)
        }}
      >
        {images.map((src, k) => (
          <img
            key={src}
            src={src}
            alt={k === i ? alt(k) : ''}
            aria-hidden={k !== i}
            width={1000}
            height={1250}
            loading={k === 0 ? 'eager' : 'lazy'}
            fetchPriority={k === 0 ? 'high' : 'auto'}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${k === i ? 'opacity-100' : 'opacity-0'}`}
          />
        ))}
        {images.length > 1 ? (
          <div className="absolute right-3 bottom-3 flex gap-1">
            <button type="button" onClick={() => go(-1)} aria-label={t('prevPhoto')} className="inline-flex size-11 items-center justify-center bg-[#faf8f4]/90 text-[#1a1a17] hover:bg-[#faf8f4]">
              <ChevronLeft className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={t('nextPhoto')} className="inline-flex size-11 items-center justify-center bg-[#faf8f4]/90 text-[#1a1a17] hover:bg-[#faf8f4]">
              <ChevronRight className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function QuickOrder({ product, sku, qty, onClose, leaving }: { product: string; sku: string; qty: number; onClose: () => void; leaving: boolean }) {
  const t = useT()
  const id = useId()
  const [nameVal, setName] = useState('')
  const [phone, setPhone] = useState('+998 ')
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({})
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const nameRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const [serverError, setServerError] = useState<Key | null>(null)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    nameRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [onClose])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (nameVal.trim().length < 2) next.name = t('nameErr')
    if (!normalizeUzPhone(phone)) next.phone = t('phoneErr')
    setErrors(next)
    if (next.name) return nameRef.current?.focus()
    if (next.phone) return phoneRef.current?.focus()
    setState('sending')
    setServerError(null)
    const res = await apiPost<{ number: string }>('orders/quick/', { name: nameVal, phone, variant: sku, qty })
    if (res.ok) return setState('done')
    setState('idle')
    setServerError(res.status === 0 ? 'errNetwork' : res.status === 409 ? 'errStock' : res.status === 429 ? 'errThrottle' : 'errServer')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} data-leaving={leaving || undefined}>
      <div className="anim-fade absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="anim-sheet relative w-full max-w-md bg-bg p-6 shadow-xl sm:p-8">
        <button type="button" onClick={onClose} aria-label={t('close')} className="absolute top-2 right-2 inline-flex size-11 items-center justify-center">
          <X className="size-5" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <h2 id={`${id}-title`} className="font-display pr-10 text-3xl">{t('quickOrder')}</h2>
        <p className="price mt-2 text-sm text-fg-muted">{product} · {sku} · × {qty}</p>

        {state === 'done' ? (
          <div role="status" className="mt-6">
            <p className="text-[15px]">{t('quickOk')}</p>
            <button type="button" onClick={onClose} className="btn-primary mt-6 w-full">{t('close')}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-6 space-y-5">
            <p className="text-sm text-fg-muted">{t('quickOrderText')}</p>
            <div>
              <label htmlFor={`${id}-name`} className="text-sm font-medium">
                {t('yourName')} <span className="text-sale" aria-hidden="true">*</span>
              </label>
              <input
                ref={nameRef}
                id={`${id}-name`}
                autoComplete="name"
                required
                value={nameVal}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? `${id}-name-err` : undefined}
                className="mt-2 min-h-12 w-full border border-border bg-surface px-3 text-base focus:border-fg focus:outline-none aria-[invalid=true]:border-sale"
              />
              {errors.name ? <p id={`${id}-name-err`} className="mt-1.5 text-xs text-sale">{errors.name}</p> : null}
            </div>
            <div>
              <label htmlFor={`${id}-phone`} className="text-sm font-medium">
                {t('phone')} <span className="text-sale" aria-hidden="true">*</span>
              </label>
              <input
                ref={phoneRef}
                id={`${id}-phone`}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? `${id}-phone-err` : undefined}
                className="price mt-2 min-h-12 w-full border border-border bg-surface px-3 text-base focus:border-fg focus:outline-none aria-[invalid=true]:border-sale"
              />
              {errors.phone ? <p id={`${id}-phone-err`} className="mt-1.5 text-xs text-sale">{errors.phone}</p> : null}
            </div>
            {serverError ? <p role="alert" className="text-sm text-sale">{t(serverError)}</p> : null}
            <button type="submit" disabled={state === 'sending'} className="btn-primary w-full disabled:opacity-60">
              {state === 'sending' ? t('sending') : t('send')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
