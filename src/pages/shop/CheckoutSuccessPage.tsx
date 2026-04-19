import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { CheckCircle } from 'lucide-react'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import type { OrderWithItems } from '@/types/database'

async function fetchOrder(id: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, items:order_items(*), customer:profiles(*)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data as unknown as OrderWithItems
}

export default function CheckoutSuccessPage() {
  const [params] = useSearchParams()
  const orderId = params.get('order')

  const { data: order } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => fetchOrder(orderId!),
    enabled: !!orderId,
  })

  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle size={40} className="text-green-400" />
      </div>
      <h1 className="text-2xl font-bold text-white mb-2">Order Confirmed!</h1>
      <p className="text-neutral-400 mb-6">
        Thank you for your purchase. We'll process your order shortly.
      </p>

      {order && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 text-left mb-6">
          <div className="flex justify-between text-sm mb-3">
            <span className="text-neutral-400">Order Ref</span>
            <span className="text-white font-mono">{order.payment_ref}</span>
          </div>
          <div className="flex justify-between text-sm mb-3">
            <span className="text-neutral-400">Date</span>
            <span className="text-white">{formatDateTime(order.created_at)}</span>
          </div>
          <div className="flex justify-between text-sm mb-3">
            <span className="text-neutral-400">Status</span>
            <span className="text-yellow-400 capitalize">{order.status}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-400">Total</span>
            <span className="text-orange-400 font-semibold">{formatCurrency(order.total)}</span>
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <Link
          to="/account/orders"
          className="flex-1 bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl text-center transition"
        >
          Track Order
        </Link>
        <Link
          to="/shop"
          className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-white font-semibold py-2.5 rounded-xl text-center transition"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  )
}
