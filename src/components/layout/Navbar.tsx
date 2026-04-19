import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, User, Menu, X, Search, Package } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useCartStore } from '@/store/cart'

export function Navbar() {
  const { user, profile, signOut } = useAuth()
  const cartCount = useCartStore(s => s.items.reduce((sum, i) => sum + i.qty, 0))
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-50 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/shop" className="flex items-center gap-2">
            <span className="text-xl font-bold text-white tracking-widest uppercase">Syndicate</span>
            <span className="hidden sm:block text-xs text-orange-400 font-medium uppercase tracking-widest">
              Supply Co.
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6">
            <Link to="/shop" className="text-neutral-300 hover:text-white text-sm font-medium transition">
              Shop
            </Link>
            <Link to="/shop?category=apparel" className="text-neutral-300 hover:text-white text-sm font-medium transition">
              Apparel
            </Link>
            <Link to="/shop?category=skateboard" className="text-neutral-300 hover:text-white text-sm font-medium transition">
              Skateboards
            </Link>
            <Link to="/visualizer" className="text-neutral-300 hover:text-white text-sm font-medium transition">
              3D Preview
            </Link>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <Link
              to="/shop/search"
              className="p-2 text-neutral-400 hover:text-white transition"
              aria-label="Search"
            >
              <Search size={18} />
            </Link>

            <Link
              to="/cart"
              className="relative p-2 text-neutral-400 hover:text-white transition"
              aria-label="Cart"
            >
              <ShoppingCart size={18} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-orange-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(v => !v)}
                  className="flex items-center gap-2 p-1.5 rounded-full hover:bg-neutral-800 transition"
                >
                  <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center text-white text-xs font-bold">
                    {profile?.full_name?.[0]?.toUpperCase() ?? <User size={14} />}
                  </div>
                </button>

                {userMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setUserMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-neutral-900 border border-neutral-800 rounded-xl shadow-xl z-20 overflow-hidden">
                      <div className="px-4 py-3 border-b border-neutral-800">
                        <p className="text-white text-sm font-medium truncate">{profile?.full_name}</p>
                        <p className="text-neutral-400 text-xs truncate">{profile?.email}</p>
                      </div>
                      <div className="py-1">
                        <Link
                          to="/account/orders"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition"
                        >
                          <Package size={14} /> My Orders
                        </Link>
                        <Link
                          to="/account/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition"
                        >
                          <User size={14} /> Profile
                        </Link>
                        {(profile?.role === 'admin' || profile?.role === 'staff') && (
                          <Link
                            to="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-orange-400 hover:text-orange-300 hover:bg-neutral-800 transition"
                          >
                            Admin Dashboard
                          </Link>
                        )}
                        <button
                          onClick={() => { setUserMenuOpen(false); handleSignOut() }}
                          className="w-full text-left flex items-center gap-2 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition"
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden sm:block bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition"
              >
                Sign In
              </Link>
            )}

            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2 text-neutral-400 hover:text-white transition"
              onClick={() => setMobileOpen(v => !v)}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-800 bg-neutral-950 px-4 py-4 space-y-3">
          <Link to="/shop" onClick={() => setMobileOpen(false)} className="block text-neutral-300 hover:text-white text-sm font-medium py-2">Shop</Link>
          <Link to="/shop?category=apparel" onClick={() => setMobileOpen(false)} className="block text-neutral-300 hover:text-white text-sm font-medium py-2">Apparel</Link>
          <Link to="/shop?category=skateboard" onClick={() => setMobileOpen(false)} className="block text-neutral-300 hover:text-white text-sm font-medium py-2">Skateboards</Link>
          <Link to="/visualizer" onClick={() => setMobileOpen(false)} className="block text-neutral-300 hover:text-white text-sm font-medium py-2">3D Preview</Link>
          {!user && (
            <Link to="/login" onClick={() => setMobileOpen(false)} className="block bg-orange-500 text-white text-sm font-semibold px-4 py-2 rounded-lg text-center">
              Sign In
            </Link>
          )}
        </div>
      )}
    </header>
  )
}
