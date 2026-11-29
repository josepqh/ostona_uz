import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { MAX_QTY, type DeliveryMethod, type PaymentMethod } from './cart'

export const LANGS = ['uz', 'ru', 'en'] as const
export type Lang = (typeof LANGS)[number]
export type Theme = 'light' | 'dark'

export const isLang = (v: string | undefined): v is Lang => !!v && (LANGS as readonly string[]).includes(v)

export interface PlacedOrder {
  number: string
  createdAt: string
  name: string
  phone: string
  delivery: DeliveryMethod
  payment: PaymentMethod
  address: string
  lines: Array<{ key: string; qty: number; unitPrice: number }>
  total: number
}

/** Cart key is `${productId}:${variantId}` so variants are tracked separately. */
interface UiState {
  lang: Lang
  theme: Theme
  cart: Record<string, number>
  wishlist: string[]
  toast: string
  toastAction?: { label: string; run: () => void }
  cartOpen: boolean
  promo: string
  setPromo: (code: string) => void
  lastOrder?: PlacedOrder
  setCartOpen: (open: boolean) => void
  setQty: (key: string, qty: number) => void
  removeLine: (key: string) => number
  clearCart: () => void
  recordOrder: (order: PlacedOrder) => void
  setLang: (lang: Lang) => void
  toggleTheme: () => void
  addToCart: (key: string, qty?: number) => void
  toggleWish: (id: string) => void
  showToast: (msg: string, action?: { label: string; run: () => void }) => void
}

const initialTheme = (): Theme =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light'

let toastTimer: number | undefined

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      lang: 'uz',
      theme: initialTheme(),
      cart: {},
      wishlist: [],
      toast: '',
      toastAction: undefined,
      cartOpen: false,
      promo: '',
      setPromo: (promo) => set({ promo: promo.trim().toUpperCase() }),
      lastOrder: undefined,
      setCartOpen: (cartOpen) => set({ cartOpen }),
      setQty: (key, qty) =>
        set((s) => {
          const cart = { ...s.cart }
          if (qty < 1) delete cart[key]
          else cart[key] = Math.min(MAX_QTY, qty)
          return { cart }
        }),
      removeLine: (key) => {
        let removed = 0
        set((s) => {
          removed = s.cart[key] ?? 0
          const cart = { ...s.cart }
          delete cart[key]
          return { cart }
        })
        return removed
      },
      clearCart: () => set({ cart: {} }),
      recordOrder: (order) => set({ lastOrder: order, cart: {}, promo: '' }),
      setLang: (lang) => {
        document.documentElement.lang = lang
        set({ lang })
      },
      toggleTheme: () =>
        set((s) => {
          const theme: Theme = s.theme === 'dark' ? 'light' : 'dark'
          document.documentElement.classList.toggle('dark', theme === 'dark')
          try {
            localStorage.setItem('ostona-theme', theme)
          } catch {
            /* storage unavailable */
          }
          return { theme }
        }),
      addToCart: (key, qty = 1) =>
        set((s) => ({ cart: { ...s.cart, [key]: Math.min(MAX_QTY, (s.cart[key] ?? 0) + qty) } })),
      toggleWish: (id) =>
        set((s) => ({
          wishlist: s.wishlist.includes(id) ? s.wishlist.filter((w) => w !== id) : [...s.wishlist, id],
        })),
      showToast: (msg, action) => {
        window.clearTimeout(toastTimer)
        set({ toast: msg, toastAction: action })
        toastTimer = window.setTimeout(() => set({ toast: '', toastAction: undefined }), action ? 6000 : 3500)
      },
    }),
    {
      name: 'ostona-ui',
      version: 1,
      // v0 keys were `slug:variantId` (e.g. zomin:zomin-ol); the API identifies variants by SKU (OST-ZOMIN-OL).
      migrate: (persisted, version) => {
        const state = persisted as Partial<UiState>
        if (version < 1 && state.cart) {
          state.cart = Object.fromEntries(
            Object.entries(state.cart).map(([k, q]) => {
              const [slug, v] = k.split(':')
              return [v?.startsWith('OST-') ? k : `${slug}:OST-${(v ?? '').toUpperCase()}`, q]
            }),
          )
        }
        return state as Pick<UiState, 'cart' | 'promo' | 'wishlist' | 'lastOrder'> & { lastOrder: PlacedOrder | undefined }
      },
      partialize: (s) => ({ cart: s.cart, promo: s.promo, wishlist: s.wishlist, lastOrder: s.lastOrder }),
    },
  ),
)

export const cartCount = (cart: Record<string, number>) => Object.values(cart).reduce((a, b) => a + b, 0)
