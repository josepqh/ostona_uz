import { Check, CreditCard, Store, Truck, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { computeTotals, regions, type DeliveryMethod } from '../cart'
import { EmptyCart, TotalsList } from '../components/Cart'
import { fieldOrder, validate, type Form } from '../checkout'
import { useCart } from '../hooks'
import { useMeta } from '../catalog'
import { formatPrice, useLangPath, useT, type Key } from '../i18n'
import { normalizeUzPhone, useTitle } from '../lib'
import { apiPost, newIdempotencyKey, type OrderOut } from '../api'
import { useUi } from '../store'
import { PromoField } from './CartPage'

export default function Checkout() {
  const t = useT()
  const lp = useLangPath()
  const navigate = useNavigate()
  const { lang, promo, recordOrder } = useUi()
  const { lines, loading: cartLoading } = useCart()
  const { color } = useMeta()
  const [f, setF] = useState<Form>({
    name: '', phone: '+998 ', email: '', delivery: 'courier', region: '', city: '', street: '', apartment: '', landmark: '',
    assembly: false, payment: 'cash', comment: '', agree: false,
  })
  const [touched, setTouched] = useState<Partial<Record<keyof Form, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [serverError, setServerError] = useState<Key | null>(null)
  // One key per checkout attempt: a retry after a timeout can't create a duplicate order.
  const [idemKey] = useState(newIdempotencyKey)
  const summaryRef = useRef<HTMLDivElement>(null)
  useTitle(t('coTitle'))

  const totals = computeTotals(lines, { delivery: f.delivery, assembly: f.assembly, promo })
  const errors = validate(f)
  const shown = (k: keyof Form) => (submitted || touched[k] ? errors[k] : undefined)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((prev) => ({ ...prev, [k]: v }))
  const blur = (k: keyof Form) => () => setTouched((prev) => ({ ...prev, [k]: true }))
  const summary = fieldOrder.filter((k) => errors[k])

  useEffect(() => {
    if (submitted && summary.length) summaryRef.current?.focus()
    // Only when a submit attempt fails, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted])

  if (cartLoading && !lines.length) {
    return <div className="container-page min-h-[50vh] pt-12" role="status">{t('loading')}</div>
  }
  if (!lines.length) {
    return (
      <div className="container-page pt-12 pb-24">
        <h1 className="font-display text-5xl">{t('coTitle')}</h1>
        <EmptyCart />
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    setSubmitted(true)
    if (Object.keys(errors).length) {
      summaryRef.current?.focus()
      return
    }
    setSending(true)
    setServerError(null)
    const res = await apiPost<OrderOut>(
      'orders/',
      {
        items: lines.map((l) => ({ variant: l.variant.sku, qty: l.qty })),
        name: f.name,
        phone: f.phone,
        email: f.email,
        delivery: f.delivery,
        region: f.delivery === 'regional' ? f.region : '',
        city: f.city,
        street: f.street,
        apartment: f.apartment,
        landmark: f.landmark,
        assembly: f.assembly,
        payment: f.payment,
        comment: f.comment,
        promo,
        agree: f.agree,
      },
      { idempotencyKey: idemKey },
    )
    setSending(false)
    if (!res.ok) {
      setServerError(res.status === 0 ? 'errNetwork' : res.status === 409 ? 'errStock' : res.status === 429 ? 'errThrottle' : 'errServer')
      return
    }
    const o = res.data
    const regionName = regions.find((r) => r.id === o.address.region)?.name[lang]
    recordOrder({
      number: o.number,
      createdAt: new Date().toISOString(),
      name: f.name.trim(),
      phone: normalizeUzPhone(f.phone)!,
      delivery: o.delivery_method,
      payment: o.payment_method,
      address:
        o.delivery_method === 'pickup'
          ? t('dPickupDesc').split(' · ')[0]
          : [regionName, o.address.city, o.address.street, o.address.apartment, o.address.landmark].filter(Boolean).join(', '),
      lines: lines.map((l) => ({ key: l.key, qty: l.qty, unitPrice: l.unitPrice })),
      total: o.total,
    })
    navigate(lp(`checkout/success/${o.number}`), { replace: true })
  }

  const deliveryOptions: Array<{ id: DeliveryMethod; icon: typeof Truck; title: Key; desc: Key; price: number }> = [
    { id: 'courier', icon: Truck, title: 'dCourier', desc: 'dCourierDesc', price: computeTotals(lines, { delivery: 'courier' }).delivery },
    { id: 'regional', icon: Truck, title: 'dRegional', desc: 'dRegionalDesc', price: computeTotals(lines, { delivery: 'regional' }).delivery },
    { id: 'pickup', icon: Store, title: 'dPickup', desc: 'dPickupDesc', price: 0 },
  ]
  const assemblyPrice = computeTotals(lines, { delivery: f.delivery, assembly: true }).assembly

  return (
    <div className="container-page pt-8 pb-24 md:pt-12">
      <h1 className="font-display text-[clamp(2.5rem,5vw,4rem)] leading-none">{t('coTitle')}</h1>
      <p className="mt-3 text-fg-muted">{t('coGuest')}</p>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_400px]">
        <form onSubmit={submit} noValidate className="space-y-12">
          {submitted && summary.length ? (
            <div ref={summaryRef} tabIndex={-1} role="alert" aria-labelledby="err-title" className="border-l-2 border-sale bg-sale/8 p-5 focus:outline-none">
              <p id="err-title" className="font-medium">{t('errSummary')}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {summary.map((k) => (
                  <li key={k}>
                    <a href={`#f-${k}`} onClick={(e) => { e.preventDefault(); document.getElementById(`f-${k}`)?.focus() }} className="text-sale underline underline-offset-2">
                      {t(errors[k]!)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <Section n={1} title={t('coContact')}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="name" label={t('yourName')} required error={shown('name') && t(shown('name')!)}>
                <input id="f-name" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} onBlur={blur('name')} {...aria('name', shown('name'))} className={inputCls} />
              </Field>
              <Field id="phone" label={t('phone')} required error={shown('phone') && t(shown('phone')!)} help={t('phoneHelp')}>
                <input id="f-phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} onBlur={blur('phone')} {...aria('phone', shown('phone'), true)} className={`price ${inputCls}`} />
              </Field>
              <Field id="email" label={t('email')} error={shown('email') && t(shown('email')!)} help={t('emailHelp')} className="sm:col-span-2">
                <input id="f-email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} onBlur={blur('email')} {...aria('email', shown('email'), true)} className={inputCls} />
              </Field>
            </div>
          </Section>

          <Section n={2} title={t('coDelivery')}>
            <fieldset>
              <legend className="sr-only">{t('coDelivery')}</legend>
              <div className="grid gap-3">
                {deliveryOptions.map((o) => (
                  <OptionCard key={o.id} name="delivery" checked={f.delivery === o.id} onChange={() => set('delivery', o.id)} icon={o.icon} title={t(o.title)} desc={t(o.desc)} aside={o.price ? formatPrice(o.price, lang) : t('free')} />
                ))}
              </div>
            </fieldset>

            {f.delivery !== 'pickup' ? (
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                {f.delivery === 'regional' ? (
                  <>
                    <Field id="region" label={t('region')} required error={shown('region') && t(shown('region')!)}>
                      <select id="f-region" autoComplete="address-level1" value={f.region} onChange={(e) => set('region', e.target.value)} onBlur={blur('region')} {...aria('region', shown('region'))} className={inputCls}>
                        <option value="">{t('chooseRegion')}</option>
                        {regions.slice(1).map((r) => (
                          <option key={r.id} value={r.id}>{r.name[lang]}</option>
                        ))}
                      </select>
                    </Field>
                    <Field id="city" label={t('city')} required error={shown('city') && t(shown('city')!)}>
                      <input id="f-city" autoComplete="address-level2" value={f.city} onChange={(e) => set('city', e.target.value)} onBlur={blur('city')} {...aria('city', shown('city'))} className={inputCls} />
                    </Field>
                  </>
                ) : null}
                <Field id="street" label={t('street')} required error={shown('street') && t(shown('street')!)} className="sm:col-span-2">
                  <input id="f-street" autoComplete="street-address" value={f.street} onChange={(e) => set('street', e.target.value)} onBlur={blur('street')} {...aria('street', shown('street'))} className={inputCls} />
                </Field>
                <Field id="apartment" label={t('apartment')}>
                  <input id="f-apartment" value={f.apartment} onChange={(e) => set('apartment', e.target.value)} className={inputCls} />
                </Field>
                <Field id="landmark" label={t('landmark')}>
                  <input id="f-landmark" value={f.landmark} placeholder={t('landmarkPh')} onChange={(e) => set('landmark', e.target.value)} className={inputCls} />
                </Field>
                <label className="flex cursor-pointer gap-3 border border-border p-4 sm:col-span-2 has-[:checked]:border-fg">
                  <input type="checkbox" checked={f.assembly} onChange={(e) => set('assembly', e.target.checked)} className="mt-1 size-4 accent-[var(--color-olive)]" />
                  <span className="flex-1">
                    <span className="flex justify-between gap-3 font-medium">
                      {t('assemblyOpt')}
                      <span className="price font-normal">{assemblyPrice ? formatPrice(assemblyPrice, lang) : t('free')}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-fg-muted">{t('assemblyDesc')}</span>
                  </span>
                </label>
              </div>
            ) : null}
          </Section>

          <Section n={3} title={t('coPayment')}>
            <fieldset>
              <legend className="sr-only">{t('coPayment')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionCard name="payment" checked={f.payment === 'cash'} onChange={() => set('payment', 'cash')} icon={Wallet} title={t('pCash')} />
                <OptionCard name="payment" checked={f.payment === 'card'} onChange={() => set('payment', 'card')} icon={CreditCard} title={t('pCard')} desc={t('pCardDesc')} />
              </div>
            </fieldset>
            <p className="mt-3 text-sm text-fg-muted">{t('pOnlineSoon')}</p>

            <div className="mt-6">
              <label htmlFor="f-comment" className="text-sm font-medium">{t('comment')}</label>
              <textarea id="f-comment" rows={3} maxLength={500} value={f.comment} onChange={(e) => set('comment', e.target.value)} className={`${inputCls} mt-2 py-3`} />
            </div>

            <div className="mt-6">
              <label className="flex cursor-pointer items-start gap-3 text-[15px]">
                <input id="f-agree" type="checkbox" checked={f.agree} onChange={(e) => set('agree', e.target.checked)} {...aria('agree', shown('agree'))} className="mt-1 size-4 accent-[var(--color-olive)]" />
                <span>
                  {t('agree')} <span className="text-sale" aria-hidden="true">*</span>
                </span>
              </label>
              {shown('agree') ? <p id="e-agree" className="mt-1.5 text-sm text-sale">{t(shown('agree')!)}</p> : null}
            </div>
          </Section>

          <div className="lg:hidden">
            <TotalsList totals={totals} />
          </div>
          {serverError ? (
            <p role="alert" className="border-l-2 border-sale bg-sale/8 p-4 text-sm">{t(serverError)}</p>
          ) : null}
          <button type="submit" disabled={sending} aria-busy={sending} className="btn-primary h-14 w-full text-base disabled:opacity-60">
            {sending ? t('placing') : `${t('placeOrder')} · ${formatPrice(totals.total, lang)}`}
          </button>
        </form>

        <aside aria-labelledby="co-summary" className="h-fit space-y-6 bg-surface-muted p-6 lg:sticky lg:top-24">
          <div className="flex items-baseline justify-between">
            <h2 id="co-summary" className="font-display text-2xl">{t('orderSummary')}</h2>
            <Link to={lp('cart')} className="text-sm underline underline-offset-4">{t('edit')}</Link>
          </div>
          <ul className="divide-y divide-border">
            {lines.map((l) => (
              <li key={l.key} className="flex gap-3 py-3">
                <div className="relative shrink-0">
                  <img src={l.product.images[0]} alt="" width={56} height={70} className="h-[70px] w-14 object-cover" />
                  <span className="price absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-fg text-[11px] text-bg">{l.qty}</span>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{l.product.name[lang]}</p>
                  <p className="text-fg-muted">
                    {color(l.variant.color)?.name[lang]}
                    {l.variant.stock === 0 ? ` · ${t('madeToOrder')}` : ''}
                  </p>
                </div>
                <p className="price text-sm">{formatPrice(l.lineTotal, lang)}</p>
              </li>
            ))}
          </ul>
          <PromoField />
          <TotalsList totals={totals} />
        </aside>
      </div>
    </div>
  )
}

const inputCls =
  'min-h-12 w-full border border-border bg-surface px-3 text-base focus:border-fg focus:outline-none aria-[invalid=true]:border-sale'

function aria(k: string, error: unknown, hasHelp = false) {
  const ids = [error ? `e-${k}` : '', hasHelp ? `h-${k}` : ''].filter(Boolean).join(' ')
  return { 'aria-invalid': !!error, 'aria-describedby': ids || undefined }
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`s-${n}`}>
      <h2 id={`s-${n}`} className="flex items-center gap-3 border-b border-border pb-3 text-lg font-medium">
        <span aria-hidden="true" className="price grid size-7 place-items-center rounded-full border border-fg text-sm">{n}</span>
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  )
}

function Field({ id, label, required, error, help, className = '', children }: { id: string; label: string; required?: boolean; error?: string | false; help?: string; className?: string; children: React.ReactNode }) {
  const t = useT()
  return (
    <div className={className}>
      <label htmlFor={`f-${id}`} className="text-sm font-medium">
        {label} {required ? <><span className="text-sale" aria-hidden="true">*</span><span className="sr-only">({t('required')})</span></> : null}
      </label>
      <div className="mt-2">{children}</div>
      {error ? (
        <p id={`e-${id}`} className="mt-1.5 text-sm text-sale">{error}</p>
      ) : help ? (
        <p id={`h-${id}`} className="mt-1.5 text-xs text-fg-muted">{help}</p>
      ) : null}
    </div>
  )
}

function OptionCard({ name, checked, onChange, icon: Icon, title, desc, aside }: { name: string; checked: boolean; onChange: () => void; icon: typeof Truck; title: string; desc?: string; aside?: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-4 border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${checked ? 'border-fg bg-surface' : 'border-border hover:border-fg/50'}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <Icon className="mt-0.5 size-5 shrink-0 text-wood" strokeWidth={1.25} aria-hidden="true" />
      <span className="flex-1">
        <span className="flex justify-between gap-3 font-medium">
          {title}
          {aside ? <span className="price shrink-0 font-normal">{aside}</span> : null}
        </span>
        {desc ? <span className="mt-0.5 block text-sm text-fg-muted">{desc}</span> : null}
      </span>
      <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border ${checked ? 'border-fg bg-fg text-bg' : 'border-border'}`}>
        {checked ? <Check className="size-3" strokeWidth={2.5} /> : null}
      </span>
    </label>
  )
}

export function OrderSuccess() {
  const t = useT()
  const lp = useLangPath()
  const { number } = useParams()
  const { lang, lastOrder } = useUi()
  useTitle(t('okTitle'))
  const order = lastOrder?.number === number ? lastOrder : undefined

  if (!order) {
    return (
      <section className="container-page flex min-h-[50vh] flex-col items-center justify-center py-24 text-center">
        <h1 className="font-display text-4xl">{t('okMissing')}</h1>
        <Link to={lp('catalog')} className="btn-primary mt-8">{t('toCatalog')}</Link>
      </section>
    )
  }

  const deliveryKey: Record<DeliveryMethod, Key> = { courier: 'dCourier', regional: 'dRegional', pickup: 'dPickup' }
  return (
    <section className="container-page flex flex-col items-center py-20 text-center md:py-28">
      <span className="grid size-16 place-items-center rounded-full bg-olive text-[#f7f5ef] dark:text-[#141412]">
        <Check className="size-8" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h1 className="font-display mt-8 text-[clamp(2.5rem,5vw,4rem)] leading-none">{t('okTitle')}</h1>
      <p className="mt-6 text-sm text-fg-muted">{t('okNumber')}</p>
      <p className="price mt-1 text-2xl font-medium tracking-wide">{order.number}</p>
      <p className="mt-6 max-w-lg text-fg-muted">{t('okNext')}</p>

      <dl className="mt-10 grid w-full max-w-lg gap-4 border-y border-border py-6 text-left text-sm sm:grid-cols-2">
        <div>
          <dt className="text-fg-muted">{t('okDelivery')}</dt>
          <dd className="mt-1">{t(deliveryKey[order.delivery])}<span className="block text-fg-muted">{order.address}</span></dd>
        </div>
        <div>
          <dt className="text-fg-muted">{t('okPayment')}</dt>
          <dd className="mt-1">{order.payment === 'cash' ? t('pCash') : t('pCard')}</dd>
          <dd className="price mt-1 text-lg">{formatPrice(order.total, lang)}</dd>
        </div>
      </dl>
      <Link to={lp('catalog')} className="btn-primary mt-10">{t('continueShopping')}</Link>
    </section>
  )
}
