import { describe, expect, it } from 'vitest'
import { normalizeUzPhone, readFilters, readSort, toApiQuery } from './lib'

const f = (path: string, category?: string) => readFilters(category, new URLSearchParams(path))

describe('normalizeUzPhone', () => {
  it.each([
    ['+998 90 123 45 67', '+998901234567'],
    ['998901234567', '+998901234567'],
    ['90-123-45-67', '+998901234567'],
  ])('accepts %s', (raw, expected) => expect(normalizeUzPhone(raw)).toBe(expected))

  it.each(['+998 ', '+998 90 123 45', '+998 90 123 45 678', 'abc'])('rejects %s', (raw) => expect(normalizeUzPhone(raw)).toBeNull())
})

describe('readFilters', () => {
  it('drops malformed slugs and numbers instead of passing them to the API', () => {
    const r = f('material=oak,Bad%20Slug,&color=olive,<x>&min=abc&max=-5', 'chairs')
    expect(r).toMatchObject({ category: 'chairs', material: ['oak'], color: ['olive'], min: undefined, max: undefined })
    expect(f('', '../etc').category).toBeUndefined()
  })

  it('reads boolean flags', () => {
    expect(f('stock=1&sale=1')).toMatchObject({ stock: true, sale: true })
    expect(f('stock=true')).toMatchObject({ stock: false })
  })
})

describe('readSort', () => {
  it('falls back to popular for unknown values', () => {
    expect(readSort(new URLSearchParams('sort=price-asc'))).toBe('price-asc')
    expect(readSort(new URLSearchParams('sort=;drop'))).toBe('popular')
  })
})

describe('toApiQuery', () => {
  it('maps URL filters to API params with stable ordering', () => {
    const a = toApiQuery(f('color=teal,olive&material=oak&stock=1&min=100', 'chairs'), { sort: 'new', page: 2 })
    const b = toApiQuery(f('min=100&stock=1&material=oak&color=olive,teal', 'chairs'), { page: 2, sort: 'new' })
    expect(a).toBe(b)
    expect(a).toBe('category=chairs&color=olive%2Cteal&material=oak&min=100&page=2&sort=new&stock=true')
  })

  it('omits empty values', () => {
    expect(toApiQuery(f(''), { sort: undefined, q: '' })).toBe('')
  })
})
