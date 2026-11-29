import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { apiGet } from '../api'
import { useFacets, useMeta, type Facets, type Meta, type Page, type Product } from '../catalog'
import { LoadError, ProductCard, ProductCardSkeleton } from '../components/ProductCard'
import { formatPrice, useLangPath, useT, type Key } from '../i18n'
import { list, num, readFilters, readSort, toApiQuery, useTitle, type Filters } from '../lib'
import { usePresence } from '../motion'
import { useUi } from '../store'
import NotFound from './NotFound'

const PAGE = 9
const sortOptions: Array<{ id: string; key: Key }> = [
  { id: 'popular', key: 'sortPopular' },
  { id: 'new', key: 'sortNew' },
  { id: 'price-asc', key: 'sortPriceAsc' },
  { id: 'price-desc', key: 'sortPriceDesc' },
]


export default function Catalog() {
  const t = useT()
  const lp = useLangPath()
  const lang = useUi((s) => s.lang)
  const { category: categoryParam } = useParams()
  const [sp, setSp] = useSearchParams()
  const [drawer, setDrawer] = useState(false)
  const filterDrawer = usePresence(drawer, 260)
  const closeDrawer = useCallback(() => setDrawer(false), [])
  const f = readFilters(categoryParam, sp)
  const sort = readSort(sp)
  const page = Math.min(20, Math.max(1, num(sp.get('page')) ?? 1))
  const { meta, category, material, color } = useMeta()

  const title = (f.category && category(f.category)?.name[lang]) || t('catAll')
  useTitle(title)

  const sortParam = sort === 'popular' ? undefined : sort
  const listQuery = toApiQuery(f, { sort: sortParam })
  const facets = useFacets(toApiQuery(f))
  const products = useInfiniteQuery({
    queryKey: ['products-pages', listQuery],
    queryFn: ({ pageParam, signal }) => apiGet<Page<Product>>(`products/?${toApiQuery(f, { sort: sortParam, page: pageParam, page_size: PAGE })}`, signal),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.next ? all.length + 1 : undefined),
    placeholderData: keepPreviousData,
  })
  const loadedPages = products.data?.pages.length ?? 0
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = products
  // `?page=3` in a shared link means "show three pages": fetch until we have them.
  useEffect(() => {
    if (loadedPages && loadedPages < page && hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [loadedPages, page, hasNextPage, isFetchingNextPage, fetchNextPage])
  const visible = products.data?.pages.flatMap((pg) => pg.results) ?? []
  const total = products.data?.pages[0]?.count ?? 0

  // Router navigation is async, so keep the last written params in a ref:
  // two quick changes (e.g. tick a filter, then change sort) must not overwrite each other.
  const latest = useRef(sp.toString())
  useEffect(() => {
    latest.current = sp.toString()
  }, [sp])
  const write = (mutate: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(latest.current)
    mutate(next)
    latest.current = next.toString()
    setSp(next, { preventScrollReset: true })
  }
  const update = (changes: Record<string, string | undefined>) =>
    write((next) => {
      for (const [k, v] of Object.entries(changes)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      if (!('page' in changes)) next.delete('page')
    })
  const toggleIn = (key: 'material' | 'color', id: string) =>
    write((next) => {
      const cur = list(next.get(key))
      const val = (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]).join(',')
      if (val) next.set(key, val)
      else next.delete(key)
      next.delete('page')
    })

  type Chip = { label: string; key: 'material' | 'color' | 'min' | 'max' | 'stock' | 'sale'; value?: string }
  const chips: Chip[] = [
    ...f.material.map((m): Chip => ({ label: material(m)?.name[lang] ?? m, key: 'material', value: m })),
    ...f.color.map((c): Chip => ({ label: color(c)?.name[lang] ?? c, key: 'color', value: c })),
    ...(f.min !== undefined ? [{ label: `${t('priceFrom')} ${formatPrice(f.min, lang)}`, key: 'min' } as Chip] : []),
    ...(f.max !== undefined ? [{ label: `${t('priceTo')} ${formatPrice(f.max, lang)}`, key: 'max' } as Chip] : []),
    ...(f.stock ? [{ label: t('inStockOnly'), key: 'stock' } as Chip] : []),
    ...(f.sale ? [{ label: t('onSaleOnly'), key: 'sale' } as Chip] : []),
  ]
  const removeChip = (c: Chip) => (c.value ? toggleIn(c.key as 'material' | 'color', c.value) : update({ [c.key]: undefined }))
  const clearAll = () =>
    write((next) => {
      for (const k of [...next.keys()]) if (k !== 'sort') next.delete(k)
    })

  const panel = <FilterPanel f={f} toggleIn={toggleIn} update={update} meta={meta} facets={facets.data} />

  if (f.category && meta && !category(f.category)) return <NotFound />

  return (
    <div className="container-page pt-8 pb-24 md:pt-10">
      <nav aria-label={t('breadcrumb')} className="text-sm text-fg-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li><Link to={lp()} className="hover:text-fg hover:underline">{t('home')}</Link></li>
          <li aria-hidden="true">/</li>
          {f.category ? (
            <>
              <li><Link to={lp('catalog')} className="hover:text-fg hover:underline">{t('catTitle')}</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-fg">{title}</li>
            </>
          ) : (
            <li aria-current="page" className="text-fg">{t('catTitle')}</li>
          )}
        </ol>
      </nav>

      <header className="mt-6 max-w-2xl">
        <h1 className="font-display text-[clamp(2.75rem,5vw,4.5rem)] leading-none">{title}</h1>
        <p className="mt-4 text-fg-muted">{t('catIntro')}</p>
      </header>

      <nav aria-label={t('category')} className="-mx-4 mt-8 sm:mx-0">
        <ul className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:px-0">
          <li>
            <CategoryChip to={lp(`catalog${sp.size ? `?${sp.toString()}` : ''}`)} active={!f.category}>{t('catAll')}</CategoryChip>
          </li>
          {meta?.categories.map((c) => (
            <li key={c.slug}>
              <CategoryChip to={lp(`catalog/${c.slug}${sp.size ? `?${sp.toString()}` : ''}`)} active={f.category === c.slug}>
                {c.name[lang]}
              </CategoryChip>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 grid gap-10 lg:grid-cols-[240px_1fr] xl:grid-cols-[260px_1fr]">
        <aside aria-label={t('filters')} className="hidden lg:block">
          {panel}
        </aside>

        <section aria-labelledby="results-heading">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setDrawer(true)}
                className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm font-medium lg:hidden"
                aria-haspopup="dialog"
              >
                <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('filters')}
                {chips.length ? <span className="price grid size-5 place-items-center rounded-full bg-primary text-[11px] text-on-primary">{chips.length}</span> : null}
              </button>
              <h2 id="results-heading" className="price text-sm text-fg-muted" aria-live="polite" aria-busy={products.isFetching}>
                {products.isPending ? t('loading') : products.isError && !products.data ? '' : `${total} ${t('results')}`}
              </h2>
            </div>
            <label className="relative flex items-center gap-2 text-sm">
              <span className="text-fg-muted">{t('sortBy')}:</span>
              <select
                value={sort}
                onChange={(e) => update({ sort: e.target.value === 'popular' ? undefined : e.target.value })}
                className="min-h-11 appearance-none bg-transparent pr-7 font-medium focus-visible:outline-2"
              >
                {sortOptions.map((s) => (
                  <option key={s.id} value={s.id}>{t(s.key)}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-0 size-4" strokeWidth={1.5} aria-hidden="true" />
            </label>
          </div>

          {chips.length ? (
            <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label={t('filters')}>
              {chips.map((c) => (
                <li key={c.label}>
                  <button
                    type="button"
                    onClick={() => removeChip(c)}
                    aria-label={`${t('removeFilter')}: ${c.label}`}
                    className="inline-flex min-h-9 items-center gap-1.5 bg-surface-muted px-3 text-[13px] transition-colors hover:bg-border"
                  >
                    {c.label}
                    <X className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={clearAll} className="min-h-9 px-2 text-[13px] underline underline-offset-4 hover:text-fg-muted">
                  {t('clearFilters')}
                </button>
              </li>
            </ul>
          ) : null}

          {products.isPending ? (
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 xl:grid-cols-3 xl:gap-x-8">
              {Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </ul>
          ) : products.isError && !products.data ? (
            <LoadError onRetry={() => void products.refetch()} />
          ) : visible.length ? (
            <>
              <ul className={`mt-8 grid grid-cols-2 gap-x-4 gap-y-10 transition-opacity md:gap-x-6 xl:grid-cols-3 xl:gap-x-8 ${products.isPlaceholderData ? 'opacity-50' : ''}`}>
                {visible.map((p, i) => (
                  <ProductCard key={p.slug} p={p} i={i % PAGE} />
                ))}
                {isFetchingNextPage ? Array.from({ length: 3 }, (_, i) => <ProductCardSkeleton key={`s${i}`} />) : null}
              </ul>
              <div className="mt-14 flex flex-col items-center gap-4">
                <p className="price text-sm text-fg-muted">
                  {visible.length} / {total} {t('shownOf')}
                </p>
                <div aria-hidden="true" className="h-px w-48 bg-border">
                  <div className="h-px bg-fg transition-all" style={{ width: `${(visible.length / Math.max(1, total)) * 100}%` }} />
                </div>
                {hasNextPage ? (
                  <button type="button" onClick={() => update({ page: String(loadedPages + 1) })} disabled={isFetchingNextPage} className="btn-outline mt-2 disabled:opacity-50">
                    {t('loadMore')}
                  </button>
                ) : null}
              </div>
            </>
          ) : (
            <div className="mt-16 flex flex-col items-center text-center">
              <p className="font-display text-3xl">{t('emptyTitle')}</p>
              <p className="mt-3 max-w-sm text-fg-muted">{t('emptyText')}</p>
              <button type="button" onClick={clearAll} className="btn-primary mt-8">{t('clearFilters')}</button>
            </div>
          )}
        </section>
      </div>

      {filterDrawer.mounted ? (
        <FilterDrawer onClose={closeDrawer} count={total} leaving={filterDrawer.leaving}>
          {panel}
        </FilterDrawer>
      ) : null}
    </div>
  )
}

function CategoryChip({ to, active, children }: { to: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`inline-flex min-h-11 items-center whitespace-nowrap border px-4 text-sm transition-colors ${
        active ? 'border-primary bg-primary text-on-primary' : 'border-border hover:border-fg'
      }`}
    >
      {children}
    </Link>
  )
}

function FilterPanel({
  f,
  toggleIn,
  update,
  meta,
  facets,
}: {
  f: Filters
  toggleIn: (key: 'material' | 'color', id: string) => void
  update: (changes: Record<string, string | undefined>) => void
  meta?: Meta
  facets?: Facets
}) {
  const t = useT()
  const lang = useUi((s) => s.lang)
  // Options come from the facets endpoint (only what exists in this category), in the admin's order.
  const materialOpts = (meta?.materials ?? []).filter((m) => facets && m.slug in facets.materials)
  const colorOpts = (meta?.colors ?? []).filter((c) => facets && c.slug in facets.colors)
  const countMat = (m: string) => facets?.materials[m] ?? 0
  const countCol = (c: string) => facets?.colors[c] ?? 0

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="eyebrow mb-4 text-fg-muted">{t('material')}</legend>
        <ul className="space-y-1">
          {materialOpts.map(({ slug: m, name }) => {
            const n = countMat(m)
            const checked = f.material.includes(m)
            return (
              <li key={m}>
                <label className={`flex min-h-10 cursor-pointer items-center gap-3 text-[15px] ${!n && !checked ? 'opacity-45' : ''}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleIn('material', m)} className="size-4 accent-[var(--color-olive)]" />
                  <span className="flex-1">{name[lang]}</span>
                  <span className="price text-xs text-fg-muted" aria-hidden="true">{n}</span>
                  <span className="sr-only">({n})</span>
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-4 text-fg-muted">{t('color')}</legend>
        <ul className="grid grid-cols-1 gap-1">
          {colorOpts.map(({ slug: c, name, hex }) => {
            const n = countCol(c)
            const checked = f.color.includes(c)
            return (
              <li key={c}>
                <label className={`flex min-h-10 cursor-pointer items-center gap-3 text-[15px] ${!n && !checked ? 'opacity-45' : ''}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleIn('color', c)} className="peer sr-only" />
                  <span
                    aria-hidden="true"
                    className="size-6 rounded-full border border-border ring-offset-2 ring-offset-bg peer-checked:ring-2 peer-checked:ring-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-focus"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="flex-1 peer-checked:font-medium">{name[lang]}</span>
                  <span className="price text-xs text-fg-muted" aria-hidden="true">{n}</span>
                  <span className="sr-only">({n})</span>
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>

      <PriceRange key={`${f.min}-${f.max}`} min={f.min} max={f.max} onApply={(min, max) => update({ min, max })} />

      <fieldset>
        <legend className="eyebrow mb-4 text-fg-muted">{t('availability')}</legend>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-[15px]">
          <input type="checkbox" checked={f.stock} onChange={() => update({ stock: f.stock ? undefined : '1' })} className="size-4 accent-[var(--color-olive)]" />
          {t('inStockOnly')}
        </label>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-[15px]">
          <input type="checkbox" checked={f.sale} onChange={() => update({ sale: f.sale ? undefined : '1' })} className="size-4 accent-[var(--color-olive)]" />
          {t('onSaleOnly')}
        </label>
      </fieldset>
    </div>
  )
}

function PriceRange({ min, max, onApply }: { min?: number; max?: number; onApply: (min?: string, max?: string) => void }) {
  const t = useT()
  const id = useId()
  const [lo, setLo] = useState(min?.toString() ?? '')
  const [hi, setHi] = useState(max?.toString() ?? '')
  const invalid = lo !== '' && hi !== '' && Number(lo) > Number(hi)

  const apply = () => {
    if (invalid) return
    const clean = (v: string) => (v.replace(/\D/g, '') || undefined)
    if (clean(lo) !== min?.toString() || clean(hi) !== max?.toString()) onApply(clean(lo), clean(hi))
  }

  return (
    <fieldset>
      <legend className="eyebrow mb-4 text-fg-muted">{t('priceRange')}</legend>
      <div className="flex items-center gap-2">
        {([
          [lo, setLo, t('priceFrom'), '0'],
          [hi, setHi, t('priceTo'), '20000000'],
        ] as const).map(([val, set, label, ph], i) => (
          <label key={i} className="flex-1">
            <span className="sr-only">{label}</span>
            <input
              type="text"
              inputMode="numeric"
              value={val}
              placeholder={ph}
              onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
              onBlur={apply}
              onKeyDown={(e) => e.key === 'Enter' && apply()}
              aria-invalid={invalid}
              aria-describedby={invalid ? `${id}-err` : undefined}
              className="price min-h-11 w-full border border-border bg-surface px-3 text-base placeholder:text-fg-muted/60 focus:border-fg focus:outline-none"
            />
          </label>
        ))}
      </div>
      {invalid ? (
        <p id={`${id}-err`} role="alert" className="mt-2 text-xs text-sale">{t('priceErr')}</p>
      ) : null}
    </fieldset>
  )
}

function FilterDrawer({ children, onClose, count, leaving }: { children: React.ReactNode; onClose: () => void; count: number; leaving: boolean }) {
  const t = useT()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-labelledby="filters-title" data-leaving={leaving || undefined}>
      <div className="anim-fade absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="anim-slide-right absolute inset-y-0 right-0 flex w-[min(92vw,400px)] flex-col bg-bg shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-2">
          <h2 id="filters-title" className="font-display text-2xl">{t('filters')}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t('close')} className="inline-flex size-11 items-center justify-center">
            <X className="size-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-6">{children}</div>
        <div className="border-t border-border p-4">
          <button type="button" onClick={onClose} className="btn-primary w-full">
            {t('showResults')} <span className="price">({count})</span>
          </button>
        </div>
      </div>
    </div>
  )
}
