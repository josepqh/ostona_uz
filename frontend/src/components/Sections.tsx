import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, Clock, Mail, MapPin, Phone, RotateCcw, ShieldCheck, Truck, Wrench } from 'lucide-react'
import { InstagramIcon, TelegramIcon, YoutubeIcon } from './BrandIcons'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useLangPath, useT, type Key } from '../i18n'
import { Logo } from './Header'

gsap.registerPlugin(ScrollTrigger)

function EditorialLink({ className, children }: { className: string; children: React.ReactNode }) {
  const lp = useLangPath()
  return <Link to={lp('product/zomin')} className={className}>{children}</Link>
}

export function Editorial() {
  const t = useT()
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-ed-img]', {
          y: 60,
          scale: 1.04,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
        })
      })
      return () => mm.revert()
    },
    { scope: root },
  )

  return (
    <section ref={root} aria-labelledby="ed-title" className="relative overflow-hidden bg-gradient-to-b from-[#4a4c43] via-[#5e6155] to-[#8a8a7d] text-[#f2efe9]">
      <div className="container-page grid items-center gap-10 py-20 md:grid-cols-2 md:py-28">
        <div className="reveal order-2 max-md:text-center md:order-1">
          <p className="eyebrow text-[#e3dfd4]">{t('edEyebrow')}</p>
          <h2 id="ed-title" className="font-display mt-6 leading-[0.9]">
            <span className="block text-[clamp(3rem,7vw,6rem)]">{t('edTitleA')}</span>
            <span className="block text-[clamp(3rem,7vw,6rem)]">{t('edTitleB')}</span>
          </h2>
          <p className="mt-8 max-w-md text-[17px] max-md:mx-auto leading-relaxed text-[#ebe7dd]">{t('edText')}</p>
          <p className="price mt-4 text-sm tracking-wide text-[#d8d3c6]">{t('edSpecs')}</p>
          <EditorialLink className="mt-10 inline-flex min-h-11 items-center border border-[#f2efe9] px-7 text-sm font-medium tracking-[0.04em] transition-colors hover:bg-[#f2efe9] hover:text-[#1a1a17]">
            {t('more')}
          </EditorialLink>
        </div>
        <div className="reveal order-1 md:order-2">
          <div className="aspect-[4/5] overflow-hidden">
            <img data-ed-img src="/images/chair-wall.jpg" alt={`${t('edTitleA')} ${t('edTitleB')}`} loading="lazy" width={900} height={1125} className="size-full object-cover" />
          </div>
        </div>
      </div>
    </section>
  )
}

const benefits: Array<{ icon: typeof Truck; title: Key; desc: Key }> = [
  { icon: Truck, title: 'b1t', desc: 'b1d' },
  { icon: Wrench, title: 'b2t', desc: 'b2d' },
  { icon: ShieldCheck, title: 'b3t', desc: 'b3d' },
  { icon: RotateCcw, title: 'b4t', desc: 'b4d' },
]

