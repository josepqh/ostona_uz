import { Link } from 'react-router'
import { useTitle } from '../lib'
import { useLangPath, useT } from '../i18n'

export default function NotFound() {
  const t = useT()
  const lp = useLangPath()
  useTitle(t('notFound'))
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <p className="font-display text-8xl text-wood">404</p>
      <h1 className="font-display mt-4 text-4xl">{t('notFound')}</h1>
      <p className="mt-3 max-w-md text-fg-muted">{t('notFoundText')}</p>
      <Link to={lp('catalog')} className="btn-primary mt-8">{t('toCatalog')}</Link>
    </section>
  )
}
