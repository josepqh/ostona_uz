import { Check, Globe, Heart, Menu, Moon, Search, ShoppingBag, Sun, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useLangPath, useT, type Key } from '../i18n'
import { usePresence } from '../motion'
import { cartCount, LANGS, useUi } from '../store'

const nav: Array<{ key: Key; path: string; end?: boolean }> = [
  { key: 'navHome', path: '', end: true },
  { key: 'navCatalog', path: 'catalog', end: true },
  { key: 'navRooms', path: 'catalog/sofas' },
  { key: 'navCollections', path: 'catalog/lighting' },
  { key: 'navShowroom', path: 'showroom' },
]

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`font-logo text-[1.9rem] leading-none font-medium tracking-tight ${className}`}>
      ostona<span className="text-wood">.</span>
    </span>
  )
}

function IconButton({ label, children, badge, onClick }: { label: string; children: React.ReactNode; badge?: number; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={badge ? `${label} (${badge})` : label}
      className="press relative inline-flex size-11 items-center justify-center text-on-header/90 hover:text-on-header"
    >
      {children}
      {badge ? (
        <span key={badge} aria-hidden="true" className="anim-badge price absolute top-1.5 right-1 grid min-w-4 place-items-center rounded-full bg-wood px-1 text-[10px] leading-4 font-semibold text-[#1a1a17]">
          {badge}
        </span>
      ) : null}
    </button>
  )
}

const LANG_NAMES: Record<(typeof LANGS)[number], string> = { uz: 'O‘zbekcha', ru: 'Русский', en: 'English' }

