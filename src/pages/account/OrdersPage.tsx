import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Package } from 'lucide-react'
import type { Order } from '@/types/database'

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-400',
  processing: 'bg-blue-500/15 text-blue-400',
  shipped: 'bg-purple-500/15 text-purple-400',
  delivered: 'bg-green-500/15 text-green-400',
  cancelled: 'bg-red-500/15 text-red-400',
}

export default function OrdersPage() {
  const { user } = useAuth()

  const { data: orders, isLoading } = useQuery({
    queryKey: ['my-orders', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('customer_id', user!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Order[]
    },
    enabled: !!user,
  })

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-neutral-900 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-white mb-6">My Orders</h1>

      {orders?.length === 0 ? (
        <div className="text-center py-20">
          <Package size={40} className="mx-auto text-neutral-600 mb-3" />
          <p className="text-neutral-400">No orders yet.</p>
          <Link to="/shop" className="mt-4 inline-block text-orange-400 hover:text-orange-300 text-sm transition">
            Start Shopping →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders?.map(order => (
            <Link
              key={order.id}
              to={`/account/orders/${order.id}`}
              className="block bg-neutral-900 border border-neutral-800 rounded-xl p-5 hover:border-orange-500/40 transition"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-white font-medium font-mono text-sm">{order.payment_ref}</p>
                  <p className="text-neutral-400 text-xs mt-1">{formatDate(order.created_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_COLORS[order.status]}`}>
                    {order.status}
                  </span>
                  <p className="text-orange-400 font-semibold text-sm">{formatCurrency(order.total)}</p>
                </div>
              </div>
              <p className="text-neutral-500 text-xs mt-3 truncate">
                {order.shipping_address}, {order.shipping_city}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
