import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ProductWithDetails } from '@/types/database'

const OutfitBuilder = lazy(() => import('@/components/3d/OutfitBuilder'))
const SkateboardAssembler = lazy(() => import('@/components/3d/SkateboardAssembler'))

async function fetchVisualizerProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*), assets:product_assets(*)')
    .eq('is_active', true)
    .eq('has_3d_preview', true)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as ProductWithDetails[]
}

export default function VisualizerPage() {
  const { data: products, isLoading } = useQuery({
    queryKey: ['visualizer-products'],
    queryFn: fetchVisualizerProducts,
  })

  const outfitProducts = products?.filter(p => p.preview_type === 'outfit') ?? []
  const skateProducts = products?.filter(p => p.preview_type === 'skateboard') ?? []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">3D Product Visualizer</h1>
        <p className="text-neutral-400 mt-1">
          Explore clothing combinations and build your skateboard setup in 3D.
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-12">
          {outfitProducts.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold text-white mb-4">Outfit Builder</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {outfitProducts.map(product => (
                  <div key={product.id} className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden">
                    <div className="h-96">
                      <Suspense
                        fallback={
                          <div className="h-full flex items-center justify-center text-neutral-400 text-sm">
                            Loading 3D scene…
                          </div>
                        }
                      >
                        <OutfitBuilder product={product} />
                      </Suspense>
                    </div>
                    <div className="p-4 flex items-center justify-between">
                      <div>
                        <h3 className="text-white font-medium">{product.name}</h3>
                        <p className="text-neutral-400 text-sm">Outfit visualization</p>
                      </div>
                      <Link
                        to={`/shop/product/${product.slug}`}
                        className="bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
                      >
                        View Product
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {skateProducts.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold text-white mb-4">Skateboard Assembler</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {skateProducts.map(product => (
                  <div key={product.id} className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden">
                    <div className="h-96">
                      <Suspense
                        fallback={
                          <div className="h-full flex items-center justify-center text-neutral-400 text-sm">
                            Loading 3D scene…
                          </div>
                        }
                      >
                        <SkateboardAssembler product={product} />
                      </Suspense>
                    </div>
                    <div className="p-4 flex items-center justify-between">
                      <div>
                        <h3 className="text-white font-medium">{product.name}</h3>
                        <p className="text-neutral-400 text-sm">Component visualizer</p>
                      </div>
                      <Link
                        to={`/shop/product/${product.slug}`}
                        className="bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
                      >
                        View Product
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {products?.length === 0 && (
            <div className="text-center py-20 text-neutral-500">
              <p>No 3D products available yet. Check back soon!</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