/** One globe button that opens a small language menu (keyboard: arrows, Home/End, Escape). */
function LangMenu() {
  const t = useT()
  const lang = useUi((s) => s.lang)
  const setLang = useUi((s) => s.setLang)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState(false)
  const { mounted, leaving } = usePresence(open, 160)
  const btnRef = useRef<HTMLButtonElement>(null)
  const itemsRef = useRef<Array<HTMLButtonElement | null>>([])
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    itemsRef.current[LANGS.indexOf(lang)]?.focus()
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open, lang])

  // Swap only the language segment so the user stays on the same page.
  const choose = (l: (typeof LANGS)[number]) => {
    setOpen(false)
    btnRef.current?.focus()
    if (l === lang) return
    setLang(l)
    navigate(pathname.replace(/^\/(uz|ru|en)(?=\/|$)/, `/${l}`) + search)
  }

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = LANGS.length
    const go = (k: number) => itemsRef.current[(k + n) % n]?.focus()
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(n - 1)
    else if (e.key === 'Escape') {
      setOpen(false)
      btnRef.current?.focus()
    } else if (e.key === 'Tab') setOpen(false)
    else return
    e.preventDefault()
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('language')}: ${LANG_NAMES[lang]}`}
        className="press relative inline-flex h-11 items-center gap-1.5 px-2.5 text-on-header/90 transition-colors hover:text-on-header"
      >
        <Globe className="size-5" strokeWidth={1.5} aria-hidden="true" />
        <span aria-hidden="true" className="text-[11px] font-semibold tracking-[0.14em] uppercase">{lang}</span>
      </button>
      {mounted ? (
        <div
          role="menu"
          aria-label={t('language')}
          data-leaving={leaving || undefined}
          className="anim-pop absolute top-full right-0 z-50 mt-2 w-44 origin-top-right border border-border bg-bg py-1 text-fg shadow-xl"
        >
          {LANGS.map((l, i) => (
            <button
              key={l}
              ref={(el) => {
                itemsRef.current[i] = el
              }}
              type="button"
              role="menuitemradio"
              aria-checked={lang === l}
              tabIndex={-1}
              onClick={() => choose(l)}
              onKeyDown={(e) => onKey(e, i)}
              className="flex min-h-11 w-full items-center justify-between px-4 text-left text-sm transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none"
            >
              <span>{LANG_NAMES[l]}</span>
              {lang === l ? <Check className="size-4 text-fg" strokeWidth={1.75} aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function Header() {
  const t = useT()
  const lp = useLangPath()
  const { theme, toggleTheme, cart, wishlist, setCartOpen } = useUi()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  // Close the mobile drawer whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }
  const closeRef = useRef<HTMLButtonElement>(null)
  const drawer = usePresence(open, 280)
  const count = cartCount(cart)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      opener?.focus()
    }
  }, [open])

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-bg focus:px-4 focus:py-2">
        {t('skip')}
      </a>
      <div className="bg-olive px-4 py-2 text-center text-xs tracking-wide text-[#f7f5ef] dark:text-[#141412]">{t('promo')}</div>
      <header className="sticky top-0 z-40 bg-header text-on-header">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-1 xl:hidden">
            <IconButton label={t('menu')} onClick={() => setOpen(true)}>
              <Menu className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </IconButton>
          </div>

          <Link to={lp()} aria-label="Ostona" className="xl:mr-10">
            <Logo />
          </Link>

          <nav aria-label="Main" className="hidden flex-1 xl:block">
            <ul className="flex items-center gap-8">
              {nav.map(({ key, path, end }) => (
                <li key={key}>
                  <NavLink
                    to={lp(path)}
                    end={end}
                    className={({ isActive }) =>
                      `nav-link whitespace-nowrap text-[13px] font-medium uppercase tracking-[0.14em] transition-colors hover:text-on-header ${isActive ? 'text-on-header' : 'text-on-header/70'}`
                    }
                  >
                    {t(key)}
                    {key === 'navCollections' ? (
                      <span className="ml-1.5 bg-sale px-1 py-px align-top text-[9px] tracking-normal text-white dark:text-[#141412]">HOT</span>
                    ) : null}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center">
            <LangMenu />
            <IconButton label={theme === 'dark' ? t('themeLight') : t('themeDark')} onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="size-5" strokeWidth={1.5} aria-hidden="true" /> : <Moon className="size-5" strokeWidth={1.5} aria-hidden="true" />}
            </IconButton>
            <IconButton label={t('search')}>
              <Search className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </IconButton>
            <span className="hidden sm:contents">
              <IconButton label={t('account')}>
                <User className="size-5" strokeWidth={1.5} aria-hidden="true" />
              </IconButton>
              <IconButton label={t('wishlist')} badge={wishlist.length}>
                <Heart className="size-5" strokeWidth={1.5} aria-hidden="true" />
              </IconButton>
            </span>
            <IconButton label={t('cart')} badge={count} onClick={() => setCartOpen(true)}>
              <ShoppingBag className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      </header>

      {drawer.mounted ? (
        <div className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label={t('menu')} data-leaving={drawer.leaving || undefined}>
          <div className="anim-fade absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="anim-slide-left absolute inset-y-0 left-0 flex w-[min(88vw,360px)] flex-col bg-bg px-6 pt-4 pb-8 shadow-xl">
            <div className="flex items-center justify-between">
              <Logo />
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label={t('close')} className="press group inline-flex size-11 items-center justify-center">
                <X className="size-5 transition-transform duration-300 group-hover:rotate-90" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile" className="mt-8">
              <ul className="divide-y divide-border border-y border-border">
                {nav.map(({ key, path, end }, i) => (
                  <li key={key} className="anim-item" style={{ animationDelay: `${80 + i * 45}ms` }}>
                    <NavLink to={lp(path)} end={end} onClick={() => setOpen(false)} className="font-display group flex min-h-14 items-center justify-between text-2xl transition-colors hover:text-fg-muted aria-[current=page]:text-olive">
                      {t(key)}
                      <span aria-hidden="true" className="-translate-x-2 text-base opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">→</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-auto flex items-center justify-between">
              <a href="tel:+998712004545" className="price text-sm text-fg-muted">+998 71 200-45-45</a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
