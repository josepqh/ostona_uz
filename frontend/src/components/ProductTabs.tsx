import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useProducts, type Product } from '../catalog'
import { useLangPath, useT, type Key } from '../i18n'
import { LoadError, ProductCard, ProductCardSkeleton } from './ProductCard'

const tabs: Array<{ id: Product['tabs'][number]; key: Key }> = [
  { id: 'trend', key: 'tabTrend' },
  { id: 'top', key: 'tabTop' },
  { id: 'new', key: 'tabNew' },
]

export function ProductTabs() {
  const t = useT()
  const lp = useLangPath()
  const [active, setActive] = useState<(typeof tabs)[number]['id']>('trend')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const q = useProducts(`page_size=8&tab=${active}`)

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + tabs.length) % tabs.length
    setActive(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <section id="products" aria-labelledby="products-title" className="container-page py-20 md:py-28">
      <h2 id="products-title" className="sr-only">{t('tabsLabel')}</h2>
      <div role="tablist" aria-label={t('tabsLabel')} className="reveal mb-12 flex justify-center gap-8">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            id={`tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={active === tab.id}
            aria-controls="tabpanel"
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => setActive(tab.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={`relative min-h-11 px-1 text-[13px] font-semibold uppercase tracking-[0.18em] transition-colors ${active === tab.id ? 'text-fg' : 'text-fg-muted hover:text-fg'}`}
          >
            {t(tab.key)}
            <span aria-hidden="true" className={`absolute inset-x-0 bottom-1.5 h-px bg-sale transition-transform duration-300 ${active === tab.id ? 'scale-x-100' : 'scale-x-0'}`} />
          </button>
        ))}
      </div>

      <ul id="tabpanel" role="tabpanel" aria-labelledby={`tab-${active}`} className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-8 lg:grid-cols-4 lg:gap-y-14">
        {q.isPending
          ? Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)
          : (q.data?.results ?? []).map((p, i) => <ProductCard key={`${active}-${p.slug}`} p={p} i={i} />)}
      </ul>

      {q.isError && !q.data ? <LoadError onRetry={() => void q.refetch()} /> : null}

      <div className="mt-14 text-center">
        <Link to={lp('catalog')} className="btn-primary px-10 text-xs uppercase tracking-[0.18em]">{t('shopAll')}</Link>
      </div>
    </section>
  )
}
