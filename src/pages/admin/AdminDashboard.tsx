import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatCurrency } from '@/lib/utils'
import { ShoppingBag, Users, Package, TrendingUp, AlertTriangle } from 'lucide-react'

async function fetchDashboardStats() {
  const [ordersResult, customersResult, variantsResult, revenueResult, allVariantsResult] = await Promise.all([
    supabase.from('orders').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer'),
    supabase.from('product_variants').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('total').neq('status', 'cancelled'),
    // Fetch all variants to compare stock_qty vs low_stock_threshold client-side
    // (PostgREST cannot compare two columns in a single filter clause)
    supabase.from('product_variants').select('id, sku, stock_qty, low_stock_threshold, product_id'),
  ])

  const revenue = (revenueResult.data ?? []).reduce((sum: number, o: { total: number }) => sum + o.total, 0)
  const lowStockItems = (allVariantsResult.data ?? []).filter(v => v.stock_qty <= v.low_stock_threshold)

  return {
    totalOrders: ordersResult.count ?? 0,
    totalCustomers: customersResult.count ?? 0,
    totalVariants: variantsResult.count ?? 0,
    totalRevenue: revenue,
    lowStockItems,
  }
}

async function fetchRecentOrders() {
  const { data } = await supabase
    .from('orders')
    .select('id, payment_ref, status, total, created_at, contact_name')
    .order('created_at', { ascending: false })
    .limit(5)
  return data ?? []
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-400',
  processing: 'bg-blue-500/15 text-blue-400',
  shipped: 'bg-purple-500/15 text-purple-400',
  delivered: 'bg-green-500/15 text-green-400',
  cancelled: 'bg-red-500/15 text-red-400',
}

export default function AdminDashboard() {
  const { data: stats } = useQuery({ queryKey: ['admin-stats'], queryFn: fetchDashboardStats })
  const { data: recentOrders } = useQuery({ queryKey: ['admin-recent-orders'], queryFn: fetchRecentOrders })

  const statCards = [
    { label: 'Total Revenue', value: formatCurrency(stats?.totalRevenue ?? 0), icon: TrendingUp, color: 'text-green-400' },
    { label: 'Total Orders', value: stats?.totalOrders ?? 0, icon: ShoppingBag, color: 'text-blue-400' },
    { label: 'Customers', value: stats?.totalCustomers ?? 0, icon: Users, color: 'text-purple-400' },
    { label: 'SKUs Tracked', value: stats?.totalVariants ?? 0, icon: Package, color: 'text-orange-400' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-neutral-400 text-sm mt-1">Welcome back, here's what's happening.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-neutral-400 text-sm">{label}</p>
              <Icon size={18} className={color} />
            </div>
            <p className="text-white text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
          <h2 className="text-white font-semibold mb-4">Recent Orders</h2>
          {(recentOrders?.length ?? 0) === 0 ? (
            <p className="text-neutral-500 text-sm">No orders yet.</p>
          ) : (
            <div className="space-y-3">
              {recentOrders?.map(order => (
                <div key={order.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-white font-mono truncate">{order.payment_ref}</p>
                    <p className="text-neutral-500 text-xs">{order.contact_name}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${STATUS_COLORS[order.status]}`}>
                      {order.status}
                    </span>
                    <span className="text-orange-400 font-medium">{formatCurrency(order.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={16} className="text-yellow-400" />
            <h2 className="text-white font-semibold">Low Stock Alerts</h2>
          </div>
          {(stats?.lowStockItems.length ?? 0) === 0 ? (
            <p className="text-neutral-500 text-sm">All stock levels are healthy.</p>
          ) : (
            <div className="space-y-3">
              {stats?.lowStockItems.slice(0, 5).map(v => (
                <div key={v.id} className="flex items-center justify-between text-sm">
                  <p className="text-white font-mono text-xs">{v.sku}</p>
                  <span className={`font-semibold ${v.stock_qty === 0 ? 'text-red-400' : 'text-yellow-400'}`}>
                    {v.stock_qty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
