import { useEffect } from 'react'

import { Navigate, Outlet, ScrollRestoration, useLocation, useParams } from 'react-router'
import { useScrollReveal } from '../reveal'
import { isLang, useUi } from '../store'
import { CartDrawer } from './Cart'
import { Header } from './Header'
import { Toaster } from './ProductCard'
import { Footer } from './Sections'

/** Validates the `:lang` URL segment and keeps the store in sync with it. */
export function Layout() {
  const { lang } = useParams()
  const { pathname, search } = useLocation()
  const storeLang = useUi((s) => s.lang)
  const setLang = useUi((s) => s.setLang)

  useEffect(() => {
    if (isLang(lang) && lang !== storeLang) setLang(lang)
  }, [lang, storeLang, setLang])
  useScrollReveal(pathname)

  if (!isLang(lang)) {
    const rest = pathname.split('/').slice(2).join('/')
    return <Navigate to={`/uz${rest ? `/${rest}` : ''}${search}`} replace />
  }

  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="focus:outline-none">
        {/* Keyed by path so each page plays its entrance; query changes (filters) don't re-trigger it. */}
        <div key={pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <Footer />
      <CartDrawer />
      <Toaster />
      <ScrollRestoration />
    </>
  )
}
