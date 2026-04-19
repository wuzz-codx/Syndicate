import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ShopLayout } from '@/components/layout/ShopLayout'
import { AdminLayout } from '@/components/layout/AdminLayout'

// Auth pages
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'

// Shop pages (lazy loaded)
const ShopPage            = lazy(() => import('@/pages/shop/ShopPage'))
const ProductDetailPage   = lazy(() => import('@/pages/shop/ProductDetailPage'))
const CartPage            = lazy(() => import('@/pages/shop/CartPage'))
const CheckoutPage        = lazy(() => import('@/pages/shop/CheckoutPage'))
const CheckoutSuccessPage = lazy(() => import('@/pages/shop/CheckoutSuccessPage'))
const VisualizerPage      = lazy(() => import('@/pages/shop/VisualizerPage'))

// Account pages
const OrdersPage      = lazy(() => import('@/pages/account/OrdersPage'))
const OrderDetailPage = lazy(() => import('@/pages/account/OrderDetailPage'))
const ProfilePage     = lazy(() => import('@/pages/account/ProfilePage'))

// Admin pages
const AdminDashboard       = lazy(() => import('@/pages/admin/AdminDashboard'))
const AdminProductsPage    = lazy(() => import('@/pages/admin/AdminProductsPage'))
const AdminCategoriesPage  = lazy(() => import('@/pages/admin/AdminCategoriesPage'))
const AdminInventoryPage   = lazy(() => import('@/pages/admin/AdminInventoryPage'))
const AdminOrdersPage      = lazy(() => import('@/pages/admin/AdminOrdersPage'))
const AdminCustomersPage   = lazy(() => import('@/pages/admin/AdminCustomersPage'))
const AdminAnalyticsPage   = lazy(() => import('@/pages/admin/AdminAnalyticsPage'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60, retry: 1 } },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Navigate to="/shop" replace />} />

              {/* Auth */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Shop + Account */}
              <Route element={<ShopLayout />}>
                <Route path="/shop" element={<ShopPage />} />
                <Route path="/shop/product/:slug" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/visualizer" element={<VisualizerPage />} />
                <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
                <Route path="/checkout/success" element={<ProtectedRoute><CheckoutSuccessPage /></ProtectedRoute>} />
                <Route path="/account/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
                <Route path="/account/orders/:id" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
                <Route path="/account/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              </Route>

              {/* Admin */}
              <Route
                path="/admin"
                element={<ProtectedRoute allowedRoles={['admin', 'staff']}><AdminLayout /></ProtectedRoute>}
              >
                <Route index element={<AdminDashboard />} />
                <Route path="products" element={<AdminProductsPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="inventory" element={<AdminInventoryPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="analytics" element={<ProtectedRoute allowedRoles={['admin']}><AdminAnalyticsPage /></ProtectedRoute>} />
              </Route>

              <Route
                path="/unauthorized"
                element={
                  <div className="flex items-center justify-center min-h-screen text-center">
                    <div>
                      <h1 className="text-2xl font-bold text-white mb-2">Unauthorized</h1>
                      <p className="text-neutral-400">You don't have access to this page.</p>
                    </div>
                  </div>
                }
              />
              <Route path="*" element={<Navigate to="/shop" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

