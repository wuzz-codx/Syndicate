import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatCurrency } from '@/lib/utils'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Download } from 'lucide-react'

const COLORS = ['#f97316', '#3b82f6', '#a855f7', '#22c55e', '#eab308']

async function fetchAnalytics(from: string, to: string) {
  const { data: orders } = await supabase
    .from('orders')
    .select('id, total, created_at, status')
    .gte('created_at', from)
    .lte('created_at', to)
    .neq('status', 'cancelled')

  const { data: items } = await supabase
    .from('order_items')
    .select('product_name, qty, subtotal, order_id')

  // Revenue by day
  const dayMap = new Map<string, number>()
  for (const o of orders ?? []) {
    const day = o.created_at.slice(0, 10)
    dayMap.set(day, (dayMap.get(day) ?? 0) + o.total)
  }
  const revenueByDay = Array.from(dayMap.entries())
    .map(([date, revenue]) => ({ date, revenue }))
    .sort((a, b) => a.date.localeCompare(b.date))

  // Top products
  const productMap = new Map<string, { qty: number; revenue: number }>()
  for (const item of items ?? []) {
    const curr = productMap.get(item.product_name) ?? { qty: 0, revenue: 0 }
    productMap.set(item.product_name, {
      qty: curr.qty + item.qty,
      revenue: curr.revenue + item.subtotal,
    })
  }
  const topProducts = Array.from(productMap.entries())
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  // Order status distribution
  const statusMap = new Map<string, number>()
  for (const o of orders ?? []) {
    statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1)
  }
  const statusDist = Array.from(statusMap.entries()).map(([name, value]) => ({ name, value }))

  const totalRevenue = (orders ?? []).reduce((s, o) => s + o.total, 0)
  const totalOrders = orders?.length ?? 0

  return { revenueByDay, topProducts, statusDist, totalRevenue, totalOrders, orders: orders ?? [], items: items ?? [] }
}

export default function AdminAnalyticsPage() {
  const today = new Date().toISOString().slice(0, 10)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const [from, setFrom] = useState(thirtyDaysAgo)
  const [to, setTo] = useState(today)

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', from, to],
    queryFn: () => fetchAnalytics(from, to),
  })

  function exportPDF() {
    const doc = new jsPDF()
    doc.setFontSize(18)
    doc.text('Syndicate Supply Co. — Sales Report', 14, 20)
    doc.setFontSize(10)
    doc.text(`Period: ${from} to ${to}`, 14, 30)
    doc.text(`Total Revenue: ${formatCurrency(data?.totalRevenue ?? 0)}`, 14, 38)
    doc.text(`Total Orders: ${data?.totalOrders ?? 0}`, 14, 46)

    autoTable(doc, {
      startY: 55,
      head: [['Product', 'Units Sold', 'Revenue']],
      body: (data?.topProducts ?? []).map(p => [
        p.name,
        p.qty,
        formatCurrency(p.revenue),
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [249, 115, 22] },
    })

    doc.save(`syndicate-report-${from}-to-${to}.pdf`)
  }

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Sales Analytics</h1>
          <p className="text-neutral-400 text-sm mt-1">Revenue trends and product performance</p>
        </div>
        <button
          onClick={exportPDF}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
        >
          <Download size={14} /> Export PDF
        </button>
      </div>

      {/* Date range */}
      <div className="flex items-center gap-3 bg-neutral-900 border border-neutral-800 rounded-xl p-4">
        <label className="text-neutral-400 text-sm">From</label>
        <input
          type="date"
          value={from}
          onChange={e => setFrom(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
        <label className="text-neutral-400 text-sm">To</label>
        <input
          type="date"
          value={to}
          onChange={e => setTo(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
          <p className="text-neutral-400 text-sm mb-1">Revenue</p>
          <p className="text-2xl font-bold text-orange-400">{formatCurrency(data?.totalRevenue ?? 0)}</p>
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
          <p className="text-neutral-400 text-sm mb-1">Orders</p>
          <p className="text-2xl font-bold text-white">{data?.totalOrders ?? 0}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Revenue over time */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
            <h2 className="text-white font-semibold mb-4">Revenue Over Time</h2>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={data?.revenueByDay ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                <XAxis dataKey="date" tick={{ fill: '#737373', fontSize: 11 }} />
                <YAxis tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={v => `₱${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: '#171717', border: '1px solid #404040', borderRadius: 8 }}
                  labelStyle={{ color: '#d4d4d4' }}
                  formatter={(v) => [formatCurrency(Number(v) || 0), 'Revenue']}
                />
                <Line type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top products */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
              <h2 className="text-white font-semibold mb-4">Top Products (by revenue)</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data?.topProducts ?? []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis type="number" tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={v => `₱${(v/1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fill: '#d4d4d4', fontSize: 10 }} width={100} />
                  <Tooltip
                    contentStyle={{ background: '#171717', border: '1px solid #404040', borderRadius: 8 }}
                    formatter={(v) => [formatCurrency(Number(v) || 0), 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill="#f97316" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Order status */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
              <h2 className="text-white font-semibold mb-4">Orders by Status</h2>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={data?.statusDist ?? []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {(data?.statusDist ?? []).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend wrapperStyle={{ color: '#d4d4d4', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ background: '#171717', border: '1px solid #404040', borderRadius: 8 }}
                    labelStyle={{ color: '#d4d4d4' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
