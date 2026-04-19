import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import { useState } from 'react'
import type { Order, OrderStatus } from '@/types/database'

const STATUSES: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-400',
  processing: 'bg-blue-500/15 text-blue-400',
  shipped: 'bg-purple-500/15 text-purple-400',
  delivered: 'bg-green-500/15 text-green-400',
  cancelled: 'bg-red-500/15 text-red-400',
}

export default function AdminOrdersPage() {
  const qc = useQueryClient()
  const [filterStatus, setFilterStatus] = useState<OrderStatus | 'all'>('all')

  const { data: orders, isLoading } = useQuery({
    queryKey: ['admin-orders', filterStatus],
    queryFn: async () => {
      let q = supabase
        .from('orders')
        .select('*, customer:profiles(full_name, email)')
        .order('created_at', { ascending: false })
      if (filterStatus !== 'all') q = q.eq('status', filterStatus)
      const { data, error } = await q
      if (error) throw error
      return data as unknown as (Order & { customer: { full_name: string; email: string } })[]
    },
  })

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const { error } = await supabase.from('orders').update({ status }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-orders'] }),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Orders</h1>
        <p className="text-neutral-400 text-sm mt-1">Manage and update order statuses</p>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap gap-2">
        {(['all', ...STATUSES] as const).map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition ${
              filterStatus === s
                ? 'bg-orange-500 text-white'
                : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-neutral-400 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3">Reference</th>
                <th className="text-left px-5 py-3">Customer</th>
                <th className="text-left px-5 py-3">Date</th>
                <th className="text-left px-5 py-3">Total</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-left px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-neutral-800">
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-4 bg-neutral-800 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : orders?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-neutral-500">
                    No orders found
                  </td>
                </tr>
              ) : (
                orders?.map(order => (
                  <tr key={order.id} className="border-b border-neutral-800 hover:bg-neutral-800/30 transition">
                    <td className="px-5 py-3 font-mono text-white text-xs">{order.payment_ref}</td>
                    <td className="px-5 py-3">
                      <p className="text-white">{order.customer?.full_name ?? '—'}</p>
                      <p className="text-neutral-500 text-xs">{order.customer?.email}</p>
                    </td>
                    <td className="px-5 py-3 text-neutral-300">{formatDateTime(order.created_at)}</td>
                    <td className="px-5 py-3 text-orange-400 font-semibold">{formatCurrency(order.total)}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full capitalize ${STATUS_COLORS[order.status]}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={order.status}
                        onChange={e => updateStatus.mutate({ id: order.id, status: e.target.value as OrderStatus })}
                        className="bg-neutral-800 border border-neutral-700 text-white text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      >
                        {STATUSES.map(s => (
                          <option key={s} value={s} className="capitalize">{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
