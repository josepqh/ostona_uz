import { Link } from 'react-router'
import { collections } from '../data'
import { useLangPath, useT } from '../i18n'

export function Collections() {
  const t = useT()
  const lp = useLangPath()
  return (
    <section aria-label={t('navCollections')} className="grid gap-1 bg-bg sm:grid-cols-3" id="navCollections">
      {collections.map((c) => (
        <Link key={c.key} to={lp(c.to)} className={`reveal group relative flex aspect-[4/5] flex-col items-center overflow-hidden pt-10 text-center sm:aspect-[3/4] lg:aspect-[4/5] ${c.tone}`}>
          <h2 className="font-display text-[1.75rem] leading-tight lg:text-3xl">{t(c.key)}</h2>
          <span className="link-underline mt-2">{t('shopNow')}</span>
          <div className="mt-6 w-full flex-1 overflow-hidden">
            <img
              src={c.image}
              alt=""
              loading="lazy"
              width={900}
              height={1100}
              className="size-full object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
            />
          </div>
        </Link>
      ))}
    </section>
  )
}
