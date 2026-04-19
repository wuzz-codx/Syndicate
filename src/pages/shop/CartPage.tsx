import { Link } from 'react-router-dom'
import { useCartStore } from '@/store/cart'
import { formatCurrency } from '@/lib/utils'
import { Trash2, Plus, Minus, ShoppingCart } from 'lucide-react'

export default function CartPage() {
  const { items, removeItem, updateQty, subtotal } = useCartStore()
  const sub = subtotal()
  const shipping = sub >= 1500 ? 0 : 150
  const total = sub + shipping

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <ShoppingCart size={48} className="mx-auto text-neutral-600 mb-4" />
        <h2 className="text-xl font-semibold text-white mb-2">Your cart is empty</h2>
        <p className="text-neutral-400 mb-6">Looks like you haven't added anything yet.</p>
        <Link
          to="/shop"
          className="inline-block bg-orange-500 hover:bg-orange-600 text-white font-semibold px-6 py-2.5 rounded-xl transition"
        >
          Continue Shopping
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-2xl font-bold text-white mb-8">Shopping Cart ({items.length})</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Items */}
        <div className="lg:col-span-2 space-y-4">
          {items.map(item => (
            <div key={item.variantId} className="flex gap-4 bg-neutral-900 border border-neutral-800 rounded-xl p-4">
              <div className="w-20 h-20 bg-neutral-800 rounded-lg overflow-hidden shrink-0">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-neutral-700 rounded-lg" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-white font-medium truncate">{item.productName}</h3>
                <p className="text-neutral-400 text-sm">{item.variantLabel}</p>
                <p className="text-orange-400 font-semibold text-sm mt-1">{formatCurrency(item.unitPrice)}</p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <button
                  onClick={() => removeItem(item.variantId)}
                  className="text-neutral-500 hover:text-red-400 transition"
                >
                  <Trash2 size={14} />
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQty(item.variantId, item.qty - 1)}
                    className="w-7 h-7 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center transition"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="text-white text-sm w-5 text-center">{item.qty}</span>
                  <button
                    onClick={() => updateQty(item.variantId, item.qty + 1)}
                    disabled={item.qty >= item.maxStock}
                    className="w-7 h-7 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-white flex items-center justify-center transition"
                  >
                    <Plus size={12} />
                  </button>
                </div>
                <p className="text-white font-semibold text-sm">{formatCurrency(item.unitPrice * item.qty)}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Order Summary */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 h-fit">
          <h2 className="text-white font-semibold text-lg mb-4">Order Summary</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between text-neutral-300">
              <span>Subtotal</span>
              <span>{formatCurrency(sub)}</span>
            </div>
            <div className="flex justify-between text-neutral-300">
              <span>Shipping</span>
              <span className={shipping === 0 ? 'text-green-400' : ''}>
                {shipping === 0 ? 'FREE' : formatCurrency(shipping)}
              </span>
            </div>
            {shipping > 0 && (
              <p className="text-neutral-500 text-xs">
                Free shipping on orders ≥ ₱1,500
              </p>
            )}
            <div className="border-t border-neutral-800 pt-3 flex justify-between text-white font-semibold">
              <span>Total</span>
              <span className="text-orange-400">{formatCurrency(total)}</span>
            </div>
          </div>
          <Link
            to="/checkout"
            className="w-full block text-center mt-6 bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 rounded-xl transition"
          >
            Proceed to Checkout
          </Link>
          <Link
            to="/shop"
            className="w-full block text-center mt-3 text-neutral-400 hover:text-white text-sm transition"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  )
}
