import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatCurrency } from '@/lib/utils'
import { Box } from 'lucide-react'
import type { ProductWithDetails } from '@/types/database'

async function fetchProducts(category?: string, search?: string) {
  let query = supabase
    .from('products')
    .select(`
      *,
      category:categories(*),
      variants:product_variants(*),
      assets:product_assets(*)
    `)
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (category) {
    // PostgREST can't filter parent rows by a related column without !inner join,
    // so fetch matching category IDs first then filter by category_id.
    const { data: cats } = await supabase
      .from('categories')
      .select('id')
      .eq('type', category as 'apparel' | 'skateboard' | 'accessories')
    const ids = (cats ?? []).map(c => c.id)
    if (ids.length === 0) return []
    query = query.in('category_id', ids)
  }
  if (search) {
    query = query.ilike('name', `%${search}%`)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as ProductWithDetails[]
}

export default function ShopPage() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? undefined
  const search = params.get('q') ?? undefined

  const { data: products, isLoading } = useQuery({
    queryKey: ['products', category, search],
    queryFn: () => fetchProducts(category, search),
  })

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">
          {category === 'apparel' ? 'Apparel' : category === 'skateboard' ? 'Skateboards' : 'All Products'}
        </h1>
        <p className="text-neutral-400 mt-1">
          {products?.length ?? 0} products
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-8">
        {(['', 'apparel', 'skateboard', 'accessories'] as const).map(cat => (
          <button
            key={cat}
            onClick={() => {
              const next = new URLSearchParams(params)
              if (cat) next.set('category', cat)
              else next.delete('category')
              setParams(next)
            }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
              (category ?? '') === cat
                ? 'bg-orange-500 text-white'
                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
            }`}
          >
            {cat === '' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-neutral-900 rounded-xl aspect-square animate-pulse" />
          ))}
        </div>
      ) : products?.length === 0 ? (
        <div className="text-center py-20 text-neutral-500">
          <Box size={40} className="mx-auto mb-3 opacity-50" />
          <p>No products found</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {products?.map(product => {
            const image = product.assets?.find(a => a.type === 'image')
            const minPrice = product.base_price
            const inStock = product.variants?.some(v => v.stock_qty > 0)

            return (
              <Link
                key={product.id}
                to={`/shop/product/${product.slug}`}
                className="group bg-neutral-900 rounded-xl overflow-hidden border border-neutral-800 hover:border-orange-500/40 transition"
              >
                <div className="aspect-square bg-neutral-800 relative overflow-hidden">
                  {image ? (
                    <img
                      src={image.url}
                      alt={image.alt_text ?? product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-600">
                      <Box size={32} />
                    </div>
                  )}
                  {product.has_3d_preview && (
                    <span className="absolute top-2 left-2 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                      3D
                    </span>
                  )}
                  {!inStock && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <span className="text-white text-xs font-semibold uppercase tracking-wider">Sold Out</span>
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-neutral-400 text-xs capitalize">{product.category?.type}</p>
                  <h3 className="text-white font-medium text-sm mt-0.5 truncate">{product.name}</h3>
                  <p className="text-orange-400 font-semibold text-sm mt-1">{formatCurrency(minPrice)}</p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