export function Benefits() {
  const t = useT()
  return (
    <section aria-label={t('ftHelp')} className="border-b border-border">
      <ul className="container-page grid grid-cols-1 gap-8 py-14 sm:grid-cols-2 lg:grid-cols-4">
        {benefits.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="reveal flex gap-4 max-md:flex-col max-md:items-center max-md:gap-3 max-md:text-center">
            <Icon className="mt-0.5 size-6 shrink-0 text-wood" strokeWidth={1.25} aria-hidden="true" />
            <div>
              <h3 className="text-[15px] font-medium">{t(title)}</h3>
              <p className="mt-1 text-sm text-fg-muted">{t(desc)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Showroom() {
  const t = useT()
  return (
    <section id="navShowroom" aria-labelledby="sr-title" className="container-page grid items-stretch gap-10 py-20 md:grid-cols-2 md:py-28">
      <div className="reveal aspect-[4/3] overflow-hidden md:aspect-auto">
        <img src="/images/dining-round.jpg" alt="" loading="lazy" width={1200} height={900} className="size-full object-cover" />
      </div>
      <div className="reveal flex flex-col justify-center max-md:items-center max-md:text-center md:pl-6 lg:pl-14">
        <p className="eyebrow text-olive">{t('srEyebrow')}</p>
        <h2 id="sr-title" className="font-display mt-5 text-[clamp(2.5rem,4vw,3.75rem)] leading-[1.02]">{t('srTitle')}</h2>
        <p className="mt-6 max-w-md text-fg-muted max-md:mx-auto">{t('srText')}</p>
        <ul className="mt-8 space-y-3 text-sm max-md:w-fit max-md:text-left">
          <li className="flex items-start gap-3">
            <MapPin className="mt-0.5 size-4 shrink-0 text-wood" strokeWidth={1.5} aria-hidden="true" />
            {t('srAddress')}
          </li>
          <li className="flex items-start gap-3">
            <Clock className="mt-0.5 size-4 shrink-0 text-wood" strokeWidth={1.5} aria-hidden="true" />
            {t('srHours')}
          </li>
        </ul>
        <div className="mt-10 flex flex-wrap gap-3 max-md:w-full max-md:max-w-xs max-md:flex-col">
          <a href="#visit" className="btn-primary">{t('srCta')}</a>
          <a href="tel:+998712004545" className="btn-outline price">+998 71 200-45-45</a>
        </div>
      </div>
    </section>
  )
}

/** Internal paths use the router (no full reload); tel:/mailto: stay plain anchors. */
function SmartLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return href.startsWith('/') ? <Link to={href} className={className}>{children}</Link> : <a href={href} className={className}>{children}</a>
}

const footerPaths: Partial<Record<Key, string>> = {
  navCatalog: 'catalog',
  navRooms: 'catalog/sofas',
  navCollections: 'catalog/lighting',
  navShowroom: 'showroom',
}

export function Footer() {
  const t = useT()
  const lp = useLangPath()
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'error' | 'ok'>('idle')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setState(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? 'ok' : 'error')
  }

  const cols: Array<{ title: Key; links: Key[] }> = [
    { title: 'ftShop', links: ['navCatalog', 'navRooms', 'navCollections', 'navShowroom'] },
    { title: 'ftHelp', links: ['ftDelivery', 'ftWarranty', 'ftFaq', 'ftAboutUs'] },
  ]

  return (
    <footer className="bg-header text-on-header">
      <div className="container-page grid gap-12 py-16 max-md:text-center md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.6fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs text-sm text-on-header/70 max-md:mx-auto">{t('ftAbout')}</p>
          <ul className="mt-6 space-y-1 text-sm max-md:mx-auto max-md:w-fit max-md:text-left">
            {[
              { icon: Phone, label: '+998 71 200-45-45', href: 'tel:+998712004545', cls: 'price' },
              { icon: Mail, label: 'hello@ostona.uz', href: 'mailto:hello@ostona.uz', cls: '' },
              { icon: MapPin, label: t('srAddress'), href: lp('showroom'), cls: '' },
            ].map(({ icon: Icon, label, href, cls }) => (
              <li key={href}>
                <SmartLink href={href} className={`group inline-flex min-h-10 items-center gap-3 text-on-header/85 transition-colors hover:text-on-header ${cls}`}>
                  <span className="grid size-9 shrink-0 place-items-center border border-on-header/20 transition-colors group-hover:border-on-header/60 group-hover:bg-on-header/5">
                    <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  {label}
                </SmartLink>
              </li>
            ))}
          </ul>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={t(c.title)}>
            <h2 className="eyebrow text-on-header/60">{t(c.title)}</h2>
            <ul className="mt-5 space-y-3 text-sm">
              {c.links.map((l) => (
                <li key={l}>
                  <Link to={lp(footerPaths[l] ?? '')} className="nav-link text-on-header/85 transition-colors hover:text-on-header">{t(l)}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="eyebrow text-on-header/60">{t('ftNews')}</h2>
          <p className="mt-5 text-sm text-on-header/70">{t('ftNewsText')}</p>
          <form onSubmit={submit} noValidate className="mt-5">
            <label htmlFor="news-email" className="sr-only">{t('ftEmail')}</label>
            <div className="flex border-b border-on-header/40 focus-within:border-on-header">
              <input
                id="news-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (state !== 'idle') setState('idle')
                }}
                placeholder="ism@mail.uz"
                aria-invalid={state === 'error'}
                aria-describedby="news-msg"
                className="min-h-11 flex-1 bg-transparent text-base text-on-header placeholder:text-on-header/40 focus:outline-none"
              />
              <button type="submit" className="press group inline-flex min-h-11 items-center gap-1.5 px-2 text-xs font-medium uppercase tracking-[0.16em]">
                {t('ftSubscribe')}
                <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <p id="news-msg" role="status" className={`mt-2 min-h-5 text-xs ${state === 'error' ? 'text-[#f08a74]' : 'text-on-header/70'}`}>
              {state === 'error' ? t('ftEmailErr') : state === 'ok' ? t('ftThanks') : ''}
            </p>
          </form>
          <ul className="mt-6 flex gap-2 max-md:justify-center" aria-label={t('ftSocial')}>
            {[
              { Icon: InstagramIcon, label: 'Instagram', href: 'https://instagram.com/ostona.home' },
              { Icon: TelegramIcon, label: 'Telegram', href: 'https://t.me/ostona_home' },
              { Icon: YoutubeIcon, label: 'YouTube', href: 'https://youtube.com/@ostona.home' },
            ].map(({ Icon, label, href }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${label} (${t('newTab')})`}
                  className="press grid size-11 place-items-center border border-on-header/20 text-on-header/85 hover:-translate-y-0.5 hover:border-on-header hover:bg-on-header hover:text-header"
                >
                  <Icon className="size-5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-on-header/15">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-on-header/60 max-sm:items-center max-sm:text-center sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Ostona. {t('ftRights')}</p>
          <div className="flex gap-6">
            <a href="#privacy" className="nav-link transition-colors hover:text-on-header">{t('ftPrivacy')}</a>
            <a href="#offer" className="nav-link transition-colors hover:text-on-header">{t('ftOffer')}</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
