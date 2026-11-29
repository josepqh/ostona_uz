import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { useLangPath, useT } from '../i18n'

// Text sits on the photo's wall, so its colour is fixed (not a theme token): #2e2118 on the wall
// (#c9b091–#e5d2b9) is ≥ 8:1. The CTA uses the site's standard dark button in both themes.
const WALL = '#d8c4a6'

/** Single-image hero: headline on the wall, sofa across the bottom (alternative to the carousel Hero). */
export function HeroSofa() {
  const t = useT()
  const lp = useLangPath()

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden" style={{ backgroundColor: WALL }}>
      <div className="relative flex flex-col md:block md:aspect-[16/9] md:max-h-[860px] md:min-h-[600px] md:w-full">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 aspect-[4/3] w-full md:hidden" style={{ background: `linear-gradient(to bottom, ${WALL} 0%, transparent 22%)` }} />
        <img
          src="/images/hero-sofa.jpg"
          srcSet="/images/hero-sofa-1200.jpg 1200w, /images/hero-sofa.jpg 2000w"
          sizes="100vw"
          alt={t('hsAlt')}
          width={2000}
          height={1333}
          fetchPriority="high"
          // Mirrored so the floor lamp sits on the right and the left wall is free for the headline.
          className="order-2 aspect-[4/3] w-full -scale-x-100 object-cover object-[50%_80%] md:absolute md:inset-0 md:-z-10 md:aspect-auto md:h-full"
        />
        {/* Soft wash so the headline stays legible where the wall darkens. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-[5] hidden h-2/3 bg-gradient-to-b from-[#e9dcc7]/55 to-transparent md:block" />

        <div className="container-page relative order-1 grid gap-8 pt-12 pb-8 max-md:justify-items-center max-md:text-center md:grid-cols-[1.15fr_1fr] md:pt-[clamp(3rem,7vw,7rem)] md:pb-0">
          <h1 id="hero-title" className="hero-rise font-display text-[clamp(2.75rem,6.4vw,6.25rem)] leading-[0.98] text-[#2e2118]">
            {t('hsTitleA')} {t('hsTitleB')}
          </h1>

          <div className="hero-rise flex flex-col gap-6 max-md:items-center md:items-start md:self-end md:pb-2 lg:max-w-sm">
            <p className="text-[15px] leading-relaxed text-[#2e2118] md:text-base">{t('hsText')}</p>
            <Link to={lp('catalog')} className="btn-primary btn-arrow group self-start max-md:self-center !bg-[#1a1a17] !text-[#f7f5ef]">
              {t('hsCta')}
              <ArrowUpRight className="size-4 transition-transform duration-300 ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
