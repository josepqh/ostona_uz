import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { queryClient } from './catalog'
import { Layout } from './components/Layout'
import './index.css'
import CartPage from './pages/CartPage'
import Catalog from './pages/Catalog'
import Checkout, { OrderSuccess } from './pages/Checkout'
import Home, { ShowroomPage } from './pages/Home'
import NotFound from './pages/NotFound'
import ProductPage from './pages/ProductPage'
import { isLang, useUi } from './store'

// Pick the language from the URL before the first render to avoid a flash of the wrong language.
const first = location.pathname.split('/')[1]
if (isLang(first)) useUi.getState().setLang(first)

const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/uz" replace /> },
  {
    path: '/:lang',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'catalog', element: <Catalog /> },
      { path: 'catalog/:category', element: <Catalog /> },
      { path: 'product/:id', element: <ProductPage /> },
      { path: 'showroom', element: <ShowroomPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <Checkout /> },
      { path: 'checkout/success/:number', element: <OrderSuccess /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
