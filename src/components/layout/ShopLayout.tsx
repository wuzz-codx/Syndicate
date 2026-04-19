import { Outlet } from 'react-router-dom'
import { Navbar } from './Navbar'

export function ShopLayout() {
  return (
    <div className="min-h-screen bg-neutral-950">
      <Navbar />
      <main>
        <Outlet />
      </main>
      <footer className="border-t border-neutral-800 py-8 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-neutral-500 text-sm">
            © {new Date().getFullYear()} Syndicate Supply Co. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
