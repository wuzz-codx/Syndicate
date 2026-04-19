import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import { ChevronLeft, CheckCircle, Circle } from 'lucide-react'
import type { OrderWithItems } from '@/types/database'

const STEPS = ['pending', 'processing', 'shipped', 'delivered'] as const
type Step = typeof STEPS[number]

const STEP_LABELS: Record<Step, string> = {
  pending: 'Order Placed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'text-yellow-400',
  processing: 'text-blue-400',
  shipped: 'text-purple-400',
  delivered: 'text-green-400',
  cancelled: 'text-red-400',
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()

  const { data: order, isLoading } = useQuery({
    queryKey: ['order-detail', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .eq('id', id!)
        .single()
      if (error) throw error
      return data as unknown as OrderWithItems
    },
    enabled: !!id,
  })

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="h-96 bg-neutral-900 rounded-xl animate-pulse" />
      </div>
    )
  }

  if (!order) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-neutral-400">Order not found.</div>
  }

  const currentStep = STEPS.indexOf(order.status as Step)
  const isCancelled = order.status === 'cancelled'

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Link
        to="/account/orders"
        className="flex items-center gap-1 text-neutral-400 hover:text-white text-sm mb-6 transition"
      >
        <ChevronLeft size={16} /> All Orders
      </Link>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white font-mono">{order.payment_ref}</h1>
          <p className="text-neutral-400 text-sm mt-1">{formatDateTime(order.created_at)}</p>
        </div>
        <span className={`text-sm font-semibold capitalize ${STATUS_COLORS[order.status]}`}>
          {order.status}
        </span>
      </div>

      {/* Progress tracker */}
      {!isCancelled && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between relative">
            {/* Line */}
            <div className="absolute left-0 right-0 top-4 h-0.5 bg-neutral-800 -z-10" />
            <div
              className="absolute left-0 top-4 h-0.5 bg-orange-500 -z-10 transition-all duration-500"
              style={{ width: currentStep === -1 ? 0 : `${(currentStep / (STEPS.length - 1)) * 100}%` }}
            />
            {STEPS.map((step, i) => {
              const done = i <= currentStep
              return (
                <div key={step} className="flex flex-col items-center gap-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                    done ? 'bg-orange-500 border-orange-500' : 'bg-neutral-900 border-neutral-700'
                  }`}>
                    {done ? (
                      <CheckCircle size={16} className="text-white" />
                    ) : (
                      <Circle size={16} className="text-neutral-600" />
                    )}
                  </div>
                  <span className={`text-xs font-medium ${done ? 'text-orange-400' : 'text-neutral-500'}`}>
                    {STEP_LABELS[step]}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Items */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 mb-6">
        <h2 className="text-white font-semibold mb-4">Items</h2>
        <div className="space-y-3">
          {order.items?.map(item => (
            <div key={item.id} className="flex justify-between text-sm">
              <div>
                <p className="text-white">{item.product_name}</p>
                <p className="text-neutral-400">{item.variant_label} × {item.qty}</p>
              </div>
              <p className="text-white font-medium">{formatCurrency(item.subtotal)}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-neutral-800 mt-4 pt-4 space-y-2 text-sm">
          <div className="flex justify-between text-neutral-300">
            <span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-neutral-300">
            <span>Shipping</span>
            <span className={order.shipping_fee === 0 ? 'text-green-400' : ''}>
              {order.shipping_fee === 0 ? 'FREE' : formatCurrency(order.shipping_fee)}
            </span>
          </div>
          <div className="flex justify-between text-white font-semibold">
            <span>Total</span>
            <span className="text-orange-400">{formatCurrency(order.total)}</span>
          </div>
        </div>
      </div>

      {/* Shipping */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
        <h2 className="text-white font-semibold mb-3">Shipping Details</h2>
        <p className="text-neutral-300 text-sm">{order.contact_name}</p>
        <p className="text-neutral-300 text-sm">{order.contact_phone}</p>
        <p className="text-neutral-400 text-sm mt-2">
          {order.shipping_address}, {order.shipping_city}, {order.shipping_province} {order.shipping_zip}
        </p>
      </div>
    </div>
  )
}
