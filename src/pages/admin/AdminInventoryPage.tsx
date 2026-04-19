import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { AlertTriangle, TrendingDown, Plus, Minus } from 'lucide-react'
import type { ProductVariant } from '@/types/database'

interface VariantWithProduct extends ProductVariant {
  product: { name: string; id: string } | null
}

export default function AdminInventoryPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [adjustId, setAdjustId] = useState<string | null>(null)
  const [adjustQty, setAdjustQty] = useState(0)
  const [adjustReason, setAdjustReason] = useState('')

  const { data: variants, isLoading } = useQuery({
    queryKey: ['admin-inventory'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_variants')
        .select('*, product:products(id, name)')
        .order('stock_qty', { ascending: true })
      if (error) throw error
      return data as unknown as VariantWithProduct[]
    },
  })

  const adjust = useMutation({
    mutationFn: async ({ variantId, qty, reason }: { variantId: string; qty: number; reason: string }) => {
      // Update stock
      const current = variants?.find(v => v.id === variantId)
      if (!current) return
      const newQty = Math.max(0, current.stock_qty + qty)
      const { error: updateErr } = await supabase
        .from('product_variants')
        .update({ stock_qty: newQty })
        .eq('id', variantId)
      if (updateErr) throw updateErr

      // Log
      await supabase.from('stock_logs').insert({
        variant_id: variantId,
        change_qty: qty,
        reason,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-inventory'] })
      setAdjustId(null)
      setAdjustQty(0)
      setAdjustReason('')
    },
  })

  const filtered = variants?.filter(v => {
    const name = v.product?.name?.toLowerCase() ?? ''
    const sku = v.sku.toLowerCase()
    const q = search.toLowerCase()
    return name.includes(q) || sku.includes(q)
  })

  const lowStock = variants?.filter(v => v.stock_qty <= v.low_stock_threshold) ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Inventory</h1>
        <p className="text-neutral-400 text-sm mt-1">Monitor and adjust stock levels</p>
      </div>

      {/* Alert banner */}
      {lowStock.length > 0 && (
        <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-5 py-4">
          <AlertTriangle size={18} className="text-yellow-400 shrink-0" />
          <p className="text-yellow-300 text-sm">
            <strong>{lowStock.length}</strong> variant{lowStock.length > 1 ? 's' : ''} at or below low stock threshold
          </p>
        </div>
      )}

      <div className="flex gap-4 items-center">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by product name or SKU…"
          className="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-2 text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-neutral-400 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3">Product</th>
                <th className="text-left px-5 py-3">SKU</th>
                <th className="text-left px-5 py-3">Variant</th>
                <th className="text-left px-5 py-3">Stock</th>
                <th className="text-left px-5 py-3">Threshold</th>
                <th className="text-left px-5 py-3">Adjust</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-neutral-800">
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-4 bg-neutral-800 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filtered?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-neutral-500">No variants found</td>
                </tr>
              ) : (
                filtered?.map(v => {
                  const isLow = v.stock_qty <= v.low_stock_threshold
                  return (
                    <tr key={v.id} className="border-b border-neutral-800 hover:bg-neutral-800/30 transition">
                      <td className="px-5 py-3 text-white">{v.product?.name ?? '—'}</td>
                      <td className="px-5 py-3 font-mono text-xs text-neutral-300">{v.sku}</td>
                      <td className="px-5 py-3 text-neutral-300">
                        {[v.size, v.color].filter(Boolean).join(' / ') || 'Default'}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`font-semibold ${isLow ? 'text-yellow-400' : 'text-white'}`}>
                          {v.stock_qty}
                        </span>
                        {isLow && <TrendingDown size={12} className="inline ml-1 text-yellow-400" />}
                      </td>
                      <td className="px-5 py-3 text-neutral-500">{v.low_stock_threshold}</td>
                      <td className="px-5 py-3">
                        {adjustId === v.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setAdjustQty(q => q - 1)}
                              className="w-6 h-6 rounded bg-neutral-700 flex items-center justify-center text-white hover:bg-neutral-600 transition"
                            >
                              <Minus size={10} />
                            </button>
                            <span className="text-white w-8 text-center">{adjustQty > 0 ? `+${adjustQty}` : adjustQty}</span>
                            <button
                              onClick={() => setAdjustQty(q => q + 1)}
                              className="w-6 h-6 rounded bg-neutral-700 flex items-center justify-center text-white hover:bg-neutral-600 transition"
                            >
                              <Plus size={10} />
                            </button>
                            <input
                              value={adjustReason}
                              onChange={e => setAdjustReason(e.target.value)}
                              placeholder="Reason"
                              className="bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-white text-xs w-24 focus:outline-none focus:ring-1 focus:ring-orange-500"
                            />
                            <button
                              onClick={() => adjust.mutate({ variantId: v.id, qty: adjustQty, reason: adjustReason || 'Manual adjustment' })}
                              disabled={adjustQty === 0}
                              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white text-xs px-3 py-1 rounded transition"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => { setAdjustId(null); setAdjustQty(0) }}
                              className="text-neutral-400 hover:text-white text-xs transition"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setAdjustId(v.id); setAdjustQty(0) }}
                            className="text-orange-400 hover:text-orange-300 text-xs transition"
                          >
                            Adjust
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
