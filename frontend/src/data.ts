// Marketing content for the home page. Products, categories and colours come from the API (src/catalog.ts).

export const collections = [
  { key: 'c1', image: '/images/table-white.jpg', tone: 'bg-surface-muted', to: 'catalog/tables' },
  { key: 'c2', image: '/images/sofa-grey.jpg', tone: 'bg-surface-muted', to: 'catalog?sale=1' },
  { key: 'c3', image: '/images/lamp-round.jpg', tone: 'bg-surface-muted', to: 'catalog?stock=1' },
] as const
