import type { DeliveryMethod, PaymentMethod } from './cart'
import type { Key } from './i18n'
import { normalizeUzPhone } from './lib'

export interface Form {
  name: string
  phone: string
  email: string
  delivery: DeliveryMethod
  region: string
  city: string
  street: string
  apartment: string
  landmark: string
  assembly: boolean
  payment: PaymentMethod
  comment: string
  agree: boolean
}

export type Errors = Partial<Record<keyof Form, Key>>

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validate(f: Form): Errors {
  const e: Errors = {}
  if (f.name.trim().length < 2) e.name = 'nameErr'
  if (!normalizeUzPhone(f.phone)) e.phone = 'phoneErr'
  if (f.email.trim() && !EMAIL.test(f.email.trim())) e.email = 'errEmail'
  if (f.delivery === 'regional') {
    if (!f.region) e.region = 'errRegion'
    if (f.city.trim().length < 2) e.city = 'errCity'
  }
  if (f.delivery !== 'pickup' && f.street.trim().length < 3) e.street = 'errStreet'
  if (!f.agree) e.agree = 'errAgree'
  return e
}

// Order matters: the error summary and focus follow the visual order of the form.
export const fieldOrder: Array<keyof Form> = ['name', 'phone', 'email', 'region', 'city', 'street', 'agree']

